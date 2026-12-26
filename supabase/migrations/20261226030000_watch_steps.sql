-- Шаги с часов. Храним интервалы как их прислали: повторная передача того же интервала не удваивает счёт.
create table public.step_records (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  start_time timestamptz not null,
  end_time timestamptz not null,
  day date not null,                 -- день по Алматы, к которому относится интервал
  steps integer not null check (steps between 0 and 200000),
  primary key (user_id, start_time)
);
alter table public.step_records enable row level security;
create policy "own steps" on public.step_records for select to authenticated using ((select auth.uid()) = user_id);
create policy "delete own steps" on public.step_records for delete to authenticated using ((select auth.uid()) = user_id);
create index step_records_day_idx on public.step_records (user_id, day);
