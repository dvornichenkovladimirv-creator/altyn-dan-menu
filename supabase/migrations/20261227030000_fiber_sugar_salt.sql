-- Клетчатка, сахар и соль. null — «нет данных», это не ноль. Соль = натрий × 2,5, как на этикетке.
alter table public.foods
  add column sugar numeric(5,2) check (sugar between 0 and 100),
  add column salt numeric(6,3) check (salt between 0 and 100);
alter table public.diary_entries
  add column fiber numeric(8,2) check (fiber >= 0),
  add column sugar numeric(8,2) check (sugar >= 0),
  add column salt numeric(8,3) check (salt >= 0);

-- Клетчатка и сахар — часть углеводов. Если у ингредиентов без данных углеводов меньше 1 г на порцию
-- (зелень, специи), итог блюда почти не меняется; если больше — честно «нет данных».
-- Соль блюда — только из самих продуктов: досолка в рецептах не взвешена.
create or replace view public.recipe_nutrition with (security_invoker = true) as
select r.id as recipe_id,
  round(sum(f.kcal * i.grams / 100) / r.servings) as kcal,
  round(sum(f.protein * i.grams / 100) / r.servings, 1) as protein,
  round(sum(f.fat * i.grams / 100) / r.servings, 1) as fat,
  round(sum(f.carbs * i.grams / 100) / r.servings, 1) as carbs,
  round(sum(i.grams) / r.servings) as raw_grams,
  bool_and(f.halal) as halal,
  case when coalesce(sum(f.carbs * i.grams / 100) filter (where f.fiber is null), 0) / r.servings < 1
    then round(sum(f.fiber * i.grams / 100) / r.servings, 1) end as fiber,
  case when coalesce(sum(f.carbs * i.grams / 100) filter (where f.sugar is null), 0) / r.servings < 1
    then round(sum(f.sugar * i.grams / 100) / r.servings, 1) end as sugar,
  round(sum(f.salt * i.grams / 100) / r.servings, 2) as salt
from public.recipes r
join public.recipe_ingredients i on i.recipe_id = r.id
join public.foods f on f.id = i.food_id
group by r.id, r.servings;

-- Дневник заполняется в одном месте для всех способов записи: из продукта, блюда и рациона.
-- При смене количества значения меняются пропорционально, как калории.
create function public.diary_extra() returns trigger
language plpgsql security invoker set search_path = '' as $$
declare n record; k numeric;
begin
  if tg_op = 'INSERT' then
    if new.food_id is not null and new.grams is not null then
      select f.fiber, f.sugar, f.salt into n from public.foods f where f.id = new.food_id;
      k := new.grams / 100;
    elsif new.recipe_id is not null and new.servings is not null then
      select v.fiber, v.sugar, v.salt into n from public.recipe_nutrition v where v.recipe_id = new.recipe_id;
      k := new.servings;
    else return new;
    end if;
    if found then
      new.fiber := coalesce(new.fiber, round(n.fiber * k, 2));
      new.sugar := coalesce(new.sugar, round(n.sugar * k, 2));
      new.salt := coalesce(new.salt, round(n.salt * k, 3));
    end if;
  else
    k := coalesce(new.grams / nullif(old.grams, 0), new.servings / nullif(old.servings, 0));
    if k is not null and k <> 1 then
      new.fiber := round(old.fiber * k, 2); new.sugar := round(old.sugar * k, 2); new.salt := round(old.salt * k, 3);
    end if;
  end if;
  return new;
end $$;
revoke all on function public.diary_extra() from public, anon;
create trigger diary_extra before insert or update of grams, servings on public.diary_entries
  for each row execute function public.diary_extra();
