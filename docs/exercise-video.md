# Видео упражнений по двум кадрам

Задача для сессии Claude на компьютере владельца (нужен его Chrome с входом в Google — облачная сессия во Flow войти не может).

## Что есть

- `public/exercises/<имя>.webp` — начало движения (кадр A), 640×480.
- `public/exercises/<имя>-b.webp` — конец движения (кадр B).
- `public/exercises/<имя>-m.webp` — середина; для видео не нужна.
- Персонаж, тренажёр, ракурс и фон в кадрах A и B одинаковые.
- `plank` статична: второго кадра и видео для неё нет.

## Что сделать

1. Начать с одного пробного ролика — `bench-press` — и показать владельцу. Остальные запускать только после его «да».
2. В Google Flow использовать режим «первый кадр → последний кадр»: A как первый, B как последний. Подсказка для модели — столбец «движение» из таблицы ниже плюс: *smooth controlled exercise repetition, fixed camera, no camera movement, no zoom, character and equipment stay in place, no extra people, no text*.
3. Проверять каждый ролик глазами: спина в тягах прямая, штанга не гнётся, конечности не множатся. Ролик с искажённой техникой не публиковать — оставить кадры.
4. Готовый ролик привести к виду: MP4 (H.264), 640×480, без звука, 2–4 секунды, до ~400 КБ. Чтобы движение шло туда и обратно, склеить ролик с его же обратной копией (ffmpeg: `reverse` + `concat`).
5. Положить в `public/exercises/<имя>.mp4`.

## Что поменять в коде

`src/app/(app)/workouts/guide.tsx`: если для упражнения есть `<имя>.mp4`, показывать
`<video autoPlay loop muted playsInline poster="/exercises/<имя>.webp">` вместо трёх слоёв `<img>`;
иначе оставить текущую анимацию из кадров. Список упражнений с видео держать в коде явно
(например, `const VIDEO = new Set([...])`), чтобы не было запросов к несуществующим файлам.
В `src/lib/programs.test.ts` добавить проверку, что файл есть для каждого имени из списка.

Ветка для работы — по правилам сессии; владелец сливает запрос на слияние кнопкой Merge.

## Движения

