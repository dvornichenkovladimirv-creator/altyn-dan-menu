-- Уведомления: подписки браузеров, расписание напоминаний, служебные ключи и почасовой запуск рассылки.
create extension if not exists pg_cron;
create extension if not exists pg_net;

create table public.push_subscriptions (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);
alter table public.push_subscriptions enable row level security;
create policy "own subscriptions" on public.push_subscriptions for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

-- Часы — по времени Алматы.
create table public.reminders (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  water_enabled boolean not null default true,
  water_from smallint not null default 9 check (water_from between 0 and 23),
  water_to smallint not null default 21 check (water_to between 0 and 23),
  water_step smallint not null default 2 check (water_step between 1 and 6),
  weight_enabled boolean not null default true,
  weight_hour smallint not null default 8 check (weight_hour between 0 and 23),
  updated_at timestamptz not null default now()
);
alter table public.reminders enable row level security;
create policy "own reminders" on public.reminders for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- Служебные значения функции рассылки. Политик нет намеренно: читать может только серверная роль.
-- Ключ планировщика создаётся в самой базе и нигде больше не хранится.
create table public.app_secrets (
  name text primary key,
  value text not null,
  created_at timestamptz not null default now()
);
alter table public.app_secrets enable row level security;
revoke all on public.app_secrets from anon, authenticated;
insert into public.app_secrets (name, value) values ('cron', encode(extensions.gen_random_bytes(32), 'hex'));

-- Раз в час вызываем функцию supabase/functions/reminders.
select cron.schedule('send-reminders', '0 * * * *', $$select net.http_post(url := 'https://dgtmvzsnwyoqluohclgy.supabase.co/functions/v1/reminders', headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', (select value from public.app_secrets where name = 'cron')), body := '{}'::jsonb, timeout_milliseconds := 30000)$$);
