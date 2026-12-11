import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase as generatedClient, supabaseConfigured as hasConnectionSettings } from "./supabase/client";
import type { Database } from "./database.types";

// The platform regenerates ./supabase/types.ts from the unused Lovable Cloud
// database; the app's real schema lives in ./database.types.ts.
export const supabase = generatedClient as unknown as SupabaseClient<Database>;
// Lovable Cloud injects its own connection (always with VITE_SUPABASE_PROJECT_ID)
// into the preview. That database is deliberately unused, so treat it as "not
// configured"; the self-hosted deployments never set that variable.
export const supabaseConfigured =
  hasConnectionSettings && !import.meta.env.VITE_SUPABASE_PROJECT_ID;
