-- Витамины и добавки: список с временем приёма и отметки по дням. Плюс часы напоминаний о них.
create table public.supplements (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title text not null check (char_length(title) between 2 and 60),
  dose text check (char_length(dose) between 1 and 60),
  slot text not null check (slot in ('morning','day','evening')),
  start_day date not null,
  archived boolean not null default false,
  created_at timestamptz not null default now()
);
create index supplements_user on public.supplements (user_id);

create table public.supplement_marks (
  supplement_id bigint not null references public.supplements(id) on delete cascade,
  day date not null,
  primary key (supplement_id, day)
);

alter table public.supplements enable row level security;
alter table public.supplement_marks enable row level security;
create policy "supplements own" on public.supplements for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "supplement marks own" on public.supplement_marks for all to authenticated
  using (exists (select 1 from public.supplements s where s.id = supplement_id and s.user_id = (select auth.uid())))
  with check (exists (select 1 from public.supplements s where s.id = supplement_id and s.user_id = (select auth.uid())));

alter table public.reminders
  add column supp_enabled boolean not null default true,
  add column supp_morning smallint not null default 9 check (supp_morning between 0 and 23),
  add column supp_day smallint not null default 13 check (supp_day between 0 and 23),
  add column supp_evening smallint not null default 21 check (supp_evening between 0 and 23);
