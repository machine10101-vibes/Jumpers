#!/usr/bin/env bash
# Run from the repository root with ImageMagick 7 when replacing the original.
set -euo pipefail
source=brand/jumpers.png
res=native/res
mkdir -p "$res"/{drawable-xxxhdpi,mipmap-xxxhdpi}
png() {
  magick "$source" -filter Lanczos -resize "$1x$1" -strip -depth 8 -define png:exclude-chunk=time,date "PNG32:$2"
}
png 192 brand/mark.png
png 48 brand/jumpers-v7.png
magick "$source" -resize 166x166 -gravity center -background '#10172a' -extent 180x180 -strip PNG24:brand/touch-v7.png
magick "$source" -strip -define icon:auto-resize=256,64,48,32,24,16 brand/jumpers.ico

# Android displays the central 72dp of its 108dp canvas. Leave space
# around the compass points and upper right tip for circular and rounded masks.
magick "$source" -resize 212x212 -background none -gravity center -extent 432x432 -strip \
  PNG32:"$res/drawable-xxxhdpi/jumpers_foreground.png"
magick "$source" -resize 162x162 -background '#10172a' -gravity center -extent 192x192 -strip \
  PNG24:"$res/mipmap-xxxhdpi/ic_expedition.png"
