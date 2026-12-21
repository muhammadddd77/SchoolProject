// Real photogrammetry of the block around the gymnasium: Google Photorealistic
// 3D Tiles, streamed with NASA-AMMOS 3DTilesRendererJS. Used only when a Google
// Maps Platform key is set in <meta name="google-maps-key">; otherwise, or if the
// key is rejected, school3d.js falls back to the OpenStreetMap model.
//
// The tiles are re-centred on the school with ReorientationPlugin, which puts
// west along +x and north along +z. Our map data uses east = +x and south = +z,
// so positions from it are turned 180 degrees: (x, z) -> (-x, -z).

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { TilesRenderer } from "3d-tiles-renderer";
import {
  GoogleCloudAuthPlugin,
  GLTFExtensionsPlugin,
  TileCompressionPlugin,
  TilesFadePlugin,
  ReorientationPlugin
} from "3d-tiles-renderer/plugins";

const LAT = 38.580069;
const LON = 68.793269;
const ROOT = "https://tile.googleapis.com/v1/3dtiles/root.json";
const SKY = "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloofendal_48d_partly_cloudy_puresky_1k.hdr";
const LOGO = "https://www.gstatic.com/images/branding/googlelogo/2x/googlelogo_light_color_68x28dp.png";

// Checks the key before any WebGL work, so a bad key costs one request.
async function keyWorks(key) {
  try {
    const r = await fetch(`${ROOT}?key=${encodeURIComponent(key)}`);
    return r.ok;
  } catch (e) {
    return false;
  }
}

/**
 * @returns {Promise<boolean>} true when the Google view is running; false means use the model.
 */
