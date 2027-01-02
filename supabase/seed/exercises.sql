-- Общий справочник упражнений. kind: strength — подходы «вес × повторы», cardio — время и дистанция.
insert into public.exercises (owner_id, name, muscle, kind)
select null, split_part(x, '|', 1), split_part(x, '|', 2), split_part(x, '|', 3) from unnest(array[
'Жим штанги лёжа|Грудь|strength','Жим гантелей лёжа|Грудь|strength','Жим гантелей на наклонной скамье|Грудь|strength','Отжимания от пола|Грудь|strength','Отжимания на брусьях|Грудь|strength','Сведение рук в кроссовере|Грудь|strength','Разведение гантелей лёжа|Грудь|strength',
'Подтягивания|Спина|strength','Тяга верхнего блока к груди|Спина|strength','Тяга штанги в наклоне|Спина|strength','Тяга гантели в наклоне|Спина|strength','Тяга горизонтального блока|Спина|strength','Становая тяга|Спина|strength','Гиперэкстензия|Спина|strength',
'Приседания со штангой|Ноги|strength','Жим ногами|Ноги|strength','Выпады с гантелями|Ноги|strength','Румынская тяга|Ноги|strength','Разгибание ног в тренажёре|Ноги|strength','Сгибание ног в тренажёре|Ноги|strength','Подъём на носки|Ноги|strength','Ягодичный мост|Ноги|strength','Болгарские выпады|Ноги|strength',
'Жим штанги стоя|Плечи|strength','Жим гантелей сидя|Плечи|strength','Махи гантелями в стороны|Плечи|strength','Махи гантелями в наклоне|Плечи|strength','Тяга штанги к подбородку|Плечи|strength',
'Подъём штанги на бицепс|Руки|strength','Подъём гантелей на бицепс|Руки|strength','Молотки с гантелями|Руки|strength','Французский жим|Руки|strength','Разгибание рук на блоке|Руки|strength','Жим штанги узким хватом|Руки|strength',
'Планка|Пресс|cardio','Скручивания|Пресс|strength','Подъём ног в висе|Пресс|strength','Велосипед (скручивания)|Пресс|strength',
'Бег|Кардио|cardio','Ходьба|Кардио|cardio','Велосипед|Кардио|cardio','Велотренажёр|Кардио|cardio','Эллиптический тренажёр|Кардио|cardio','Гребной тренажёр|Кардио|cardio','Плавание|Кардио|cardio','Скакалка|Кардио|cardio','Лыжи|Кардио|cardio','Футбол|Кардио|cardio'
]) as x
on conflict (name) where owner_id is null do nothing;

-- Упражнения без инвентаря для круговых тренировок.
insert into public.exercises (owner_id, name, muscle, kind)
select null, split_part(x, '|', 1), split_part(x, '|', 2), split_part(x, '|', 3) from unnest(array[
'Приседания без веса|Ноги|strength','Выпады без веса|Ноги|strength','Берпи|Кардио|strength',
'Прыжки «джампинг-джек»|Кардио|cardio','Альпинист|Пресс|cardio','Обратные отжимания от стула|Руки|strength'
]) as x
on conflict (name) where owner_id is null do nothing;

-- Упражнения на площадке для программы «Площадка за 20 минут».
insert into public.exercises (owner_id, name, muscle, kind)
select null, split_part(x, '|', 1), split_part(x, '|', 2), split_part(x, '|', 3) from unnest(array[
'Подтягивания узким обратным хватом|Спина|strength','Австралийские подтягивания|Спина|strength','Пуловер на турнике|Спина|strength',
'Отжимания в упоре на турнике|Грудь|strength','Отжимания узким хватом|Руки|strength','Выпады назад в полуприседе|Ноги|strength'
]) as x
on conflict (name) where owner_id is null do nothing;
