-- Кнопка «Ложусь»: отметка, что человек лёг; «Проснулся» превращает её в запись сна.
create table public.sleep_pending (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  started_at timestamptz not null default now()
);
alter table public.sleep_pending enable row level security;
create policy "own pending sleep" on public.sleep_pending for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Откуда запись сна: вручную или с часов.
alter table public.sleep_entries add column source text not null default 'manual' check (source in ('manual', 'watch'));

-- Ключ приёма данных с часов (через приложение Health Connect Webhook на телефоне).
create table public.import_keys (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  key text not null unique check (length(key) >= 32),
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  last_result text
);
alter table public.import_keys enable row level security;
create policy "own import key" on public.import_keys for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
