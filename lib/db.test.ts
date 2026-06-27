import { describe, it, expect } from "vitest";
import { toMatch } from "./db";

describe("toMatch", () => {
  it("maps a row and narrows result", () => {
    const m = toMatch({
      id: "1", played_at: "2026-06-27T10:00:00Z", game: "valorant",
      result: "win", rr_delta: 20, rank: "Gold 2", tilt: 2,
      kd: null, acs: null, agent: null, map: null,
    });
    expect(m.result).toBe("win");
    expect(m.rr_delta).toBe(20);
    expect(m.kd).toBeNull();
  });

  it("throws on an invalid result", () => {
    expect(() => toMatch({ result: "lose" })).toThrow();
  });
});
