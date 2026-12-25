#!/usr/bin/env bash
# Приводит ролик из генератора к виду для приложения:
# MP4 (H.264), 640×480, без звука, движение туда и обратно, до ~400 КБ.
# Запуск: scripts/exercise-video.sh <исходный ролик> <имя упражнения> [секунд в одну сторону, по умолчанию 1.5]
set -euo pipefail
src="$1"; name="$2"; half="${3:-1.5}"
out="public/exercises/$name.mp4"
dur=$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$src")
# Сжимаем ролик по времени до $half секунд, затем приклеиваем его же обратную копию.
vf="setpts=PTS*$half/$dur,fps=24,scale=640:480:force_original_aspect_ratio=increase,crop=640:480,split[f][r0];[r0]reverse[r];[f][r]concat=n=2:v=1[v]"
for crf in 26 29 32 35; do
  ffmpeg -v error -y -i "$src" -filter_complex "$vf" -map "[v]" -an \
    -c:v libx264 -preset slow -crf "$crf" -pix_fmt yuv420p -movflags +faststart "$out"
  [ "$(stat -c%s "$out")" -le 409600 ] && break
done
echo "$out: $(stat -c%s "$out") байт, $(ffprobe -v error -show_entries format=duration -of csv=p=0 "$out") с"
