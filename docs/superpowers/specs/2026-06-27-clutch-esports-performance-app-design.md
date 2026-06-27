# Clutch — Esports Performance App (Design Spec)

**Date:** 2026-06-27
**Status:** Approved design, pre-implementation
**Working name:** Clutch

## One-liner

A mobile-first performance app for solo Valorant rank-grinders: warm up, play,
log a few seconds after each match, and the app shows which physical/mental
habits actually move your rank.

## Why this and not the others

The user considered five directions: (1) Valorant coach, (2) physical+mental
foundation for gamers, (3) neuro/personality, (4) quant analytics, (5) gamer
workout app. Decision: **build #2 as the daily driver with #4 as the payoff
hook**, Valorant-first, solo-grinder audience.

- A full Valorant coach (#1) loses to Tracker.gg / Blitz / Mobalytics on the
  one axis they own — deep match telemetry via Riot data. Avoid that fight.
- Esports wellness/performance (#2) is a less-crowded, growing niche.
- The user already shipped `muscle-log` and `workout-tracker` (same stack), so
  the training side is largely reusable → fast to MVP.
- The differentiator no incumbent has: **correlate physical/mental routine with
  in-game results** ("slept <6h → winrate −12%"). That is the quant angle (#4),
  kept deliberately simple.

## Target user (v1)

Solo grinder climbing Valorant ranked alone. B2C, low willingness-to-pay per
seat but high volume. Team/org (B2B) and multi-game are deferred, but the data
model leaves room for both.

## Core loop (3 beats per day)

1. **Pre-queue** — tap through a warmup checklist (wrist/neck mobility + aim
   warmup + a tilt-reset breath), then a quick daily check-in: sleep hours,
   energy 1–5.
2. **Post-match** — a ~15-second log: win/loss, RR delta, current rank,
   tilt 1–5. Optional: K/D, ACS, agent, map.
3. **Insights** — correlations between habits and results, e.g. "7h+ sleep →
   winrate +X%", "warmup days → lower tilt", "queueing after 11pm → more
   losses". Every insight shows its match count to prevent self-deception.

## Architecture — three independent units

The app is three units that communicate only through the database, so each can
be built and tested on its own.

### 1. Logging
Writes daily check-ins and per-match results.
- Inputs: pre-queue form, post-match form.
- Output: rows in `daily_logs` and `matches`.
- Depends on: auth (Supabase).

### 2. Training
Gamer-specific warmup + workout routines (wrist, forearm, neck, posture) and a
"mark done" action. Reuses the `muscle-log` exercise/routine structure.
- Inputs: routine content (seeded), user "completed" taps.
- Output: `routine_completions` rows; `did_warmup`/`workout_done` flags on the
  day's `daily_logs`.
- Depends on: auth, seeded routine content.

### 3. Insights (read-only)
Reads `daily_logs` + `matches`, computes simple group-by lifts, renders cards.
- Inputs: the user's logged history.
- Output: insight cards (winrate/RR split by a factor, with sample size).
- Depends on: nothing but the two tables — never writes.

## Data model (Supabase / Postgres)

```
users            (Supabase auth)
daily_logs       id, user_id, date (unique per user), sleep_hours, energy,
                 did_warmup bool, workout_done bool
matches          id, user_id, played_at, game text default 'valorant',
                 result ('win'|'loss'|'draw'), rr_delta int, rank text,
                 tilt int (1-5), kd numeric null, acs int null,
                 agent text null, map text null
routine_completions  id, user_id, routine_id, completed_at
routines/exercises   seeded content (static JSON or a seed table)
```

`game` defaults to `valorant` so multi-game expansion is a filter, not a
migration.

## Insights engine — kept simple on purpose

No stats library, no significance testing in v1. Just group-by + winrate/RR
difference:

- winrate by sleep bucket (<6h, 6–7h, 7h+)
- winrate / avg tilt by warmup done (yes/no)
- winrate by time-of-day bucket and by day-of-week
- avg RR delta by energy level

Each card always displays "based on N matches". Confidence intervals /
significance can come later once there's enough data to warrant it.

## Stack

Next.js (App Router) + Supabase (auth + Postgres) + Vercel, mobile-first PWA.
Identical to `muscle-log` / `workout-tracker`, so auth, layout, and components
are reused rather than rebuilt.

## Out of scope for v1 (YAGNI — this is why it ships)

Riot API integration, native apps, leaderboards/social, AI coach chat, team
features, aim-trainer integration. v1 is **self-report only**. These are the
traps that prevent completion.

## Deferred but designed-for (not built)

- Multi-game via the `game` column → directions #3.
- Team/coach view = Insights aggregated across users → direction #2.
- Neuro/personality (#3) could later layer onto the tilt/playstyle data.

## Monetization (planned, not built in v1)

Logging is free; **paywall Insights + advanced routines**. Gamers pay for an
"edge", not for a workout table. Keep the gate out of the v1 build but keep the
data boundaries clean so it can be added without rework.

## Success criteria for v1

- A solo grinder can complete the full 3-beat loop in under a minute total.
- After ~2 weeks of use, the Insights tab shows at least one habit→result
  correlation backed by a visible match count.
- Built on the existing stack with meaningful reuse from `muscle-log`.
