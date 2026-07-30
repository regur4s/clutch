import { describe, it, expect } from "vitest";
import { detectTilt } from "./tilt";
import type { Match } from "./types";

function m(result: "win" | "loss" | "draw", tilt: number | null = null): Match {
  return {
    id: String(Math.random()),
    played_at: new Date().toISOString(),
    game: "valorant",
    result,
    rr_delta: null,
    rank: null,
    tilt,
    kd: null,
    acs: null,
    agent: null,
    map: null,
  };
}

describe("detectTilt", () => {
  it("returns null for empty array", () => {
    expect(detectTilt([])).toBeNull();
  });

  it("returns null when last 3 are not all losses", () => {
    expect(detectTilt([m("win"), m("loss"), m("loss")])).toBeNull();
  });

  it("returns stop when last 3 are all losses", () => {
    const signal = detectTilt([m("loss"), m("loss"), m("loss"), m("win")]);
    expect(signal).toEqual({ reason: "3 losses in a row", severity: "stop" });
  });

  it("only checks the 3 most recent (index 0–2), not deeper losses", () => {
    // index 0 = win, so rule doesn't fire even though 1-3 are losses
    expect(detectTilt([m("win"), m("loss"), m("loss"), m("loss")])).toBeNull();
  });

  it("returns warn when avg tilt ≥ 4 across ≥3 matches with tilt data in last 5", () => {
    const matches = [m("win", 5), m("win", 4), m("win", 4), m("win", null), m("win", null)];
    const signal = detectTilt(matches);
    expect(signal).not.toBeNull();
    expect(signal!.severity).toBe("warn");
  });

  it("returns null when fewer than 3 of last 5 have tilt data", () => {
    const matches = [m("win", 5), m("win", 5), m("win", null), m("win", null), m("win", null)];
    expect(detectTilt(matches)).toBeNull();
  });

  it("returns null when avg tilt < 4", () => {
    expect(detectTilt([m("win", 3), m("win", 3), m("win", 3)])).toBeNull();
  });

  it("stop rule takes priority over warn", () => {
    const matches = [m("loss", 5), m("loss", 5), m("loss", 5)];
    expect(detectTilt(matches)!.severity).toBe("stop");
  });
});
