#!/usr/bin/env bash
# The hall: Sculta model -> Blender scene -> light maps -> files of the site. Run in Git Bash.
#   build.sh model            interior.mjs -> interior.sculta -> out/interior.glb + interior.stl   (3 s)
#   build.sh scene            materials, props, light-map UVs -> out/scene.blend, web.glb, full.glb (25 s)
#   build.sh bake dusk direct 2048 16 [seed]     sharp light into out/dusk-direct-<seed>.npy
#   build.sh bake dusk indirect 1024 64 [seed]   bounced light, soft: half the size, more samples
#   build.sh post dusk        both, denoised -> light-dusk.webp; prints the scale for TIME in interior3d.js
set -e
cd "$(dirname "$0")"; here="$(cygpath -m "$PWD")"; models="$(cygpath -m "$PWD/..")"; mkdir -p out
sculta="$(cygpath -m "$APPDATA")/npm/node_modules/sculta-3d/bin/sculta.mjs"   # npm i -g sculta-3d@0.4.7
blender="${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}"
run() { "$blender" -b --factory-startup -P "$@" 2>&1 | grep -E "^##|Error|rror:|line [0-9]" | cut -c1-240; }
case "$1" in
  model) node "$models/interior.mjs"
    node "$sculta" eval --strict --scene --out out/interior.glb "$models/interior.sculta" 2>&1 | grep -v "tags:" > out/model.log; head -1 out/model.log
    grep "WT=" out/model.log | grep -v "WT=ok NM=0" | head -5 || true
    node "$sculta" eval --strict --scene --out out/interior.stl "$models/interior.sculta" > /dev/null 2>&1; ls -la out/interior.* | awk '{print $5,$9}' ;;
  scene) run scene.py; cp out/web.glb "$models/interior-web.glb" ;;
  bake) run bake.py -- "$2" "$3" "$4" "$5" "$here/out/$2-$3-${6:-1}.npy" "${THREADS:-6}" "${6:-1}" ;;
  post) cap=1e9; [ "$2" = day ] && cap=8   # sun patches clip, so the walls keep fine steps
    run post.py -- "$here/out" "$2" "$models/light-$2.webp" $cap ;;
  *) sed -n 2,8p build.sh ;;
esac
