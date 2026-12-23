// The gymnasium in Dushanbe, Mirzo Tursunzade St. 76: the first screen of the site and the walk.
//
// facade3d.js   the building and the paving, modelled from the opening video and photos
// yard3d.js     fence and gates, flags, lamps, palms, evening lights
// cars3d.js     parked cars and the traffic
// city3d.js     the district: footprints, storeys and streets from OpenStreetMap
//               (data/district.json, © OpenStreetMap contributors, ODbL)
// sky3d.js      sky, clouds, mountains
// interior3d.js the hall, the stairs, the corridor
//
// Metres around the school: x points east, z points south. The front faces east.
// "day" is midday, "dusk" is the blue hour with the lights on.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { loadFacade, buildFacade, fetchLight } from "./facade3d.js";
import { buildYard } from "./yard3d.js";
import { buildCity } from "./city3d.js";
import { loadCars, buildCars } from "./cars3d.js";
import { buildPlants } from "./plants3d.js";
import { buildSky } from "./sky3d.js";
import { setGlowView, town } from "./lights3d.js";

const wait = ms => new Promise(r => setTimeout(r, ms));
const here = path => new URL(path, document.baseURI);
const mix = (a, b, k) => a + (b - a) * k;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = k => k * k * (3 - 2 * k);
const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

const ZC = 4.725; // axis of the entrance
const WALL = 8; // the plane of the entrance doors
const RAD = Math.PI / 180;

/**
 * The first screen shows the whole school from a little above; nothing of the page lies on it.
 * yaw, far, y, pitch: the camera, turned around the entrance (degrees, metres).
 * cx, top, w: the part of the picture plane, one metre in front of the lens, that the render shows;
 * a: its width / height; keep: which part survives when the box has another shape (0 top, 1 bottom).
 * style.css crops the renders the same way (--keep), so the live picture takes over without a jump.
 */
export const SHOT = {
  wide: { a: 1.35, yaw: 20, far: 87, y: 20, pitch: 4, cx: -0.0237, top: 0.3548, w: 0.9322, keep: 0.66 },
  tall: { a: 0.62, yaw: 40, far: 70, y: 26, pitch: 12, cx: -0.1531, top: 1.0971, w: 1.1095, keep: 0.72 }
};
export const shotOf = (w, h) => (w / h < 1.12 ? "tall" : "wide");

// AgX tone mapping graded like a photograph: deep shadows, full whites.
{
  const chunk = THREE.ShaderChunk.tonemapping_pars_fragment;
  const agx = chunk.match(/vec3 AgXToneMapping\( vec3 color \) \{[\s\S]*?\n\}/)[0];
  const look = agx.replace("AgXToneMapping", "CustomToneMapping").replace(
    /color = AgXOutsetMatrix \* color;/,
    `color = pow( color, vec3( 1.65 ) ) * 1.24;
	float grey = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
	color = clamp( grey + ( color - grey ) * 1.2, 0.0, 1.0 );
	color = AgXOutsetMatrix * color;`
  );
  THREE.ShaderChunk.tonemapping_pars_fragment = chunk.replace(/vec3 CustomToneMapping\( vec3 color \) \{[^}]*\}/, look);
}

const TIME = {
  day: { exposure: 1.35, sun: "#fff0dc", sunI: 5.6, sunPos: [165, 255, 160], fog: [100, 1500], warm: 0, white: 0, leaf: 0 },
  dusk: { exposure: 1.6, sun: "#8fa8d8", sunI: 0, sunPos: [-320, 60, 160], fog: [160, 2600], warm: 1, white: 1.7, leaf: 1 }
};

/**
 * canvas, stage: the picture and the box it fills; veil: the door leaves (class is-on closes them);
 * kind: "day" or "dusk"; onPlace(name): the visitor has come to a place; onStage(on): behind the closed
 * doors the page gives its place to the walk or takes it back; onSlow(): the device is too weak.
 */
