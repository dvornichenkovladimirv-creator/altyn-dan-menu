-- Программы и круговые тренировки: план по упражнению («3 × 8–10»), число кругов и отдых.
alter table public.workout_exercises add column plan text check (char_length(plan) <= 80);
alter table public.workouts add column circuit_rounds int check (circuit_rounds between 2 and 10);
alter table public.workouts add column rest_seconds int check (rest_seconds between 10 and 600);
