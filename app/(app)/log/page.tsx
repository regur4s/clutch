"use client";

import { useState } from "react";
import { insertMatch } from "@/lib/db";
import type { Result } from "@/lib/types";

const RESULTS: { label: string; value: Result; activeClass: string }[] = [
  {
    label: "Win",
    value: "win",
    activeClass: "bg-green-600 text-white border-green-600",
  },
  {
    label: "Loss",
    value: "loss",
    activeClass: "bg-red-600 text-white border-red-600",
  },
  {
    label: "Draw",
    value: "draw",
    activeClass: "bg-yellow-500 text-white border-yellow-500",
  },
];

function toNumber(val: string): number | null {
  if (val === "") return null;
  const n = Number(val);
  return isNaN(n) ? null : n;
}

export default function LogPage() {
  // Core fields
  const [result, setResult] = useState<Result | null>(null);
  const [rrDelta, setRrDelta] = useState("");
  const [rank, setRank] = useState("");
  const [tilt, setTilt] = useState<number | null>(null);

  // Optional fields
  const [showMore, setShowMore] = useState(false);
  const [kd, setKd] = useState("");
  const [acs, setAcs] = useState("");
  const [agent, setAgent] = useState("");
  const [map, setMap] = useState("");

  // Submit state
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetForm() {
    setResult(null);
    setRrDelta("");
    setRank("");
    setTilt(null);
    setKd("");
    setAcs("");
    setAgent("");
    setMap("");
    setShowMore(false);
  }

  async function handleSubmit() {
    if (!result) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      await insertMatch({
        result,
        rr_delta: toNumber(rrDelta),
        rank: rank.trim() !== "" ? rank.trim() : null,
        tilt,
        kd: toNumber(kd),
        acs: toNumber(acs),
        agent: agent.trim() !== "" ? agent.trim() : null,
        map: map.trim() !== "" ? map.trim() : null,
      });
      resetForm();
      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  const canSubmit = result !== null && !saving;

  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-md space-y-8">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Log Match
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Quick capture right after the game.
          </p>
        </header>

        {/* ── Result ──────────────────────────────────────────────── */}
        <section className="space-y-3">
          <p className="text-sm font-medium text-foreground">Result</p>
          <div className="grid grid-cols-3 gap-3">
            {RESULTS.map(({ label, value, activeClass }) => (
              <button
                key={value}
                type="button"
                aria-label={label}
                aria-pressed={result === value}
                onClick={() => {
                  setSaved(false);
                  setResult(result === value ? null : value);
                }}
                className={`flex h-14 items-center justify-center rounded-lg border text-base font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-ring active:scale-95 ${
                  result === value
                    ? activeClass
                    : "border-border bg-card text-foreground hover:bg-accent"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* ── RR delta ────────────────────────────────────────────── */}
        <div className="space-y-1">
          <label
            htmlFor="rr-delta"
            className="block text-sm font-medium text-foreground"
          >
            RR change
          </label>
          <input
            id="rr-delta"
            type="number"
            value={rrDelta}
            onChange={(e) => {
              setSaved(false);
              setRrDelta(e.target.value);
            }}
            placeholder="e.g. 20 or −15"
            className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        {/* ── Current rank ─────────────────────────────────────────── */}
        <div className="space-y-1">
          <label
            htmlFor="rank"
            className="block text-sm font-medium text-foreground"
          >
            Current rank
          </label>
          <input
            id="rank"
            type="text"
            value={rank}
            onChange={(e) => {
              setSaved(false);
              setRank(e.target.value);
            }}
            placeholder="e.g. Gold 2"
            className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        {/* ── Tilt 1–5 ─────────────────────────────────────────────── */}
        <section className="space-y-2">
          <p className="text-sm font-medium text-foreground">Tilt level</p>
          <div className="flex gap-2">
            {([1, 2, 3, 4, 5] as const).map((level) => (
              <button
                key={level}
                type="button"
                aria-label={`Tilt ${level}`}
                aria-pressed={tilt === level}
                onClick={() => {
                  setSaved(false);
                  setTilt(tilt === level ? null : level);
                }}
                className={`flex h-11 flex-1 items-center justify-center rounded-md text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring ${
                  tilt === level
                    ? "bg-primary text-primary-foreground"
                    : "border border-border bg-card text-foreground hover:bg-accent"
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </section>

        {/* ── More (optional) ──────────────────────────────────────── */}
        <section className="space-y-4">
          <button
            type="button"
            onClick={() => setShowMore((v) => !v)}
            className="text-sm font-medium text-muted-foreground transition-colors hover:text-foreground focus:outline-none"
          >
            {showMore ? "− Less" : "+ More (K/D · ACS · agent · map)"}
          </button>

          {showMore && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label
                    htmlFor="kd"
                    className="block text-sm font-medium text-foreground"
                  >
                    K/D
                  </label>
                  <input
                    id="kd"
                    type="number"
                    min="0"
                    step="0.01"
                    value={kd}
                    onChange={(e) => setKd(e.target.value)}
                    placeholder="e.g. 1.2"
                    className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="acs"
                    className="block text-sm font-medium text-foreground"
                  >
                    ACS
                  </label>
                  <input
                    id="acs"
                    type="number"
                    min="0"
                    value={acs}
                    onChange={(e) => setAcs(e.target.value)}
                    placeholder="e.g. 230"
                    className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label
                    htmlFor="agent"
                    className="block text-sm font-medium text-foreground"
                  >
                    Agent
                  </label>
                  <input
                    id="agent"
                    type="text"
                    value={agent}
                    onChange={(e) => setAgent(e.target.value)}
                    placeholder="e.g. Jett"
                    className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div className="space-y-1">
                  <label
                    htmlFor="map"
                    className="block text-sm font-medium text-foreground"
                  >
                    Map
                  </label>
                  <input
                    id="map"
                    type="text"
                    value={map}
                    onChange={(e) => setMap(e.target.value)}
                    placeholder="e.g. Ascent"
                    className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </div>
            </div>
          )}
        </section>

        {/* ── Submit ───────────────────────────────────────────────── */}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={!canSubmit}
          className="flex w-full items-center justify-center rounded-md bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
        >
          {saving ? "Saving…" : saved ? "logged ✓" : "Log match"}
        </button>

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
