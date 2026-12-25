create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text,
  sex text check (sex in ('male','female')),
  birth_date date,
  height_cm numeric(5,1) check (height_cm between 100 and 250),
  weight_kg numeric(5,1) check (weight_kg between 30 and 300),
  activity text check (activity in ('sedentary','light','moderate','high','very_high')),
  goal text check (goal in ('lose','maintain','gain')),
  halal boolean not null default false,
  -- ручная корректировка нормы; null = считать по формуле
  kcal_override int check (kcal_override between 800 and 6000),
  protein_override int check (protein_override between 0 and 500),
  fat_override int check (fat_override between 0 and 300),
  carbs_override int check (carbs_override between 0 and 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "own profile select" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "own profile insert" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "own profile update" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
