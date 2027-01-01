#!/usr/bin/env bash
# Replaces the "live" branch with one commit holding only the picture, so main's history stays clean.
set -euo pipefail
dir=$1 remote=$2
[ -f "$dir/cafe.svg" ] || { echo "No new picture, leaving the old one up"; exit 0; }
cd "$dir"
git init -q -b live
git add cafe.svg cafe-still.svg
git -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" commit -qm "Gurugram, $(TZ=Asia/Kolkata date '+%d %b %H:%M')"
git push -qf "$remote" live
