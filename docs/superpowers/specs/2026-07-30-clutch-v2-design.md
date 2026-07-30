# Clutch v2 — Design Spec

**Date:** 2026-07-30  
**Branch:** `clutch-v1` (base), target branch `clutch-v2`  
**Status:** Approved, ready for implementation

---

## Overview

Clutch is a mobile-first PWA for Valorant rank grinders. v1 shipped a working
habit tracker (warmup, match log, training, basic insights) but the UI reads
as a generic dark form app with no gaming personality.

v2 has two goals:
1. **Rebrand** to a Valorant-inspired visual identity (sharp, red, military)
2. **Expand features** — RR history graph, tilt detection, agent/map stats,
   streak tracking, gamification badges

---

## Phase 1 — Visual Rebrand

### Valorant Theme (primary)

Replace all CSS variables in `app/globals.css`:

```css
:root {
  --background:          240 27%  5%;   /* #0E1117 */
  --foreground:          220 20% 98%;   /* #FFFBF5 */
  --card:                220 22%  9%;   /* #161B22 */
  --card-foreground:     220 20% 98%;
  --primary:               0 72% 56%;   /* #FF4655 */
  --primary-foreground:    0  0% 100%;
  --muted:               220 20% 12%;
  --muted-foreground:    220 15% 35%;
  --accent:              220 22% 12%;
  --accent-foreground:   220 20% 90%;
  --destructive:           0 72% 51%;
  --destructive-foreground: 0 0% 100%;
  --border:              220 20% 14%;
  --input:               220 20% 12%;
  --ring:                  0 72% 56%;
}
```

Visual language rules:
- `border-radius`: 2px everywhere (sharp, not rounded)
- Headers: `font-weight: 900`, `text-transform: uppercase`, `letter-spacing: .01em`
- Section eyebrows: 10px, 800 weight, `letter-spacing: .18em`, uppercase, primary color
- Active nav indicator: 2px bar at top, not bottom dot
- Diagonal accent stripe on key pages (CSS `::before`, no extra elements)

### Premium Theme (saved, not wired to UI switcher yet)

Store under `[data-theme="premium"]` in `globals.css`:

```css
[data-theme="premium"] {
  --background:   0  0%  4%;   /* #0A0A0A */
  --primary:     42 55% 55%;   /* #C8A856 gold */
  --card:         0  0%  7%;   /* #111111 */
  --border:      42 55% 55% / .18;
  /* ... full token set */
}
```

No UI to activate it yet — document only. Activate by setting
`document.documentElement.dataset.theme = "premium"`.

---

## Phase 2 — New Features

### 2A. Stats Page (`app/(app)/stats/page.tsx`)

Replaces the "Insights" tab in bottom nav (label changes to "Stats").  
Must be `"use client"` — uses browser timezone for bucketing.

**Sections (top → bottom):**
1. **RR Journey** — line chart, last 20 matches
2. **Session stats row** — Net RR / Winrate / Avg RR per win (3 cards)
3. **Recent matches** — agent, map, score, RR delta, timestamp
4. **By Agent** — horizontal bar chart, sorted winrate desc
5. **By Map** — horizontal bar chart, sorted winrate desc
6. **Badges** — icon grid, locked/unlocked state
7. **Existing insights** — sleep/warmup/time-of-day/day-of-week (moved from old Insights page)

