"use client";

import { useEffect, useState } from "react";
import type { DailyLog } from "@/lib/types";
import { WARMUP_ROUTINE } from "@/lib/routines";
import { completeRoutine, upsertDailyLog, getMatches, getRoutineCompletions } from "@/lib/db";
import { detectTilt } from "@/lib/tilt";
import type { TiltSignal } from "@/lib/tilt";
import { calcStreaks } from "@/lib/streak";

/** Returns today's date as YYYY-MM-DD in the browser's local timezone. */
function getLocalDate(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function WarmupPage() {
  // ── Warmup checklist ─────────────────────────────────────────────
  const [checked, setChecked] = useState<boolean[]>(() =>
    WARMUP_ROUTINE.steps.map(() => false)
  );
  const [warmupSaving, setWarmupSaving] = useState(false);
  const [warmupSaved, setWarmupSaved] = useState(false);
  const [warmupError, setWarmupError] = useState<string | null>(null);

  // ── Daily check-in ───────────────────────────────────────────────
  const [sleepHours, setSleepHours] = useState("");
  const [energy, setEnergy] = useState<number | null>(null);
  const [checkinSaving, setCheckinSaving] = useState(false);
  const [checkinSaved, setCheckinSaved] = useState(false);
  const [checkinError, setCheckinError] = useState<string | null>(null);

  // ── Streak + tilt ─────────────────────────────────────────────────
  const [tilt, setTilt] = useState<TiltSignal | null>(null);
  const [warmupStreak, setWarmupStreak] = useState(0);
  const [tiltDismissed, setTiltDismissed] = useState(false);

  useEffect(() => {
    const dismissed = Number(localStorage.getItem("tilt_dismissed") ?? "0");
    if (Date.now() - dismissed < 7_200_000) {
      setTiltDismissed(true);
      return;
    }
    let cancelled = false;
    async function load() {
      try {
        const [matches, completions] = await Promise.all([getMatches(), getRoutineCompletions()]);
        if (cancelled) return;
        setTilt(detectTilt(matches));
        setWarmupStreak(calcStreaks(completions).warmup);
      } catch {
        // non-critical — warmup page still works without these
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  function toggleStep(index: number) {
    setChecked((prev) => prev.map((v, i) => (i === index ? !v : v)));
  }

  async function handleDoneWarmup() {
    setWarmupSaving(true);
    setWarmupError(null);
    setWarmupSaved(false);
    try {
      const today = getLocalDate();
      await completeRoutine("warmup");
      await upsertDailyLog({ date: today, did_warmup: true });
      setWarmupSaved(true);
    } catch (err) {
      setWarmupError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setWarmupSaving(false);
    }
  }

  async function handleSaveCheckin() {
    setCheckinSaving(true);
    setCheckinError(null);
    setCheckinSaved(false);
    try {
      const today = getLocalDate();
      const update: Partial<DailyLog> & { date: string } = { date: today };
      if (sleepHours !== "") {
        update.sleep_hours = Number(sleepHours);
      }
      if (energy !== null) {
        update.energy = energy;
      }
      await upsertDailyLog(update);
      setCheckinSaved(true);
    } catch (err) {
      setCheckinError(
        err instanceof Error ? err.message : "Something went wrong."
      );
    } finally {
      setCheckinSaving(false);
    }
  }

  const checkinHasData = sleepHours !== "" || energy !== null;

  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-md space-y-10">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Before You Queue
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Set yourself up to play your best.
          </p>
        </header>

        {/* ── Warmup streak ───────────────────────────────────────── */}
        {warmupStreak > 0 && (
          <div className="flex items-center justify-between bg-card border border-border rounded px-4 py-3">
            <div>
              <div className="text-[9px] font-[700] tracking-[.14em] uppercase text-muted-foreground mb-0.5">
                Warmup Streak
              </div>
              <div className="text-2xl font-[900] text-orange-400 leading-none tabular-nums">
                {warmupStreak}
              </div>
              <div className="text-[10px] font-[600] uppercase tracking-[.08em] text-orange-400/60 mt-0.5">
                days in a row
              </div>
            </div>
            <span className="text-3xl" aria-hidden="true">
              {warmupStreak >= 3 ? "🔥" : "✨"}
            </span>
          </div>
        )}

        {/* ── Tilt banner ─────────────────────────────────────────── */}
        {tilt && !tiltDismissed && (
          <div
            className="rounded border border-primary/35 bg-primary/6 px-4 py-3 relative overflow-hidden"
            role="alert"
          >
            <div className="absolute top-0 left-0 right-0 h-[2px] bg-gradient-to-r from-primary to-orange-400" />
            <div className="text-[10px] font-[800] tracking-[.16em] uppercase text-primary mb-1.5">
              ⚠ Tilt Detected
            </div>
            <p className="text-sm text-foreground/80 mb-3 leading-relaxed">
              {tilt.reason}.{" "}
              {tilt.severity === "stop"
                ? "Take a break — your winrate drops sharply here."
                : "Your tilt is high. Consider stopping soon."}
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem("tilt_dismissed", String(Date.now()));
                  setTiltDismissed(true);
                }}
                className="flex-1 rounded bg-primary py-2 text-[10px] font-[700] tracking-[.1em] uppercase text-primary-foreground"
              >
                Stop Session
              </button>
              <button
                type="button"
                onClick={() => {
                  localStorage.setItem("tilt_dismissed", String(Date.now()));
                  setTiltDismissed(true);
                }}
                className="flex-1 rounded border border-border bg-card py-2 text-[10px] font-[700] tracking-[.1em] uppercase text-muted-foreground"
              >
                Keep Playing
              </button>
            </div>
          </div>
        )}

        {/* ── Warmup checklist ────────────────────────────────────── */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-foreground">
            {WARMUP_ROUTINE.name}
          </h2>

          <ul className="space-y-3">
            {WARMUP_ROUTINE.steps.map((step, i) => (
              <li key={i}>
                <button
                  type="button"
                  onClick={() => toggleStep(i)}
                  className="flex w-full items-start gap-3 rounded-lg border border-border bg-card p-3 text-left transition-transform active:scale-95"
                >
                  {/* Custom checkbox */}
                  <span
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border-2 transition-colors ${
                      checked[i]
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border bg-transparent text-transparent"
                    }`}
                    aria-hidden="true"
                  >
                    <svg
                      viewBox="0 0 12 10"
                      fill="none"
                      className="h-3 w-3"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <polyline points="1,5 4,8 11,1" />
                    </svg>
                  </span>

                  <span
                    className={`text-sm ${
                      checked[i]
                        ? "text-muted-foreground line-through"
                        : "text-foreground"
                    }`}
                  >
                    {step}
                  </span>
                </button>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={handleDoneWarmup}
            disabled={warmupSaving || warmupSaved}
            className="flex w-full items-center justify-center rounded-md bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            {warmupSaving
              ? "Saving…"
              : warmupSaved
              ? "Warmup logged!"
              : "Done warming up"}
          </button>

          {warmupError && (
            <p className="text-sm text-destructive" role="alert">
              {warmupError}
            </p>
          )}
        </section>

        {/* ── Daily check-in ──────────────────────────────────────── */}
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-foreground">
            Daily Check-in
          </h2>

          {/* Sleep hours */}
          <div className="space-y-1">
            <label
              htmlFor="sleep-hours"
              className="block text-sm font-medium text-foreground"
            >
              Sleep hours
            </label>
            <input
              id="sleep-hours"
              type="number"
              min="0"
              max="24"
              step="0.5"
              value={sleepHours}
              onChange={(e) => {
                setCheckinSaved(false);
                setSleepHours(e.target.value);
              }}
              placeholder="e.g. 7.5"
              className="block w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            />
          </div>

          {/* Energy 1–5 */}
          <div className="space-y-2">
            <p className="text-sm font-medium text-foreground">Energy level</p>
            <div className="flex gap-2">
              {([1, 2, 3, 4, 5] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  aria-label={`Energy ${level}`}
                  aria-pressed={energy === level}
                  onClick={() => {
                    setCheckinSaved(false);
                    setEnergy(energy === level ? null : level);
                  }}
                  className={`flex h-11 flex-1 items-center justify-center rounded-md text-sm font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring ${
                    energy === level
                      ? "bg-primary text-primary-foreground"
                      : "border border-border bg-card text-foreground hover:bg-accent"
                  }`}
                >
                  {level}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={handleSaveCheckin}
            disabled={checkinSaving || !checkinHasData}
            className="flex w-full items-center justify-center rounded-md bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
          >
            {checkinSaving
              ? "Saving…"
              : checkinSaved
              ? "Check-in saved!"
              : "Save check-in"}
          </button>

          {checkinError && (
            <p className="text-sm text-destructive" role="alert">
              {checkinError}
            </p>
          )}
        </section>
      </div>
    </main>
  );
}
