import type { Match } from "./types";

export interface TiltSignal {
  reason: string;
  severity: "warn" | "stop";
}

export function detectTilt(matches: Match[]): TiltSignal | null {
  if (matches.length === 0) return null;

  // Rule 1: last 3 all losses (stop)
  const last3 = matches.slice(0, 3);
  if (last3.length === 3 && last3.every((m) => m.result === "loss")) {
    return { reason: "3 losses in a row", severity: "stop" };
  }

  // Rule 2: avg tilt ≥ 4 in last 5 with tilt data (warn)
  const last5WithTilt = matches.slice(0, 5).filter((m) => m.tilt !== null);
  if (last5WithTilt.length >= 3) {
    const avg = last5WithTilt.reduce((s, m) => s + m.tilt!, 0) / last5WithTilt.length;
    if (avg >= 4) return { reason: "High tilt streak", severity: "warn" };
  }

  return null;
}