export async function buildGoogle({ stage, canvas, key, calm, small, spots }) {
  if (!(await keyWorks(key))) return false;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const pr = Math.min(window.devicePixelRatio, small ? 1.6 : 2);
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // photographs keep their own colours: no tone mapping
  renderer.toneMapping = THREE.NoToneMapping;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#b9cadb");
  scene.fog = new THREE.Fog("#c9d4de", 1800, 9000);
  new RGBELoader().load(SKY, t => {
    t.mapping = THREE.EquirectangularReflectionMapping;
    scene.background = t;
  });

  const camera = new THREE.PerspectiveCamera(38, 1, 2, 30000);

  const tiles = new TilesRenderer(ROOT);
  tiles.registerPlugin(new GoogleCloudAuthPlugin({ apiToken: key, autoRefreshToken: true }));
  tiles.registerPlugin(new TileCompressionPlugin());
  tiles.registerPlugin(new TilesFadePlugin());
  const draco = new DRACOLoader().setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");
  tiles.registerPlugin(new GLTFExtensionsPlugin({ dracoLoader: draco }));
  tiles.registerPlugin(new ReorientationPlugin({ lat: LAT * THREE.MathUtils.DEG2RAD, lon: LON * THREE.MathUtils.DEG2RAD }));
  tiles.lruCache.maxBytesSize = small ? 0.35 * 2 ** 30 : 0.7 * 2 ** 30;
  scene.add(tiles.group);

  let failed = false;
  tiles.addEventListener("load-error", e => {
    if (!tiles.root) failed = true;
    console.warn("Google 3D tile failed", e.url || "", e.error || "");
  });

  // --- ground height under the school (the tiles sit on the ellipsoid) ------------
  let groundY = null;
  const ray = new THREE.Raycaster();
  const down = new THREE.Vector3(0, -1, 0);
  function probeGround() {
    ray.set(new THREE.Vector3(0, 5000, 0), down);
    const hit = ray.intersectObject(tiles.group, true)[0];
    if (hit) groundY = hit.point.y;
  }

  // --- drone flight (same rhythm as the model view) -----------------------------
  const target = new THREE.Vector3(0, 0, 0);
  const controls = new OrbitControls(camera, canvas);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = 1.38;
  controls.rotateSpeed = 0.5;
  canvas.style.touchAction = "pan-y";

  const sph = new THREE.Spherical(700, 0.15, -Math.PI / 2 - 0.6);
  let flying = true;
  let dragging = false;
  let lastTouch = -10;
  const clock = new THREE.Clock();
  controls.addEventListener("start", () => {
    flying = false;
    dragging = true;
    stage.classList.add("is-dragged");
  });
  controls.addEventListener("end", () => {
    dragging = false;
    lastTouch = clock.elapsedTime;
  });

  let portrait = false;
  const tmp = new THREE.Vector3();
  function droneStep(t, dt) {
    if (!flying && !calm && t - lastTouch > 4 && !dragging) {
      sph.setFromVector3(tmp.copy(camera.position).sub(target));
      flying = true;
    }
    if (!flying) {
      controls.update();
      return;
    }
    const base = portrait ? 190 : 160;
    const radius = base + Math.sin(t * 0.05) * 45;
    const phi = 0.98 + Math.sin(t * 0.04 + 1) * 0.14;
    const k = 1 - Math.exp(-dt * (t < 10 ? 0.45 : 0.3));
    sph.radius += (radius - sph.radius) * k;
    sph.phi += (phi - sph.phi) * k;
    if (!calm) sph.theta += dt * 0.05;
    camera.position.setFromSpherical(sph).add(target);
    camera.position.y += Math.sin(t * 1.1) * 0.25 + Math.sin(t * 2.3) * 0.08;
    camera.lookAt(target);
    controls.target.copy(target);
  }

  // --- pins: same places as the model, turned into the tiles' frame ----------------
  const pins = [];
  Object.entries(spots || {}).forEach(([id, s]) => {
    const el = document.getElementById(id);
    if (el && s) pins.push({ el, local: new THREE.Vector3(-s[0], s[1], -s[2]), pos: new THREE.Vector3() });
  });
  const proj = new THREE.Vector3();
  let W = 1;
  let H = 1;
  function placePins() {
    pins.forEach(({ el, local, pos }) => {
      pos.set(local.x, local.y + (groundY ?? 0), local.z);
      proj.copy(pos).project(camera);
      const on = groundY !== null && proj.z < 1 && Math.abs(proj.x) < 0.9 && proj.y < 0.82 && proj.y > -0.8;
      el.classList.toggle("is-on", on);
      if (on) el.style.transform = `translate3d(${(((proj.x + 1) / 2) * W).toFixed(1)}px, ${(((1 - proj.y) / 2) * H).toFixed(1)}px, 0)`;
    });
  }

  // --- HUD and attribution ----------------------------------------------------------
  const hudTime = document.getElementById("hudTime");
  const hudAlt = document.getElementById("hudAlt");
  const hudDist = document.getElementById("hudDist");
  const hudHead = document.getElementById("hudHead");
  const credit = stage.querySelector(".map-credit");
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  const pad = n => String(n).padStart(2, "0");
  let hudAt = 0;
  let creditText = "";
  function hud(t) {
    if (t - hudAt < 0.1) return;
    hudAt = t;
    const s = Math.floor(t);
    if (hudTime) hudTime.textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(Math.floor((t % 1) * 25))}`;
    if (hudAlt) hudAlt.textContent = `${Math.round(camera.position.y - (groundY ?? 0))} m`;
    if (hudDist) hudDist.textContent = `${Math.round(Math.hypot(camera.position.x, camera.position.z))} m`;
    if (hudHead) {
      camera.getWorldDirection(tmp);
      // west is +x, north is +z in this frame
      const deg = (Math.round((Math.atan2(-tmp.x, tmp.z) * 180) / Math.PI) + 360) % 360;
      hudHead.textContent = `${dirs[Math.round(deg / 45) % 8]} ${String(deg).padStart(3, "0")}°`;
    }
    // data providers change with the visible tiles; Google requires showing them
    const text = tiles.getAttributions().filter(a => a.type === "string").map(a => a.value).join("; ");
    if (credit && text !== creditText) {
      creditText = text;
      credit.textContent = "";
      const logo = document.createElement("img");
      logo.src = LOGO;
      logo.alt = "Google";
      logo.width = 50;
      logo.height = 16;
      credit.append(logo, document.createTextNode(text ? ` ${text}` : ""));
    }
  }

  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    W = width;
    H = height;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    portrait = width / height < 1.05;
    camera.fov = portrait ? 56 : 38;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  let visible = true;
  new IntersectionObserver(entries => (visible = entries[0].isIntersecting)).observe(stage);

  camera.position.setFromSpherical(sph).add(target);
  camera.lookAt(target);

  let frame = 0;
  let readyAt = null;
  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!visible || document.hidden) return;
    const t = clock.elapsedTime;
    frame++;

    // find the ground, then keep refining it while finer tiles arrive
    if (tiles.root && (groundY === null ? frame % 10 === 0 : frame % 120 === 0 && t < 40)) {
      const before = groundY;
      probeGround();
      if (groundY !== null) {
        target.y = groundY + 8;
        if (before === null) camera.position.y += groundY;
      }
    }

    droneStep(t, dt);
    tiles.setResolutionFromRenderer(camera, renderer);
    tiles.setCamera(camera);
    camera.updateMatrixWorld();
    tiles.update();
    renderer.render(scene, camera);
    hud(t);
    placePins();

    if (groundY !== null && tiles.visibleTiles.size > 0 && readyAt === null) {
      readyAt = t;
      stage.dataset.source = "google";
      stage.closest(".building")?.classList.add("is-google");
      stage.classList.add("is-ready");
    }
  });

  // wait until the first tiles show up; give up after 20 s and let the model take over
  const ok = await new Promise(resolve => {
    const t0 = performance.now();
    const check = () => {
      if (readyAt !== null) return resolve(true);
      if (failed || performance.now() - t0 > 20000) return resolve(false);
      setTimeout(check, 250);
    };
    check();
  });
  if (!ok) {
    renderer.setAnimationLoop(null);
    controls.dispose();
    tiles.dispose();
    renderer.dispose();
    stage.classList.remove("is-ready");
  }
  return ok;
}