export async function openSchool({ canvas, stage, veil, kind, small, calm, onPlace, onStage, onSlow }) {
  const json = (path, spare) =>
    fetch(here(path)).then(r => (r.ok ? r.json() : spare)).catch(() => spare);
  fetchLight(kind);
  const [gltf, vehicles, data, parts] = await Promise.all([
    loadFacade(),
    loadCars().catch(() => null),
    json("data/district.json", { buildings: [], roads: [], areas: [], pois: [] }),
    json("models/school-parts.json", null)
  ]);
  await wait(0);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const pr = Math.min(window.devicePixelRatio, small ? 2.25 : 2);
  renderer.toneMapping = THREE.CustomToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // nothing big moves outside: the shadows are drawn once for each time of day and distance
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  const refresh = () => (renderer.shadowMap.needsUpdate = true);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 1, 7000);
  const CENTRE = new THREE.Vector3(2, 6.6, 4.7);

  const sun = new THREE.DirectionalLight("#fff1dd", 3);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(small ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -72, right: 72, top: 72, bottom: -72, near: 10, far: 900 });
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.05;
  sun.target.position.set(0, 0, 4);
  scene.add(sun, sun.target);
  scene.fog = new THREE.Fog("#c9d3dc", 300, 3600);

  // each part is built in its own task, so the page keeps answering while the town grows
  const sky = buildSky({ renderer, small, sun: { day: TIME.day.sunPos, dusk: TIME.dusk.sunPos } });
  scene.add(sky.dome);
  const plants = buildPlants({ small });
  await wait(0);
  const white = (parts?.masts || []).map(([x, z, dx, dz]) => [x + dx * 2.2, z + dz * 2.2]);
  const city = buildCity(data, { small, plants, white });
  scene.add(city.group);
  await wait(0);
  const facade = buildFacade(gltf, { renderer, small, changed: refresh });
  // the school is drawn first and the leaves last: what they hide from each other is not worked out
  facade.group.renderOrder = -2;
  scene.add(facade.group);
  const yard = parts && buildYard({ parts, plants, small });
  if (yard) scene.add(yard.group);
  const cars = vehicles && buildCars(vehicles, { renderer, city, small, calm });
  if (cars) scene.add(cars.group);
  await wait(0);

  // --- time of day ---------------------------------------------------------------------
  let time = kind;
  let inside = false; // the visitor is in the building
  async function applyTime() {
    const mode = time;
    const t = TIME[mode];
    renderer.toneMappingExposure = t.exposure;
    scene.environment = sky.setTime(mode);
    scene.fog.color.copy(sky.horizon(mode));
    [scene.fog.near, scene.fog.far] = t.fog;
    sun.color.set(t.sun);
    sun.intensity = t.sunI;
    sun.position.set(...t.sunPos);
    town.warm.value.set("#ff9a45").multiplyScalar(t.warm);
    town.white.value.set("#fff0d8").multiplyScalar(t.white);
    town.leaf.value.set("#b9c4d6").multiplyScalar(t.leaf * 0.3);
    city.setTime(mode, t.sunPos);
    yard?.setTime(mode);
    cars?.setTime(mode);
    refresh();
    if (inside) dressInside();
    await facade.setTime(mode);
    if (mode === time) reflect();
  }
  // the windows mirror the street only when the programs for it are ready
  let mirrors = false;
  const reflect = () => mirrors && facade.reflect(scene, cars ? [cars.group] : []);
  const prepared = () => new Promise(done => {
    const look = () => (renderer.info.programs.every(p => p.isReady()) ? done() : setTimeout(look, 40));
    look();
  });
  async function openGlass() {
    facade.rehearse(scene);
    await prepared();
    mirrors = true;
    reflect();
  }
  /** Sends the pictures to the graphics card one by one, so that no frame has to carry them all. */
  async function upload() {
    const pictures = new Set();
    scene.traverse(o => [o.material].flat().forEach(m => m && Object.values(m).forEach(v => v?.isTexture && v.image && !v.isRenderTargetTexture && pictures.add(v))));
    let start = performance.now();
    for (const picture of pictures) {
      renderer.initTexture(picture);
      if (performance.now() - start < 12) continue;
      await wait(0);
      start = performance.now();
    }
  }
  function setTime(next) {
    if (next === time) return Promise.resolve();
    time = next;
    return applyTime().catch(e => console.warn("The light of the facade is missing.", e));
  }

  // --- the picture of the first screen ---------------------------------------------------
  // The camera has three stations: 0 the whole school from above, 1 the foot of the stairs, 2 the doors.
  // Scrolling leads from 0 to 1, the button leads on to 2.
  let W = 1;
  let Hh = 1;
  let shot = SHOT.wide;
  const hero = { p: 0, to: 0, mx: 0, my: 0, tx: 0, ty: 0, t: 0 };

  /** The part of the picture plane that the window shows at a station: centre and width. */
  function frame(station) {
    const aspect = W / Hh;
    if (station === 0) {
      const w = aspect >= shot.a ? shot.w : (shot.w / shot.a) * aspect;
      const h = w / aspect;
      return { cx: shot.cx, cy: shot.top - (shot.w / shot.a - h) * shot.keep - h / 2, w };
    }
    if (station === 1) {
      const w = clamp(aspect * 13, 15.5, 34) / 19; // metres of the wall, 19 m away
      return { cx: 0, cy: w / aspect / 2 - 0.15, w };
    }
    return { cx: 0, cy: 0, w: 0.975 * aspect };
  }
  const STATION = [() => shot, () => ({ yaw: 0, far: 19, y: 3.1, pitch: 0 }), () => ({ yaw: 0, far: 4.4, y: 3.1, pitch: 0 })];
  /** q: 0 to 2 between the stations; yaw, y: how far the head has moved aside (degrees, metres). */
  function pose(q, yaw = 0, y = 0) {
    const i = q < 1 ? 0 : 1;
    const e = q - i;
    const s = Math.sin((e * Math.PI) / 2); // height and turn are settled before the way is over
    const [a, b] = [STATION[i](), STATION[i + 1]()];
    const [fa, fb] = [frame(i), frame(i + 1)];
    const far = a.far * Math.pow(b.far / a.far, e);
    const near = clamp(far - 37, 0.5, shot.a > 1 ? 50 : 20); // what stands before the lens across the street is cut away
    const turn = (mix(a.yaw, b.yaw, s) + yaw) * RAD;
    const tilt = mix(a.pitch, b.pitch, s) * RAD + Math.atan(y / far);
    camera.position.set(WALL + Math.cos(turn) * far, mix(a.y, b.y, s) + y, ZC + Math.sin(turn) * far);
    camera.rotation.set(-tilt, Math.PI / 2 - turn, 0, "YXZ");
    const w = fa.w * Math.pow(fb.w / fa.w, e);
    const h = (w * Hh) / W;
    const cx = mix(fa.cx, fb.cx, s);
    const cy = mix(fa.cy, fb.cy, s);
    camera.projectionMatrix.makePerspective(near * (cx - w / 2), near * (cx + w / 2), near * (cy + h / 2), near * (cy - h / 2), near, 7000, renderer.coordinateSystem);
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
  }
  function heroStep(dt) {
    hero.t += dt;
    const k = 1 - Math.exp(-dt * 3.2);
    hero.mx += (hero.tx - hero.mx) * k;
    hero.my += (hero.ty - hero.my) * k;
    hero.p += (hero.to - hero.p) * (1 - Math.exp(-dt * 7));
    const sway = calm ? 0 : clamp(hero.t / 3);
    pose(smooth(hero.p), hero.mx * -3 + sway * Math.sin(hero.t * 0.23) * 1.3, hero.my * 1.6 + sway * Math.sin(hero.t * 0.17) * 0.5);
  }

  // --- free look around the school, only in the walk ---------------------------------------
  const controls = new OrbitControls(camera, canvas);
  const look = controls.target;
  look.copy(CENTRE);
  controls.enabled = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 14;
  controls.maxDistance = 420;
  controls.minPolarAngle = 0.03;
  controls.maxPolarAngle = 1.6;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.9;
  canvas.style.touchAction = "pan-y";

  // hero: the first screen; dolly: from there to the doors; fly: to a chosen view; free: the visitor steers
  let mode = "hero";
  let move = null;
  const tmp = new THREE.Vector3();
  const portrait = () => W / Hh < 1.05;

  const topAt = (x, z) => city.heights.reduce((m, b) => (b.top > m && x > b.bb[0] - 2 && x < b.bb[2] + 2 && z > b.bb[1] - 2 && z < b.bb[3] + 2 && city.inside(x, z, b.p) ? b.top : m), 1.5);
  // never fly through a building or the ground: tilt up until the lens is clear
  const off = new THREE.Spherical();
  function keepClear() {
    const p = camera.position;
    if (p.y >= topAt(p.x, p.z)) return;
    off.setFromVector3(tmp.copy(p).sub(look));
    for (let i = 0; i < 80 && p.y < topAt(p.x, p.z) && off.phi > 0.05; i++) {
      off.phi -= 0.02;
      p.setFromSpherical(off).add(look);
    }
    camera.lookAt(look);
  }
  // distance at which w x h metres fill the frame
  function fit(w, h) {
    const v = Math.tan((camera.fov * Math.PI) / 360);
    return Math.max(w / 2 / (v * camera.aspect), h / 2 / v);
  }
  const VIEWS = {
    yard: () => (portrait()
      ? { to: [6, 7.5, ZC], dir: [0.86, 0.3, 0.42], dist: Math.min(74, fit(48, 34)) }
      : { to: [6, 6, ZC], dir: [0.8, 0.27, 0.5], dist: fit(74, 34) }),
    top: () => ({ to: [-4, 0, 4], dir: [0.62, 0.86, 0.1], dist: portrait() ? 122 : fit(84, 82) })
  };
  function plain() {
    camera.fov = portrait() ? 54 : 38;
    camera.near = 1;
    camera.updateProjectionMatrix();
  }
  function flyTo(to, sphTo, dur) {
    const from = new THREE.Spherical().setFromVector3(tmp.copy(camera.position).sub(look));
    let turn = (sphTo.theta - from.theta) % (Math.PI * 2);
    if (turn > Math.PI) turn -= Math.PI * 2;
    if (turn < -Math.PI) turn += Math.PI * 2;
    move = { a: look.clone(), b: to.clone(), from, turn, end: sphTo, k: 0, dur: calm ? 0.001 : dur };
    mode = "fly";
  }
  function goView(view, dur = 2.2) {
    const v = VIEWS[view]();
    const s = new THREE.Spherical().setFromVector3(new THREE.Vector3(...v.dir).normalize().multiplyScalar(v.dist));
    if (dur) return flyTo(new THREE.Vector3(...v.to), s, dur);
    plain();
    look.set(...v.to);
    camera.position.setFromSpherical(s).add(look);
    camera.lookAt(look);
    mode = "free";
  }
  // small steps with the arrow keys and the plus and minus keys
  function nudge({ zoom = 1, theta = 0, phi = 0 }) {
    const s = move?.end ? move.end.clone() : new THREE.Spherical().setFromVector3(tmp.copy(camera.position).sub(look));
    if (move?.end) s.theta = move.from.theta + move.turn;
    const to = move?.b ?? look;
    s.radius = clamp(s.radius * zoom, controls.minDistance, controls.maxDistance);
    s.phi = clamp(s.phi + phi, 0.05, 1.6);
    s.theta += theta;
    flyTo(to, s, 0.45);
  }
  controls.addEventListener("start", () => {
    if (mode !== "fly" && mode !== "free") return;
    move = null;
    mode = "free";
  });

  const sph = new THREE.Spherical();
  function cameraStep(dt) {
    if (mode === "hero") return heroStep(dt);
    if (mode === "dolly") {
      move.k = Math.min(1, move.k + dt / move.dur);
      const e = ease(move.k);
      return pose(mix(move.from, 2, e), hero.mx * -3 * (1 - e), hero.my * 1.6 * (1 - e));
    }
    if (mode === "fly") {
      move.k = Math.min(1, move.k + dt / move.dur);
      const e = ease(move.k);
      look.lerpVectors(move.a, move.b, e);
      sph.radius = move.from.radius * Math.pow(move.end.radius / move.from.radius, e);
      sph.phi = mix(move.from.phi, move.end.phi, e);
      sph.theta = move.from.theta + move.turn * e;
      camera.position.setFromSpherical(sph).add(look);
      camera.lookAt(look);
      keepClear();
      if (move.k === 1) {
        move = null;
        mode = "free";
      }
      return;
    }
    controls.update();
    keepClear();
  }

  // --- the walk: outside, in the hall, on the second floor, in the corridor ------------------
  let rooms = null;
  let busy = false;
  let touring = false;
  let flying = false; // the walk begins on the first screen
  let spot = "";
  const say = place => {
    if (place === spot) return;
    spot = place;
    onPlace?.(place);
  };
  async function cover() {
    veil.classList.add("is-on");
    await wait(calm ? 60 : 640);
    if (mode === "hero" || mode === "dolly") {
      onStage?.(touring);
      resize();
    }
  }
  const uncover = () => veil.classList.remove("is-on");

  // what is seen through the windows of the hall: this very street, from the entrance
  let streetShot = null;
  function streetView(which) {
    const w = small ? 1024 : 2048;
    streetShot = streetShot || new THREE.WebGLRenderTarget(w, w / 2, { type: THREE.HalfFloatType, samples: 4 });
    const eye = new THREE.PerspectiveCamera(66, 2, 1, 5000);
    eye.position.set(15.5, 4, ZC);
    eye.lookAt(80, 4, ZC);
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(streetShot);
    renderer.render(scene, eye);
    renderer.setRenderTarget(was);
    return { texture: streetShot.texture, exposure: TIME[which].exposure };
  }
  const dressInside = () => rooms.setTime(time);
  const INSIDE = ["hall", "upper", "wing"];
  function loadRooms() {
    return import("./interior3d.js").then(({ buildInterior }) => {
      rooms = rooms || buildInterior({ renderer, small, calm, street: streetView, changed: () => inside && dressInside() });
      rooms.resize(W, Hh, renderer.getPixelRatio());
      return rooms.prepare(time);
    });
  }
  async function enter(place) {
    busy = true;
    controls.enabled = false;
    // the rooms load while the camera flies up to the doors
    const opening = loadRooms();
    opening.catch(() => {});
    if (mode === "hero" && place === "hall" && flying && !calm) {
      move = { k: 0, from: smooth(hero.p), dur: 2.9 - 1.3 * hero.p };
      mode = "dolly";
      await wait(move.dur * 720);
    }
    await cover();
    try {
      await opening;
      rooms.reset();
      rooms.resize(W, Hh, renderer.getPixelRatio());
      if (place !== "hall") rooms.jump(place);
      inside = true;
      move = null;
      settled = false;
      before = count = 0;
      outside = level;
      rooms.quality(Math.max(1, level));
      dressInside();
      await wait(120); // let a few frames through before the reveal
    } catch (e) {
      console.warn("The hall could not be opened.", e);
      step.out();
      goView("yard", 0);
      say("yard");
    }
    busy = false;
    uncover();
  }
  const step = {
    // back to the street: the lens, the colours and the quality of the outdoor picture
    out() {
      inside = false;
      rooms?.setWalk(0);
      renderer.toneMappingExposure = TIME[time].exposure;
      plain();
      controls.enabled = true;
      setLevel(outside);
    }
  };
  /** Goes to a place: yard, top, hall, upper, wing. */
  async function go(place) {
    if (busy) return;
    if (INSIDE.includes(place)) {
      if (inside) return rooms.visit(place);
      return enter(place);
    }
    if (!inside && mode !== "hero") {
      say(place);
      return goView(place);
    }
    busy = true;
    await cover();
    if (inside) step.out();
    say(place);
    controls.enabled = true;
    goView(place, 0);
    busy = false;
    uncover();
  }
  async function openTour(place = "hall", fly = false) {
    if (touring) return;
    touring = true;
    flying = fly;
    canvas.style.touchAction = "none";
    await go(place);
  }
  async function closeTour() {
    if (!touring) return;
    while (busy) await wait(60);
    touring = false;
    veil.classList.add("is-on");
    await wait(calm ? 60 : 640);
    if (inside) step.out();
    onStage?.(false);
    move = null;
    mode = "hero";
    controls.enabled = false;
    spot = "";
    canvas.style.touchAction = "pan-y";
    hero.t = 0;
    hero.p = hero.to;
    resize();
    setTimeout(uncover, 80);
  }

  // drag to look around, tap the floor to walk there
  let drag = null;
  canvas.addEventListener("pointerdown", e => {
    if (!inside) return;
    canvas.setPointerCapture(e.pointerId);
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, at: performance.now() };
  });
  canvas.addEventListener("pointermove", e => {
    if (!inside || !drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    drag.x = e.clientX;
    drag.y = e.clientY;
    drag.far += Math.abs(dx) + Math.abs(dy);
    const k = (rooms.camera.fov * Math.PI) / 180 / Hh;
    rooms.turn(dx * k * 1.15, dy * k * 1.15);
  });
  const drop = e => {
    if (!inside || !drag || drag.id !== e.pointerId) return;
    const tap = e.type === "pointerup" && drag.far < 8 && performance.now() - drag.at < 450;
    drag = null;
    if (!tap) return;
    const r = canvas.getBoundingClientRect();
    rooms.walkTo(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2);
  };
  canvas.addEventListener("pointerup", drop);
  canvas.addEventListener("pointercancel", drop);

  const WALK = { ArrowUp: 1, KeyW: 1, ArrowDown: -1, KeyS: -1 };
  const TURN = { ArrowLeft: 0.16, KeyA: 0.16, ArrowRight: -0.16, KeyD: -0.16 };
  const ORBIT = {
    ArrowLeft: { theta: -0.3 }, ArrowRight: { theta: 0.3 }, ArrowUp: { phi: -0.14 }, ArrowDown: { phi: 0.14 },
    Equal: { zoom: 0.8 }, NumpadAdd: { zoom: 0.8 }, Minus: { zoom: 1.25 }, NumpadSubtract: { zoom: 1.25 }
  };
  window.addEventListener("keydown", e => {
    if (!touring || busy || e.ctrlKey || e.metaKey || e.altKey) return;
    if (inside && WALK[e.code]) rooms.setWalk(WALK[e.code]);
    else if (inside && TURN[e.code]) rooms.turn(TURN[e.code], 0);
    else if (!inside && ORBIT[e.code]) nudge(ORBIT[e.code]);
    else return;
    e.preventDefault();
  });
  window.addEventListener("keyup", e => {
    if (inside && WALK[e.code]) rooms.setWalk(0);
  });
  window.addEventListener("blur", () => rooms?.setWalk(0));

  // --- size and quality -------------------------------------------------------------------
  // When frames are slow, fewer pixels are drawn. If that brings nothing (a screen that is held
  // at 30 frames), the step is taken back. A device that is still slow at the end gets the render.
  let level = 0;
  let avg = 16;
  let before = 0;
  let count = 0;
  let settled = false;
  let warm = false; // the pace is judged after the preparations, they say nothing about the device
  let outside = 0; // the level to go back to on leaving the building
  let bad = 0;
  let last = performance.now();
  const STEPS = [1, 0.84, 0.7, 0.58];
  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    W = width;
    Hh = height;
    shot = SHOT[shotOf(W, Hh)];
    const most = Math.min(pr, Math.sqrt((small ? 1.35e6 : 2.6e6) / (width * height)));
    const ratio = Math.max(Math.min(1, pr), most * STEPS[level]);
    renderer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    setGlowView(width * ratio, height * ratio);
    camera.aspect = width / height;
    if (mode === "free" || mode === "fly") plain();
    else if (mode === "hero") {
      pose(smooth(hero.p));
    }
    rooms?.resize(width, height, ratio);
  }
  function setLevel(n) {
    level = n;
    if (inside) rooms.quality(Math.max(1, n));
    resize();
  }
  function adapt() {
    const at = performance.now();
    const ms = at - last;
    last = at;
    if (document.hidden || ms > 400) return;
    avg += (ms - avg) * 0.04;
    bad = level === 3 && avg > 58 ? bad + 1 : 0;
    if (bad > 90 && !touring) return onSlow?.();
    if (settled || !warm || count < 110) return;
    if (before && avg > before * 0.9 && avg < 45) {
      setLevel(level - 1);
      settled = true;
    } else if (avg > (inside ? 20 : 26) && level < 3) {
      before = avg;
      setLevel(level + 1);
    } else before = 0;
    count = 0;
  }

  // --- loop -------------------------------------------------------------------------------
  let shown = true;
  const clock = new THREE.Clock();
  function tick() {
    const dt = Math.min(clock.getDelta(), 0.05);
    // the first screen rests once the page has covered it
    if (document.hidden || (!touring && (!shown || (hero.to >= 1 && hero.p > 0.995)))) return;
    const t = clock.elapsedTime;
    count++;
    adapt();
    if (inside) {
      rooms.step(dt);
      say(rooms.room());
      rooms.render();
      return;
    }
    cameraStep(dt);
    // close to the school the shadows are fine, from far away they reach further
    const reach = camera.position.distanceTo(CENTRE) < 150 ? 72 : 190;
    if (reach !== sun.shadow.camera.right) {
      Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
      sun.shadow.camera.updateProjectionMatrix();
      refresh();
    }
    yard?.step(t);
    plants.step(t);
    cars?.step(dt, camera);
    renderer.render(scene, camera);
  }

  resize();
  await document.fonts?.ready;
  await applyTime();
  resize();
  pose(0, 0, 0);
  // the programs are prepared before the first frame is shown, so the change from the render is smooth
  renderer.compile(scene, camera);
  await upload();
  await prepared();
  renderer.render(scene, camera);
  new ResizeObserver(resize).observe(stage);
  new IntersectionObserver(list => (shown = list.at(-1).isIntersecting)).observe(stage);
  clock.getDelta();
  renderer.setAnimationLoop(tick);
  const glass = wait(300).then(openGlass).catch(e => console.warn("The windows do not mirror the street.", e)).then(() => {
    warm = true;
    avg = 16;
    before = count = 0;
  });
  // the light of the other time of day, so that the switch is instant
  setTimeout(() => facade.ready(time === "day" ? "dusk" : "day").catch(() => {}), 5000);

  return {
    setTime,
    /** How far the page has been scrolled over the first screen, 0 to 1. */
    progress: v => (hero.to = calm ? 0 : clamp(v)),
    /** The pointer over the first screen, -1 to 1 each way. */
    point: (x, y) => ([hero.tx, hero.ty] = [clamp(x, -1, 1), clamp(y, -1, 1)]),
    openTour, closeTour, go, resize,
    walk: d => rooms?.setWalk(d),
    stop() {
      renderer.setAnimationLoop(null);
      renderer.dispose();
    },
    debug: { glass, THREE, renderer, scene, camera, look, sun, sky, city, cars, facade, yard, plants, town, TIME, SHOT, hero, pose, frame, tick, setLevel, goView, applyTime, rooms: () => rooms, loadRooms, stats: () => ({ avg, level, inside, mode, count }), setMode: m => (mode = m) }
  };
}