**RR Chart implementation (Canvas API, no library):**
- `<canvas>` element, drawn in `useEffect` after data loads
- `devicePixelRatio`-aware sizing
- Smooth bezier curve through data points
- Win = `#4CAF80` dot, Loss = `#FF4655` dot
- Area fill gradient below line
- Endpoint glow dot (current RR)
- X-axis: game index (1–20). Y-axis: cumulative RR (computed from `rr_delta`)
- If `rr_delta` is null for some matches, skip those points (don't break chart)

**Agent/Map bars:**
- Computed by `winrateBy()` from `lib/insights.ts` (already exists)
- Sorted by winrate descending: call `winrateBy()` then `.sort((a,b) => b.winrate - a.winrate)` in stats page
- Show only agents/maps with ≥ 2 matches
- Bar fill: winrate ≥ 60% = primary red, 40–59% = muted gray, <40% = red dim

### 2B. Tilt Detection (`lib/tilt.ts`)

Pure function, no I/O, testable:

```typescript
export interface TiltSignal {
  reason: string        // human-readable: "3 losses in a row" 
  severity: "warn" | "stop"
}

export function detectTilt(matches: Match[]): TiltSignal | null
```

Rules (checked in order, first match wins):
1. Last 3 matches all losses → `{ reason: "3 losses in a row", severity: "stop" }`
2. Last 5 matches avg tilt ≥ 4 (where tilt not null) → `{ reason: "High tilt streak", severity: "warn" }`
3. Otherwise → `null`

**TiltBanner component** (inline in warmup/page.tsx and stats/page.tsx):
- Shown when `detectTilt(recentMatches) !== null`
- Red top-border panel, "⚠ Tilt Detected" title, reason text, 2 buttons
- "Stop Session" → sets `localStorage.setItem("tilt_dismissed", Date.now())`, hides banner
- "Keep Playing" → dismisses for 2 hours (`Date.now() + 7_200_000`)
- On load: if `tilt_dismissed` timestamp < 2h ago, suppress banner

### 2C. Streak Tracking (`lib/streak.ts`)

Pure function:

```typescript
export interface Streaks {
  warmup: number   // consecutive days with warmup completed
  workout: number  // consecutive days with workout completed
}

export function calcStreaks(completions: RoutineCompletion[]): Streaks
```

Algorithm:
- Group completions by local date (`localDateStr(completed_at)`)
- Walk backward from today; count consecutive days that have ≥1 warmup completion
- Same for workout (any of the 3 workout routine IDs)
- Stop at first missing day

**StreakCard component** (on warmup/page.tsx, above checklist):
- Shows warmup streak with 🔥 if streak ≥ 3, else plain number
- "X day streak" label
- Only fetches `routine_completions` once on mount, via new `getRoutineCompletions()` in `lib/db.ts`

**New DB read needed** — add to `lib/db.ts`:
```typescript
export async function getRoutineCompletions(): Promise<RoutineCompletion[]>
// SELECT * FROM routine_completions ORDER BY completed_at DESC LIMIT 90
```

Add `RoutineCompletion` interface to `lib/types.ts`:
```typescript
export interface RoutineCompletion {
  id: string
  routine_id: string
  completed_at: string
}
```

### 2D. Gamification Badges (`lib/badges.ts`)

Pure function:

```typescript
export interface Badge {
  id: string
  name: string
  description: string
  unlocked: boolean
}

export function computeBadges(matches: Match[], completions: RoutineCompletion[]): Badge[]
```

5 badges (v2):

| ID | Name | Condition |
|----|------|-----------|
| `first_match` | First Blood | ≥1 match logged |
| `streak_7` | On Fire | warmup streak ≥7 days |
| `matches_50` | Grinder | ≥50 matches logged |
| `tilt_proof` | Tilt Proof | won a match when the 3 matches before it were all losses (would-have-tilted state) |
| `comeback` | Comeback | won 3 in a row after losing 3 in a row |

Displayed on Stats page as a 3-column icon grid. Locked badges: 30% opacity, no name shown (mystery until unlocked).

---

## Navigation Change

Bottom nav changes from `[Warmup, Log, Training, Insights]`  
to `[Warmup, Log, Training, Stats]`

`app/(app)/layout.tsx` — update TABS array href and label.  
Old `/insights` route still exists but is effectively replaced by `/stats`.  
No redirect needed — old route can stay for now.

---

## Tech Stack (Full — for Codex handoff)

### Runtime
| Layer | Tech | Version / Notes |
|-------|------|-----------------|
| Framework | Next.js App Router | 14.2.35 |
| Runtime | Node.js | 18+ |
| Language | TypeScript | strict, `@/` alias for `clutch/` root |

### Frontend
| Layer | Tech | Notes |
|-------|------|-------|
| Styling | Tailwind CSS v3 | tokens via `hsl(var(--token))` |
| CSS variables | `app/globals.css` | shadcn convention |
| Charts | Canvas API | no library — hand-drawn in useEffect |
| Fonts | system-ui stack | no web font (CDN blocked by CSP in artifacts) |
| PWA | `app/manifest.ts` | MetadataRoute.Manifest, display: standalone |
| State | React `useState` / `useEffect` | no global store |

### Backend / Auth
| Layer | Tech | Notes |
|-------|------|-------|
| Auth | Supabase magic link + PKCE | `@supabase/ssr` 0.12.0 |
| DB | Supabase Postgres | 3 tables: daily_logs, matches, routine_completions |
| RLS | Row-level security | `auth.uid() = user_id` on all tables |
| Cookie pattern | `getAll()` / `setAll(cookiesToSet, headers)` | setAll takes headers as 2nd arg (anti-CDN-cache) |

### Key Patterns
```
lib/supabase/client.ts   → lazy getSupabase() singleton (NOT module-level)
lib/db.ts                → only consumer of getSupabase(); all DB calls here
lib/insights.ts          → pure analytics, no I/O
lib/tilt.ts              → pure, no I/O
lib/streak.ts            → pure, no I/O
lib/badges.ts            → pure, no I/O
```

**Rule:** Never call `getSupabase()` at module evaluation time. Only inside
async functions / event handlers. Reason: build-time server-side import with
empty `NEXT_PUBLIC_*` vars crashes.

**Rule:** All pages that use local timezone for date bucketing must be
`"use client"`. Includes: stats, insights.

**Rule:** `upsertDailyLog` uses `onConflict: "user_id,date"` — multiple
writers (warmup, check-in, training) compose without clobbering each other.

### Testing
| Tool | Config |
|------|--------|
| Vitest | `vitest.config.ts`, `include: ["lib/**/*.test.ts"]`, env: node |
| Setup | `vitest.setup.ts` — injects fake `NEXT_PUBLIC_SUPABASE_*` |
| Pattern | Pure lib functions get unit tests. Pages do not. |

New tests required:
- `lib/tilt.test.ts` — all detection rules + edge cases
- `lib/streak.test.ts` — streak counting, gap handling
- `lib/badges.test.ts` — each badge condition

### Environment Variables
```
NEXT_PUBLIC_SUPABASE_URL=       # Supabase project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=  # Supabase anon key
NEXT_PUBLIC_PREVIEW=true        # dev-only bypass (remove before merge)
```

### Dev Bypass (remove before merge to master)
`middleware.ts` has a preview bypass block:
```typescript
if (process.env.NEXT_PUBLIC_PREVIEW === "true") {
  return NextResponse.next({ request });
}
```
This is in the working tree but NOT committed. Remove before merging.

### Deploy
1. Apply `supabase/schema.sql` to Supabase project
2. Create Vercel project pointing at `clutch/`
3. Set env vars in Vercel dashboard
4. Add `<origin>/auth/callback` to Supabase Auth → Redirect URLs
5. See `DEPLOY.md` for full steps

---

## Implementation Order

Execute as independent tasks (SDD pattern):

1. **Task 1** — Valorant CSS rebrand (globals.css + Premium theme block)
2. **Task 2** — `lib/tilt.ts` + tests (TDD)
3. **Task 3** — `lib/streak.ts` + `RoutineCompletion` type + `getRoutineCompletions()` + tests
4. **Task 4** — `lib/badges.ts` + tests
5. **Task 5** — `app/(app)/stats/page.tsx` (RR chart + agent/map + badges + existing insights)
6. **Task 6** — StreakCard + TiltBanner wired into `warmup/page.tsx`
7. **Task 7** — Bottom nav update (Insights → Stats)
8. **Task 8** — Final review + preview test
