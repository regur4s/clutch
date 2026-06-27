import { createBrowserClient } from "@supabase/ssr";

let _client: ReturnType<typeof createBrowserClient> | undefined;

/**
 * Returns the browser Supabase singleton, creating it on the first call.
 * Using a getter (instead of a module-level const) defers initialization so
 * that this module can be imported during server-side rendering without
 * throwing when NEXT_PUBLIC_SUPABASE_* env vars are absent at build time.
 */
export function getSupabase() {
  return (_client ??= createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  ));
}
