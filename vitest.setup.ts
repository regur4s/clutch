// Fake env vars so createBrowserClient does not throw during module load in tests.
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://fake.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "fake-anon-key-for-testing";
