import { describe, it, expect } from "vitest";
import { sleepBucket, timeOfDayBucket, winrateBy, buildInsights } from "./insights";
import type { Match, DailyLog } from "./types";

const m = (over: Partial<Match>): Match => ({
  id: "x", played_at: "2026-06-27T10:00:00Z", game: "valorant",
  result: "win", rr_delta: null, rank: null, tilt: null,
  kd: null, acs: null, agent: null, map: null, ...over,
});

describe("sleepBucket", () => {
  it("buckets hours", () => {
    expect(sleepBucket(5)).toBe("<6h");
    expect(sleepBucket(6.5)).toBe("6-7h");
    expect(sleepBucket(8)).toBe("7h+");
    expect(sleepBucket(null)).toBe("unknown");
    expect(sleepBucket(6)).toBe("6-7h");
    expect(sleepBucket(7)).toBe("7h+");
  });
});

describe("timeOfDayBucket", () => {
  it("maps hour boundaries to correct buckets", () => {
    // Build ISO strings from local Date constructor so getHours() roundtrips correctly
    // regardless of the machine's timezone — avoids flakiness with hardcoded Z strings.
    expect(timeOfDayBucket(new Date(2026, 0, 1, 4, 0, 0).toISOString())).toBe("late");
    expect(timeOfDayBucket(new Date(2026, 0, 1, 5, 0, 0).toISOString())).toBe("morning");
    expect(timeOfDayBucket(new Date(2026, 0, 1, 12, 0, 0).toISOString())).toBe("afternoon");
    expect(timeOfDayBucket(new Date(2026, 0, 1, 17, 0, 0).toISOString())).toBe("evening");
    expect(timeOfDayBucket(new Date(2026, 0, 1, 22, 0, 0).toISOString())).toBe("evening");
    expect(timeOfDayBucket(new Date(2026, 0, 1, 23, 0, 0).toISOString())).toBe("late");
  });
});

describe("winrateBy", () => {
  it("computes winrate per key, draws in total only", () => {
    const ms = [
      m({ result: "win" }), m({ result: "loss" }), m({ result: "draw" }),
    ];
    const [g] = winrateBy(ms, () => "all");
    expect(g.total).toBe(3);
    expect(g.wins).toBe(1);
    expect(g.winrate).toBeCloseTo(1 / 3);
  });
});

describe("buildInsights", () => {
  it("sleep insight has two groups and n === 4 for 4 matches across two buckets", () => {
    // Use midday UTC so local date is stable across timezones (UTC-11 to UTC+12)
    const matches: Match[] = [
      m({ played_at: "2026-06-25T12:00:00Z", result: "win" }),
      m({ played_at: "2026-06-25T13:00:00Z", result: "loss" }),
      m({ played_at: "2026-06-26T12:00:00Z", result: "win" }),
      m({ played_at: "2026-06-26T13:00:00Z", result: "win" }),
    ];

    const logs: DailyLog[] = [
      { id: "1", date: "2026-06-25", sleep_hours: 5, energy: null, did_warmup: false, workout_done: false },
      { id: "2", date: "2026-06-26", sleep_hours: 8, energy: null, did_warmup: true,  workout_done: false },
    ];

    const insights = buildInsights(matches, logs);
    const sleepInsight = insights.find(i => i.title === "Winrate by sleep")!;

    expect(sleepInsight.n).toBe(4);
    expect(sleepInsight.groups).toHaveLength(2);

    // Keys should be "<6h" and "7h+" — sorted alphabetically
    const keys = sleepInsight.groups.map(g => g.key);
    expect(keys).toContain("<6h");
    expect(keys).toContain("7h+");

    // Per-group winrates: "<6h" has 1 win + 1 loss → 0.5; "7h+" has 2 wins → 1.0
    const g6h = sleepInsight.groups.find(g => g.key === "<6h")!;
    expect(g6h.winrate).toBeCloseTo(0.5);

    const g7h = sleepInsight.groups.find(g => g.key === "7h+")!;
    expect(g7h.winrate).toBeCloseTo(1.0);
  });
});
