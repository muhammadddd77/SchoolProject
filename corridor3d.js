// The ground-floor corridor behind the entrance doors.
//
// Loaded only when the visitor presses "Go inside". The finishes follow photos
// taken in the gymnasium: white tile with a honey border, the glazed award
// cabinet, zebra blinds, ceiling panels, the granite staircase, gold lattice
// and glass railings. The layout itself is a model, not a survey.
//
// Metres; the entrance doors are at z = 0 and the corridor runs toward -z.

import * as THREE from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const L = 30; // corridor length
const W = 4.4;
const H = 3.5;
const HX = 6.4; // half width of the staircase hall
const HH = 6; // hall height
const BACK = -39.2; // back wall of the hall
const EYE = 1.62;

let seed = 77003;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const range = (a, b) => a + rand() * (b - a);

function canvasOf(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  return c;
}

function tex(c, { srgb = true, repeat = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function grain(g, w, h, amount) {
  const img = g.getImageData(0, 0, w, h);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rand() - 0.5) * amount;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

// --- textures ---------------------------------------------------------------

// 2.4 x 2.4 m: 4 x 4 polished tiles with faint veins and grey joints
function floorMap() {
  return canvasOf(1024, 1024, (g, S) => {
    const s = S / 4;
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 4; j++) {
        const v = 226 + rand() * 9;
        g.fillStyle = `rgb(${v},${v - 1},${v - 5})`;
        g.fillRect(i * s, j * s, s, s);
        g.save();
        g.beginPath();
        g.rect(i * s, j * s, s, s);
        g.clip();
        for (let k = 0; k < 5; k++) {
          g.strokeStyle = `rgba(150,146,140,${0.05 + rand() * 0.08})`;
          g.lineWidth = 1 + rand() * 5;
          g.beginPath();
          let x = i * s + rand() * s;
          let y = j * s;
          g.moveTo(x, y);
          while (y < (j + 1) * s) {
            x += (rand() - 0.45) * 46;
            y += 24 + rand() * 24;
            g.lineTo(x, y);
          }
          g.stroke();
        }
        g.restore();
      }
    grain(g, S, S, 5);
    g.fillStyle = "#a9a69f";
    for (let i = 0; i < 4; i++) {
      g.fillRect(i * s - 1.5, 0, 3, S);
      g.fillRect(0, i * s - 1.5, S, 3);
    }
  });
}

function plasterMap(base, amount = 7) {
  return canvasOf(512, 512, (g, S) => {
    g.fillStyle = base;
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = rand() < 0.5 ? "rgba(255,255,255,.045)" : "rgba(90,80,70,.022)";
      g.beginPath();
      g.ellipse(rand() * S, rand() * S, 12 + rand() * 60, 6 + rand() * 24, rand() * 3, 0, 7);
      g.fill();
    }
    grain(g, S, S, amount);
  });
}

function graniteMap() {
  return canvasOf(512, 512, (g, S) => {
    g.fillStyle = "#8d8a84";
    g.fillRect(0, 0, S, S);
    const tones = ["#5b5854", "#3e3c3a", "#b9b5ae", "#a39f97", "#d2cec6", "#75716b"];
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = tones[Math.floor(rand() * tones.length)];
      const r = 1 + rand() * 3.4;
      g.fillRect(rand() * S, rand() * S, r, r * (0.6 + rand() * 0.8));
    }
  });
}

function woodMap(base, dark) {
  return canvasOf(512, 1024, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 170; i++) {
      g.strokeStyle = dark;
      g.globalAlpha = 0.04 + rand() * 0.13;
      g.lineWidth = 0.6 + rand() * 3;
      const x = rand() * w;
      const a = rand() * 14;
      g.beginPath();
      for (let y = 0; y <= h; y += 32) g.lineTo(x + Math.sin(y * 0.006 + i) * a, y);
      g.stroke();
    }
    g.globalAlpha = 1;
    grain(g, w, h, 7);
  });
}

// 1.2 x 1.2 m of suspended ceiling, 2 x 2 pressed panels
function ceilingMap() {
  return canvasOf(512, 512, (g, S) => {
    g.fillStyle = "#eceae4";
    g.fillRect(0, 0, S, S);
    const step = S / 32;
    for (let i = 0; i < 32; i++)
      for (let j = 0; j < 32; j++) {
        g.fillStyle = (i + j) % 2 ? "rgba(120,116,108,.10)" : "rgba(255,255,255,.35)";
        g.beginPath();
        g.ellipse((i + 0.5) * step, (j + 0.5) * step, step * 0.4, step * 0.26, (i + j) % 2 ? 0.8 : -0.8, 0, 7);
        g.fill();
      }
    for (let i = 0; i < 2; i++) {
      const p = (i * S) / 2;
      g.fillStyle = "#c9c6bf";
      g.fillRect(p - 5, 0, 10, S);
      g.fillRect(0, p - 5, S, 10);
      g.fillStyle = "#fbfaf7";
      g.fillRect(p - 3, 0, 6, S);
      g.fillRect(0, p - 3, S, 6);
    }
  });
}

// ceiling lamp with four tubes, as in the classrooms
function lampMap() {
  return canvasOf(256, 256, (g, S) => {
    g.fillStyle = "#8f8d88";
    g.fillRect(0, 0, S, S);
    for (let i = 0; i < 4; i++) {
      const x = ((i + 0.5) * S) / 4;
      const grad = g.createLinearGradient(x - 30, 0, x + 30, 0);
      grad.addColorStop(0, "#aaa");
      grad.addColorStop(0.3, "#fff");
      grad.addColorStop(0.7, "#fff");
      grad.addColorStop(1, "#aaa");
      g.fillStyle = grad;
      g.fillRect(x - 26, 10, 52, S - 20);
    }
  });
}

