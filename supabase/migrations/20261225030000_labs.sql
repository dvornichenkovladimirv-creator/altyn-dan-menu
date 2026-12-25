-- Анализы: бланк (дата, лаборатория) и его показатели. Референсные значения берутся только с бланка.
create table public.lab_reports (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  day date not null,
  lab_name text check (char_length(lab_name) <= 120),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);
create index lab_reports_user_day on public.lab_reports (user_id, day desc);

create table public.lab_results (
  id bigint generated always as identity primary key,
  report_id bigint not null references public.lab_reports(id) on delete cascade,
  position int not null default 0,
  name text not null check (char_length(name) between 1 and 120),
  name_key text generated always as (lower(btrim(name))) stored,
  value numeric,
  value_text text check (char_length(value_text) <= 120),
  unit text check (char_length(unit) <= 40),
  ref_low numeric,
  ref_high numeric,
  ref_text text check (char_length(ref_text) <= 120),
  check (value is not null or value_text is not null)
);
create index lab_results_report on public.lab_results (report_id);
create index lab_results_name on public.lab_results (name_key);

alter table public.lab_reports enable row level security;
alter table public.lab_results enable row level security;
create policy "lab reports own" on public.lab_reports for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "lab results own" on public.lab_results for all to authenticated
  using (exists (select 1 from public.lab_reports r where r.id = report_id and r.user_id = (select auth.uid())))
  with check (exists (select 1 from public.lab_reports r where r.id = report_id and r.user_id = (select auth.uid())));
