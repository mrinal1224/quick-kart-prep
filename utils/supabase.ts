import { createClient } from '@supabase/supabase-js';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY;

// Local sample data remains available when Supabase is not configured.
export const supabase = url && key ? createClient(url, key) : null;
