# Ролики персонажа: вода, сон, взвешивание

Задание для агента, который работает с Google Flow через Chrome владельца — так же, как делались ролики упражнений.

## Что сделать

Четыре коротких ролика в режиме «первый кадр → последний кадр» (Frames to Video). Кадры лежат в репозитории
в `public/clips/frames/` и открыты по ссылкам из таблицы: `<имя>-a.jpg` — первый кадр, `<имя>-b.jpg` — последний.

| Имя | Что происходит | Где показывается | Первый кадр | Последний кадр | Промпт |
|---|---|---|---|---|---|
| `water` | Пьёт воду | «+ стакан» и «+ 0,5 л» на главном экране | [кадр A](https://altyn-dan-menu.vercel.app/clips/frames/water-a.jpg) | [кадр B](https://altyn-dan-menu.vercel.app/clips/frames/water-b.jpg) | He raises the full glass of water to his lips, tilts his head back slightly and drinks the whole glass in a few calm gulps, then lowers the now empty glass back to chest height with a big satisfied refreshed smile. Keep the same character, face, beard, clothes and the same dark charcoal-black background with soft orange rim light. Fixed camera: no camera movement, no zoom, no cuts. Smooth natural motion, no extra people, no extra limbs, no text, no captions, no readable numbers. |
| `sleep-down` | Засыпает | кнопка «Ложусь» | [кадр A](https://altyn-dan-menu.vercel.app/clips/frames/sleep-down-a.jpg) | [кадр B](https://altyn-dan-menu.vercel.app/clips/frames/sleep-down-b.jpg) | He finishes a slow sleepy yawn, his mouth closes, his eyelids slowly close and he settles into the pillow, falling peacefully asleep with a calm little smile. The moon and stars glow softly. Keep the same character, face, beard, clothes and the same dark charcoal-black background with soft orange rim light. Fixed camera: no camera movement, no zoom, no cuts. Smooth natural motion, no extra people, no extra limbs, no text, no captions, no readable numbers. |
| `sleep-up` | Просыпается | кнопка «Проснулся» | [кадр A](https://altyn-dan-menu.vercel.app/clips/frames/sleep-up-a.jpg) | [кадр B](https://altyn-dan-menu.vercel.app/clips/frames/sleep-up-b.jpg) | He opens his eyes, sits up in bed and stretches both arms up with a happy fresh smile. The moon and stars fade away and a small warm orange sunrise glow appears behind him. Keep the same character, face, beard, clothes and the same dark charcoal-black background with soft orange rim light. Fixed camera: no camera movement, no zoom, no cuts. Smooth natural motion, no extra people, no extra limbs, no text, no captions, no readable numbers. |
| `weigh` | Встаёт на весы | сохранение веса на экране «Тело» | [кадр A](https://altyn-dan-menu.vercel.app/clips/frames/weigh-a.jpg) | [кадр B](https://altyn-dan-menu.vercel.app/clips/frames/weigh-b.jpg) | He steps onto the bathroom scale with one foot and then the other, stands upright on it, looks at the camera with a proud happy smile and gives a thumbs up. The scale stays exactly in place and its display glows soft orange. Keep the same character, face, beard, clothes and the same dark charcoal-black background with soft orange rim light. Fixed camera: no camera movement, no zoom, no cuts. Smooth natural motion, no extra people, no extra limbs, no text, no captions, no readable numbers. |

## Порядок

1. Сначала сделать один ролик — `water` — и показать владельцу. Остальные три — после его «да».
2. Проверить каждый ролик глазами: лицо и борода персонажа не «плывут», лишних рук и предметов нет,
   стакан и весы не исчезают и не двоятся, камера неподвижна. Неудачный ролик перегенерировать.
3. Привести ролик к виду: MP4 (H.264), квадрат 480×480, без звука, 3–5 секунд, не тяжелее 500 КБ.
   В отличие от упражнений **не склеивать с обратной копией**: ролик проигрывается один раз, от первого кадра к последнему.
   Пример: `ffmpeg -i in.mp4 -an -vf "scale=480:480:force_original_aspect_ratio=increase,crop=480:480" -c:v libx264 -crf 28 -preset slow -movflags +faststart -pix_fmt yuv420p out.mp4`
4. Положить файлы в `public/clips/<имя>.mp4`.
5. Вписать имена готовых роликов в список `CLIPS` в `src/lib/character-clips.ts`. Больше в коде ничего менять не нужно:
   показ уже сделан в `src/components/character-clip.tsx`, формы помечены `data-clip`.
   Пока имени нет в списке, для воды показывается прежняя анимация из трёх кадров, для остальных — ничего.
6. Запустить `npm test` (есть проверка наличия и размера файлов), создать запрос на слияние; владелец нажимает Merge.

## Важно про вид ролика

Ролик показывается у верхнего края экрана квадратом 200×200 без рамки, края растворяются в тёмном фоне приложения.
Поэтому фон в ролике должен остаться тёмным, как в кадрах, а персонаж — по центру. Светлый или цветной фон будет выглядеть заплаткой.
