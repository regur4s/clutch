import { getSupabase } from "@/lib/supabase/client";
import type { DailyLog, Match, Result, RoutineCompletion } from "./types";

const VALID_RESULTS = new Set<string>(["win", "loss", "draw"]);

export function toMatch(row: Record<string, unknown>): Match {
  const result = row.result as string;
  if (!VALID_RESULTS.has(result)) {
    throw new Error("bad result");
  }
  return {
    id: String(row.id ?? ""),
    played_at: String(row.played_at ?? ""),
    game: String(row.game ?? "valorant"),
    result: result as Result,
    rr_delta: row.rr_delta != null ? Number(row.rr_delta) : null,
    rank: (row.rank as string | null) ?? null,
    tilt: row.tilt != null ? Number(row.tilt) : null,
    kd: row.kd != null ? Number(row.kd) : null,
    acs: row.acs != null ? Number(row.acs) : null,
    agent: (row.agent as string | null) ?? null,
    map: (row.map as string | null) ?? null,
  };
}

async function getUserId(): Promise<string> {
  const { data, error } = await getSupabase().auth.getUser();
  if (error || !data.user) throw new Error("not authenticated");
  return data.user.id;
}

export async function upsertDailyLog(
  input: Partial<DailyLog> & { date: string }
): Promise<void> {
  const user_id = await getUserId();
  const { error } = await getSupabase()
    .from("daily_logs")
    .upsert({ ...input, user_id }, { onConflict: "user_id,date" });
  if (error) throw error;
}

export async function insertMatch(
  input: Omit<Match, "id" | "played_at" | "game"> & { played_at?: string }
): Promise<void> {
  const user_id = await getUserId();
  const { error } = await getSupabase()
    .from("matches")
    .insert({ ...input, user_id });
  if (error) throw error;
}

export async function getMatches(): Promise<Match[]> {
  const { data, error } = await getSupabase()
    .from("matches")
    .select("*")
    .order("played_at", { ascending: false });
  if (error) throw error;
  return (data ?? []).map((row: Record<string, unknown>) =>
    toMatch(row)
  );
}

export async function getDailyLogs(): Promise<DailyLog[]> {
  const { data, error } = await getSupabase()
    .from("daily_logs")
    .select("*")
    .order("date", { ascending: false });
  if (error) throw error;
  return (data ?? []) as DailyLog[];
}

export async function completeRoutine(routineId: string): Promise<void> {
  const user_id = await getUserId();
  const { error } = await getSupabase()
    .from("routine_completions")
    .insert({ routine_id: routineId, user_id });
  if (error) throw error;
}

export async function getRoutineCompletions(): Promise<RoutineCompletion[]> {
  const { data, error } = await getSupabase()
    .from("routine_completions")
    .select("*")
    .order("completed_at", { ascending: false })
    .limit(90);
  if (error) throw error;
  return (data ?? []) as RoutineCompletion[];
}
