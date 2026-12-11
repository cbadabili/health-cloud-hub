import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const rawSupabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim();
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim();

const isValidSupabaseUrl = (value: string | undefined): value is string => {
  if (!value) return false;

  try {
    const protocol = new URL(value).protocol;
    return protocol === 'https:' || protocol === 'http:';
  } catch {
    return false;
  }
};

const supabaseUrl = isValidSupabaseUrl(rawSupabaseUrl) ? rawSupabaseUrl : undefined;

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
