// Inside the gymnasium: a two-storey hall, the main staircase, the gallery
// around it and the second-floor corridor.
//
// The geometry is modelled in Sculta (models/interior.mjs writes
// models/interior.sculta). The light is computed in Blender, once for day and
// once for evening, and comes as two light maps, so the rooms have real bounced
// light and soft shadows and still run smoothly on a phone.
//
// Shapes and finishes follow the video of the opening; the plan is a model, not a survey.
//
// Plan coordinates used below: x to the right, d metres in from the doors,
// h height. In the scene that is (x, h, -d).

import * as THREE from "three";
import { loadModel } from "./facade3d.js";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

const EYE = 1.62;
const F = 4.2; // second floor
const LANDING = 2.1;
const MODEL = "models/interior-web.glb";

// `scale` is the brightest value of each light map, written by the bake
const TIME = {
  day: { sheet: "models/light-day.webp", scale: 8, exposure: 0.74, wing: 1.35, bloom: 0, lamp: 2.4, led: 1.5, pane: 0.9, digit: 2.4, blind: 1.5, sky: "#dbe8f5", view: 1.5 },
  dusk: { sheet: "models/light-dusk.webp", scale: 5, exposure: 1.25, wing: 1.2, bloom: 0.2, lamp: 4.6, led: 1.4, pane: 1.1, digit: 2.6, blind: 0.03, sky: "#1d2740", view: 1.15 }
};

// ---------------------------------------------------------------------------
// Where one can walk
// ---------------------------------------------------------------------------

const ramp = (v, a, b) => THREE.MathUtils.clamp((v - a) / (b - a), 0, 1);
const stairs = d => ramp(d, 12.45, 16.44) * LANDING;
const flight = x => LANDING + ramp(Math.abs(x), 2.1, 5.95) * (F - LANDING);
const both = (x0, x1, d0, d1, h) => [
  { x0, x1, d0, d1, h },
  { x0: -x1, x1: -x0, d0, d1, h }
];

const ZONES = [
  { x0: -7.35, x1: 7.35, d0: 0.75, d1: 12.45, h: () => 0 },
  ...both(2.95, 7.35, 12.3, 16.75, () => 0), // beside the stairs
  { x0: -1.8, x1: 1.8, d0: 12.35, d1: 16.6, h: (x, d) => stairs(d) },
  { x0: -2.3, x1: 2.3, d0: 16.44, d1: 18.2, h: () => LANDING },
  ...both(2.1, 6.2, 17.5, 19, x => flight(x)),
  ...both(5.05, 7.35, 0.65, 16.7, () => F), // the gallery
  ...both(6.05, 7.35, 16.6, 19, () => F),
  { x0: -7.35, x1: 7.35, d0: 0.65, d1: 3.25, h: () => F },
  { x0: 7.2, x1: 25.3, d0: 9.35, d1: 11.65, h: () => F } // the corridor
];

const SOLIDS = [
  ...[0, F].flatMap(h => [-4.95, 4.95].flatMap(x => [3.98, 8.1, 12.25, 16.4].map(d => ({ x, d, r: 0.62, h })))),
  ...[
    [-3.4, 0.8, 0], [3.4, 0.8, 0], [-3.05, 12.2, 0], [3.05, 12.2, 0], [7.45, 13, 0], [-7.45, 13, 0],
    [-7.4, 0.7, F], [7.4, 0.7, F], [-7.4, 9.75, F], [7.4, 13, F], [25.45, 9.4, F], [25.45, 11.6, F]
  ].map(([x, d, h]) => ({ x, d, r: 0.5, h })),
  { x0: -8, x1: -7.15, d0: 4.6, d1: 11.8, h: 0 } // the case with the awards
];

const blocked = (x, d, h) =>
  SOLIDS.some(s => Math.abs(s.h - h) < 1 && (s.r ? (x - s.x) ** 2 + (d - s.d) ** 2 < s.r * s.r : x > s.x0 && x < s.x1 && d > s.d0 && d < s.d1));

