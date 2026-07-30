"use client";

import { useEffect, useRef, useState } from "react";
import { getMatches, getDailyLogs, getRoutineCompletions } from "@/lib/db";
import { buildInsights, winrateBy } from "@/lib/insights";
import { detectTilt } from "@/lib/tilt";
import { computeBadges } from "@/lib/badges";
import type { Match, DailyLog, RoutineCompletion } from "@/lib/types";
import type { Badge } from "@/lib/badges";

// ── RR Chart ────────────────────────────────────────────────────────────────

function drawRRChart(
  canvas: HTMLCanvasElement,
  matches: Match[] // newest-first
): void {
  const dpr = window.devicePixelRatio || 1;
  const rect = canvas.getBoundingClientRect();
  const W = rect.width;
  const H = 130;
  canvas.width = W * dpr;
  canvas.height = H * dpr;
  canvas.style.width = W + "px";
  canvas.style.height = H + "px";

  const ctx = canvas.getContext("2d")!;
  ctx.scale(dpr, dpr);

  // Build chronological cumulative RR (skip null rr_delta)
  const withRR = [...matches].reverse().filter((m) => m.rr_delta !== null);
  if (withRR.length < 2) {
    ctx.fillStyle = "rgba(255,255,255,.1)";
    ctx.font = "12px system-ui";
    ctx.textAlign = "center";
    ctx.fillText("Log more matches to see chart", W / 2, H / 2);
    return;
  }

  let cum = 0;
  const points = withRR.slice(-20).map((m) => {
    cum += m.rr_delta!;
    return { rr: cum, result: m.result };
  });

  const PAD = { top: 10, right: 12, bottom: 24, left: 12 };
  const cW = W - PAD.left - PAD.right;
  const cH = H - PAD.top - PAD.bottom;
  const rrValues = points.map((p) => p.rr);
  const minRR = Math.min(...rrValues);
  const maxRR = Math.max(...rrValues);
  const range = maxRR - minRR || 1;

  function px(i: number) { return PAD.left + (i / (points.length - 1)) * cW; }
  function py(rr: number) { return PAD.top + cH - ((rr - minRR) / range) * cH; }

  // Grid lines
  ctx.strokeStyle = "rgba(255,255,255,.04)";
  ctx.lineWidth = 1;
  for (let g = 0; g <= 3; g++) {
    const gy = PAD.top + (g / 3) * cH;
    ctx.beginPath();
    ctx.moveTo(PAD.left, gy);
    ctx.lineTo(PAD.left + cW, gy);
    ctx.stroke();
  }

  // Zero line (if in range)
  if (minRR < 0 && maxRR > 0) {
    const zy = py(0);
    ctx.strokeStyle = "rgba(255,70,85,.25)";
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.moveTo(PAD.left, zy);
    ctx.lineTo(PAD.left + cW, zy);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Area fill
  const grad = ctx.createLinearGradient(0, PAD.top, 0, PAD.top + cH);
  grad.addColorStop(0, "rgba(255,70,85,.2)");
  grad.addColorStop(1, "rgba(255,70,85,.0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(px(0), py(points[0].rr));
  for (let i = 1; i < points.length; i++) {
    const cx = px(i - 0.5);
    ctx.bezierCurveTo(cx, py(points[i - 1].rr), cx, py(points[i].rr), px(i), py(points[i].rr));
  }
  ctx.lineTo(px(points.length - 1), PAD.top + cH);
  ctx.lineTo(px(0), PAD.top + cH);
  ctx.closePath();
  ctx.fill();

  // Main line
  ctx.strokeStyle = "#FF4655";
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(px(0), py(points[0].rr));
  for (let i = 1; i < points.length; i++) {
    const cx = px(i - 0.5);
    ctx.bezierCurveTo(cx, py(points[i - 1].rr), cx, py(points[i].rr), px(i), py(points[i].rr));
  }
  ctx.stroke();

  // Win/loss dots
  for (let i = 0; i < points.length; i++) {
    ctx.beginPath();
    ctx.arc(px(i), py(points[i].rr), 3, 0, Math.PI * 2);
    ctx.fillStyle = points[i].result === "win" ? "#4CAF80" : "#FF4655";
    ctx.fill();
  }

  // Endpoint glow
  const last = points.length - 1;
  ctx.beginPath();
  ctx.arc(px(last), py(points[last].rr), 5, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,70,85,.25)";
  ctx.fill();
  ctx.beginPath();
  ctx.arc(px(last), py(points[last].rr), 3, 0, Math.PI * 2);
  ctx.fillStyle = "#FF4655";
  ctx.fill();

  // Axis labels
  ctx.fillStyle = "rgba(255,255,255,.18)";
  ctx.font = "9px system-ui";
  ctx.textAlign = "left";
  ctx.fillText(`${points[0].rr > 0 ? "+" : ""}${points[0].rr} RR`, PAD.left, H - 4);
  ctx.textAlign = "right";
  ctx.fillText(`now: ${points[last].rr > 0 ? "+" : ""}${points[last].rr}`, PAD.left + cW, H - 4);
}

// ── Helpers ──────────────────────────────────────────────────────────────────

function formatRelativeTime(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const h = Math.floor(diff / 3_600_000);
  if (h < 1) return "just now";
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  return d === 1 ? "yesterday" : `${d}d ago`;
}

// ── Sub-components ───────────────────────────────────────────────────────────

function Eyebrow({ label }: { label: string }) {
  return (
    <div className="flex items-center gap-2 mb-3">
      <span className="text-[10px] font-[800] tracking-[.18em] uppercase text-primary">{label}</span>
      <span className="flex-1 h-px bg-primary/20" />
    </div>
  );
}

function StatCard({ label, value, sub, positive }: { label: string; value: string; sub?: string; positive?: boolean }) {
  return (
    <div className="bg-card border border-border rounded p-2.5">
      <div className="text-[8px] font-[700] tracking-[.12em] uppercase text-muted-foreground mb-1">{label}</div>
      <div className={`text-lg font-[900] leading-none tabular-nums ${positive === true ? "text-green-400" : positive === false ? "text-primary" : "text-foreground"}`}>
        {value}
      </div>
      {sub && <div className="text-[9px] text-muted-foreground mt-0.5">{sub}</div>}
    </div>
  );
}

function HBar({ label, winrate }: { label: string; winrate: number; n: number }) {
  const pct = Math.round(winrate * 100);
  const color = pct >= 60 ? "#FF4655" : pct >= 40 ? "#8A9BB0" : "rgba(255,70,85,.4)";
  return (
    <div className="grid items-center gap-2.5 py-1" style={{ gridTemplateColumns: "90px 1fr 36px" }}>
      <span className="text-[12px] font-[600] text-muted-foreground truncate">{label}</span>
      <div className="h-[3px] bg-border rounded-full overflow-hidden">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
      <span className="text-[11px] font-[700] tabular-nums text-foreground text-right">{pct}%</span>
    </div>
  );
}

function BadgeGrid({ badges }: { badges: Badge[] }) {
  const ICONS: Record<string, string> = {
    first_match: "⚡",
    streak_7: "🔥",
    matches_50: "💪",
    tilt_proof: "🧊",
    comeback: "⚔️",
  };
  return (
    <div className="grid grid-cols-3 gap-2">
      {badges.map((b) => (
        <div
          key={b.id}
          className="bg-card border border-border rounded p-2.5 flex flex-col items-center gap-1"
          style={{ opacity: b.unlocked ? 1 : 0.3 }}
          title={b.description}
        >
          <span className="text-xl">{b.unlocked ? ICONS[b.id] : "🔒"}</span>
          <span className="text-[9px] font-[700] tracking-[.06em] uppercase text-center text-muted-foreground leading-tight">
            {b.unlocked ? b.name : "???"}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function StatsPage() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const [matches, setMatches] = useState<Match[]>([]);
  const [logs, setLogs] = useState<DailyLog[]>([]);
  const [completions, setCompletions] = useState<RoutineCompletion[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [tiltDismissed, setTiltDismissed] = useState(false);

  useEffect(() => {
    const dismissed = Number(localStorage.getItem("tilt_dismissed") ?? "0");
    if (Date.now() - dismissed < 7_200_000) setTiltDismissed(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const [m, l, c] = await Promise.all([getMatches(), getDailyLogs(), getRoutineCompletions()]);
        if (cancelled) return;
        setMatches(m);
        setLogs(l);
        setCompletions(c);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : "Something went wrong.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => { cancelled = true; };
  }, []);

  // Draw chart after data loads
  useEffect(() => {
    if (!canvasRef.current || matches.length === 0) return;
    drawRRChart(canvasRef.current, matches);
  }, [matches]);

  // Derived data
  const withRR = matches.filter((m) => m.rr_delta !== null);
  const netRR = withRR.reduce((s, m) => s + m.rr_delta!, 0);
  const wins = matches.filter((m) => m.result === "win").length;
  const losses = matches.filter((m) => m.result === "loss").length;
  const winrate = matches.length > 0 ? wins / matches.length : 0;
  const winRRs = matches.filter((m) => m.result === "win" && m.rr_delta !== null);
  const avgWinRR = winRRs.length > 0 ? Math.round(winRRs.reduce((s, m) => s + m.rr_delta!, 0) / winRRs.length) : 0;

  // Agent/map stats (min 2 matches to show)
  const agentGroups = winrateBy(
    matches.filter((m) => m.agent !== null),
    (m) => m.agent!
  )
    .filter((g) => g.total >= 2)
    .sort((a, b) => b.winrate - a.winrate)
    .slice(0, 6);

  const mapGroups = winrateBy(
    matches.filter((m) => m.map !== null),
    (m) => m.map!
  )
    .filter((g) => g.total >= 2)
    .sort((a, b) => b.winrate - a.winrate);

  const tilt = matches.length > 0 ? detectTilt(matches) : null;
  const badges = computeBadges(matches, completions);
  const insights = buildInsights(matches, logs);

  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-md space-y-6">
        <header>
          <h1 className="text-2xl font-[900] uppercase tracking-[-0.01em] text-foreground">
            Rank Journey
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">Your performance, revealed by data.</p>
        </header>

        {loading && <p className="text-sm text-muted-foreground" aria-live="polite">Loading…</p>}
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}

        {!loading && !error && (
          <>
            {/* ── Tilt banner ─────────────────────────── */}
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

            {/* ── Stats row ───────────────────────────── */}
            <div className="grid grid-cols-3 gap-2">
              <StatCard label="Net RR" value={`${netRR >= 0 ? "+" : ""}${netRR}`} sub="this act" positive={netRR >= 0} />
              <StatCard label="Winrate" value={`${Math.round(winrate * 100)}%`} sub={`${wins}W / ${losses}L`} />
              <StatCard label="Avg Win" value={`+${avgWinRR}`} sub="RR per win" positive={true} />
            </div>

            {/* ── RR Chart ────────────────────────────── */}
            <section>
              <Eyebrow label="RR Over Time" />
              <div className="bg-card border border-border rounded p-3">
                <canvas ref={canvasRef} className="block w-full" />
                <div className="flex gap-3 mt-2">
                  {[
                    { color: "#FF4655", label: "RR line" },
                    { color: "#4CAF80", label: "Win" },
                    { color: "rgba(255,70,85,.4)", label: "Loss" },
                  ].map(({ color, label }) => (
                    <div key={label} className="flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full" style={{ background: color }} />
                      <span className="text-[9px] uppercase tracking-[.06em] text-muted-foreground">{label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* ── Recent matches ───────────────────────── */}
            {matches.length > 0 && (
              <section>
                <Eyebrow label="Recent" />
                <div className="flex flex-col gap-1.5">
                  {matches.slice(0, 5).map((match) => (
                    <div key={match.id} className="flex items-center gap-2.5 bg-card border border-border rounded px-3 py-2.5">
                      <div
                        className="w-[3px] self-stretch rounded-sm"
                        style={{ background: match.result === "win" ? "#4CAF80" : match.result === "loss" ? "#FF4655" : "#888" }}
                      />
                      <div className="flex-1 min-w-0">
                        <div className="text-[12px] font-[700] text-foreground">
                          {match.agent ?? "—"}
                        </div>
                        <div className="text-[10px] text-muted-foreground">
                          {match.map ?? "—"}
                          {match.kd != null ? ` · ${match.kd} K/D` : ""}
                        </div>
                      </div>
                      <div className={`text-[13px] font-[800] tabular-nums ${match.rr_delta != null && match.rr_delta >= 0 ? "text-green-400" : "text-primary"}`}>
                        {match.rr_delta != null ? `${match.rr_delta >= 0 ? "+" : ""}${match.rr_delta}` : "—"}
                      </div>
                      <div className="text-[9px] text-muted-foreground/40 shrink-0">
                        {formatRelativeTime(match.played_at)}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {/* ── Agent breakdown ──────────────────────── */}
            {agentGroups.length > 0 && (
              <section>
                <Eyebrow label="By Agent" />
                <div className="flex flex-col gap-0.5">
                  {agentGroups.map((g) => <HBar key={g.key} label={g.key} winrate={g.winrate} n={g.total} />)}
                </div>
              </section>
            )}

            {/* ── Map breakdown ────────────────────────── */}
            {mapGroups.length > 0 && (
              <section>
                <Eyebrow label="By Map" />
                <div className="flex flex-col gap-0.5">
                  {mapGroups.map((g) => <HBar key={g.key} label={g.key} winrate={g.winrate} n={g.total} />)}
                </div>
              </section>
            )}

            {/* ── Badges ───────────────────────────────── */}
            <section>
              <Eyebrow label="Badges" />
              <BadgeGrid badges={badges} />
            </section>

            {/* ── Classic insights ─────────────────────── */}
            {insights.length > 0 && (
              <section>
                <Eyebrow label="Habit Insights" />
                <div className="flex flex-col gap-3">
                  {insights.map((insight) => (
                    <div key={insight.title} className="bg-card border border-border rounded p-3 space-y-2">
                      <div className="flex items-baseline justify-between">
                        <span className="text-[13px] font-[700] text-foreground">{insight.title}</span>
                        <span className="text-[10px] text-muted-foreground">{insight.n} matches</span>
                      </div>
                      {insight.n < 5 && (
                        <p className="text-[10px] italic text-muted-foreground">Need 5+ matches for reliable insight.</p>
                      )}
                      {insight.groups.map((g) => (
                        <div key={g.key} className="space-y-0.5">
                          <div className="flex justify-between text-[11px]">
                            <span className="font-[600] text-foreground">{g.key}</span>
                            <span className="text-muted-foreground tabular-nums">
                              {Math.round(g.winrate * 100)}% · {g.total}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div className="h-1.5 rounded-full bg-primary" style={{ width: `${g.winrate * 100}%` }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </section>
            )}

            {matches.length === 0 && (
              <p className="text-sm text-muted-foreground">No data yet. Log some matches to see stats.</p>
            )}
          </>
        )}
      </div>
    </main>
  );
}
