-- Упражнения на площадке для программы «Площадка за 20 минут».
insert into public.exercises (owner_id, name, muscle, kind)
select null, split_part(x, '|', 1), split_part(x, '|', 2), split_part(x, '|', 3) from unnest(array[
'Подтягивания узким обратным хватом|Спина|strength','Австралийские подтягивания|Спина|strength','Пуловер на турнике|Спина|strength',
'Отжимания в упоре на турнике|Грудь|strength','Отжимания узким хватом|Руки|strength','Выпады назад в полуприседе|Ноги|strength'
]) as x
on conflict (name) where owner_id is null do nothing;
