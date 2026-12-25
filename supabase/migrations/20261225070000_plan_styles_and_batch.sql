-- Стиль питания рациона и режим «готовим на два дня».
alter table public.meal_plans add column style text not null default 'balanced' check (style in ('balanced','high_protein','mediterranean','low_carb'));
alter table public.meal_plans add column batch boolean not null default false;
alter table public.meal_plan_items add column leftover boolean not null default false;
