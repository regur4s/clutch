export type Result = "win" | "loss" | "draw";

export interface DailyLog {
  id: string;
  date: string;
  sleep_hours: number | null;
  energy: number | null;
  did_warmup: boolean;
  workout_done: boolean;
}

export interface Match {
  id: string;
  played_at: string;
  game: string;
  result: Result;
  rr_delta: number | null;
  rank: string | null;
  tilt: number | null;
  kd: number | null;
  acs: number | null;
  agent: string | null;
  map: string | null;
}

export interface RoutineCompletion {
  id: string;
  routine_id: string;
  completed_at: string; // ISO timestamp
}
