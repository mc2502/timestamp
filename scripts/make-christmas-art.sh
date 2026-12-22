#!/bin/sh
# 크리스마스 원본(assets/astro/christmas-v1, 1024px)을 앱 크기로 줄여 assets/art/christmas에 넣는다.
set -eu
cd "$(dirname "$0")/.."
from=assets/astro/christmas-v1; to=assets/art/christmas
mkdir -p "$to"
size() { sips -Z "$1" "$from/$2-v1.png" --out "$to/$2-v1.png" >/dev/null; }
for who in odung perpeng samgun; do
  size 120 "$who-stamp"
  # 셋이 나란히 서는 그림은 양옆 빈 곳을 덜어 더 크게 보이게 한다
  for meal in breakfast lunch dinner; do
    sips --cropToHeightWidth 1024 800 "$from/$meal-$who-v1.png" --out "$to/$meal-$who-v1.png" >/dev/null
    sips -Z 400 "$to/$meal-$who-v1.png" >/dev/null
  done
done
for meal in breakfast lunch dinner snack; do size 168 "slot-$meal"; done
for meal in breakfast lunch dinner; do size 400 "gift-$meal"; done
size 48 tree-mark; size 48 tree-mark-eve
