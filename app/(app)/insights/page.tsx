"use client";

import { useEffect, useState } from "react";
import { getMatches, getDailyLogs } from "@/lib/db";
import { buildInsights } from "@/lib/insights";
import type { Insight } from "@/lib/insights";

export default function InsightsPage() {
  const [insights, setInsights] = useState<Insight[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      setLoading(true);
      setError(null);
      try {
        const [matches, logs] = await Promise.all([getMatches(), getDailyLogs()]);
        if (!cancelled) {
          setInsights(buildInsights(matches, logs));
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Something went wrong.");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-md space-y-6">
        <header>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            Insights
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Your patterns, revealed by data.
          </p>
        </header>

        {loading && (
          <p className="text-sm text-muted-foreground" aria-live="polite">
            Loading…
          </p>
        )}

        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}

        {!loading && !error && insights.length === 0 && (
          <p className="text-sm text-muted-foreground">
            No data yet. Log some matches to see insights.
          </p>
        )}

        {!loading &&
          !error &&
          insights.map((insight) => (
            <section
              key={insight.title}
              className="space-y-3 rounded-lg border border-border bg-card p-4"
            >
              {/* Card header: title + sample size */}
              <div className="flex items-baseline justify-between gap-2">
                <h2 className="text-base font-semibold text-foreground">
                  {insight.title}
                </h2>
                <span className="shrink-0 text-xs text-muted-foreground">
                  ({insight.n} matches)
                </span>
              </div>

              {/* Low-data warning */}
              {insight.n < 5 && (
                <p className="text-xs italic text-muted-foreground">
                  Need more data — log 5+ matches for reliable insight.
                </p>
              )}

              {/* Groups */}
              {insight.groups.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  No data for this insight yet.
                </p>
              ) : (
                <ul className="space-y-3">
                  {insight.groups.map((group) => (
                    <li key={group.key} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-foreground">
                          {group.key}
                        </span>
                        <span className="text-muted-foreground">
                          {Math.round(group.winrate * 100)}%{" "}
                          <span className="text-xs">· {group.total} matches</span>
                        </span>
                      </div>
                      {/* Winrate bar */}
                      <div
                        className="h-2 w-full overflow-hidden rounded-full bg-muted"
                        aria-hidden="true"
                      >
                        <div
                          className="h-2 rounded-full bg-primary transition-all"
                          style={{ width: `${group.winrate * 100}%` }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
      </div>
    </main>
  );
}
