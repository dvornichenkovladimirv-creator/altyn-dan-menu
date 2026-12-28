-- Приложение личное: новых пользователей служба входа (роль supabase_auth_admin) больше не создаёт.
-- Открыть регистрацию снова: drop trigger block_signup on auth.users;
create function public.block_signup() returns trigger
language plpgsql set search_path = '' as $$
begin
  if session_user = 'supabase_auth_admin' then raise exception 'signup is closed' using errcode = '42501'; end if;
  return new;
end $$;
revoke all on function public.block_signup() from public, anon, authenticated;
grant execute on function public.block_signup() to supabase_auth_admin;
create trigger block_signup before insert on auth.users for each row execute function public.block_signup();

-- Новый вид записи — подход ежедневной тренировки. Сама тренировка создаётся с первым подходом,
-- поэтому пропущенные дни не попадают ни в серию, ни в счётчики.
create or replace function public.apply_op(op uuid, kind text, p jsonb) returns text
language plpgsql security invoker set search_path = '' as $$
declare
  uid uuid := auth.uid();
  we bigint; pos int; d date; delta int; w bigint; ex bigint;
begin
  if uid is null then raise exception 'unauthorized' using errcode = '42501'; end if;
  insert into public.sync_ops (id, user_id) values (op, uid) on conflict (id) do nothing;
  if not found then return 'dup'; end if;

  if kind in ('water', 'daily') then
    d := (p->>'day')::date;
    if d is null or d > (now() at time zone 'Asia/Almaty')::date + 1 or d < (now() at time zone 'Asia/Almaty')::date - 30 then
      raise exception 'bad day' using errcode = '22023';
    end if;
  end if;

  if kind = 'set' then
    we := (p->>'we')::bigint;
    perform 1 from public.workout_exercises e join public.workouts wo on wo.id = e.workout_id where e.id = we and wo.user_id = uid;
    if not found then return 'gone'; end if;
  elsif kind = 'daily' then
    -- Две одновременные отправки не должны создать две тренировки.
    perform pg_advisory_xact_lock(hashtextextended(uid::text || d::text, 0));
    select wo.id into w from public.workouts wo where wo.user_id = uid and wo.day = d and wo.title = p->>'title' order by wo.id limit 1;
    if w is null then
      insert into public.workouts (user_id, day, title) values (uid, d, p->>'title') returning id into w;
      insert into public.workout_exercises (workout_id, exercise_id, position, plan)
        select w, e.id, i.n, i.item->>'plan' from jsonb_array_elements(p->'items') with ordinality i(item, n)
        join public.exercises e on e.owner_id is null and e.name = i.item->>'exercise';
    end if;
    select e.id into ex from public.exercises e where e.owner_id is null and e.name = p->>'exercise';
    if ex is null then raise exception 'bad exercise' using errcode = '22023'; end if;
    select x.id into we from public.workout_exercises x where x.workout_id = w and x.exercise_id = ex order by x.id limit 1;
    if we is null then
      insert into public.workout_exercises (workout_id, exercise_id, position, plan)
        values (w, ex, (select coalesce(max(x.position), 0) + 1 from public.workout_exercises x where x.workout_id = w), p->>'plan') returning id into we;
    end if;
  elsif kind = 'water' then
    delta := (p->>'ml')::int;
    if delta not in (250, 500, -250) then raise exception 'bad water' using errcode = '22023'; end if;
    insert into public.water_days as t (user_id, day, ml) values (uid, d, greatest(0, delta))
      on conflict (user_id, day) do update set ml = least(20000, greatest(0, t.ml + delta));
    return 'ok';
  else
    raise exception 'unknown kind' using errcode = '22023';
  end if;

  select coalesce(max(s.position), 0) + 1 into pos from public.workout_sets s where s.workout_exercise_id = we;
  insert into public.workout_sets (workout_exercise_id, position, reps, weight_kg, minutes, distance_km)
    values (we, pos, (p->>'reps')::int, (p->>'weight_kg')::numeric, (p->>'minutes')::numeric, (p->>'distance_km')::numeric);
  return 'ok';
end $$;
