-- Рационы: план на 7 или 30 дней и его позиции (блюдо, приём пищи, число порций).
create table public.meal_plans (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  start_day date not null,
  days int not null check (days between 1 and 31),
  kcal_target int not null,
  created_at timestamptz not null default now()
);
create index meal_plans_user on public.meal_plans (user_id, created_at desc);

create table public.meal_plan_items (
  id bigint generated always as identity primary key,
  plan_id bigint not null references public.meal_plans(id) on delete cascade,
  day date not null,
  meal text not null check (meal in ('breakfast','lunch','dinner','snack')),
  recipe_id bigint not null references public.recipes(id) on delete cascade,
  servings numeric(3,1) not null check (servings > 0 and servings <= 5),
  logged boolean not null default false
);
create index meal_plan_items_plan_day on public.meal_plan_items (plan_id, day);
create index meal_plan_items_recipe on public.meal_plan_items (recipe_id);

alter table public.meal_plans enable row level security;
alter table public.meal_plan_items enable row level security;
create policy "plans own" on public.meal_plans for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "plan items own" on public.meal_plan_items for all to authenticated
  using (exists (select 1 from public.meal_plans p where p.id = plan_id and p.user_id = (select auth.uid())))
  with check (exists (select 1 from public.meal_plans p where p.id = plan_id and p.user_id = (select auth.uid())));
