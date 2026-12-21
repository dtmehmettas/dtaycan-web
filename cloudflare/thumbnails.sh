#!/bin/sh
set -eu
# Build responsive WebP derivatives without changing the originals.
mkdir -p pages/img/small
for file in pages/img/g-*.webp pages/img/portre-kart.webp; do
  convert "$file" -resize '440x>' -quality 82 "pages/img/small/${file##*/}"
done
