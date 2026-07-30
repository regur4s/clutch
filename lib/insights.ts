import type { Match, DailyLog } from "@/lib/types";

// ── Bucket helpers ────────────────────────────────────────────────────────────

export function sleepBucket(hours: number | null): "<6h" | "6-7h" | "7h+" | "unknown" {
  if (hours === null) return "unknown";
  if (hours < 6) return "<6h";
  if (hours < 7) return "6-7h";
  return "7h+";
}

// ponytail: uses JS runtime local timezone — correct when run in the browser (Insights page is a client
// component); if moved server-side, pass an explicit tz offset instead.
export function timeOfDayBucket(
  iso: string
): "morning" | "afternoon" | "evening" | "late" {
  const h = new Date(iso).getHours(); // local hours
  if (h >= 23 || h < 5) return "late";
  if (h < 12) return "morning";
  if (h < 17) return "afternoon";
  return "evening";
}

// ── Group / winrateBy ─────────────────────────────────────────────────────────

export interface Group {
  key: string;
  wins: number;
  total: number;
  winrate: number;
}

export function winrateBy(
  matches: Match[],
  keyFn: (m: Match) => string
): Group[] {
  const map = new Map<string, { wins: number; total: number }>();

  for (const match of matches) {
    const key = keyFn(match);
    const bucket = map.get(key) ?? { wins: 0, total: 0 };
    bucket.total += 1;
    if (match.result === "win") bucket.wins += 1;
    map.set(key, bucket);
  }

  return Array.from(map.entries())
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, { wins, total }]) => ({
      key,
      wins,
      total,
      winrate: total === 0 ? 0 : wins / total,
    }));
}

// ── Insight / buildInsights ───────────────────────────────────────────────────

export interface Insight {
  title: string;
  groups: Group[];
  n: number;
}

// ponytail: uses JS runtime local timezone — correct in browser; pass explicit tz offset if moved server-side.
/** Convert an ISO timestamp to the local YYYY-MM-DD date string. */
function localDateStr(iso: string): string {
  const d = new Date(iso);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;

export function buildInsights(matches: Match[], logs: DailyLog[]): Insight[] {
  // Index logs by date for O(1) join
  const logByDate = new Map<string, DailyLog>();
  for (const log of logs) logByDate.set(log.date, log);

  // ── Sleep insight (need log + non-null sleep_hours) ─────────────────────────
  const sleepMatches = matches.filter((m) => {
    const log = logByDate.get(localDateStr(m.played_at));
    return log !== undefined && log.sleep_hours !== null;
  });
  const sleepInsight: Insight = {
    title: "Winrate by sleep",
    groups: winrateBy(sleepMatches, (m) =>
      sleepBucket(logByDate.get(localDateStr(m.played_at))!.sleep_hours)
    ),
    n: sleepMatches.length,
  };

  // ── Warmup insight (need a log; did_warmup is always boolean) ───────────────
  const warmupMatches = matches.filter((m) =>
    logByDate.has(localDateStr(m.played_at))
  );
  const warmupInsight: Insight = {
    title: "Winrate by warmup",
    groups: winrateBy(warmupMatches, (m) =>
      logByDate.get(localDateStr(m.played_at))!.did_warmup ? "Yes" : "No"
    ),
    n: warmupMatches.length,
  };

  // ── Time-of-day insight (played_at always present) ──────────────────────────
  const todInsight: Insight = {
    title: "Winrate by time of day",
    groups: winrateBy(matches, (m) => timeOfDayBucket(m.played_at)),
    n: matches.length,
  };

  // ── Day-of-week insight (played_at always present) ──────────────────────────
  const dowInsight: Insight = {
    title: "Winrate by day of week",
    groups: winrateBy(matches, (m) => DAY_NAMES[new Date(m.played_at).getDay()]),
    n: matches.length,
  };

  return [sleepInsight, warmupInsight, todInsight, dowInsight];
}
