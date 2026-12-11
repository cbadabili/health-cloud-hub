import { createClient } from "npm:@supabase/supabase-js@2";
import { GatewayError, streamResponse } from "npm:@lovable.dev/ai-gateway";
import type {} from "../_shared/ai-gateway/models.d.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const summarySchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    chief_concern: { type: "string" },
    symptoms: { type: "array", items: { type: "string" } },
    duration: { type: "string" },
    severity: { type: "string" },
    relevant_history: { type: "string" },
    current_medications: { type: "string" },
    allergies: { type: "string" },
    questions: { type: "array", items: { type: "string" } },
    additional_notes: { type: "string" },
  },
  required: [
    "chief_concern",
    "symptoms",
    "duration",
    "severity",
    "relevant_history",
    "current_medications",
    "allergies",
    "questions",
    "additional_notes",
  ],
} as const;

const textKeys = [
  "chief_concern",
  "duration",
  "severity",
  "relevant_history",
  "current_medications",
  "allergies",
  "additional_notes",
] as const;

function isSummary(value: unknown): value is Record<string, string | string[]> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const candidate = value as Record<string, unknown>;
  return textKeys.every((key) => typeof candidate[key] === "string")
    && ["symptoms", "questions"].every((key) =>
      Array.isArray(candidate[key]) && candidate[key].every((item) => typeof item === "string")
    );
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (Number(request.headers.get("content-length") ?? 0) > 20000) {
    return json({ error: "Your description is too long. Please shorten it to 4,000 characters." }, 413);
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization) return json({ error: "Please sign in to create a pre-visit summary." }, 401);

  const authClient = createClient(
    Deno.env.get("SUPABASE_URL") ?? "",
    Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY") ?? "",
    { global: { headers: { Authorization: authorization } } },
  );
  const { data: { user }, error: userError } = await authClient.auth.getUser();
  if (userError || !user) return json({ error: "Please sign in again before creating your summary." }, 401);

  let input: { appointmentId?: unknown; concerns?: unknown };
  try {
    input = await request.json();
  } catch {
    return json({ error: "The request could not be read. Please try again." }, 400);
  }

  const appointmentId = typeof input.appointmentId === "string" ? input.appointmentId : "";
  const concerns = typeof input.concerns === "string" ? input.concerns.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(appointmentId)) {
    return json({ error: "Choose an upcoming appointment." }, 400);
  }
  if (concerns.length < 10 || concerns.length > 4000) {
    return json({ error: "Describe your concerns in 10 to 4,000 characters." }, 400);
  }

  const { data: appointment, error: appointmentError } = await authClient
    .from("appointments")
    .select("id, patient_id, appointment_date, reason_for_visit")
    .eq("id", appointmentId)
    .in("status", ["booked", "checked_in", "in_room"])
    .maybeSingle();
  if (appointmentError || !appointment) {
    return json({ error: "This appointment is not available for pre-visit preparation." }, 404);
  }
  const { data: isPortalPatient, error: portalError } = await authClient.rpc(
    "is_portal_patient",
    { _patient_id: appointment.patient_id },
  );
  if (portalError || isPortalPatient !== true) {
    return json({ error: "You can only prepare a summary for your own appointment." }, 403);
  }

  try {
    const stream = await streamResponse({
      model: "openai/gpt-6-astra",
      instructions: [
        "You organise a patient's own words into a concise pre-visit summary for their care team.",
        "Do not diagnose, triage, recommend treatment, or infer facts that were not reported.",
        "Use clear neutral language and preserve important patient-reported details.",
        'Use "Not provided" for missing scalar details and an empty array for missing list details.',
        "Questions must be questions the patient explicitly asked; do not invent questions.",
        "Return only the requested structured object.",
      ].join(" "),
      input: [{
        role: "user",
        content: `Appointment date: ${appointment.appointment_date}\nBooking reason: ${appointment.reason_for_visit ?? "Not provided"}\nPatient's description:\n${concerns}`,
      }],
      text: {
        format: {
          type: "json_schema",
          name: "pre_visit_summary",
          schema: summarySchema,
          strict: true,
        },
      },
    });

    let output = "";
    let refusal = "";
    for await (const event of stream) {
      if (event.type === "response.output_text.delta") output += event.delta;
      if (event.type === "response.refusal.delta") refusal += event.delta;
      if (event.type === "response.completed" && event.response.status !== "completed") {
        throw new Error("The model response did not complete.");
      }
    }

    if (refusal) {
      return json({
        error: "The AI could not organise this description. Please rephrase it or share it directly with your practice.",
      }, 422);
    }

    let summary: unknown;
    try {
      summary = JSON.parse(output);
    } catch {
      return json({ error: "The AI returned an unreadable summary. Your description is safe; please try again." }, 502);
    }
    if (!isSummary(summary)) {
      return json({ error: "The AI returned an incomplete summary. Your description is safe; please try again." }, 502);
    }
    return json({ summary });
  } catch (error) {
    if (error instanceof GatewayError) {
      console.error("Pre-visit AI request failed", {
        code: error.code,
        httpStatus: error.httpStatus,
        outcome: error.outcome,
        ids: error.ids,
      });
      if (error.code === "rate_limited") {
        return json({ error: "The summary service is busy. Please wait a moment before trying again." }, 429);
      }
      if (error.code === "payment_required" || error.code === "permission_denied" || error.code === "authentication_error" || error.code === "configuration_error") {
        return json({ error: "AI summaries are temporarily unavailable. Your description has not been shared." }, 503);
      }
      return json({ error: "The summary could not be completed. Your description is safe; please try again shortly." }, 502);
    }
    console.error("Pre-visit summary application failure", { name: error instanceof Error ? error.name : "Unknown" });
    return json({ error: "The summary could not be created. Your description is safe; please try again." }, 500);
  }
});
