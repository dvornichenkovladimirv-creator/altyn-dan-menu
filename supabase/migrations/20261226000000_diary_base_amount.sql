-- Размер одной порции записи (граммы для продукта, порции для блюда): на него шагают кнопки «−» и «+».
-- Пусто — порцией считается текущее количество.
alter table public.diary_entries add column base_amount numeric check (base_amount is null or base_amount > 0);
