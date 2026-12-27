-- Цель по весу со сроком: дата, а также точка старта — от неё строится график.
alter table public.profiles add column target_date date;
alter table public.profiles add column goal_start_day date;
alter table public.profiles add column goal_start_kg numeric(5,1) check (goal_start_kg between 30 and 300);
-- Итог недели уведомлением по воскресеньям.
alter table public.reminders add column weekly_enabled boolean not null default true;
alter table public.reminders add column weekly_hour smallint not null default 19 check (weekly_hour between 0 and 23);