/** Height of the floor at (x, d) that can be reached from height h, or null. */
function footing(x, d, h) {
  let best = null;
  for (const z of ZONES) {
    if (x < z.x0 || x > z.x1 || d < z.d0 || d > z.d1) continue;
    const y = z.h(x, d);
    if (Math.abs(y - h) < 0.4 && (best === null || Math.abs(y - h) < Math.abs(best - h))) best = y;
  }
  return best === null || blocked(x, d, best) ? null : best;
}

/** Can one walk straight from a to b? */
function straight(a, b) {
  const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.d - a.d) / 0.12));
  let h = a.h;
  for (let i = 1; i <= n; i++) {
    h = footing(a.x + ((b.x - a.x) * i) / n, a.d + ((b.d - a.d) * i) / n, h);
    if (h === null) return false;
  }
  return Math.abs(h - b.h) < 0.4;
}

// a grid of steps over both floors, for finding the way up and down the stairs
const CELL = 0.3;
let cells = null;
function grid() {
  if (cells) return cells;
  cells = new Map();
  for (const z of ZONES) {
    for (let i = Math.ceil(z.x0 / CELL); i * CELL <= z.x1; i++) {
      for (let j = Math.ceil(z.d0 / CELL); j * CELL <= z.d1; j++) {
        const x = i * CELL;
        const d = j * CELL;
        const h = z.h(x, d);
        if (blocked(x, d, h)) continue;
        const key = `${i},${j}`;
        const list = cells.get(key) || cells.set(key, []).get(key);
        if (!list.some(n => Math.abs(n.h - h) < 0.3)) list.push({ i, j, x, d, h });
      }
    }
  }
  return cells;
}

function nearest(x, d, h) {
  let best = null;
  let min = Infinity;
  grid().forEach(list => list.forEach(n => {
    const far = Math.hypot(n.x - x, n.d - d) + Math.abs(n.h - h) * 1.6;
    if (far < min) [min, best] = [far, n];
  }));
  return best;
}

/** Shortest way between two points as a list of corners, or null. */
function route(from, to) {
  if (straight(from, to)) return [to];
  const start = nearest(from.x, from.d, from.h);
  const end = nearest(to.x, to.d, to.h);
  const cost = new Map([[start, 0]]);
  const back = new Map();
  const heap = [[0, start]];
  const push = item => {
    let i = heap.push(item) - 1;
    while (i && heap[(i - 1) >> 1][0] > heap[i][0]) {
      [heap[i], heap[(i - 1) >> 1]] = [heap[(i - 1) >> 1], heap[i]];
      i = (i - 1) >> 1;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop();
    if (heap.length) {
      heap[0] = last;
      for (let i = 0; ; ) {
        let k = 2 * i + 1;
        if (k >= heap.length) break;
        if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++;
        if (heap[k][0] >= heap[i][0]) break;
        [heap[i], heap[k]] = [heap[k], heap[i]];
        i = k;
      }
    }
    return top[1];
  };
  const done = new Set();
  while (heap.length) {
    const n = pop();
    if (n === end) break;
    if (done.has(n)) continue;
    done.add(n);
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        if (!a && !b) continue;
        for (const m of cells.get(`${n.i + a},${n.j + b}`) || []) {
          if (Math.abs(m.h - n.h) > 0.3) continue;
          const c = cost.get(n) + Math.hypot(a, b) * CELL;
          if (c >= (cost.get(m) ?? Infinity)) continue;
          cost.set(m, c);
          back.set(m, n);
          push([c + Math.hypot(m.x - end.x, m.d - end.d), m]);
        }
      }
    }
  }
  if (end !== start && !back.has(end)) return null;
  const all = [to];
  for (let n = end; n; n = back.get(n)) all.unshift(n);
  all[0] = from;
  // keep only the corners
  const path = [];
  for (let i = 0; i < all.length - 1; ) {
    let j = all.length - 1;
    while (j > i + 1 && !straight(all[i], all[j])) j--;
    path.push(all[j]);
    i = j;
  }
  return path;
}

