-- Вода: один итог в миллилитрах на день. Привычки: «выработать» (отметка = сделал)
-- и «избавиться» (отметка = сорвался), серия считается в приложении.
create table public.water_days (
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  day date not null,
  ml int not null check (ml between 0 and 20000),
  primary key (user_id, day)
);

create table public.habits (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 2 and 60),
  kind text not null check (kind in ('build','quit')),
  start_day date not null,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index habits_user on public.habits (user_id);

create table public.habit_marks (
  habit_id bigint not null references public.habits(id) on delete cascade,
  day date not null,
  primary key (habit_id, day)
);

alter table public.water_days enable row level security;
alter table public.habits enable row level security;
alter table public.habit_marks enable row level security;
create policy "water own" on public.water_days for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "habits own" on public.habits for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "habit marks own" on public.habit_marks for all to authenticated
  using (exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid())))
  with check (exists (select 1 from public.habits h where h.id = habit_id and h.user_id = (select auth.uid())));
