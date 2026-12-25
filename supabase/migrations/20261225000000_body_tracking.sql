alter table public.profiles add column target_weight_kg numeric(5,1) check (target_weight_kg between 30 and 300);

create table public.weight_entries (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  day date not null,
  kg numeric(5,1) not null check (kg between 30 and 300),
  created_at timestamptz not null default now(),
  unique (user_id, day)
);

create table public.measurements (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  day date not null,
  neck_cm numeric(5,1) check (neck_cm between 10 and 250),
  chest_cm numeric(5,1) check (chest_cm between 10 and 250),
  waist_cm numeric(5,1) check (waist_cm between 10 and 250),
  hips_cm numeric(5,1) check (hips_cm between 10 and 250),
  thigh_cm numeric(5,1) check (thigh_cm between 10 and 250),
  biceps_cm numeric(5,1) check (biceps_cm between 10 and 250),
  body_fat_pct numeric(4,1) check (body_fat_pct between 2 and 70),
  created_at timestamptz not null default now(),
  unique (user_id, day),
  check (num_nonnulls(neck_cm, chest_cm, waist_cm, hips_cm, thigh_cm, biceps_cm, body_fat_pct) > 0)
);

create table public.progress_photos (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  day date not null,
  path text not null unique,
  created_at timestamptz not null default now()
);
create index progress_photos_user_day on public.progress_photos (user_id, day);

alter table public.weight_entries enable row level security;
alter table public.measurements enable row level security;
alter table public.progress_photos enable row level security;

create policy "weight own" on public.weight_entries for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "measurements own" on public.measurements for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "photos own" on public.progress_photos for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Фото прогресса: закрытая корзина, у каждого пользователя своя папка с его идентификатором.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progress', 'progress', false, 2097152, array['image/jpeg']);

create policy "progress photos read own" on storage.objects for select to authenticated
  using (bucket_id = 'progress' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "progress photos insert own" on storage.objects for insert to authenticated
  with check (bucket_id = 'progress' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "progress photos delete own" on storage.objects for delete to authenticated
  using (bucket_id = 'progress' and (storage.foldername(name))[1] = (select auth.uid())::text);
