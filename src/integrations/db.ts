import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

// The app's backend is Lovable Cloud. Its settings arrive as VITE_SUPABASE_URL
// plus VITE_SUPABASE_PUBLISHABLE_KEY (Cloud's .env) or VITE_SUPABASE_ANON_KEY
// (older self-hosted builds). Real schema types live in ./database.types.ts.
const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY
)?.trim();

const validUrl = (() => {
  try {
    return url && /^https?:$/.test(new URL(url).protocol) ? url : undefined;
  } catch {
    return undefined;
  }
})();

export const supabaseConfigured = Boolean(validUrl && key);

export const supabase = createClient<Database>(
  validUrl || "https://not-configured.invalid",
  key || "not-configured",
  { auth: { storage: sessionStorage, persistSession: true, autoRefreshToken: true } },
);
