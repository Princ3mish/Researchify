import dotenv from 'dotenv';

dotenv.config();

export const env = {
  PORT: process.env.PORT || '5000',
  NVIDIA_API_KEY: process.env.NVIDIA_API_KEY,
  TAVILY_API_KEY: process.env.TAVILY_API_KEY,
  SUPABASE_URL: process.env.SUPABASE_URL,
  SUPABASE_ANON_KEY: process.env.SUPABASE_ANON_KEY,
};

const requiredKeys = [
  ['NVIDIA_API_KEY', env.NVIDIA_API_KEY],
  ['TAVILY_API_KEY', env.TAVILY_API_KEY],
  ['SUPABASE_URL', env.SUPABASE_URL],
  ['SUPABASE_ANON_KEY', env.SUPABASE_ANON_KEY],
] as const;

for (const [name, value] of requiredKeys) {
  if (!value || value === '') {
    throw new Error(`Missing ${name} — please add it to your .env file.`);
  }
}
