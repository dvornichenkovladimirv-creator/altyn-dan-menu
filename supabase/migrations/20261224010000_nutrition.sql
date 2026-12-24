create extension if not exists pg_trgm with schema extensions;

-- Продукты: owner_id is null — общая база, иначе личный продукт пользователя.
-- Все значения БЖУ — на 100 г.
create table public.foods (
  id bigint generated always as identity primary key,
  owner_id uuid references auth.users(id) on delete cascade default auth.uid(),
  name text not null check (char_length(name) between 2 and 120),
  category text,
  kcal numeric(6,1) not null check (kcal between 0 and 950),
  protein numeric(5,2) not null check (protein between 0 and 100),
  fat numeric(5,2) not null check (fat between 0 and 100),
  carbs numeric(5,2) not null check (carbs between 0 and 100),
  fiber numeric(5,2) check (fiber between 0 and 100),
  halal boolean not null default true,
  source text not null default 'user',
  source_ref text,
  source_name text,
  created_at timestamptz not null default now()
);
create unique index foods_shared_source_key on public.foods (source, source_ref) where owner_id is null;
create index foods_name_trgm on public.foods using gin (name extensions.gin_trgm_ops);
create index foods_owner on public.foods (owner_id);

alter table public.foods enable row level security;
create policy "foods read shared or own" on public.foods for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy "foods insert own" on public.foods for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "foods update own" on public.foods for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "foods delete own" on public.foods for delete to authenticated
  using (owner_id = (select auth.uid()));

-- Блюда. БЖУ не хранится, а считается из ингредиентов (представление recipe_nutrition).
create table public.recipes (
  id bigint generated always as identity primary key,
  owner_id uuid references auth.users(id) on delete cascade default auth.uid(),
  slug text unique,
  title text not null check (char_length(title) between 2 and 120),
  description text,
  meal text not null check (meal in ('breakfast','lunch','dinner','snack')),
  servings int not null check (servings between 1 and 20),
  cook_minutes int check (cook_minutes between 1 and 600),
  steps text[] not null default '{}',
  photo_path text,
  created_at timestamptz not null default now()
);
create index recipes_owner on public.recipes (owner_id);

create table public.recipe_ingredients (
  recipe_id bigint not null references public.recipes(id) on delete cascade,
  food_id bigint not null references public.foods(id) on delete restrict,
  grams numeric(7,1) not null check (grams > 0 and grams <= 10000),
  position int not null default 0,
  primary key (recipe_id, food_id)
);
create index recipe_ingredients_food on public.recipe_ingredients (food_id);

alter table public.recipes enable row level security;
alter table public.recipe_ingredients enable row level security;
create policy "recipes read shared or own" on public.recipes for select to authenticated
  using (owner_id is null or owner_id = (select auth.uid()));
create policy "recipes insert own" on public.recipes for insert to authenticated
  with check (owner_id = (select auth.uid()));
create policy "recipes update own" on public.recipes for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "recipes delete own" on public.recipes for delete to authenticated
  using (owner_id = (select auth.uid()));
create policy "ingredients read with recipe" on public.recipe_ingredients for select to authenticated
  using (exists (select 1 from public.recipes r where r.id = recipe_id));
create policy "ingredients write own recipe" on public.recipe_ingredients for all to authenticated
  using (exists (select 1 from public.recipes r where r.id = recipe_id and r.owner_id = (select auth.uid())))
  with check (exists (select 1 from public.recipes r where r.id = recipe_id and r.owner_id = (select auth.uid())));

-- БЖУ блюда на порцию; halal = все ингредиенты халяль.
create view public.recipe_nutrition with (security_invoker = true) as
select r.id as recipe_id,
  round(sum(f.kcal * i.grams / 100) / r.servings) as kcal,
  round(sum(f.protein * i.grams / 100) / r.servings, 1) as protein,
  round(sum(f.fat * i.grams / 100) / r.servings, 1) as fat,
  round(sum(f.carbs * i.grams / 100) / r.servings, 1) as carbs,
  round(sum(i.grams) / r.servings) as raw_grams,
  bool_and(f.halal) as halal
from public.recipes r
join public.recipe_ingredients i on i.recipe_id = r.id
join public.foods f on f.id = i.food_id
group by r.id, r.servings;

-- Дневник. БЖУ записи фиксируется в момент добавления, чтобы правки продуктов не меняли историю.
create table public.diary_entries (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  day date not null,
  meal text not null check (meal in ('breakfast','lunch','dinner','snack')),
  food_id bigint references public.foods(id) on delete set null,
  recipe_id bigint references public.recipes(id) on delete set null,
  title text not null,
  grams numeric(7,1) check (grams > 0 and grams <= 5000),
  servings numeric(4,2) check (servings > 0 and servings <= 20),
  kcal numeric(7,1) not null check (kcal >= 0),
  protein numeric(6,1) not null check (protein >= 0),
  fat numeric(6,1) not null check (fat >= 0),
  carbs numeric(6,1) not null check (carbs >= 0),
  created_at timestamptz not null default now(),
  check (grams is not null or servings is not null)
);
create index diary_user_day on public.diary_entries (user_id, day);
create index diary_food on public.diary_entries (food_id);
create index diary_recipe on public.diary_entries (recipe_id);

alter table public.diary_entries enable row level security;
create policy "diary own select" on public.diary_entries for select to authenticated using (user_id = (select auth.uid()));
create policy "diary own insert" on public.diary_entries for insert to authenticated with check (user_id = (select auth.uid()));
create policy "diary own update" on public.diary_entries for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "diary own delete" on public.diary_entries for delete to authenticated using (user_id = (select auth.uid()));
