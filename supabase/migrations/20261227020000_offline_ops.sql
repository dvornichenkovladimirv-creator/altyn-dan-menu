-- Записи, сделанные без сети: у каждой свой номер, повторная отправка не создаёт дублей.
create table public.sync_ops (
  id uuid primary key,
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now()
);
create index sync_ops_user on public.sync_ops (user_id);
alter table public.sync_ops enable row level security;
create policy "sync ops own select" on public.sync_ops for select to authenticated using (user_id = (select auth.uid()));
create policy "sync ops own insert" on public.sync_ops for insert to authenticated with check (user_id = (select auth.uid()));

-- Отметка о номере и сама запись выполняются одной транзакцией. Права — вызывающего, RLS действует.
create function public.apply_op(op uuid, kind text, p jsonb) returns text
language plpgsql security invoker set search_path = '' as $$
declare
  uid uuid := auth.uid();
  we bigint; pos int; d date; delta int;
begin
  if uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  insert into public.sync_ops (id, user_id) values (op, uid) on conflict (id) do nothing;
  if not found then return 'dup'; end if;

  if kind = 'set' then
    we := (p->>'we')::bigint;
    perform 1 from public.workout_exercises e join public.workouts w on w.id = e.workout_id where e.id = we and w.user_id = uid;
    if not found then return 'gone'; end if;
    select coalesce(max(s.position), 0) + 1 into pos from public.workout_sets s where s.workout_exercise_id = we;
    insert into public.workout_sets (workout_exercise_id, position, reps, weight_kg, minutes, distance_km)
      values (we, pos, (p->>'reps')::int, (p->>'weight_kg')::numeric, (p->>'minutes')::numeric, (p->>'distance_km')::numeric);
  elsif kind = 'water' then
    d := (p->>'day')::date; delta := (p->>'ml')::int;
    if delta not in (250, 500, -250) or d > (now() at time zone 'Asia/Almaty')::date + 1 or d < (now() at time zone 'Asia/Almaty')::date - 30 then
      raise exception 'bad water' using errcode = '22023';
    end if;
    insert into public.water_days as t (user_id, day, ml) values (uid, d, greatest(0, delta))
      on conflict (user_id, day) do update set ml = least(20000, greatest(0, t.ml + delta));
  else
    raise exception 'unknown kind' using errcode = '22023';
  end if;
  return 'ok';
end $$;
revoke all on function public.apply_op(uuid, text, jsonb) from public, anon;
grant execute on function public.apply_op(uuid, text, jsonb) to authenticated;
