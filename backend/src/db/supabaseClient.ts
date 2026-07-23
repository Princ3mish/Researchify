import { createClient } from '@supabase/supabase-js';
import { env } from '../config/env';

export const supabase = createClient(
  env.SUPABASE_URL as string,
  env.SUPABASE_ANON_KEY as string
);
