#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
mkdir -p public/map
FIRST=1 LAST=1 SAMPLES=1 SIZE=320 SAVE=1 blender -b -t 4 --python-exit-code 1 -P art/worlds.py
SAMPLES=16 SIZE=900 ATLAS=1 blender -b -t 4 --python-exit-code 1 -P art/worlds.py
SAMPLES=16 SIZE=1200 blender -b -t 4 --python-exit-code 1 -P art/landmarks.py
for file in art/world-*.png; do
 convert "$file" -quality 92 "public/map/$(basename "$file" .png).webp"
done
COLLECTIBLES=1 SAMPLES=24 SCALE=200 blender -b -t 4 --python-exit-code 1 -P art/pawn.py
convert art/sheet.png -crop 180x200+1754+990 +repage -quality 96 public/map/pawn.webp
for name in monarch orbit fox panda bear; do
 convert "art/$name.png" -quality 96 "public/map/$name.webp"
done
SAMPLES=24 blender -b -t 4 --python-exit-code 1 -P art/studio.py
blender -b -t 4 --python-exit-code 1 -P art/pieces.py
blender -b -t 4 --python-exit-code 1 -P art/boards.py
for style in alpine jade regal; do
  SET=$style SAVE=1 blender -b -t 4 --python-exit-code 1 -P art/collections3d.py
done
