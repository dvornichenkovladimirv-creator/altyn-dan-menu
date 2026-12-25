-- Тренировки: справочник упражнений (owner_id is null — общий), тренировки, упражнения в них и подходы.
-- Создано через Supabase; справочник из 48 упражнений загружен той же миграцией (см. supabase/seed/exercises.sql).
create table public.exercises (
  id bigint generated always as identity primary key,
  owner_id uuid references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(name) between 2 and 80),
  muscle text not null,
  kind text not null check (kind in ('strength','cardio')),
  created_at timestamptz not null default now()
);
create unique index exercises_shared_name on public.exercises (name) where owner_id is null;
create index exercises_owner on public.exercises (owner_id);

create table public.workouts (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  day date not null,
  title text not null check (char_length(title) between 1 and 80),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index workouts_user_day on public.workouts (user_id, day desc);

create table public.workout_exercises (
  id bigint generated always as identity primary key,
  workout_id bigint not null references public.workouts(id) on delete cascade,
  exercise_id bigint not null references public.exercises(id) on delete restrict,
  position int not null default 0
);
create index workout_exercises_workout on public.workout_exercises (workout_id);
create index workout_exercises_exercise on public.workout_exercises (exercise_id);

create table public.workout_sets (
  id bigint generated always as identity primary key,
  workout_exercise_id bigint not null references public.workout_exercises(id) on delete cascade,
  position int not null default 0,
  reps int check (reps between 1 and 500),
  weight_kg numeric(5,1) check (weight_kg between 0 and 600),
  minutes numeric(5,1) check (minutes > 0 and minutes <= 1000),
  distance_km numeric(6,2) check (distance_km > 0 and distance_km <= 500),
  check (reps is not null or minutes is not null)
);
create index workout_sets_we on public.workout_sets (workout_exercise_id);

alter table public.exercises enable row level security;
alter table public.workouts enable row level security;
alter table public.workout_exercises enable row level security;
alter table public.workout_sets enable row level security;

create policy "exercises read shared or own" on public.exercises for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy "exercises insert own" on public.exercises for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "exercises update own" on public.exercises for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "exercises delete own" on public.exercises for delete to authenticated using (owner_id = (select auth.uid()));

create policy "workouts own" on public.workouts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "workout exercises own" on public.workout_exercises for all to authenticated
  using (exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid())))
  with check (exists (select 1 from public.workouts w where w.id = workout_id and w.user_id = (select auth.uid())));
create policy "workout sets own" on public.workout_sets for all to authenticated
  using (exists (select 1 from public.workout_exercises we join public.workouts w on w.id = we.workout_id
    where we.id = workout_exercise_id and w.user_id = (select auth.uid())))
  with check (exists (select 1 from public.workout_exercises we join public.workouts w on w.id = we.workout_id
    where we.id = workout_exercise_id and w.user_id = (select auth.uid())));