// gold girih lattice over pale plaster; one repeat is one star
function latticeMaps() {
  const S = 512;
  const draw = (line, bg, width) =>
    canvasOf(S, S, g => {
      g.fillStyle = bg;
      g.fillRect(0, 0, S, S);
      g.strokeStyle = line;
      g.lineWidth = width;
      g.lineJoin = "miter";
      const star = (cx, cy, R, r) => {
        g.beginPath();
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2;
          const q = i % 2 ? r : R;
          g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q);
        }
        g.closePath();
        g.stroke();
      };
      for (const [x, y] of [[S / 2, S / 2], [0, 0], [S, 0], [0, S], [S, S]]) {
        star(x, y, S * 0.36, S * 0.24);
        star(x, y, S * 0.17, S * 0.1);
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2;
          g.beginPath();
          g.moveTo(x + Math.cos(a) * S * 0.17, y + Math.sin(a) * S * 0.17);
          g.lineTo(x + Math.cos(a) * S * 0.5, y + Math.sin(a) * S * 0.5);
          g.stroke();
        }
      }
    });
  return {
    map: tex(draw("#d0a64a", "#eee9de", 17)),
    metalnessMap: tex(draw("#0000ff", "#000000", 17), { srgb: false }),
    bumpMap: tex(draw("#ffffff", "#000000", 15), { srgb: false })
  };
}

// the yard outside, out of focus
function outsideMap(night) {
  return canvasOf(512, 256, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    (night ? ["#1a2547", "#3a3a5c", "#54415a"] : ["#a9cdf0", "#dcebf7", "#f3f3ea"]).forEach((c, i) => sky.addColorStop(i / 2, c));
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    g.filter = "blur(7px)";
    for (let i = 0; i < 26; i++) {
      const x = rand() * w;
      const r = 16 + rand() * 34;
      g.fillStyle = night ? `rgba(18,28,34,.8)` : `hsla(${88 + rand() * 26},${30 + rand() * 20}%,${36 + rand() * 20}%,.75)`;
      g.beginPath();
      g.ellipse(x, h * 0.72 + rand() * 40, r, r * 1.15, 0, 0, 7);
      g.fill();
    }
    g.fillStyle = night ? "#222532" : "#c9bba6";
    g.fillRect(0, h * 0.9, w, h * 0.1);
    if (night)
      for (let i = 0; i < 16; i++) {
        g.fillStyle = `rgba(255,${190 + rand() * 40},120,.8)`;
        g.fillRect(rand() * w, h * (0.42 + rand() * 0.3), 7, 9);
      }
    g.filter = "none";
  });
}

// a framed diploma: the text is only grey lines
function diplomaMap() {
  return canvasOf(1024, 256, (g, w, h) => {
    const n = 5;
    const s = w / n;
    const frames = ["#c79a3c", "#3b2417", "#c79a3c", "#171717", "#7d1f2a"];
    for (let i = 0; i < n; i++) {
      const x = i * s;
      g.fillStyle = frames[i];
      g.fillRect(x, 0, s, h);
      g.fillStyle = "#fbf7ea";
      g.fillRect(x + 12, 12, s - 24, h - 24);
      g.strokeStyle = "#c9a24d";
      g.lineWidth = 3;
      g.strokeRect(x + 22, 22, s - 44, h - 44);
      g.fillStyle = i % 2 ? "#a92f2f" : "#b98a2c";
      g.fillRect(x + 56, 66, s - 112, 13);
      g.fillStyle = "#8f8c86";
      for (let k = 0; k < 5; k++) g.fillRect(x + 42 + (k % 2) * 10, 100 + k * 17, s - 84 - (k % 2) * 20, 4);
      g.fillStyle = "#c0392b";
      g.beginPath();
      g.arc(x + s - 58, h - 52, 13, 0, 7);
      g.fill();
    }
  });
}

function signMap(text, { w = 2048, h = 192, bg = "#2a150d", fg = "#e2b13c", font = "italic 700 118px Georgia, serif" } = {}) {
  return canvasOf(w, h, g => {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    g.fillStyle = fg;
    g.font = font;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const words = text.split("|");
    words.forEach((t, i) => g.fillText(t, (w * (i + 0.5)) / words.length, h / 2 + 4, w / words.length - 60));
  });
}

