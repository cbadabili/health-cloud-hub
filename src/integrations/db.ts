import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";

// Production and staging run on our Azure servers: Vercel sets VITE_SUPABASE_URL and
// VITE_SUPABASE_ANON_KEY. The Lovable editor preview runs on Lovable Cloud, whose
// committed .env sets VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY. Build-time
// variables override .env, so on Vercel the URL is Azure's while .env still supplies
// Lovable's key: the anon key must win whenever it is set, or Azure would get the
// wrong key. Real schema types live in ./database.types.ts.
const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = (
  import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() || import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
) || undefined;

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
