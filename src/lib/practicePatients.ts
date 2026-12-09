import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import { normalizePhone, type CountryCode } from "@/lib/locale";

export type PracticePatient = Database["public"]["Tables"]["patients"]["Row"];

/** Shared patient search for the registry and appointment booking dialog. */
export const searchPracticePatients = async (practiceId: string, country: CountryCode, query: string) => {
  let request = supabase
    .from("patients")
    .select("*")
    .eq("practice_id", practiceId)
    .eq("status", "active")
    .order("last_name")
    .order("first_name")
    .limit(50);

  const term = query.trim().replace(/[%_,()]/g, "");
  if (term) {
    const like = `%${term}%`;
    const filters = [`first_name.ilike.${like}`, `last_name.ilike.${like}`, `id_number.ilike.${like}`, `email.ilike.${like}`];
    const phone = normalizePhone(term, country);
    if (phone) filters.push(`phone_e164.eq.${phone}`);
    if (/^\d{4}-\d{2}-\d{2}$/.test(term)) filters.push(`date_of_birth.eq.${term}`);
    const parts = term.split(/\s+/);
    if (parts.length === 2) filters.push(`and(first_name.ilike.%${parts[0]}%,last_name.ilike.%${parts[1]}%)`);
    request = request.or(filters.join(","));
  }
  return request;
};