// soft dark gradient for contact shadows (round) and room corners (edge)
const blob = () =>
  canvasOf(128, 128, (g, S) => {
    const r = g.createRadialGradient(S / 2, S / 2, 6, S / 2, S / 2, S / 2);
    r.addColorStop(0, "rgba(30,24,18,.62)");
    r.addColorStop(0.55, "rgba(30,24,18,.26)");
    r.addColorStop(1, "rgba(30,24,18,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, S, S);
  });
const edge = () =>
  canvasOf(4, 128, (g, w, h) => {
    const r = g.createLinearGradient(0, h, 0, 0);
    r.addColorStop(0, "rgba(40,32,24,.34)");
    r.addColorStop(0.35, "rgba(40,32,24,.13)");
    r.addColorStop(1, "rgba(40,32,24,0)");
    g.fillStyle = r;
    g.fillRect(0, 0, w, h);
  });

// --- the scene --------------------------------------------------------------

export function buildCorridor({ renderer, small, calm }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 1, 0.08, 90);
  camera.rotation.order = "YXZ";

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  pmrem.dispose();

  const std = o => new THREE.MeshStandardMaterial(o);
  const wood = tex(woodMap("#8a5530", "#3a1d0c"));
  const oak = tex(woodMap("#b98350", "#6b4122"));
  const granite = tex(graniteMap());
  const lampTex = tex(lampMap());
  const lattice = latticeMaps();
  const diplomas = tex(diplomaMap(), { repeat: false });
  const M = {
    wall: std({ map: tex(plasterMap("#f3f0e9")), roughness: 0.92 }),
    dado: std({ map: tex(plasterMap("#e6d3a6", 6)), roughness: 0.6 }),
    marble: std({ map: tex(plasterMap("#e4e0da", 12)), roughness: 0.5 }),
    trim: std({ color: "#fbfaf6", roughness: 0.45 }),
    pvc: std({ color: "#ffffff", roughness: 0.28 }),
    ceiling: std({ map: tex(ceilingMap()), roughness: 0.95 }),
    lamp: std({ color: "#000", emissive: "#fff6e6", emissiveMap: lampTex, emissiveIntensity: 2.4 }),
    border: std({ map: tex(plasterMap("#c9924a", 16)), roughness: 0.22 }),
    wood: std({ map: wood, roughness: 0.42 }),
    oak: std({ map: oak, roughness: 0.45 }),
    dark: std({ color: "#2c1810", roughness: 0.35 }),
    granite: std({ map: granite, roughness: 0.3 }),
    nosing: std({ color: "#d7d3cb", roughness: 0.3 }),
    lattice: std({ ...lattice, metalness: 0.9, roughness: 0.34, bumpScale: 2.2 }),
    gold: std({ color: "#d3a13a", metalness: 1, roughness: 0.24 }),
    steel: std({ color: "#d9dcdf", metalness: 1, roughness: 0.18 }),
    glass: std({ color: "#dcebee", roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.1, depthWrite: false }),
    pane: std({ color: "#ffffff", roughness: 0.03, transparent: true, opacity: 0.045, depthWrite: false }),
    mat: std({ color: "#34373d", roughness: 1, envMapIntensity: 0.2 }),
    blind: std({ color: "#7a5336", roughness: 0.85, side: THREE.DoubleSide }),
    sheer: std({ color: "#f0e3cf", roughness: 0.9, transparent: true, opacity: 0.62, side: THREE.DoubleSide }),
    pot: std({ color: "#f4f3ef", roughness: 0.32 }),
    soil: std({ color: "#3a2a1e", roughness: 1 }),
    leaf: std({ color: "#3f7d3c", roughness: 0.55, side: THREE.DoubleSide }),
    diploma: std({ map: diplomas, roughness: 0.4 }),
    caseBack: std({ color: "#eceae6", roughness: 0.6, emissive: "#fff1da", emissiveIntensity: 0.12 }),
    outside: new THREE.MeshBasicMaterial({ map: tex(outsideMap(false), { repeat: false }), toneMapped: true })
  };
  const outDay = M.outside.map;
  const outNight = tex(outsideMap(true), { repeat: false });

  // geometry is collected per material and merged, so the room takes few draw calls
  const bins = new Map();
  const v = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const q = new THREE.Quaternion();
  const eul = new THREE.Euler();
  const mat4 = new THREE.Matrix4();
  function put(material, geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    g.applyMatrix4(mat4.compose(v.set(x, y, z), q.setFromEuler(eul.set(rx, ry, rz)), one));
    if (!bins.has(material)) bins.set(material, []);
    bins.get(material).push(g);
  }
  // box with texture coordinates in metres
  function box(material, w, h, d, x, y, z, { uv = 1, rx = 0, ry = 0, rz = 0, fit = false } = {}) {
    const g = new THREE.BoxGeometry(w, h, d);
    if (!fit) {
      const a = g.attributes.uv;
      const size = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
      for (let i = 0; i < 24; i++) a.setXY(i, (a.getX(i) * size[i >> 2][0]) / uv, (a.getY(i) * size[i >> 2][1]) / uv);
    }
    put(material, g, x, y, z, rx, ry, rz);
  }
  function plane(material, w, h, x, y, z, { uv = 1, rx = 0, ry = 0, fit = false } = {}) {
    const g = new THREE.PlaneGeometry(w, h);
    if (!fit) {
      const a = g.attributes.uv;
      for (let i = 0; i < 4; i++) a.setXY(i, (a.getX(i) * w) / uv, (a.getY(i) * h) / uv);
    }
    put(material, g, x, y, z, rx, ry);
  }
  const rod = (material, r, len, x, y, z, rx = 0, rz = 0) => put(material, new THREE.CylinderGeometry(r, r, len, 10), x, y, z, rx, 0, rz);

  const X = W / 2;
  const right = -Math.PI / 2; // faces -x
  const left = Math.PI / 2; // faces +x

  // --- walls: windows on the left, doors on the right ---
  const WIN = { w: 2, y0: 0.95, y1: 2.85 };
  const windows = Array.from({ length: 7 }, (_, i) => -3.4 - i * 3.9);
  {
    const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(L, 0), new THREE.Vector2(L, H), new THREE.Vector2(0, H)]);
    windows.forEach(z => {
      const a = -z - WIN.w / 2;
      const b = -z + WIN.w / 2;
      s.holes.push(new THREE.Path([[a, WIN.y0], [a, WIN.y1], [b, WIN.y1], [b, WIN.y0]].map(p => new THREE.Vector2(...p))));
    });
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.34, bevelEnabled: false });
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
    // shape x runs along -z, extrusion goes outward
    put(M.wall, g, -X, 0, 0, 0, Math.PI / 2);
    // the extrusion now points to +x; shift it behind the wall plane
    const w = bins.get(M.wall).at(-1);
    w.translate(-0.34, 0, 0);
  }
  plane(M.wall, L, H, X, H / 2, -L / 2, { ry: right, uv: 3 });

  windows.forEach((z, i) => {
    const x = -X - 0.2;
    const mid = (WIN.y0 + WIN.y1) / 2;
    const h = WIN.y1 - WIN.y0;
    [-1, 1].forEach(k => box(M.pvc, 0.07, h, 0.08, x, mid, z + k * (WIN.w / 2 - 0.04)));
    box(M.pvc, 0.07, h, 0.1, x, mid, z);
    box(M.pvc, 0.07, 0.08, WIN.w, x, WIN.y1 - 0.04, z);
    box(M.pvc, 0.07, 0.08, WIN.w, x, WIN.y0 + 0.04, z);
    box(M.pvc, 0.03, 0.14, 0.03, x + 0.05, mid, z + 0.05);
    plane(M.glass, WIN.w, h, x, mid, z, { ry: left });
    plane(M.outside, 5.2, 3.4, -X - 1.9, 1.95, z, { ry: left, fit: true });
    box(M.granite, 0.5, 0.045, WIN.w + 0.2, -X + 0.02, WIN.y0 - 0.02, z);
    // zebra blind, half lowered
    const drop = [0.75, 0.95, 0.6, 0.85, 1.05, 0.7, 0.9][i];
    box(M.trim, 0.09, 0.09, WIN.w - 0.04, -X - 0.05, WIN.y1 - 0.05, z);
    for (let y = 0.1; y < drop; y += 0.15) {
      box(M.blind, 0.008, 0.085, WIN.w - 0.1, -X - 0.05, WIN.y1 - y - 0.04, z);
      box(M.sheer, 0.006, 0.065, WIN.w - 0.1, -X - 0.05, WIN.y1 - y - 0.115, z);
    }
    box(M.trim, 0.03, 0.03, WIN.w - 0.1, -X - 0.05, WIN.y1 - drop - 0.05, z);
    // radiator
    for (let k = 0; k < 15; k++) box(M.pvc, 0.085, 0.5, 0.066, -X + 0.1, 0.44, z - 0.56 + k * 0.08);
    box(M.pvc, 0.05, 0.03, 1.24, -X + 0.1, 0.24, z);
    box(M.pvc, 0.05, 0.03, 1.24, -X + 0.1, 0.65, z);
  });

  // ivory dado with a white rail, broken by doors and the cabinet
  const doors = [-3.2, -9.7, -20.3, -26.6];
  const CASE = { z: -14.9, w: 6.2 };
  const gaps = doors.map(z => [z - 0.68, z + 0.68]).concat([[CASE.z - CASE.w / 2, CASE.z + CASE.w / 2]]).sort((a, b) => b[1] - a[1]);
  const DADO = 0.9;
  const rail = (sx, z0, z1) => {
    const len = z0 - z1;
    const z = (z0 + z1) / 2;
    if (len < 0.05) return;
    box(M.dado, 0.02, DADO, len, sx * (X - 0.01), DADO / 2, z, { uv: 2 });
    box(M.trim, 0.045, 0.06, len, sx * (X - 0.022), DADO, z);
    box(M.trim, 0.035, 0.13, len, sx * (X - 0.018), 0.065, z);
  };
  rail(-1, 0, -L);
  let from = 0;
  gaps.forEach(([a, b]) => {
    rail(1, from, b);
    from = a;
  });
  rail(1, from, -L);
  // cornices
  [-1, 1].forEach(k => {
    box(M.trim, 0.09, 0.05, L, k * (X - 0.045), H - 0.025, -L / 2);
    box(M.trim, 0.05, 0.1, L, k * (X - 0.025), H - 0.09, -L / 2);
  });

  // gold lattice strips on the piers between windows
  windows.slice(0, -1).forEach(z => {
    const c = z - 1.95;
    box(M.trim, 0.03, 2.06, 0.62, -X + 0.015, 2.06, c);
    plane(M.lattice, 0.44, 1.88, -X + 0.034, 2.06, c, { ry: left, uv: 0.44 });
  });

  // doors
  doors.forEach(z => {
    const x = X - 0.03;
    box(M.wood, 0.05, 2.12, 0.96, x, 1.06, z, { uv: 1.1 });
    [-1, 1].forEach(k => box(M.wood, 0.09, 2.26, 0.13, x - 0.01, 1.13, z + k * 0.55, { uv: 1.1 }));
    box(M.wood, 0.09, 0.14, 1.23, x - 0.01, 2.2, z, { uv: 1.1 });
    [[0.62, 0.72], [1.55, 0.86]].forEach(([y, h]) => {
      box(M.dark, 0.012, h + 0.04, 0.66, x - 0.024, y, z);
      box(M.wood, 0.03, h - 0.04, 0.58, x - 0.022, y, z, { uv: 0.9 });
    });
    box(M.steel, 0.012, 0.2, 0.045, x - 0.032, 1.02, z + 0.42);
    rod(M.steel, 0.011, 0.13, x - 0.075, 1.06, z + 0.37, Math.PI / 2);
    rod(M.steel, 0.011, 0.05, x - 0.05, 1.06, z + 0.43, 0, Math.PI / 2);
  });

  // award cabinet: "Дастовардҳои гимназия"
  {
    const { z, w } = CASE;
    const d = 0.42;
    const h = 2.75;
    const x = X - d;
    plane(M.caseBack, w, h, X - 0.012, h / 2, z, { ry: right });
    box(M.dark, d, 0.42, w, X - d / 2, 0.21, z);
    box(M.dark, d, 0.42, w, X - d / 2, h - 0.05, z);
    const cols = 5;
    for (let i = 0; i <= cols; i++) box(M.dark, d, h, 0.07, X - d / 2, h / 2, z - w / 2 + (i * w) / cols);
    const shelves = [0.92, 1.42, 1.92];
    shelves.forEach(y => box(M.pane, d - 0.04, 0.012, w - 0.1, X - d / 2, y, z));
    plane(M.pane, w, h - 0.7, x + 0.01, 1.42, z, { ry: right });
    const heading = std({ map: tex(signMap("ДАСТОВАРДҲОИ|ГИМНАЗИЯ"), { repeat: false }), roughness: 0.35 });
    plane(heading, w - 0.1, 0.38, x - 0.004, h - 0.05, z, { ry: right, fit: true });
    const cup = new THREE.LatheGeometry(
      [[0.05, 0], [0.05, 0.03], [0.016, 0.05], [0.014, 0.1], [0.03, 0.13], [0.058, 0.18], [0.066, 0.25], [0.062, 0.25], [0.05, 0.18], [0, 0.14]].map(p => new THREE.Vector2(...p)),
      16
    );
    [0.42, ...shelves].forEach((y, row) => {
      for (let i = 0; i < cols * 3; i++) {
        const cz = z - w / 2 + ((Math.floor(i / 3) + (0.5 + (i % 3)) / 3) * w) / cols;
        const r = rand();
        if (r < 0.1) continue;
        if (r < 0.32) {
          put(M.gold, cup, X - 0.2, y + 0.008, cz);
          continue;
        }
        const tall = rand() < 0.45;
        const fw = tall ? 0.23 : 0.33;
        const fh = tall ? 0.33 : 0.24;
        const g = new THREE.PlaneGeometry(fw, fh);
        const k = Math.floor(rand() * 5);
        const uv = g.attributes.uv;
        for (let n = 0; n < 4; n++) uv.setX(n, (k + uv.getX(n)) / 5);
        put(M.diploma, g, X - 0.14 - (row % 2) * 0.03, y + fh / 2 + 0.01, cz, 0, right + range(-0.12, 0.12));
      }
    });
  }

  // --- floor and ceiling of the corridor and the hall ---
  const HLEN = -L - BACK;
  const LAMP = 0.6;
  const lampsZ = [];
  for (let z = -2.1; z > -L + 1; z -= 3.6) lampsZ.push(z);
  plane(M.ceiling, W, L, 0, H, -L / 2, { rx: Math.PI / 2, uv: 1.2 });
  lampsZ.forEach(z =>
    [-1.2, 1.2].forEach(x => {
      plane(M.lamp, LAMP - 0.05, LAMP - 0.05, x, H - 0.006, z, { rx: Math.PI / 2, fit: true });
      [-1, 1].forEach(k => {
        box(M.trim, 0.03, 0.02, LAMP, x + k * LAMP / 2, H - 0.008, z);
        box(M.trim, LAMP, 0.02, 0.03, x, H - 0.008, z + k * LAMP / 2);
      });
    })
  );
  plane(M.trim, HX * 2, HLEN, 0, HH, -L - HLEN / 2, { rx: Math.PI / 2 });
  [[-3.4, -33], [3.4, -33], [0, -32], [-3.4, -36.4], [3.4, -36.4]].forEach(([x, z]) => {
    put(M.gold, new THREE.TorusGeometry(0.34, 0.03, 8, 32), x, HH - 0.02, z, Math.PI / 2);
    put(M.lamp, new THREE.CircleGeometry(0.33, 32), x, HH - 0.012, z, Math.PI / 2);
  });

  // --- hall with the staircase, seen at the end of the corridor ---
  plane(M.marble, HX * 2, HH, 0, HH / 2, BACK, { uv: 2.4 });
  plane(M.marble, HLEN, HH, -HX, HH / 2, -L - HLEN / 2, { ry: left, uv: 2.4 });
  plane(M.marble, HLEN, HH, HX, HH / 2, -L - HLEN / 2, { ry: right, uv: 2.4 });
  // the wall around the corridor opening, seen from the hall
  [-1, 1].forEach(k => plane(M.marble, HX - X, HH, k * (X + (HX - X) / 2), HH / 2, -L - 0.001, { ry: Math.PI, uv: 2.4 }));
  plane(M.marble, W, HH - H, 0, H + (HH - H) / 2, -L - 0.001, { ry: Math.PI, uv: 2.4 });
  [-1, 1].forEach(k => box(M.trim, 0.16, H, 0.22, k * (X - 0.06), H / 2, -L + 0.02));
  box(M.trim, W, 0.18, 0.22, 0, H - 0.09, -L + 0.02);

  const STEPS = 12;
  const RISE = 0.15;
  const RUN = 0.31;
  const FLIGHT = 5;
  const z0 = -33.1;
  const land = STEPS * RISE;
  const zl = z0 - STEPS * RUN;
  for (let i = 0; i < STEPS; i++) {
    const z = z0 - i * RUN;
    const y = (i + 1) * RISE;
    box(M.granite, FLIGHT, y, z - zl + 0.001, 0, y / 2, (z + zl) / 2);
    box(M.nosing, FLIGHT, 0.022, 0.045, 0, y - 0.008, z - 0.012);
  }
  box(M.granite, HX * 2, land, zl - BACK, 0, land / 2, (zl + BACK) / 2);
  // side flights
  [-1, 1].forEach(k => {
    for (let i = 0; i < 11; i++) {
      const y = land + (i + 1) * RISE;
      const x = FLIGHT / 2 + 0.2 + i * RUN;
      box(M.granite, RUN + 0.02, 0.17, 1.5, k * (x + RUN / 2), y - 0.085, BACK + 0.77);
      box(M.nosing, 0.045, 0.022, 1.5, k * (x + 0.012), y - 0.008, BACK + 0.77);
    }
  });
  // steel and glass railings
  const slope = Math.atan2(RISE, RUN);
  [-1, 1].forEach(k => {
    const x = k * (FLIGHT / 2 - 0.09);
    for (let i = 0; i <= STEPS; i += 3) {
      const n = Math.min(i, STEPS - 1);
      rod(M.steel, 0.024, 0.98, x, (n + 1) * RISE + 0.49, z0 - n * RUN - 0.15);
    }
    put(M.steel, new THREE.SphereGeometry(0.06, 16, 12), x, RISE + 1.03, z0 - 0.15);
    const len = (STEPS - 1) * Math.hypot(RISE, RUN);
    const my = ((STEPS + 1) * RISE) / 2;
    const mz = z0 - ((STEPS - 1) * RUN) / 2 - 0.15;
    rod(M.steel, 0.03, len, x, my + 0.98, mz, Math.PI / 2 - slope + Math.PI);
    rod(M.steel, 0.015, len, x, my + 0.8, mz, Math.PI / 2 - slope + Math.PI);
    box(M.glass, 0.012, 0.58, len, x, my + 0.44, mz, { rx: slope });
    // landing edge and the side flight
    const span = HX - FLIGHT / 2;
    rod(M.steel, 0.03, span, k * (FLIGHT / 2 + span / 2), land + 1, zl - 0.06, 0, Math.PI / 2);
    box(M.glass, span, 0.7, 0.012, k * (FLIGHT / 2 + span / 2), land + 0.5, zl - 0.06);
    for (let i = 0; i < 4; i++) rod(M.steel, 0.024, 1, k * (FLIGHT / 2 + (i * span) / 3), land + 0.5, zl - 0.06);
    const sl = 10 * Math.hypot(RISE, RUN);
    rod(M.steel, 0.03, sl, k * (FLIGHT / 2 + 0.35 + 5 * RUN), land + 6 * RISE + 0.95, BACK + 1.5, 0, k * (slope - Math.PI / 2));
    for (let i = 0; i < 11; i += 3) rod(M.steel, 0.02, 0.95, k * (FLIGHT / 2 + 0.35 + i * RUN), land + (i + 1) * RISE + 0.47, BACK + 1.5);
  });

  // back wall: white mouldings, gold lattice, the seal
  const mould = (w, h, x, y, z) => {
    [-1, 1].forEach(k => {
      box(M.trim, w + 0.12, 0.12, 0.07, x, y + (k * h) / 2, z);
      box(M.trim, 0.12, h + 0.12, 0.07, x + (k * w) / 2, y, z);
    });
  };
  const bz = BACK + 0.03;
  mould(4.7, 2.75, 0, 4.15, bz);
  mould(4.7, 0.52, 0, 2.28, bz);
  plane(M.lattice, 4.5, 0.38, 0, 2.28, bz, { uv: 0.38 });
  [-1, 1].forEach(k => {
    plane(M.lattice, 0.62, 2.55, k * 1.94, 4.15, bz, { uv: 0.62 });
    box(M.trim, 0.06, 2.6, 0.05, k * 1.59, 4.15, bz);
    mould(1.9, 2.4, k * 4.6, 4.5, bz);
    plane(M.lattice, 1.7, 2.2, k * 4.6, 4.5, bz, { uv: 0.73 });
  });
  const SEAL_Y = 3.95;
  put(M.gold, new THREE.TorusGeometry(1.02, 0.045, 12, 64), 0, SEAL_Y, BACK + 0.1);
  put(M.dark, new THREE.CylinderGeometry(1.02, 1.02, 0.08, 64), 0, SEAL_Y, BACK + 0.05, Math.PI / 2);
  const seal = std({ color: "#ffffff", roughness: 0.75, envMapIntensity: 0.3 });
  put(seal, new THREE.CircleGeometry(1, 64), 0, SEAL_Y, BACK + 0.096);

  // --- the entrance behind the visitor: glazed doors and the street ---
  {
    const dw = 1.05;
    plane(M.wall, W, H - 2.75, 0, 2.75 + (H - 2.75) / 2, 0, { ry: Math.PI, uv: 3 });
    [-1, 1].forEach(k => plane(M.wall, X - 1.95, 2.75, k * (1.95 + (X - 1.95) / 2), 2.75 / 2, 0, { ry: Math.PI, uv: 3 }));
    [-1.92, -1.05, 0, 1.05, 1.92].forEach(x => box(M.pvc, x ? 0.08 : 0.14, 2.75, 0.09, x, 1.375, 0.02));
    [0.06, 2.2, 2.72].forEach(y => box(M.pvc, 3.9, 0.1, 0.09, 0, y, 0.02));
    [-1, 1].forEach(k => {
      box(M.pvc, dw - 0.1, 0.34, 0.05, k * 0.53, 0.24, 0.02);
      rod(M.steel, 0.016, 0.7, k * 0.13, 1.1, -0.07);
    });
    plane(M.glass, 3.9, 2.7, 0, 1.37, 0.02, { ry: Math.PI });
    plane(M.outside, 12, 6, 0, 2.2, 4, { ry: Math.PI, fit: true });
    const exit = std({
      color: "#0b3d24", roughness: 0.4, emissive: "#ffffff", emissiveIntensity: 0.7,
      emissiveMap: tex(signMap("БАРОМАД", { w: 512, h: 160, bg: "#0c7a43", fg: "#ffffff", font: "700 92px Arial, sans-serif" }), { repeat: false })
    });
    plane(exit, 0.62, 0.2, 0, 3.02, -0.03, { ry: Math.PI, fit: true });
    box(M.mat, 2.6, 0.018, 1.5, 0, 0.009, -0.95);
  }

  // --- photos from the school's own pages, in frames ---
  const loader = new THREE.TextureLoader();
  const photo = (src, material, aspect, cx = 0.5, cy = 0.5) =>
    loader.load(new URL(src, document.baseURI).href, t => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      const a = t.image.width / t.image.height;
      if (a > aspect) t.repeat.set(aspect / a, 1);
      else t.repeat.set(1, a / aspect);
      t.offset.set((1 - t.repeat.x) * cx, (1 - t.repeat.y) * cy);
      material.map = t;
      material.needsUpdate = true;
    });
  photo("images/surattt.jpg", seal, 1);
  [
    ["images/ass10.jpg", -5.55], ["images/lesson_5a.jpg", -7.4], ["images/awards_6b.jpg", -22.5],
    ["images/ass8.jpg", -24.35], ["images/ass2.webp", -28.6]
  ].forEach(([src, z]) => {
    const w = 1.44;
    const h = 1.02;
    const m = std({ color: "#ffffff", roughness: 0.3 });
    box(M.oak, 0.045, h + 0.12, w + 0.12, X - 0.022, 1.82, z);
    box(M.trim, 0.02, h + 0.03, w + 0.03, X - 0.042, 1.82, z);
    plane(m, w - 0.08, h - 0.08, X - 0.0535, 1.82, z, { ry: right, fit: true });
    photo(src, m, (w - 0.08) / (h - 0.08));
  });

  // benches under the photos
  const shadows = [];
  [-6.45, -23.4].forEach(z => {
    for (let i = 0; i < 4; i++) box(M.oak, 0.1, 0.035, 1.9, X - 0.19 - i * 0.112, 0.46, z, { uv: 0.8 });
    [-0.75, 0.75].forEach(k => {
      [0.17, 0.54].forEach(d => box(M.steel, 0.035, 0.44, 0.035, X - d, 0.22, z + k));
      box(M.steel, 0.4, 0.03, 0.035, X - 0.355, 0.42, z + k);
    });
    shadows.push([X - 0.36, z, 0.9, 2.3]);
  });

  // plants in white pots
  {
    const pot = new THREE.LatheGeometry([[0, 0], [0.13, 0], [0.19, 0.4], [0.2, 0.42], [0.175, 0.42], [0.165, 0.37], [0, 0.37]].map(p => new THREE.Vector2(...p)), 28);
    const blade = new THREE.PlaneGeometry(0.085, 0.32, 2, 7);
    const p = blade.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) / 0.32 + 0.5;
      const wide = Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06));
      const x = p.getX(i) * wide;
      p.setXYZ(i, x, t * 0.32, -t * t * 0.13 + Math.abs(x) * 0.4);
    }
    blade.computeVertexNormals();
    const spots = [[-1.72, -1.6], [1.76, -1.4], [1.84, -11.35], [1.84, -18.45], [-1.8, -28.9], [1.84, -29.55]];
    spots.forEach(([x, z]) => {
      put(M.pot, pot, x, 0, z);
      put(M.soil, new THREE.CircleGeometry(0.168, 20), x, 0.385, z, -Math.PI / 2);
      const stems = 5;
      for (let s = 0; s < stems; s++) {
        const a = (s / stems) * Math.PI * 2 + rand();
        const lean = s ? range(0.08, 0.2) : 0;
        const h = range(0.5, 0.92);
        const sx = x + Math.cos(a) * 0.05;
        const sz = z + Math.sin(a) * 0.05;
        for (let i = 0; i < 15; i++) {
          const t = 0.25 + (i / 15) * 0.75;
          const b = i * 2.4 + s;
          put(M.leaf, blade, sx + Math.cos(a) * lean * t, 0.38 + h * t, sz + Math.sin(a) * lean * t, range(0.5, 1.15) * (1.15 - t * 0.5), b, 0);
        }
        rod(M.leaf, 0.008, h, sx + (Math.cos(a) * lean) / 2, 0.38 + h / 2, sz + (Math.sin(a) * lean) / 2);
      }
      shadows.push([x, z, 0.85, 0.85]);
    });
  }

  // --- merge ---
  const noCast = new Set([M.glass, M.pane, M.outside, M.sheer, M.lamp]);
  bins.forEach((list, material) => {
    const m = new THREE.Mesh(mergeGeometries(list), material);
    m.castShadow = !noCast.has(material);
    m.receiveShadow = material !== M.outside && material !== M.glass;
    if (material === M.glass || material === M.pane) m.renderOrder = 3;
    scene.add(m);
  });

  // --- floor: polished tile with a real mirror image of the room ---
  const mirror = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: small ? 0 : 2 });
  const mirrorCam = new THREE.PerspectiveCamera();
  mirrorCam.rotation.order = "YXZ";
  const mirrorMat = { value: new THREE.Matrix4() };
  const floorGeo = new THREE.PlaneGeometry(HX * 2, -BACK);
  {
    const uv = floorGeo.attributes.uv;
    for (let i = 0; i < 4; i++) uv.setXY(i, (uv.getX(i) - 0.5) * ((HX * 2) / 2.4), (uv.getY(i) * -BACK) / 2.4);
  }
  const floorMat = std({ map: tex(floorMap()), roughness: 0.34, envMapIntensity: 0.25 });
  const polish = shader => {
    shader.uniforms.tMirror = { value: mirror.texture };
    shader.uniforms.mirrorMat = mirrorMat;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform mat4 mirrorMat;\nvarying vec4 vMirror;\nvarying vec3 vWorld;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvMirror = mirrorMat * vec4(vWorld, 1.0);");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D tMirror;\nvarying vec4 vMirror;\nvarying vec3 vWorld;")
      .replace(
        "#include <opaque_fragment>",
        `
        vec2 muv = vMirror.xy / vMirror.w;
        float far = length(vViewPosition);
        float b = 0.0016 + 0.0035 / (1.0 + far * 0.25);
        vec3 refl = texture2D(tMirror, muv).rgb * 0.28;
        refl += texture2D(tMirror, muv + vec2(b, b * 0.6)).rgb * 0.18;
        refl += texture2D(tMirror, muv + vec2(-b, -b * 0.7)).rgb * 0.18;
        refl += texture2D(tMirror, muv + vec2(b * 0.5, -b * 1.8)).rgb * 0.18;
        refl += texture2D(tMirror, muv + vec2(-b * 0.5, b * 1.8)).rgb * 0.18;
        float cosT = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
        float fres = 0.07 + 0.6 * pow(1.0 - cosT, 3.2);
        outgoingLight = mix(outgoingLight, min(refl, vec3(4.0)), fres);
        #include <opaque_fragment>`
      );
  };
  floorMat.onBeforeCompile = polish;
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, BACK / 2);
  floor.receiveShadow = true;
  scene.add(floor);
  // honey border along the walls
  const borderGeo = mergeGeometries(
    [-1, 1].map(k => new THREE.PlaneGeometry(0.3, L).rotateX(-Math.PI / 2).translate(k * (X - 0.15), 0.003, -L / 2))
      .concat([new THREE.PlaneGeometry(FLIGHT + 1.4, 0.3).rotateX(-Math.PI / 2).translate(0, 0.003, z0 + 0.32)])
  );
  M.border.onBeforeCompile = polish;
  const border = new THREE.Mesh(borderGeo, M.border);
  border.receiveShadow = true;
  scene.add(border);

  // --- soft contact shadows and darker corners ---
  const soft = new THREE.Group();
  const blobMat = new THREE.MeshBasicMaterial({ map: tex(blob(), { repeat: false }), transparent: true, depthWrite: false });
  const edgeMat = new THREE.MeshBasicMaterial({ map: tex(edge(), { repeat: false }), transparent: true, depthWrite: false, side: THREE.DoubleSide });
  shadows.forEach(([x, z, w, d]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), blobMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(x, 0.006, z);
    soft.add(m);
  });
  const strip = (w, h, x, y, z, rx, ry, flip) => {
    const g = new THREE.PlaneGeometry(w, h);
    if (flip) g.rotateZ(Math.PI);
    const m = new THREE.Mesh(g, edgeMat);
    m.rotation.set(rx, ry, 0, "YXZ");
    m.position.set(x, y, z);
    soft.add(m);
  };
  [-1, 1].forEach(k => {
    const ry = k > 0 ? right : left;
    strip(L, 0.5, k * (X - 0.05), H - 0.25, -L / 2, 0, ry, true); // under the ceiling
    strip(L, 0.35, k * (X - 0.05), 0.175, -L / 2, 0, ry, false); // above the floor
    strip(L, 0.55, k * (X - 0.275), 0.005, -L / 2, -Math.PI / 2, ry, false); // on the floor
  });
  {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.1, CASE.w + 0.4), blobMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(X - 0.4, 0.007, CASE.z);
    soft.add(m);
  }
  scene.add(soft);

  // --- where a tap on the floor sends the visitor ---
  const marker = new THREE.Mesh(
    new THREE.RingGeometry(0.17, 0.215, 40),
    new THREE.MeshBasicMaterial({ color: "#d6ad58", transparent: true, opacity: 0, depthWrite: false })
  );
  marker.rotation.x = -Math.PI / 2;
  marker.position.y = 0.012;
  scene.add(marker);

  // --- light ---
  const hemi = new THREE.HemisphereLight("#ffffff", "#cdb994", 1);
  scene.add(hemi);
  const points = (small ? [-5, -15, -25] : [-3.9, -11.1, -18.3, -25.5]).map(z => {
    const p = new THREE.PointLight("#fff0d6", 10, 12, 1.5);
    p.position.set(0, 2.35, z);
    scene.add(p);
    return p;
  });
  const hallLight = new THREE.PointLight("#ffedd0", 40, 16, 1.8);
  hallLight.position.set(0, 4.1, -33.4);
  scene.add(hallLight);
  const sealSpot = new THREE.SpotLight("#ffe2b0", 60, 9, 0.6, 0.8, 1.8);
  sealSpot.position.set(0, HH - 0.2, BACK + 3.2);
  sealSpot.target.position.set(0, SEAL_Y - 0.3, BACK);
  scene.add(sealSpot, sealSpot.target);
  const sun = new THREE.DirectionalLight("#ffdca8", 9);
  sun.position.set(-20, 17, -L / 2 + 8);
  sun.target.position.set(0, 0, -L / 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 2048 : 4096, small ? 1024 : 2048);
  Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 17, bottom: -17, near: 1, far: 70 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.02;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  function setTime(kind) {
    const day = kind === "day";
    sun.visible = day;
    hemi.intensity = day ? 0.72 : 0.5;
    hemi.color.set(day ? "#f4f8ff" : "#ffe9cc");
    scene.environmentIntensity = day ? 0.3 : 0.24;
    points.forEach(p => (p.intensity = (day ? 5 : 9.5) * (small ? 1.35 : 1)));
    hallLight.intensity = day ? 36 : 40;
    M.lamp.emissiveIntensity = day ? 1.9 : 2.6;
    M.outside.map = day ? outDay : outNight;
    M.outside.color.setScalar(day ? 1.7 : 0.6);
    renderer.shadowMap.needsUpdate = true;
    return { exposure: day ? 1.12 : 1.05, bloom: day || small ? 0 : 0.14 };
  }

  // --- walking ---
  const pos = new THREE.Vector3();
  const goal = new THREE.Vector3();
  const LIMIT = { x: 1.25, near: -1.3, far: -L - 1.6 };
  let yaw = 0;
  let pitch = 0;
  let yawTo = 0;
  let pitchTo = 0;
  let walk = 0; // -1, 0, 1 while a button or key is held
  let auto = false; // walking toward a tapped point
  let stride = 0;
  let pace = 0;
  let glow = 0;

  const clampX = (x, z) => THREE.MathUtils.clamp(x, -LIMIT.x, z < CASE.z + 3.5 && z > CASE.z - 3.5 ? 1.05 : LIMIT.x);
  function reset() {
    pos.set(0, EYE, -1.4);
    goal.set(0, EYE, calm ? -1.4 : -3.2);
    yaw = yawTo = 0;
    pitch = pitchTo = -0.02;
    walk = 0;
    auto = !calm;
    pace = 0;
  }
  reset();

  function step(dt) {
    const k = 1 - Math.exp(-dt * 12);
    yaw += (yawTo - yaw) * k;
    pitch += (pitchTo - pitch) * k;
    let speed = 0;
    if (walk) {
      auto = false;
      speed = 1.9 * walk;
      pos.x += -Math.sin(yaw) * pace * dt;
      pos.z += -Math.cos(yaw) * pace * dt;
    } else if (auto) {
      const dx = goal.x - pos.x;
      const dz = goal.z - pos.z;
      const d = Math.hypot(dx, dz);
      const v = Math.min(3.2, 0.35 + d * 1.5) * Math.min(1, pace + 0.02);
      pace = Math.min(1, pace + dt * 1.8);
      if (d < 0.03) {
        auto = false;
        pace = 0;
      } else {
        const m = Math.min(d, v * dt);
        pos.x += (dx / d) * m;
        pos.z += (dz / d) * m;
        stride += m;
      }
    } else if (Math.abs(pace) > 0.01) {
      pos.x += -Math.sin(yaw) * pace * dt;
      pos.z += -Math.cos(yaw) * pace * dt;
    }
    if (!auto) {
      pace += (speed - pace) * (1 - Math.exp(-dt * 7));
      stride += Math.abs(pace) * dt;
    }
    pos.z = THREE.MathUtils.clamp(pos.z, LIMIT.far, LIMIT.near);
    pos.x = clampX(pos.x, pos.z);
    camera.position.copy(pos);
    if (!calm) camera.position.y += Math.sin(stride * 4.4) * 0.014 * Math.min(1, Math.abs(pace));
    camera.rotation.set(pitch, yaw, 0);
    camera.updateMatrixWorld();

    glow = Math.max(0, glow - dt * (auto ? 0.25 : 1.6));
    marker.material.opacity = glow * 0.9;
    reflect();
  }

  function reflect() {
    mirrorCam.position.set(camera.position.x, -camera.position.y, camera.position.z);
    mirrorCam.rotation.set(-camera.rotation.x, camera.rotation.y, 0);
    mirrorCam.projectionMatrix.copy(camera.projectionMatrix);
    mirrorCam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    mirrorCam.updateMatrixWorld();
    mirrorMat.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(mirrorCam.projectionMatrix).multiply(mirrorCam.matrixWorldInverse);
    floor.visible = border.visible = soft.visible = marker.visible = false;
    renderer.setRenderTarget(mirror);
    renderer.clear();
    renderer.render(scene, mirrorCam);
    renderer.setRenderTarget(null);
    floor.visible = border.visible = soft.visible = marker.visible = true;
  }

  function resize(width, height, ratio) {
    camera.aspect = width / height;
    camera.fov = camera.aspect < 1.05 ? 72 : 56;
    camera.updateProjectionMatrix();
    const s = Math.min(1, ratio) * (small ? 0.6 : 0.75);
    mirror.setSize(Math.max(2, Math.round(width * s)), Math.max(2, Math.round(height * s)));
  }

  const turn = (dYaw, dPitch) => {
    yawTo += dYaw;
    pitchTo = THREE.MathUtils.clamp(pitchTo + dPitch, -0.75, 0.75);
  };
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  function walkTo(nx, ny) {
    ray.setFromCamera({ x: nx, y: ny }, camera);
    if (!ray.ray.intersectPlane(ground, hit)) return false;
    const z = THREE.MathUtils.clamp(hit.z, LIMIT.far, LIMIT.near);
    goal.set(clampX(hit.x, z), EYE, z);
    marker.position.x = goal.x;
    marker.position.z = goal.z;
    glow = 1;
    if (calm) pos.copy(goal);
    else {
      auto = true;
      pace = 0;
    }
    return true;
  }

  const at = (x, z, y = 0, p = 0) => {
    pos.set(x, EYE, z);
    goal.copy(pos);
    auto = false;
    pace = 0;
    yaw = yawTo = y;
    pitch = pitchTo = p;
  };

  return { scene, camera, step, resize, setTime, reset, turn, walkTo, at, setWalk: d => (walk = d), where: () => ({ x: pos.x, z: pos.z, yaw }) };
}
