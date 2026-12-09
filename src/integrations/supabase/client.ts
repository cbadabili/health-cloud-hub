import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const supabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

// Keep imports safe so App can show a useful setup screen before mounting any
// component that would make a Supabase request.
export const supabase = createClient<Database>(
  supabaseUrl || "https://not-configured.invalid",
  supabaseAnonKey || "not-configured",
  {
    auth: {
      storage: sessionStorage,
      persistSession: true,
      autoRefreshToken: true,
    },
  },
);
