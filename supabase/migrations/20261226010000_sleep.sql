-- Сон: одна запись на утро пробуждения. Время — по Алматы, как его ввёл человек.
create table public.sleep_entries (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  day date not null,                 -- дата пробуждения
  bed_time time not null,            -- когда лёг
  wake_time time not null,           -- когда встал
  minutes smallint not null check (minutes between 30 and 1200),
  quality smallint check (quality between 1 and 5),
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.sleep_entries enable row level security;
create policy "own sleep" on public.sleep_entries for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Напоминание готовиться ко сну.
alter table public.reminders add column sleep_enabled boolean not null default true;
alter table public.reminders add column sleep_hour smallint not null default 22 check (sleep_hour between 0 and 23);
