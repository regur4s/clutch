create table daily_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  date date not null,
  sleep_hours numeric,
  energy int check (energy between 1 and 5),
  did_warmup boolean not null default false,
  workout_done boolean not null default false,
  unique (user_id, date)
);

create table matches (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  played_at timestamptz not null default now(),
  game text not null default 'valorant',
  result text not null check (result in ('win','loss','draw')),
  rr_delta int,
  rank text,
  tilt int check (tilt between 1 and 5),
  kd numeric,
  acs int,
  agent text,
  map text
);

create table routine_completions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  routine_id text not null,
  completed_at timestamptz not null default now()
);

alter table daily_logs enable row level security;
alter table matches enable row level security;
alter table routine_completions enable row level security;

create policy "own daily_logs" on daily_logs for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own matches" on matches for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own routine_completions" on routine_completions for all
  using (auth.uid() = user_id) with check (auth.uid() = user_id);
