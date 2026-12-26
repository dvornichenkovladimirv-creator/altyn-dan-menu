// Короткие ролики персонажа public/clips/<имя>.mp4: water (пьёт воду), sleep-down (засыпает),
// sleep-up (просыпается), weigh (встаёт на весы).
// Список явный: пока ролика нет, показывается прежняя анимация (у воды) или ничего.
export const CLIPS = new Set<string>(["water", "sleep-down", "sleep-up", "weigh"]);