/** The floor under (x, d), as seen from height y: what a tap can land on. */
function surface(x, d, y) {
  const list = [];
  if (Math.abs(x) <= 8 && d >= 0 && d <= 19.4) {
    const side = Math.abs(x);
    if (side <= 2.2 && d >= 12.6) list.push(d > 16.44 ? LANDING : stairs(d));
    else if (d >= 17.1 && side < 6.04) list.push(flight(x));
    else {
      list.push(0);
      if (side > 4.5 || d < 3.6) list.push(F);
    }
  } else if (x > 8 && x < 26 && d > 8.9 && d < 12.1) list.push(F);
  return Math.max(...list.filter(h => h <= y + 0.05), -Infinity);
}

const PLACES = {
  hall: { x: 0, d: 2.5, h: 0, yaw: 0, pitch: 0.1 },
  upper: { x: 0, d: 2.3, h: F, yaw: 0, pitch: -0.06 },
  wing: { x: 9.4, d: 10.5, h: F, yaw: -Math.PI / 2, pitch: -0.01 }
};

// ---------------------------------------------------------------------------
// Shaders
// ---------------------------------------------------------------------------

// The light map already holds all diffuse light, so the environment only adds
// reflections, and those fade where the map says it is dark.
const BAKED = THREE.ShaderChunk.lights_fragment_maps.replace(/iblIrradiance \+= getIBLIrradiance\([^;]*;/, "") + `
#ifdef USE_LIGHTMAP
  radiance *= smoothstep( 0.0, 1.0, dot( lightMapIrradiance, vec3( 0.333 ) ) * uOpen );
#endif
`;

// ---------------------------------------------------------------------------

export function buildInterior({ renderer, small, calm, street, changed }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(56, 1, 0.06, 90);
  camera.rotation.order = "YXZ";
  const aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  // --- polished floors: the ground floor and the second floor each act as a mirror ---
  const mirror = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType });
  const mirrorCam = new THREE.PerspectiveCamera();
  mirrorCam.rotation.order = "YXZ";
  const mirrorMat = { value: new THREE.Matrix4() };
  const LEVELS = [
    { h: 0, gain: { value: 1 } },
    { h: F, gain: { value: 0 } }
  ];
  const floors = [];

  // --- the street seen through the windows ---
  const viewMat = new THREE.MeshBasicMaterial({ color: "#ffffff" });
  const pane = (x, h, d) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(36, 18), viewMat);
    m.position.set(x, h, -d);
    m.rotation.y = Math.PI;
    scene.add(m);
    return m;
  };
  const viewHall = pane(0, 4.4, -14);
  const viewWing = pane(31, 6.4, 10.5);
  viewWing.rotation.y = -Math.PI / 2;

  // --- materials ---
  const GLOW = { led: "#0078ff", lamp: "#fff3df", pane: "#ffeed2", digit: "#ff1c0c" };
  const baked = []; // [material, reflection strength]
  const shiny = { h: [], w: [] };
  const glow = [];
  const sheets = {};
  const rooms = { h: {}, w: {} }; // reflections of the hall and of the corridor
  let now = null;

  function dress(mesh) {
    const [zone, kind] = mesh.name.split("__");
    const room = zone[0];
    const source = mesh.material;
    const m = (mesh.material = source.clone());
    m.name = `${zone}_${kind}`;
    [m.map, m.normalMap, m.roughnessMap].forEach(t => t && (t.anisotropy = aniso));
    if (GLOW[kind]) {
      m.color.set(0x000000);
      m.emissive.set(GLOW[kind]);
      glow.push([m, kind]);
      return;
    }
    if (kind === "blind") {
      // sunlight comes through the cloth
      m.emissive.set("#fff3dc");
      m.emissiveMap = m.map;
      glow.push([m, kind]);
    }
    m.envMapIntensity = { steel: 1.1, gold: 1.15, black: 0.8, leaf: 0.75, soil: 0.4 }[kind] ?? 1;
    shiny[room].push(m);
    const level = LEVELS.find(l => l.h === (zone.endsWith("2") ? F : zone.endsWith("0") ? 0 : -1));
    const polished = level && kind !== "carpet";
    if (level) floors.push(mesh);

    if (kind === "glass") {
      Object.assign(m, { transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.04 });
      mesh.renderOrder = 3;
      m.onBeforeCompile = s => {
        s.fragmentShader = s.fragmentShader.replace(
          "#include <opaque_fragment>",
          `float rim = pow( 1.0 - abs( dot( normalize( vViewPosition ), normal ) ), 3.0 );
          diffuseColor.a = mix( 0.1, 0.62, rim );
          #include <opaque_fragment>`
        );
      };
      return;
    }
    if (!mesh.geometry.attributes.uv1) return; // metal and leaves take their light from the environment

    baked.push(m);
    const open = { value: 1 };
    m.userData.open = open;
    m.onBeforeCompile = s => {
      s.uniforms.uOpen = open;
      let head = "uniform float uOpen;\n";
      let body = s.fragmentShader.replace("#include <lights_fragment_maps>", BAKED);
      if (polished) {
        Object.assign(s.uniforms, { tMirror: { value: mirror.texture }, mirrorMat, uMirror: level.gain });
        s.vertexShader = s.vertexShader
          .replace("#include <common>", "#include <common>\nuniform mat4 mirrorMat;\nvarying vec4 vMirror;")
          .replace("#include <project_vertex>", "#include <project_vertex>\nvMirror = mirrorMat * modelMatrix * vec4( transformed, 1.0 );");
        head += "uniform sampler2D tMirror;\nuniform float uMirror;\nvarying vec4 vMirror;\n";
        body = body
          .replace("#include <lights_fragment_end>", "radiance *= 1.0 - uMirror;\n#include <lights_fragment_end>")
          .replace(
            "#include <opaque_fragment>",
            `if ( uMirror > 0.0 ) {
              vec2 at = vMirror.xy / vMirror.w;
              float b = 0.0012 + 0.003 / ( 1.0 + length( vViewPosition ) * 0.3 );
              vec3 image = texture2D( tMirror, at ).rgb * 0.32;
              image += texture2D( tMirror, at + vec2( b, b * 0.6 ) ).rgb * 0.17;
              image += texture2D( tMirror, at + vec2( - b, - b * 0.7 ) ).rgb * 0.17;
              image += texture2D( tMirror, at + vec2( b * 0.5, - b * 1.8 ) ).rgb * 0.17;
              image += texture2D( tMirror, at + vec2( - b * 0.5, b * 1.8 ) ).rgb * 0.17;
              float facing = clamp( dot( normalize( vViewPosition ), normal ), 0.0, 1.0 );
              float amount = ( 0.075 + 0.62 * pow( 1.0 - facing, 3.0 ) ) * uMirror;
              outgoingLight = mix( outgoingLight, min( image, vec3( 6.0 ) ), amount );
            }
            #include <opaque_fragment>`
          );
      }
      s.fragmentShader = head + body;
    };
    m.customProgramCacheKey = () => (polished ? "baked-polished" : "baked");
  }

  // --- loading ---
  const base = src => new URL(src, document.baseURI).href;
  const model = loadModel(MODEL).then(gltf => {
    const meshes = [];
    gltf.scene.traverse(o => o.isMesh && meshes.push(o));
    meshes.forEach(dress);
    scene.add(gltf.scene);
    gltf.scene.updateMatrixWorld(true);
    meshes.forEach(m => (m.matrixAutoUpdate = false));
  });
  const sheet = kind =>
    (sheets[kind] ||= new THREE.TextureLoader().loadAsync(base(TIME[kind].sheet)).then(t => {
      Object.assign(t, { flipY: false, channel: 1, colorSpace: THREE.SRGBColorSpace, anisotropy: 4 });
      return (sheets[kind].map = t);
    }));

  // until the first reflections are taken, metal reflects a plain warm room
  const pmrem = new THREE.PMREMGenerator(renderer);
  let plain = null;
  function plainRoom() {
    if (plain) return plain;
    const s = new THREE.Scene();
    s.background = new THREE.Color("#8a7a64");
    const light = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(6, 5, 4) }));
    light.position.y = 9;
    s.add(light);
    return (plain = pmrem.fromScene(s, 0.03).texture);
  }

  function wear(kind) {
    now = kind;
    const t = TIME[kind];
    baked.forEach(m => {
      m.lightMap = sheets[kind].map;
      m.lightMapIntensity = Math.PI * t.scale;
      m.userData.open.value = kind === "day" ? 0.55 : 1.5;
    });
    glow.forEach(([m, k]) => (m.emissiveIntensity = t[k]));
    ["h", "w"].forEach(r => shiny[r].forEach(m => (m.envMap = rooms[r][kind] || plainRoom())));
    scene.background = new THREE.Color(t.sky);
    const v = street?.(kind);
    viewMat.map = v?.texture ?? null;
    viewLight = v ? t.view * v.exposure : 0;
    if (!v) viewMat.color.set(t.sky);
    viewMat.needsUpdate = true;
    adapt();
  }

  // the eye gets used to the light: by day the corridor is darker than the hall
  let viewLight = 0;
  function adapt(dt = 9) {
    const t = TIME[now];
    if (!t) return;
    const want = t.exposure + (t.wing - t.exposure) * ramp(pos.x, 6.5, 10.5);
    renderer.toneMappingExposure += (want - renderer.toneMappingExposure) * (1 - Math.exp(-dt * 2.4));
    if (viewLight) viewMat.color.setScalar(viewLight / renderer.toneMappingExposure); // the street stays as bright as it is
  }

  /** Photographs the room into a cube, so gold and glass reflect what is really there. */
  function takeReflections(kind) {
    LEVELS.forEach(l => (l.gain.value = 0));
    [["h", [0, 4.6, -9.4]], ["w", [16.5, F + 1.7, -10.5]]].forEach(([r, p]) => {
      const cube = new THREE.WebGLCubeRenderTarget(small ? 128 : 256, { type: THREE.HalfFloatType });
      const eye = new THREE.CubeCamera(0.1, 60, cube);
      eye.position.set(...p);
      viewHall.visible = r === "h";
      viewWing.visible = r === "w";
      eye.update(renderer, scene);
      rooms[r][kind] = pmrem.fromCubemap(cube.texture).texture;
      cube.dispose();
    });
  }

  /** Loads and compiles everything for one time of day. */
  const ready = {};
  const prepare = kind =>
    (ready[kind] ||= Promise.all([model, sheet(kind)]).then(async () => {
      const first = !now;
      wear(kind);
      if (first) {
        // once for the canvas and once for the mirror, which keeps linear colour
        const compiled = [null, mirror].map(t => {
          renderer.setRenderTarget(t);
          return renderer.compileAsync(scene, camera);
        });
        renderer.setRenderTarget(null);
        await Promise.race([Promise.all(compiled), new Promise(r => setTimeout(r, 6000))]);
      }
      takeReflections(kind);
      wear(kind);
      renderer.setRenderTarget(null);
      ready[kind].done = true;
    }));

  let wanted = null;
  function setTime(kind) {
    wanted = kind;
    if (ready[kind]?.done) wear(kind);
    else prepare(kind).then(() => wanted === kind && changed?.()).catch(() => {}); // the old light stays until then
    halo.strength = TIME[ready[kind]?.done || !now ? kind : now].bloom;
    adapt();
  }

  // --- drawing ---
  // Straight to the canvas, which smooths edges on its own. The glow around the
  // lamps is taken from a small copy of the picture and laid over it.
  const copy = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType });
  const halo = new UnrealBloomPass(new THREE.Vector2(2, 2), 0, 0.55, 1.6);
  halo.highPassUniforms.smoothWidth.value = 1.2;
  const film = new FullScreenQuad(
    new THREE.ShaderMaterial({
      uniforms: { tGlow: { value: null }, amount: { value: 1 } },
      vertexShader: "varying vec2 vUv;\nvoid main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }",
      fragmentShader: `uniform sampler2D tGlow;
        uniform float amount;
        varying vec2 vUv;
        void main() {
          vec3 light = max( texture2D( tGlow, vUv ).rgb, 0.0 );
          gl_FragColor = vec4( pow( 1.0 - exp( - light * amount ), vec3( 0.62 ) ), 1.0 );
        }`,
      depthTest: false,
      depthWrite: false,
      transparent: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcColorFactor
    })
  );
  let glowing = !small;
  function render() {
    const soft = glowing && halo.strength > 0;
    const auto = renderer.autoClear;
    renderer.autoClear = false;
    if (soft) {
      renderer.setRenderTarget(copy);
      renderer.clear();
      renderer.render(scene, camera);
      halo.render(renderer, null, copy, 0, false);
    }
    renderer.setRenderTarget(null);
    renderer.clear();
    renderer.render(scene, camera);
    if (soft) {
      film.material.uniforms.tGlow.value = halo.renderTargetsHorizontal[0].texture;
      film.material.uniforms.amount.value = renderer.toneMappingExposure;
      film.render(renderer);
    }
    renderer.autoClear = auto;
  }

  // --- where a tap on the floor sends the visitor ---
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.17, 0.215, 40),
    new THREE.MeshBasicMaterial({ color: "#d6ad58", transparent: true, opacity: 0, depthWrite: false })
  );
  marker.rotation.x = -Math.PI / 2;
  marker.renderOrder = 2;
  scene.add(marker);

  // --- walking ---
  const pos = { x: 0, d: 1, h: 0 };
  let eye = EYE; // follows pos.h smoothly, so steps do not shake the view
  let yaw = 0;
  let pitch = 0;
  let yawTo = 0;
  let pitchTo = 0;
  let walk = 0; // -1, 0, 1 while a button or key is held
  let pace = 0;
  let stride = 0;
  let path = null;
  let trip = null; // { place, follow, left }: how the current way ends
  let flash = 0;

  const near = (a, b) => b + Math.round((a - b) / (Math.PI * 2)) * Math.PI * 2;
  const heading = (dx, dd) => Math.atan2(-dx, dd);

  function go(to, opts = {}) {
    const way = route({ ...pos }, to);
    if (!way) return false;
    const long = way.reduce((a, p, i) => a + Math.hypot(p.x - (i ? way[i - 1].x : pos.x), p.d - (i ? way[i - 1].d : pos.d)), 0);
    trip = { place: opts.place, follow: opts.place ? true : long > 4.5, slow: opts.slow };
    if (calm) {
      Object.assign(pos, { x: to.x, d: to.d, h: to.h });
      eye = pos.h + EYE;
      if (opts.place) {
        yaw = yawTo = opts.place.yaw;
        pitch = pitchTo = opts.place.pitch;
      }
      path = trip = null;
      return true;
    }
    path = way;
    pace = Math.max(0, pace);
    return true;
  }

  function reset() {
    const p = PLACES.hall;
    Object.assign(pos, { x: 0, d: calm ? p.d : 0.95, h: 0 });
    eye = EYE;
    yaw = yawTo = 0;
    pitch = pitchTo = p.pitch;
    walk = pace = 0;
    path = trip = null;
    if (!calm) go(p, { place: p, slow: true });
  }

  // one step in a direction, sliding along walls and around columns
  function stepBy(dx, dd) {
    for (const a of [0, 0.45, -0.45, 0.9, -0.9, 1.3, -1.3]) {
      const c = Math.cos(a);
      const s = Math.sin(a);
      const x = pos.x + (dx * c - dd * s) * c;
      const d = pos.d + (dx * s + dd * c) * c;
      const h = footing(x, d, pos.h);
      if (h === null) continue;
      Object.assign(pos, { x, d, h });
      return Math.hypot(dx, dd) * c;
    }
    return 0;
  }

  function step(dt) {
    if (walk) path = trip = null;
    if (path) {
      const goal = path[path.length - 1];
      let left = 0;
      let last = pos;
      path.forEach(p => {
        left += Math.hypot(p.x - last.x, p.d - last.d);
        last = p;
      });
      const top = trip?.slow ? 1.1 : trip?.place ? 3.4 : 2.7;
      pace += (Math.min(top, 0.25 + left * 1.5) - pace) * (1 - Math.exp(-dt * (left < 2 ? 9 : 2.6)));
      let go = pace * dt;
      while (path && go > 0) {
        const p = path[0];
        const far = Math.hypot(p.x - pos.x, p.d - pos.d);
        const m = Math.min(far, go);
        if (far > 1e-4) {
          const x = pos.x + ((p.x - pos.x) / far) * m;
          const d = pos.d + ((p.d - pos.d) / far) * m;
          pos.h = footing(x, d, pos.h) ?? pos.h;
          pos.x = x;
          pos.d = d;
        }
        stride += m;
        go -= m;
        if (far - m < 0.01) {
          path.shift();
          if (!path.length) path = null;
        }
      }
      if (trip?.follow) {
        const end = trip.place;
        if (end && (!path || left < 2.4)) {
          yawTo = near(yawTo, end.yaw);
          pitchTo = end.pitch;
        } else if (path) {
          // look a couple of metres ahead along the way
          let ahead = 2.2;
          let from = pos;
          let spot = goal;
          for (const p of path) {
            const m = Math.hypot(p.x - from.x, p.d - from.d);
            if (m >= ahead) {
              spot = { x: from.x + ((p.x - from.x) * ahead) / m, d: from.d + ((p.d - from.d) * ahead) / m, h: p.h };
              break;
            }
            ahead -= m;
            from = p;
          }
          if (Math.hypot(spot.x - pos.x, spot.d - pos.d) > 0.5) yawTo = near(yawTo, heading(spot.x - pos.x, spot.d - pos.d));
          const climb = footing(spot.x, spot.d, pos.h + (spot.h > pos.h + 0.3 ? 0.4 : spot.h < pos.h - 0.3 ? -0.4 : 0));
          pitchTo = climb === null ? 0.02 : THREE.MathUtils.clamp((climb - pos.h) * 0.16, -0.16, 0.14) + 0.02;
        }
      }
      if (!path) {
        pace = 0;
        if (!trip?.place) trip = null;
      }
    } else {
      pace += (walk * 2.2 - pace) * (1 - Math.exp(-dt * 7));
      if (Math.abs(pace) > 0.01) {
        const done = stepBy(-Math.sin(yaw) * pace * dt, Math.cos(yaw) * pace * dt);
        stride += done;
        if (done < Math.abs(pace) * dt * 0.05) pace *= 0.5;
      }
    }

    const turnRate = trip?.follow ? 2.6 : 12;
    yaw += (yawTo - yaw) * (1 - Math.exp(-dt * turnRate));
    pitch += (pitchTo - pitch) * (1 - Math.exp(-dt * turnRate));
    eye += (pos.h + EYE - eye) * (1 - Math.exp(-dt * 9));
    camera.position.set(pos.x, eye + (calm ? 0 : Math.sin(stride * 4.4) * 0.013 * Math.min(1, Math.abs(pace))), -pos.d);
    camera.rotation.set(pitch, yaw, 0);
    camera.updateMatrixWorld();
    adapt(dt);

    flash = Math.max(0, flash - dt * (path ? 0.25 : 1.6));
    marker.material.opacity = flash * 0.9;
    viewWing.visible = pos.x > 8.2;
    viewHall.visible = !viewWing.visible;
    reflect();
  }

  const clip = new THREE.Plane();
  const cut = new THREE.Vector4();
  const q = new THREE.Vector4();
  function reflect() {
    const y = camera.position.y;
    LEVELS[0].gain.value = 1 - ramp(y, 3.8, 4.25);
    LEVELS[1].gain.value = ramp(y, 4.3, 4.8);
    const level = y < 4.28 ? LEVELS[0] : LEVELS[1];
    if (!level.gain.value) return;
    mirrorCam.position.set(camera.position.x, 2 * level.h - y, camera.position.z);
    mirrorCam.rotation.set(-camera.rotation.x, camera.rotation.y, 0);
    mirrorCam.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCam.updateMatrixWorld();
    mirrorMat.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(camera.projectionMatrix)
      .multiply(mirrorCam.matrixWorldInverse);
    // cut away everything below the mirror (the near plane is tilted onto it)
    clip.set(new THREE.Vector3(0, 1, 0), -level.h - 0.004).applyMatrix4(mirrorCam.matrixWorldInverse);
    cut.set(clip.normal.x, clip.normal.y, clip.normal.z, clip.constant);
    const e = mirrorCam.projectionMatrix.elements;
    q.set((Math.sign(cut.x) + e[8]) / e[0], (Math.sign(cut.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    cut.multiplyScalar(2 / cut.dot(q));
    [e[2], e[6], e[10], e[14]] = [cut.x, cut.y, cut.z + 1, cut.w];
    mirrorCam.projectionMatrixInverse.copy(mirrorCam.projectionMatrix).invert();

    // both polished floors read this very picture, so neither may be drawn into it
    floors.forEach(m => (m.visible = false));
    marker.visible = false;
    renderer.setRenderTarget(mirror);
    renderer.clear();
    renderer.render(scene, mirrorCam);
    renderer.setRenderTarget(null);
    floors.forEach(m => (m.visible = true));
    marker.visible = true;
  }

  function resize(width, height, ratio) {
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1.05 ? 76 : 58;
    camera.updateProjectionMatrix();
    const size = k => [Math.max(2, Math.round(width * ratio * k)), Math.max(2, Math.round(height * ratio * k))];
    mirror.setSize(...size(small ? 0.45 : 0.5));
    copy.setSize(...size(0.33));
    halo.setSize(...size(0.33));
  }

  /** 0 or 1: everything on; 2 and 3: no glow, for slow machines. */
  const quality = n => (glowing = !small && n < 2);

  const turn = (dYaw, dPitch) => {
    if (trip?.follow) trip = path ? { follow: false } : null;
    yawTo += dYaw;
    pitchTo = THREE.MathUtils.clamp(pitchTo + dPitch, -0.85, 0.95);
  };

  const ray = new THREE.Raycaster();
  /** Walks to the point of the room under (nx, ny) on the screen. */
  function walkTo(nx, ny) {
    ray.setFromCamera({ x: nx, y: ny }, camera);
    const { origin: o, direction: v } = ray.ray;
    let hit = null;
    let above = surface(o.x, -o.z, o.y);
    for (let t = 0.1; t < 45; t += 0.05) {
      const x = o.x + v.x * t;
      const d = -(o.z + v.z * t);
      const y = o.y + v.y * t;
      if (y > 8.8) break;
      const portal = d > 9 && d < 12 && y > F && y < 7.4;
      const inHall = Math.abs(x) < 8 && d > 0 && d < 19.4;
      const inWing = x > 7.9 && x < 26 && d > 8.9 && d < 12.1 && y > F && y < 7.5;
      if (!inHall && !inWing && !(portal && x > 7.9 && x < 8.4)) {
        hit = { x, d, h: Math.max(0, y - 1.7) }; // a wall: walk up to it
        break;
      }
      const floor = surface(x, d, Math.max(y, above));
      if (y <= floor && above > -Infinity) {
        hit = { x, d, h: floor };
        break;
      }
      // the underside of the gallery
      if (inHall && o.y < 3.7 && y > 3.75 && (Math.abs(x) > 4.5 || d < 3.6)) return false;
      above = floor;
    }
    if (!hit) return false;
    let to = { x: hit.x, d: hit.d, h: hit.h };
    if (footing(to.x, to.d, to.h) === null) {
      const n = nearest(hit.x, hit.d, hit.h);
      if (Math.hypot(n.x - hit.x, n.d - hit.d) > 3.5) return false;
      to = { x: n.x, d: n.d, h: n.h };
    }
    if (!go(to)) return false;
    marker.position.set(to.x, to.h + 0.014, -to.d);
    flash = 1;
    return true;
  }

  /** Stands at a named place at once. */
  function jump(name) {
    const p = PLACES[name];
    if (p) at(p.x, p.d, p.h, p.yaw, p.pitch);
  }
  /** Walks to a named place; asked again on the way, goes there at once. */
  let bound = null;
  function visit(name) {
    const p = PLACES[name];
    if (!p) return;
    if (path && bound === name) return jump(name);
    bound = name;
    go(p, { place: p });
  }

  const at = (x, d, h = 0, y = 0, p = 0) => {
    Object.assign(pos, { x, d, h });
    eye = h + EYE;
    path = trip = null;
    pace = 0;
    yaw = yawTo = y;
    pitch = pitchTo = p;
  };
  const room = () => (pos.x > 7.9 ? "wing" : pos.h > 3 ? "upper" : "hall");

  return {
    scene, camera, prepare, step, render, resize, quality, setTime, reset, turn, walkTo, visit, jump, at, room,
    setWalk: d => (walk = d),
    where: () => ({ ...pos, yaw, pitch, moving: !!path }),
    route: (a, b) => route(a, b)
  };
}
