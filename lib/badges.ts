import type { Match, RoutineCompletion } from "./types";
import { calcStreaks } from "./streak";

export interface Badge {
  id: string;
  name: string;
  description: string;
  unlocked: boolean;
}

function hasTiltProof(matches: Match[]): boolean {
  // newest-first: look for a win at index i where i+1..i+3 are all losses
  for (let i = 0; i < matches.length - 3; i++) {
    const prev3 = matches.slice(i + 1, i + 4);
    if (
      matches[i].result === "win" &&
      prev3.length === 3 &&
      prev3.every((m) => m.result === "loss")
    ) return true;
  }
  return false;
}

function hasComeback(matches: Match[]): boolean {
  // newest-first: look for [win,win,win] followed by [loss,loss,loss]
  for (let i = 0; i < matches.length - 5; i++) {
    const wins   = matches.slice(i, i + 3);
    const losses = matches.slice(i + 3, i + 6);
    if (
      wins.every((m) => m.result === "win") &&
      losses.every((m) => m.result === "loss")
    ) return true;
  }
  return false;
}

export function computeBadges(matches: Match[], completions: RoutineCompletion[]): Badge[] {
  const { warmup } = calcStreaks(completions);
  return [
    {
      id: "first_match",
      name: "First Blood",
      description: "Log your first match",
      unlocked: matches.length >= 1,
    },
    {
      id: "streak_7",
      name: "On Fire",
      description: "7-day warmup streak",
      unlocked: warmup >= 7,
    },
    {
      id: "matches_50",
      name: "Grinder",
      description: "Log 50 matches",
      unlocked: matches.length >= 50,
    },
    {
      id: "tilt_proof",
      name: "Tilt Proof",
      description: "Won after 3 losses in a row",
      unlocked: hasTiltProof(matches),
    },
    {
      id: "comeback",
      name: "Comeback",
      description: "Won 3 in a row after losing 3 in a row",
      unlocked: hasComeback(matches),
    },
  ];
}
