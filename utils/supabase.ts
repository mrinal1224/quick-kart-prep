import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

// Screens display a configuration error if the environment variables are missing.
export const supabase = url && key ? createClient(url, key) : null;
