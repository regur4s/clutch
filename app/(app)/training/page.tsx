"use client";

import { useState } from "react";
import { WORKOUT_ROUTINES } from "@/lib/routines";
import { completeRoutine, upsertDailyLog } from "@/lib/db";

/** Returns today's date as YYYY-MM-DD in the browser's local timezone. */
function getLocalDate(): string {
  const d = new Date();
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function TrainingPage() {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [doneIds, setDoneIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  async function handleMarkDone(routineId: string) {
    setSavingId(routineId);
    setError(null);
    try {
      const today = getLocalDate();
      await completeRoutine(routineId);
      await upsertDailyLog({ date: today, workout_done: true });
      setDoneIds((prev) => [...prev, routineId]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-md space-y-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Training
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Keep your hands and body ready to play.
          </p>
        </header>

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        <ul className="space-y-3">
          {WORKOUT_ROUTINES.map((routine) => {
            const isExpanded = expandedId === routine.id;
            const isDone = doneIds.includes(routine.id);
            const isSaving = savingId === routine.id;

            return (
              <li
                key={routine.id}
                className="overflow-hidden rounded-lg border border-border bg-card"
              >
                {/* Routine header / toggle */}
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  onClick={() =>
                    setExpandedId(isExpanded ? null : routine.id)
                  }
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span
                    className={`text-sm font-semibold transition-colors ${
                      isDone
                        ? "text-muted-foreground line-through"
                        : "text-foreground"
                    }`}
                  >
                    {routine.name}
                  </span>
                  <span className="text-xs text-muted-foreground" aria-hidden="true">
                    {isExpanded ? "▲" : "▼"}
                  </span>
                </button>

                {/* Expanded: steps + mark done */}
                {isExpanded && (
                  <div className="space-y-4 border-t border-border px-4 py-4">
                    <ol className="list-decimal space-y-2 pl-5">
                      {routine.steps.map((step, i) => (
                        <li key={i} className="text-sm text-foreground">
                          {step}
                        </li>
                      ))}
                    </ol>

                    <button
                      type="button"
                      onClick={() => handleMarkDone(routine.id)}
                      disabled={isSaving || isDone}
                      className="flex w-full items-center justify-center rounded-md bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition-colors hover:bg-primary/90 focus:outline-none focus:ring-2 focus:ring-ring disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isSaving ? "Saving…" : isDone ? "Done ✓" : "Mark done"}
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </main>
  );
}
