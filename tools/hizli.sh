#!/bin/bash
# Hızlı ses kopyaları: audio/m ve audio/f'deki her kaydın 1,2 ve 1,4 kat hızlı
# kopyasını audio/<ses>-12 ve audio/<ses>-14 klasörlerine yazar.
# atempo perdeyi korur (ses incelmez). Yeniden çalıştırılabilir.
set -e
cd "$(dirname "$0")/../audio"
for s in m f; do
  for h in 12 14; do
    mkdir -p "$s-$h"
    for f in "$s"/*.mp3; do
      ffmpeg -y -loglevel error -i "$f" -af "atempo=${h:0:1}.${h:1:1}" -ac 1 -b:a 64k "$s-$h/$(basename "$f")"
    done
  done
done
