import type { RoutineCompletion } from "./types";

export interface Streaks {
  warmup: number;
  workout: number;
}

const WORKOUT_IDS = new Set(["forearm", "wrist-mobility", "neck-posture"]);

function localDateStr(iso: string): string {
  const d = new Date(iso);
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}

function countStreak(dates: Set<string>): number {
  let streak = 0;
  const today = new Date();
  for (let i = 0; i < 365; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    if (!dates.has(localDateStr(d.toISOString()))) break;
    streak++;
  }
  return streak;
}

export function calcStreaks(completions: RoutineCompletion[]): Streaks {
  const warmupDates = new Set<string>();
  const workoutDates = new Set<string>();
  for (const c of completions) {
    const date = localDateStr(c.completed_at);
    if (c.routine_id === "warmup") warmupDates.add(date);
    if (WORKOUT_IDS.has(c.routine_id)) workoutDates.add(date);
  }
  return { warmup: countStreak(warmupDates), workout: countStreak(workoutDates) };
}
