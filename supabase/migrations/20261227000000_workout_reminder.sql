-- Напоминание о ежедневной тренировке: приходит в выбранный час, если тренировки за сегодня ещё нет.
alter table public.reminders add column workout_enabled boolean not null default true;
alter table public.reminders add column workout_hour smallint not null default 18 check (workout_hour between 0 and 23);
