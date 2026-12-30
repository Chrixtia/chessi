#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p public/map
SAMPLES=16 SIZE=880 SAVE=1 blender -b -t 4 --python-exit-code 1 -P art/worlds.py
for file in art/world-*.png; do
 convert "$file" -quality 92 "public/map/$(basename "$file" .png).webp"
done
SAMPLES=24 SCALE=200 blender -b -t 4 --python-exit-code 1 -P art/pawn.py
convert art/sheet.png -crop 180x200+1754+990 +repage -quality 96 public/map/pawn.webp
