import { describe, it, expect } from "vitest";
import { calcStreaks } from "./streak";
import type { RoutineCompletion } from "./types";

function comp(routine_id: string, daysAgo: number): RoutineCompletion {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return { id: String(Math.random()), routine_id, completed_at: d.toISOString() };
}

describe("calcStreaks", () => {
  it("returns 0 for empty input", () => {
    expect(calcStreaks([])).toEqual({ warmup: 0, workout: 0 });
  });

  it("counts consecutive warmup days from today", () => {
    const cs = [comp("warmup", 0), comp("warmup", 1), comp("warmup", 2)];
    expect(calcStreaks(cs).warmup).toBe(3);
  });

  it("breaks streak on a gap", () => {
    const cs = [comp("warmup", 0), comp("warmup", 1), comp("warmup", 3)];
    expect(calcStreaks(cs).warmup).toBe(2);
  });

  it("streak is 0 if today is missing", () => {
    const cs = [comp("warmup", 1), comp("warmup", 2)];
    expect(calcStreaks(cs).warmup).toBe(0);
  });

  it("counts any workout routine id", () => {
    const cs = [comp("forearm", 0), comp("wrist-mobility", 1), comp("neck-posture", 2)];
    expect(calcStreaks(cs).workout).toBe(3);
  });

  it("warmup does not count toward workout", () => {
    expect(calcStreaks([comp("warmup", 0)]).workout).toBe(0);
  });

  it("multiple completions on same day count as one streak day", () => {
    const cs = [comp("warmup", 0), comp("warmup", 0), comp("warmup", 1)];
    expect(calcStreaks(cs).warmup).toBe(2);
  });
});