| Имя файла | Кадр A (начало) | Кадр B (конец) |
|---|---|---|
| `incline-db-press` | lying on an incline bench set to about 35 degrees, pressing two dumbbells up above the upper chest with arms almost straight, feet flat on the floor, side view | the dumbbells are lowered down beside his upper chest, elbows bent and slightly below the shoulders |
| `cable-crossover` | standing between two tall cable machine towers, one foot stepped forward, pulling both cable handles together in front of his chest with slightly bent elbows, front three-quarter view | his arms are opened wide out to the sides at shoulder level, elbows slightly bent, cables stretched back toward the towers |
| `db-fly` | lying on a flat bench, arms opened wide to the sides at chest level holding dumbbells with slightly bent elbows, feet on the floor, view from the head-side three-quarter angle | the dumbbells are raised straight up and held together above his chest with arms almost straight |
| `barbell-row` | bent forward at the hips at about 45 degrees with a flat straight back and slightly bent knees, pulling a barbell up to his lower belly, elbows close to the torso, exact side view | his arms are fully straight and the barbell hangs down below his knees, torso still bent forward at 45 degrees with a flat back |
| `seated-cable-row` | sitting upright on a seated cable row machine, feet on the footplate, knees slightly bent, pulling the handle to his stomach with a straight back and shoulder blades squeezed, side view | his arms are straight and extended forward toward the machine, torso upright, handle far from his body |
| `deadlift` | in the start position of a conventional deadlift: barbell with plates on the floor over mid-foot, hips hinged back, knees bent, back perfectly flat and neutral, arms straight gripping the bar outside the knees, exact side view | he is standing fully upright with straight legs and hips locked out, holding the barbell with straight arms in front of his thighs |
| `hyperextension` | on a 45-degree hyperextension bench, hips on the pad, ankles secured, body forming one straight line from head to heels, arms crossed on chest, side view | his torso is lowered down, bent at the hips, with a straight back, head pointing toward the floor |
| `romanian-deadlift` | standing, hips pushed far back, torso leaning forward with a perfectly flat back, knees only slightly bent, holding a barbell with straight arms at mid-shin level close to the legs, exact side view | he is standing fully upright with the barbell held in straight arms in front of his thighs |
| `leg-extension` | sitting in a leg extension machine, back against the pad, legs extended almost straight with the roller pad on the lower shins, hands holding side handles, side view | his knees are bent at 90 degrees with the roller pad down, lower legs hanging vertically |
| `leg-curl` | lying face down on a lying leg curl machine, hips pressed to the bench, knees bent with the roller pad near his glutes, side view | his legs are extended straight along the bench with the roller pad down at his ankles |
| `calf-raise` | standing with the balls of his feet on the edge of a low step platform, risen high on his toes, heels lifted, body upright, holding dumbbells at his sides, side view | his heels are lowered below the level of the step, feet flat and stretched, not on tiptoes |
| `bulgarian-split-squat` | doing a Bulgarian split squat: rear foot resting on a bench behind him, front thigh parallel to the floor, torso upright, dumbbells in hands at his sides, side view | he is standing tall on the front leg with the front knee almost straight, rear foot still resting on the bench |
| `reverse-fly` | bent forward with torso nearly parallel to the floor and a flat back, arms raised out to the sides holding light dumbbells with slightly bent elbows, front three-quarter view | his arms hang straight down under his shoulders holding the dumbbells together, torso still bent forward with a flat back |
| `upright-row` | standing upright pulling a barbell up along his body to chest height, elbows pointing out and higher than the wrists, front view | his arms are straight down and the barbell hangs in front of his thighs |
| `db-curl` | standing upright, elbows close to the torso, both arms bent curling dumbbells up with palms facing up, front three-quarter view | his arms are straight down at his sides holding the dumbbells, palms facing forward |
| `hammer-curl` | standing upright, elbows close to the torso, curling two dumbbells with a neutral grip, palms facing each other, thumbs up, front three-quarter view | his arms are straight down at his sides holding the dumbbells with palms facing each other |
| `skull-crusher` | lying on a flat bench, upper arms vertical and still, elbows bent lowering an EZ curl bar toward his forehead, side view | his arms are fully straight, holding the bar directly above his chest |
| `close-grip-bench` | lying on a flat bench pressing a barbell with a narrow shoulder-width grip, elbows tucked close to the torso, bar above the lower chest, view from the foot-side three-quarter angle | the barbell is lowered until it touches his lower chest, elbows tucked close to the torso |
| `bicycle-crunch` | lying on his back on a mat doing a bicycle crunch: hands behind his head, right elbow reaching toward the bent left knee, other leg extended straight above the floor, side view | the mirror phase: his torso is twisted the other way so the OTHER elbow reaches toward the OTHER knee, which is now the bent one pulled toward the chest, while the leg that was bent is now extended straight just above the floor |
| `walking` | walking briskly outdoors on a park path, upright posture, relaxed shoulders, arms swinging naturally, side view | the mirror phase of the walking stride: now his LEFT leg is the one in front with the heel touching the ground and his RIGHT leg is behind pushing off; the arms have swapped accordingly (right arm forward). Same spot in the frame, same scale, same side view |
| `cycling` | riding a road bicycle outdoors wearing a helmet, straight back, hands on the handlebars, side view | the pedals are rotated exactly half a turn: the leg nearest to the camera, which was down and almost straight, is now UP with the knee bent high near the top tube, the pedal at the top. The bicycle, wheels and his torso stay exactly where they are |
| `stationary-bike` | pedaling an upright stationary exercise bike in a gym, straight back, relaxed shoulders, side view | the pedals are rotated exactly half a turn: the leg nearest to the camera, which was down and almost straight, is now UP with the knee bent high and the pedal at the top. The bike and his torso stay exactly where they are |
| `elliptical` | exercising on an elliptical trainer, feet flat on the pedals, upright torso, hands on the moving handles, side view | the opposite phase of the stride: the leg nearest the camera has moved from the front position to the back position (its pedal is now behind and lower), the far leg is forward; the handle nearest the camera is pushed forward while the other is pulled back. The machine stays exactly where it is |
| `rowing-machine` | on an indoor rowing machine at the finish of the stroke: legs extended, torso leaning slightly back, handle pulled to his stomach, side view | he is at the catch: knees bent and close to his chest, arms straight forward holding the handle near the flywheel, torso leaning slightly forward |
| `swimming` | swimming freestyle crawl in a pool lane, one arm reaching forward, face turned to the side to breathe, splashes, side view from above the water line | the opposite stroke: his other arm is reaching forward and the first arm is pulling back under water, face in the water |
| `jump-rope` | jumping rope, elbows close to the body, small low jump on the balls of the feet, rope arcing over his head, front three-quarter view | he has landed on the balls of his feet with slightly bent knees and the rope is passing under his feet |
| `skiing` | cross-country skiing in classic style on a snowy track, slight forward lean, one pole planted, opposite leg gliding, wearing a hat and light jacket, side view | the mirror phase of the classic ski stride: the leg that was behind is now gliding forward with the knee bent, the other leg is extended back with the ski tail lifted; the opposite pole is planted in front. Same spot in the frame, same scale, same side view |
| `football` | in sportswear running with a football at his feet on a green pitch, about to kick, side three-quarter view | his kicking leg has swung through after the kick and the ball is flying away forward |
| `bodyweight-lunge` | doing a forward lunge without weights: hands on hips, both knees bent at 90 degrees, back knee just above the floor, torso upright, side view | he is standing upright with both feet together, hands on hips |
| `jumping-jack` | mid-air doing a jumping jack: legs spread wide, arms raised overhead, front view | he is standing with feet together and arms down at his sides |
| `chair-dips` | doing triceps dips on a sturdy chair behind him: palms on the chair edge, elbows bent to 90 degrees pointing straight back, legs extended forward with heels on the floor, side view | his arms are straight, body lifted up, hips level with the chair seat, legs still extended forward |
| `barbell-curl` | standing upright curling a straight barbell up to chest height, elbows close to the torso, front three-quarter view | his arms are straight down and the barbell hangs in front of his thighs |
| `bench-press` | lying on a flat bench pressing a barbell up above mid-chest with a grip slightly wider than shoulders, feet flat on the floor, shoulder blades squeezed, side three-quarter view | the barbell is lowered until it touches the middle of his chest, elbows bent at about 45 degrees to the torso |
| `bodyweight-squat` | doing a bodyweight squat: thighs parallel to the floor, heels down, back straight, arms extended forward for balance, side view | he is standing fully upright with straight legs, arms relaxed at his sides. IMPORTANT: exactly the same side view as frame A (camera does not rotate), feet in exactly the same place on the floor, same scale |
| `burpee` | doing a burpee, in the plank phase with straight arms and straight body just after kicking the feet back, side view | he is in the crouch phase of the burpee: squatting low with both hands flat on the floor in front of him and both feet tucked under his hips, knees bent between his arms, ready to kick the legs back. Same spot, same side view, same scale as frame A |
| `crunch` | lying on his back on a mat doing a crunch: knees bent, feet on the floor, hands at the temples, shoulder blades lifted off the mat, side view | his shoulders and head are resting down on the mat, knees still bent, hands at the temples |
| `db-bench-press` | lying on a flat bench pressing two dumbbells up above the chest, feet flat on the floor, side three-quarter view | the dumbbells are lowered down beside his chest with elbows bent |
| `db-row` | doing a one-arm dumbbell row: one knee and one hand on a flat bench, back flat and parallel to the floor, pulling a dumbbell to his hip with the other arm, side view | his working arm is straight, the dumbbell hanging down toward the floor under his shoulder |
| `db-shoulder-press` | sitting on a bench with back support pressing two dumbbells overhead, arms almost straight, front three-quarter view | the dumbbells are lowered to shoulder height beside his ears, elbows bent at 90 degrees |
| `dips` | doing dips on parallel bars: body lowered with elbows bent to about 90 degrees, torso leaning slightly forward, legs crossed behind, side three-quarter view | his arms are fully straight, body lifted high above the bars |
| `glute-bridge` | lying on his back on a mat doing a glute bridge: feet flat, knees bent, hips lifted so shoulders, hips and knees form a straight line, side view | his hips are lowered down so his back and hips rest on the mat, knees still bent, feet flat |
| `hanging-leg-raise` | hanging from a pull-up bar with straight arms, legs raised straight forward to hip height forming an L shape, side view | his legs hang straight down, body in a straight vertical line under the bar |
| `lat-pulldown` | sitting at a lat pulldown machine, thighs under the pads, pulling the wide bar down to the upper chest, chest up, elbows pointing down, front three-quarter view | his arms are extended straight up holding the wide bar high above his head |
| `lateral-raise` | standing upright raising two dumbbells out to the sides up to shoulder height, elbows slightly bent, front view | his arms are down at his sides with the dumbbells next to his thighs |
| `leg-press` | sitting in a 45-degree leg press machine, feet shoulder-width on the platform, knees bent about 90 degrees, back pressed to the seat, side view | his legs are extended almost straight, pushing the platform away, knees not locked |
| `lunge` | doing a forward lunge holding dumbbells at his sides: both knees bent at 90 degrees, torso upright, side view | he is standing upright with both feet together, dumbbells at his sides |
| `mountain-climber` | doing mountain climbers: plank position on straight arms, one knee driven toward the chest, the other leg straight back, side view | the legs have fully switched: the leg that was driven toward the chest is now extended straight back on its toes, and the leg that was straight back is now bent with its knee pulled under the chest. Hands and torso stay exactly in place |
| `overhead-press` | standing pressing a barbell overhead with straight arms, bar above the head, core tight, feet shoulder-width, front three-quarter view | the barbell is lowered to rest in front of his collarbones at shoulder level, elbows bent and pointing down |
| `pull-up` | doing a pull-up on a bar: chin above the bar, overhand grip slightly wider than shoulders, legs straight down, front three-quarter view | he is hanging from the bar with fully straight arms, body low under the bar |
| `push-up` | doing a push-up: lowered position with elbows at about 45 degrees to the torso, body in one straight line, side view | the top position of the push-up: his arms are completely straight and locked out, so his chest and whole body are clearly higher above the floor than in frame A, body in one straight line. Hands and feet stay in exactly the same place |
| `running` | running outdoors on a park path, upright posture, arms bent at 90 degrees, mid-stride, side view | the mirror phase of the running stride: the leg that was in front is now behind and bent with the foot kicked up, the other leg is driving forward with the knee high; arms swapped. He is airborne. Same spot in the frame, same scale, same side view |
| `squat` | doing a barbell back squat: barbell resting on the upper back, thighs parallel to the floor, heels down, chest up, back straight, side three-quarter view | he is standing fully upright with straight legs and the barbell on his upper back |
| `triceps-pushdown` | standing at a cable machine doing a triceps pushdown with a rope: elbows tight to the sides, forearms pressed down to straight arms, side view | his elbows are bent at 90 degrees with forearms raised, rope at chest height, elbows still tight to his sides |
