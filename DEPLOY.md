# Clutch — Deploy Guide

## Prerequisites
- Supabase project (free tier works)
- Vercel account

## Steps

### 1. Apply the database schema
In your Supabase project → SQL Editor, run `supabase/schema.sql` in full.

### 2. Create a Vercel project
Import this repo from GitHub (or push it there first). Use the **Next.js** framework preset — no build command changes needed.

### 3. Set environment variables
In Vercel project settings → Environment Variables, add:

| Key | Value |
|-----|-------|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL (e.g. `https://xxxx.supabase.co`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anon/public key |

> **Gotcha:** If env vars don't inject on the first deploy, **recreate the Vercel project** rather than deleting and re-adding the vars in the same project. Re-adding vars to an existing project can silently fail to propagate.

### 4. Deploy
Trigger a deploy (push a commit or click "Redeploy" in Vercel). Build should complete in ~60 s.

### 5. Add Supabase redirect URL
In Supabase → Authentication → URL Configuration → Redirect URLs, add:

```
https://<your-vercel-domain>/auth/callback
```

Replace `<your-vercel-domain>` with the URL Vercel assigned (e.g. `clutch-abc123.vercel.app`).

### 6. Test on mobile
Open the deployed URL on a phone, log in via magic link, run the full 3-beat loop (Pre-session → Log Match → Insights), then "Add to Home Screen" and confirm it opens in standalone mode.
