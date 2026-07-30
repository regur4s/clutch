import { describe, it, expect } from "vitest";
import { computeBadges } from "./badges";
import type { Match, RoutineCompletion } from "./types";

function m(result: "win" | "loss" | "draw"): Match {
  return {
    id: String(Math.random()), played_at: new Date().toISOString(),
    game: "valorant", result,
    rr_delta: null, rank: null, tilt: null, kd: null, acs: null, agent: null, map: null,
  };
}

function comp(routine_id: string, daysAgo: number): RoutineCompletion {
  const d = new Date(); d.setDate(d.getDate() - daysAgo);
  return { id: String(Math.random()), routine_id, completed_at: d.toISOString() };
}

describe("computeBadges", () => {
  it("always returns exactly 5 badges", () => {
    expect(computeBadges([], []).length).toBe(5);
  });

  it("first_match: locked with 0 matches", () => {
    expect(computeBadges([], []).find(b => b.id === "first_match")!.unlocked).toBe(false);
  });

  it("first_match: unlocked with 1+ match", () => {
    expect(computeBadges([m("win")], []).find(b => b.id === "first_match")!.unlocked).toBe(true);
  });

  it("streak_7: unlocked after 7-day warmup streak", () => {
    const cs = Array.from({ length: 7 }, (_, i) => comp("warmup", i));
    expect(computeBadges([], cs).find(b => b.id === "streak_7")!.unlocked).toBe(true);
  });

  it("streak_7: locked after 6-day streak", () => {
    const cs = Array.from({ length: 6 }, (_, i) => comp("warmup", i));
    expect(computeBadges([], cs).find(b => b.id === "streak_7")!.unlocked).toBe(false);
  });

  it("matches_50: unlocked at 50 matches", () => {
    const matches = Array.from({ length: 50 }, () => m("win"));
    expect(computeBadges(matches, []).find(b => b.id === "matches_50")!.unlocked).toBe(true);
  });

  it("tilt_proof: unlocked when won after 3 previous losses", () => {
    // newest first: [win, loss, loss, loss]
    const matches = [m("win"), m("loss"), m("loss"), m("loss")];
    expect(computeBadges(matches, []).find(b => b.id === "tilt_proof")!.unlocked).toBe(true);
  });

  it("tilt_proof: not unlocked when no such pattern", () => {
    const matches = [m("win"), m("win"), m("loss"), m("loss")];
    expect(computeBadges(matches, []).find(b => b.id === "tilt_proof")!.unlocked).toBe(false);
  });

  it("comeback: unlocked when won 3 then lost 3 (newest first)", () => {
    const matches = [m("win"), m("win"), m("win"), m("loss"), m("loss"), m("loss")];
    expect(computeBadges(matches, []).find(b => b.id === "comeback")!.unlocked).toBe(true);
  });
});
