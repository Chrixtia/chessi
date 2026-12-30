#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
SAMPLES=24 SCALE=200 SAVE=1 blender -b -t 4 --python-exit-code 1 -P art/map.py
convert art/sheet.png -crop 1000x1600+500+0 +repage -quality 94 public/map/board.webp
i=0
for item in gold bronze green ice pawn; do
 convert art/sheet.png -crop "180x200+1754+$((60+220*i+(i/4)*50))" +repage -quality 96 public/map/$item.webp
 i=$((i+1))
done
