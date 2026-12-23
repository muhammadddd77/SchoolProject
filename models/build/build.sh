#!/usr/bin/env bash
# Models of the site: Sculta -> Blender -> light maps -> files in models/. Run in Git Bash.
# <what> is hall (inside) or school (outside).
#   build.sh model <what>       .mjs -> .sculta -> out/*.glb and *.stl                          (3 s)
#   build.sh scene <what>       finishes, light-map UVs -> out/*.blend, the web model            (30 s)
#   build.sh bake school dusk direct 2048 24 [seed]     sharp light  -> out/school-dusk-direct-<seed>.npy
#   build.sh bake school dusk indirect 1024 96 [seed]   bounced light, soft: half the size, more samples
#   build.sh post school dusk    both, denoised -> models/school-dusk.webp; prints the scale for the site
# The light of the hall is baked in four parts (lamps, led, sky, sun), so day and evening are only two mixes of them:
#   build.sh bake hall lamps direct 2048 24, ... ; build.sh post hall lamps ; build.sh mix hall
#   build.sh cars               the cars and the bus of the street -> models/cars.glb           (40 s)
set -e
cd "$(dirname "$0")"; here="$(cygpath -m "$PWD")"; models="$(cygpath -m "$PWD/..")"; mkdir -p out
sculta="$(cygpath -m "$APPDATA")/npm/node_modules/sculta-3d/bin/sculta.mjs"   # npm i -g sculta-3d@0.4.7
blender="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
run() { "$blender" -b --factory-startup -P "$@" 2>&1 | grep -E "^##|Error|rror:|line [0-9]" | cut -c1-240; }
name=$([ "$2" = hall ] && echo interior || echo school)
case "$1" in
  model) node "$models/$name.mjs"
    node "$sculta" eval --strict --scene --out out/$name.glb "$models/$name.sculta" 2>&1 | grep -v "tags:" > out/$name.log; head -1 out/$name.log
    grep "WT=" out/$name.log | grep -v "WT=ok NM=0" | head -5 || true
    node "$sculta" eval --strict --scene --out out/$name.stl "$models/$name.sculta" > /dev/null 2>&1; ls -la out/$name.* | awk '{print $5,$9}' ;;
  scene) if [ "$2" = hall ]; then rm -f out/hidden-*.json; for k in 0 1 2 3 4 5; do run scene.py -- cull $k 6 & done; wait; run scene.py; cp out/web.glb "$models/interior-web.glb"; else run school.py; cp out/school-web.glb "$models/"; fi ;;
  bake) run bake.py -- "$2" "$3" "$4" "$5" "$6" "$here/out/$2-$3-$4-${7:-1}.npy" "${THREADS:-6}" "${7:-1}" ;;
  post) run post.py -- clean "$here/out" "$2-$3" $([ "$2" = hall ] && echo pieces.json || echo pieces-school.json)
    if [ "$2" = school ]; then cap=1e9; [ "$3" = day ] && cap=8; run post.py -- mix "$here/out" "$models/school-$3.webp" $cap "school-$3"; fi ;;   # sun patches clip, so the walls keep fine steps
  mix) run post.py -- borrow "$here/out" hall-lamps hall-led hall-sky hall-sun   # then part:red:green:blue
    run post.py -- mix "$here/out" "$models/light-dusk.webp" 5 hall-lamps:.72:.78:.89 hall-led:.3:.38:.32 hall-sky:.0122:.0168:.0341 &
    run post.py -- mix "$here/out" "$models/light-day.webp" 8 hall-lamps:.5:.54:.6 hall-led:.4:.55:.42 hall-sky hall-sun:1:.97:.9 & wait ;;
  cars) run cars.py -- "$models/cars.glb" ;;
  *) sed -n 2,14p build.sh ;;
esac
