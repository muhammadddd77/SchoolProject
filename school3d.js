// Drone view of the gymnasium, Dushanbe, Mirzo Tursunzade St. 76.
//
// The district is real: building footprints, storey counts, streets,
// the Spartak stadium and the Alif office come from OpenStreetMap
// (data/district.json, © OpenStreetMap contributors, ODbL), converted to
// metres around the school: x points east, z points south.
//
// The school uses its real OSM outline: a 63 m front along Tursunzade
// Street facing east, three wings running back to the west. Facade details
// (brick wings, white pilasters and end pavilions, glass centre under an
// arched pediment, four-column porch) follow photos of the building.
//
// The page theme sets the time of day: light = midday, dark = dusk with lit
// windows. The camera flies like a drone; dragging takes over and the flight
// resumes a few seconds after the visitor lets go.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { RGBELoader } from "three/addons/loaders/RGBELoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { GTAOPass } from "three/addons/postprocessing/GTAOPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const stage = document.getElementById("buildingStage");
const canvas = document.getElementById("schoolCanvas");
const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const small = window.matchMedia("(max-width: 700px), (hover: none)").matches;

const HDRI = {
  day: "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/kloofendal_48d_partly_cloudy_puresky_1k.hdr",
  dusk: "https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/qwantani_dusk_2_puresky_1k.hdr"
};

// Real OSM outline of the gymnasium (way 1060992041), metres from 38.580069 N 68.793269 E.
const SCHOOL = [
  [14.3, -27], [-24.3, -27.6], [-24.1, -31], [-32.6, -31], [-32.7, -16.1], [-14.7, -16], [-14.7, -10.5],
  [-33.2, -10.9], [-33.6, 19.5], [-14.8, 20], [-15.1, 25.6], [-34, 25.3], [-34.3, 38.5], [-26.9, 38.8],
  [-26.8, 35.4], [13.7, 36.4], [13.6, 26.1], [3.6, 25.6], [3.9, 11.5], [6.1, 11.5], [6.1, 8.7], [8.3, 8.7],
  [8.4, 0.8], [6.4, 0.7], [6.5, -1.9], [3.8, -2], [4, -15.9], [13.9, -15.5]
];

function webglAvailable() {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch (e) {
    return false;
  }
}

if (stage && canvas && webglAvailable()) {
  const io = new IntersectionObserver(
    entries => {
      if (entries.some(e => e.isIntersecting)) {
        io.disconnect();
        start();
      }
    },
    { rootMargin: "500px 0px" }
  );
  io.observe(stage);
}

// With a Google Maps Platform key in <meta name="google-maps-key">, show the real
// photogrammetry from Google 3D Tiles; without one (or if it fails), the model.
async function start() {
  const data = (await fetch(new URL("data/district.json", document.baseURI))
    .then(r => (r.ok ? r.json() : null))
    .catch(() => null)) || { buildings: [], roads: [], areas: [], pois: [] };
  const key = (document.querySelector('meta[name="google-maps-key"]')?.content || "").trim();
  if (key) {
    try {
      const { buildGoogle } = await import("./google3d.js");
      if (await buildGoogle({ stage, canvas, key, calm, small, spots: pinSpots(data) })) return;
    } catch (e) {
      console.warn("Google 3D view unavailable, showing the model instead.", e);
    }
  }
  build(data);
}

// Label positions in metres (x east, height above ground, z south).
function pinSpots(data) {
  const spots = { pinSchool: [2, 32, 4.7] };
  const spartak = (data.areas || []).find(a => a.n && /спартак/i.test(a.n));
  if (spartak) {
    const c = centroid(spartak.p);
    spots.pinStadium = [c[0], 14, c[1]];
  }
  const park = (data.areas || []).find(a => a.k === "grass" && a.n);
  if (park) {
    const c = centroid(park.p);
    spots.pinPark = [c[0], 8, c[1]];
  }
  const alif = (data.pois || []).find(p => /алиф|alif/i.test(p.n));
  if (alif) {
    const host = (data.buildings || []).find(b => inPoly(alif.x, alif.z, b.p));
    spots.pinAlif = [alif.x, (host ? host.h : 20) + 4, alif.z];
  }
  const street = (data.roads || []).filter(r => /турсун/i.test(r.n || "")).flatMap(r => r.p);
  if (street.length) {
    const p = street.reduce((a, q) => (Math.abs(q[1] - 110) < Math.abs(a[1] - 110) ? q : a));
    spots.pinStreet = [p[0], 3, p[1]];
  }
  return spots;
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

let seed = 20261221;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const range = (a, b) => a + rand() * (b - a);
const pick = arr => arr[Math.floor(rand() * arr.length)];

function makeCanvas(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  return c;
}

function tex(canvasEl, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvasEl);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

function speckle(g, w, h, amount) {
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

function normalFromHeight(src, strength = 2) {
  const w = src.width;
  const h = src.height;
  const s = src.getContext("2d").getImageData(0, 0, w, h).data;
  return makeCanvas(w, h, g => {
    const out = g.createImageData(w, h);
    const H = (x, y) => s[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (H(x - 1, y) - H(x + 1, y)) * strength;
        const dy = (H(x, y - 1) - H(x, y + 1)) * strength;
        const len = Math.hypot(dx, dy, 1);
        const i = (y * w + x) * 4;
        out.data[i] = ((dx / len) * 0.5 + 0.5) * 255;
        out.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
        out.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
        out.data[i + 3] = 255;
      }
    }
    g.putImageData(out, 0, 0);
  });
}

function worldUV(geo, sizeU, sizeV = sizeU) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = geo.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const nx = Math.abs(n.getX(i));
    const ny = Math.abs(n.getY(i));
    let u, v;
    if (ny > 0.5) {
      u = p.getX(i);
      v = p.getZ(i);
    } else if (nx > 0.5) {
      u = p.getZ(i);
      v = p.getY(i);
    } else {
      u = p.getX(i);
      v = p.getY(i);
    }
    uv.setXY(i, u / sizeU, v / sizeV);
  }
  uv.needsUpdate = true;
  return geo;
}

// polygon helpers, points are [x, z]
const signedArea = p =>
  p.reduce((a, q, i) => {
    const r = p[(i + 1) % p.length];
    return a + q[0] * r[1] - r[0] * q[1];
  }, 0) / 2;
const ccw = p => (signedArea(p) < 0 ? p.slice().reverse() : p);
const centroid = p => {
  let x = 0;
  let z = 0;
  p.forEach(q => {
    x += q[0];
    z += q[1];
  });
  return [x / p.length, z / p.length];
};
function inPoly(x, z, p) {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i];
    const [xj, zj] = p[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
const bbox = p => {
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  p.forEach(([x, z]) => {
    b[0] = Math.min(b[0], x);
    b[1] = Math.min(b[1], z);
    b[2] = Math.max(b[2], x);
    b[3] = Math.max(b[3], z);
  });
  return b;
};

// ---------------------------------------------------------------------------
// Textures
// ---------------------------------------------------------------------------

// Clinker facade tile, as on the photos: elongated rose-brown tiles in
// running bond with light joints. One texture covers 2 m x 2 m of wall:
// 8 tiles of 25 cm per row, 24 rows of 8.3 cm (7 cm tile + joint).
function tileMaps() {
  const S = 1024;
  const rows = 24;
  const cols = 8;
  const rh = S / rows;
  const cw = S / cols;
  const j = 3.2; // joint width in px (about 6 mm)
  const tiles = [];
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? cw / 2 : 0;
    for (let c = -1; c <= cols; c++) {
      tiles.push([c * cw + off + j / 2, r * rh + j / 2, cw - j, rh - j, rand(), rand()]);
    }
  }
  const color = makeCanvas(S, S, g => {
    g.fillStyle = "#d6cec6";
    g.fillRect(0, 0, S, S);
    tiles.forEach(([x, y, w, h, a, b]) => {
      g.fillStyle = `hsl(${3 + a * 8} ${19 + b * 10}% ${44 + a * 9}%)`;
      g.fillRect(x, y, w, h);
      // glaze: a little lighter on the top edge, darker at the bottom
      const sh = g.createLinearGradient(0, y, 0, y + h);
      sh.addColorStop(0, "rgba(255,240,230,0.10)");
      sh.addColorStop(0.5, "rgba(255,240,230,0)");
      sh.addColorStop(1, "rgba(40,20,15,0.10)");
      g.fillStyle = sh;
      g.fillRect(x, y, w, h);
    });
    speckle(g, S, S, 10);
  });
  const height = makeCanvas(S, S, g => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, S, S);
    tiles.forEach(([x, y, w, h]) => {
      g.fillStyle = "#9a9a9a";
      g.fillRect(x, y, w, h);
      g.fillStyle = "#ffffff";
      g.fillRect(x + 1.2, y + 1.2, w - 2.4, h - 2.4);
    });
  });
  const rough = makeCanvas(S, S, g => {
    g.fillStyle = "#ececec";
    g.fillRect(0, 0, S, S);
    tiles.forEach(([x, y, w, h, a]) => {
      const v = Math.round(95 + a * 50);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x, y, w, h);
    });
  });
  return {
    map: tex(color, { aniso: 16 }),
    normalMap: tex(normalFromHeight(height, 2.2), { srgb: false, aniso: 16 }),
    roughnessMap: tex(rough, { srgb: false, aniso: 16 })
  };
}

function plasterMap(base) {
  return tex(
    makeCanvas(256, 256, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(90,80,60,${rand() * 0.018})`;
        g.beginPath();
        g.arc(rand() * w, rand() * h, rand() * 40, 0, 7);
        g.fill();
      }
      speckle(g, w, h, 5);
    })
  );
}

function roofMaps() {
  const S = 256;
  const color = makeCanvas(S, S, g => {
    g.fillStyle = "#7f8b8c";
    g.fillRect(0, 0, S, S);
    for (let x = 0; x < S; x += 16) {
      g.fillStyle = "rgba(255,255,255,0.08)";
      g.fillRect(x, 0, 4, S);
    }
    speckle(g, S, S, 14);
  });
  const height = makeCanvas(S, S, g => {
    for (let x = 0; x < S; x++) {
      const v = Math.round((Math.sin((x / 16) * Math.PI * 2) * 0.5 + 0.5) * 255);
      g.fillStyle = `rgb(${v},${v},${v})`;
      g.fillRect(x, 0, 1, S);
    }
  });
  return { map: tex(color), normalMap: tex(normalFromHeight(height, 3), { srgb: false }) };
}

function flatRoofMap(base) {
  return tex(
    makeCanvas(256, 256, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 40; i++) {
        g.fillStyle = `rgba(${rand() < 0.5 ? "30,30,30" : "255,255,255"},${rand() * 0.07})`;
        g.fillRect(rand() * w, rand() * h, 10 + rand() * 60, 10 + rand() * 60);
      }
      speckle(g, w, h, 18);
    })
  );
}

function groundMap(base, specks, spots) {
  return tex(
    makeCanvas(512, 512, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < spots; i++) {
        g.fillStyle = `rgba(${rand() < 0.5 ? "60,50,40" : "255,250,240"},${rand() * 0.06})`;
        g.beginPath();
        g.arc(rand() * w, rand() * h, 10 + rand() * 70, 0, 7);
        g.fill();
      }
      speckle(g, w, h, specks);
    })
  );
}

function pavingMap(tone = 0) {
  const S = 1024;
  const rows = 10;
  const cols = 5;
  const rh = S / rows;
  const cw = S / cols;
  const tiles = [];
  for (let r = 0; r < rows; r++)
    for (let c = -1; c <= cols; c++) tiles.push([c * cw + (r % 2 ? cw / 2 : 0) + 3, r * rh + 3, cw - 6, rh - 6, rand(), rand()]);
  const color = makeCanvas(S, S, g => {
    g.fillStyle = "#6f6a63";
    g.fillRect(0, 0, S, S);
    tiles.forEach(([x, y, w, h, a, b]) => {
      g.fillStyle = `hsl(${22 + a * 18} ${7 + b * 9}% ${58 + tone + a * 14}%)`;
      g.fillRect(x, y, w, h);
    });
    speckle(g, S, S, 16);
  });
  const height = makeCanvas(S, S, g => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, S, S);
    tiles.forEach(([x, y, w, h]) => {
      g.fillStyle = "#aaa";
      g.fillRect(x, y, w, h);
      g.fillStyle = "#fff";
      g.fillRect(x + 3, y + 3, w - 6, h - 6);
    });
  });
  return { map: tex(color, { aniso: 16 }), normalMap: tex(normalFromHeight(height, 2), { srgb: false, aniso: 16 }) };
}

function grassMap() {
  return tex(
    makeCanvas(256, 256, (g, w, h) => {
      g.fillStyle = "#5d7440";
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 2500; i++) {
        g.fillStyle = `hsl(${78 + rand() * 30} ${30 + rand() * 25}% ${22 + rand() * 18}%)`;
        g.fillRect(rand() * w, rand() * h, 2, 2);
      }
    })
  );
}

function dashMap() {
  return tex(
    makeCanvas(64, 8, g => {
      g.clearRect(0, 0, 64, 8);
      g.fillStyle = "#f4f3ee";
      g.fillRect(0, 0, 36, 8);
    }),
    { aniso: 4 }
  );
}

function pitchMap() {
  return tex(
    makeCanvas(1024, 664, (g, w, h) => {
      for (let i = 0; i < 12; i++) {
        g.fillStyle = i % 2 ? "#4f7a35" : "#5a8a3c";
        g.fillRect((i * w) / 12, 0, w / 12 + 1, h);
      }
      g.strokeStyle = "rgba(255,255,255,0.9)";
      g.lineWidth = 4;
      const m = 20;
      g.strokeRect(m, m, w - 2 * m, h - 2 * m);
      g.beginPath();
      g.moveTo(w / 2, m);
      g.lineTo(w / 2, h - m);
      g.stroke();
      g.beginPath();
      g.arc(w / 2, h / 2, 90, 0, 7);
      g.stroke();
      g.strokeRect(m, h / 2 - 200, 160, 400);
      g.strokeRect(w - m - 160, h / 2 - 200, 160, 400);
    }),
    { repeat: false }
  );
}

function latticeMap() {
  return tex(
    makeCanvas(64, 64, (g, w, h) => {
      g.strokeStyle = "#e0b21f";
      g.lineWidth = 6;
      g.strokeRect(3, 3, w - 6, h - 6);
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(w, h);
      g.stroke();
    })
  );
}

// Facade tile: 4 window bays x 4 floors = 13.2 m x 12.8 m.
// Returns colour and emissive (lit windows at dusk) maps with the same layout.
const TILE_U = 26.4;
const TILE_V = 25.6;
function facadeMaps(style, wall) {
  const W = 1024;
  const H = 992;
  const cw = W / 8;
  const ch = H / 8;
  const lit = [];
  const color = makeCanvas(W, H, g => {
    g.fillStyle = wall;
    g.fillRect(0, 0, W, H);
    speckle(g, W, H, 14);
    // weathering: rain streaks under the sills and uneven paint
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(${rand() < 0.5 ? "60,52,44" : "255,252,245"},${rand() * 0.06})`;
      g.fillRect(rand() * W, rand() * H, 20 + rand() * 160, 20 + rand() * 120);
    }
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const x = c * cw;
        const y = r * ch;
        let win;
        if (style === "panel") win = [x + cw * 0.22, y + ch * 0.22, cw * 0.56, ch * 0.5];
        else if (style === "tower") win = [x + cw * 0.08, y + ch * 0.2, cw * 0.84, ch * 0.56];
        else if (style === "office") win = [x + 3, y + ch * 0.12, cw - 6, ch * 0.76];
        else if (style === "gov") win = [x + cw * 0.3, y + ch * 0.14, cw * 0.4, ch * 0.66];
        else win = [x + cw * 0.25, y + ch * 0.25, cw * 0.5, ch * 0.48];
        const glassL = style === "office" ? 30 + rand() * 12 : 18 + rand() * 20;
        g.fillStyle = `hsl(205 ${style === "office" ? 28 : 10 + rand() * 12}% ${glassL}%)`;
        g.fillRect(...win);
        g.fillStyle = "rgba(220,235,250,0.18)";
        g.fillRect(win[0], win[1], win[2], win[3] * 0.35);
        if (style === "office") {
          g.fillStyle = "rgba(255,255,255,0.35)";
          g.fillRect(win[0] + win[2] / 2 - 1, win[1], 2, win[3]);
        } else {
          g.strokeStyle = "rgba(245,245,240,0.85)";
          g.lineWidth = 3;
          g.strokeRect(...win);
          g.fillStyle = "rgba(245,245,240,0.85)";
          g.fillRect(win[0] + win[2] / 2 - 1.5, win[1], 3, win[3]);
        }
        // curtains and blinds
        if (style !== "office" && rand() < 0.45) {
          g.fillStyle = `hsla(${rand() * 50 + 20}, 25%, ${60 + rand() * 25}%, 0.55)`;
          g.fillRect(win[0] + 3, win[1] + 3, win[2] * (0.3 + rand() * 0.3), win[3] - 6);
        }
        const grime = g.createLinearGradient(0, win[1] + win[3], 0, win[1] + win[3] + ch * 0.4);
        grime.addColorStop(0, "rgba(50,42,34,0.18)");
        grime.addColorStop(1, "rgba(50,42,34,0)");
        g.fillStyle = grime;
        g.fillRect(win[0], win[1] + win[3], win[2], ch * 0.4);
        if (style === "panel" && rand() < 0.4) {
          g.fillStyle = rand() < 0.5 ? "#e3ddd0" : "#a5abad";
          g.fillRect(win[0] - 6, y + ch * 0.62, win[2] + 12, ch * 0.24);
        }
        // split air conditioners, everywhere in Dushanbe
        if (style !== "office" && rand() < 0.28) {
          const ax = rand() < 0.5 ? win[0] - cw * 0.16 : win[0] + win[2] + 3;
          g.fillStyle = "#eeeeea";
          g.fillRect(ax, win[1] + win[3] * 0.55, cw * 0.15, ch * 0.16);
          g.fillStyle = "rgba(0,0,0,0.25)";
          g.fillRect(ax, win[1] + win[3] * 0.55 + ch * 0.16, cw * 0.15, 2);
        }
        if (rand() < (style === "office" ? 0.5 : 0.3)) lit.push([win, rand()]);
      }
    }
    if (style !== "office") {
      g.fillStyle = "rgba(0,0,0,0.14)";
      for (let r = 1; r < 8; r++) g.fillRect(0, r * ch - 1, W, 2);
    }
    // dust settles low on the wall
    const base = g.createLinearGradient(0, H * 0.82, 0, H);
    base.addColorStop(0, "rgba(70,60,48,0)");
    base.addColorStop(1, "rgba(70,60,48,0.12)");
    g.fillStyle = base;
    g.fillRect(0, H * 0.82, W, H * 0.18);
  });
  // half resolution is enough for a glow
  const emissive = makeCanvas(W / 2, H / 2, g => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, W / 2, H / 2);
    lit.forEach(([win, k]) => {
      g.fillStyle = k < 0.18 ? "#bcd4ff" : `hsl(${30 + k * 14} ${70 + k * 20}% ${34 + k * 26}%)`;
      g.fillRect(win[0] / 2 + 1, win[1] / 2 + 1, win[2] / 2 - 2, win[3] / 2 - 2);
    });
  });
  return { map: tex(color), emissiveMap: tex(emissive) };
}

// A sprig of separate pointed leaves; crowns are built from many of these cards.
function leafMap() {
  return tex(
    makeCanvas(256, 256, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < 230; i++) {
        const a = rand() * Math.PI * 2;
        const d = Math.pow(rand(), 0.65) * 0.42;
        const x = w / 2 + Math.cos(a) * d * w;
        const y = h / 2 + Math.sin(a) * d * h;
        const len = 11 + rand() * 9;
        const turn = rand() * Math.PI * 2;
        g.save();
        g.translate(x, y);
        g.rotate(turn);
        g.fillStyle = `hsl(${74 + rand() * 34} ${30 + rand() * 24}% ${22 + rand() * 24}%)`;
        g.beginPath();
        g.moveTo(-len, 0);
        g.quadraticCurveTo(0, -len * 0.62, len, 0);
        g.quadraticCurveTo(0, len * 0.62, -len, 0);
        g.fill();
        g.strokeStyle = "rgba(190,205,120,0.45)";
        g.lineWidth = 1;
        g.beginPath();
        g.moveTo(-len, 0);
        g.lineTo(len * 0.8, 0);
        g.stroke();
        g.restore();
      }
    }),
    { aniso: 8 }
  );
}

function signMap(text, bg, fg) {
  return tex(
    makeCanvas(512, 128, (g, w, h) => {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
      g.fillStyle = fg;
      g.font = "700 74px 'Golos Text', Arial, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText(text, w / 2, h / 2 + 4);
    }),
    { repeat: false }
  );
}

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

function build(data) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const pr = Math.min(window.devicePixelRatio, small ? 1.6 : 2);
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  // the city is static; refresh shadows a few times a second for cars and the flag
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 5, 7000);
  const target = new THREE.Vector3(-6, 6, 4);

  // --- materials ---------------------------------------------------------
  const brick = tileMaps();
  const roof = roofMaps();
  const M = {
    brick: new THREE.MeshStandardMaterial({ ...brick, roughness: 1, normalScale: new THREE.Vector2(0.9, 0.9) }),
    plaster: new THREE.MeshStandardMaterial({ map: plasterMap("#ebe5d9"), roughness: 0.85 }),
    trim: new THREE.MeshStandardMaterial({ map: plasterMap("#f4f1ea"), roughness: 0.7 }),
    pedPanel: new THREE.MeshStandardMaterial({ map: plasterMap("#d9cdb6"), roughness: 0.9 }),
    stone: new THREE.MeshStandardMaterial({ map: plasterMap("#c9c0b2"), roughness: 0.95 }),
    roof: new THREE.MeshStandardMaterial({ ...roof, roughness: 0.5, metalness: 0.5, normalScale: new THREE.Vector2(0.45, 0.45) }),
    glass: new THREE.MeshPhysicalMaterial({ color: "#4d6274", roughness: 0.06, metalness: 0.55, envMapIntensity: 1.6, clearcoat: 1 }),
    glassLit: new THREE.MeshPhysicalMaterial({
      color: "#4d6274", roughness: 0.06, metalness: 0.55, envMapIntensity: 1.6, clearcoat: 1,
      emissive: "#ffc77a", emissiveIntensity: 0
    }),
    curtain: new THREE.MeshPhysicalMaterial({
      color: "#5d7d99", roughness: 0.04, metalness: 0.7, envMapIntensity: 1.8, clearcoat: 1,
      emissive: "#ffd394", emissiveIntensity: 0
    }),
    gold: new THREE.MeshStandardMaterial({ color: "#c9a14a", roughness: 0.3, metalness: 1 }),
    metalDark: new THREE.MeshStandardMaterial({ color: "#2e3134", roughness: 0.5, metalness: 0.7 }),
    unit: new THREE.MeshStandardMaterial({ color: "#b9bcbd", roughness: 0.6, metalness: 0.4 }),
    asphalt: new THREE.MeshStandardMaterial({ map: groundMap("#4b4c4f", 26, 80), roughness: 0.92 }),
    asphaltMinor: new THREE.MeshStandardMaterial({ map: groundMap("#5d5d5d", 26, 120), roughness: 0.95 }),
    ground: new THREE.MeshStandardMaterial({ map: groundMap("#8f8778", 18, 160), roughness: 1 }),
    paving: new THREE.MeshStandardMaterial({ ...pavingMap(), color: "#d2ccc2", roughness: 0.85 }),
    campus: new THREE.MeshStandardMaterial({ ...pavingMap(-4), color: "#d6d0c6", roughness: 0.82 }),
    grass: new THREE.MeshStandardMaterial({ map: grassMap(), roughness: 1 }),
    track: new THREE.MeshStandardMaterial({ color: "#9a4b3b", roughness: 0.95 }),
    line: new THREE.MeshStandardMaterial({ map: dashMap(), alphaTest: 0.5, roughness: 0.8 }),
    lamp: new THREE.MeshStandardMaterial({ color: "#fff3d6", emissive: "#ffcf86", emissiveIntensity: 0 })
  };

  const F = {
    panelA: facadeMaps("panel", "#d8cdb8"),
    panelB: facadeMaps("panel", "#e2d6c6"),
    panelC: facadeMaps("panel", "#cdbfae"),
    tower: facadeMaps("tower", "#e6e0d4"),
    office: facadeMaps("office", "#9fb1bf"),
    gov: facadeMaps("gov", "#e9e4d8"),
    low: facadeMaps("low", "#d4c9b7")
  };
  F.towerB = F.tower;
  F.lowB = F.panelC;
  const facadeMat = {};
  Object.entries(F).forEach(([k, f]) => {
    facadeMat[k] = new THREE.MeshStandardMaterial({
      map: f.map,
      emissiveMap: f.emissiveMap,
      emissive: "#ffffff",
      emissiveIntensity: 0,
      roughness: 0.85
    });
  });
  const roofMats = ["#6e6a64", "#7d776e", "#5f5d5a", "#8a8378"].map(
    c => new THREE.MeshStandardMaterial({ map: flatRoofMap(c), roughness: 0.95 })
  );
  const tinRoof = new THREE.MeshStandardMaterial({ map: roof.map, normalMap: roof.normalMap, color: "#c27a62", roughness: 0.5, metalness: 0.4 });

  const nightMats = [
    [M.glassLit, 1.6],
    [M.curtain, 0.7],
    [M.lamp, 6],
    ...Object.values(facadeMat).map(m => [m, 1.1])
  ];

  // --- instanced trim and windows of the school ----------------------------
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  function instancedPool(material, max, shadows = true) {
    const mesh = new THREE.InstancedMesh(unitBox, material, max);
    mesh.count = 0;
    mesh.castShadow = shadows;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  const trimPool = instancedPool(M.trim, 9000);
  const plinthPool = instancedPool(M.stone, 600);
  const glassPool = instancedPool(M.glass, 1500, false);
  const litPool = instancedPool(M.glassLit, 1500, false);
  const dummy = new THREE.Object3D();

  function put(pool, x, y, z, sx, sy, sz, rotY = 0) {
    if (pool.count >= pool.instanceMatrix.count) return;
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    pool.setMatrixAt(pool.count++, dummy.matrix);
  }

  // A wall face: centre on the wall at ground level and the outward normal.
  function face(cx, cz, nx, nz) {
    const rot = Math.atan2(nx, nz);
    const ux = Math.cos(rot);
    const uz = -Math.sin(rot);
    return {
      at(pool, u, v, n, su, sv, sn) {
        put(pool, cx + ux * u + nx * n, v, cz + uz * u + nz * n, su, sv, sn, rot);
      }
    };
  }

  function dress(f, { width, height, floors, cols, pilasterEvery = 2, plinth = 1.1, cornice = 1.0, litChance = 0.55, windows = true }) {
    const floorH = (height - plinth - cornice) / floors;
    const colW = width / cols;
    f.at(plinthPool, 0, plinth / 2, 0.06, width + 0.1, plinth, 0.12);
    f.at(trimPool, 0, height - cornice / 2, 0.22, width + 0.5, cornice, 0.44);
    f.at(trimPool, 0, height - cornice - 0.1, 0.1, width + 0.2, 0.2, 0.2);
    for (let i = 1; i < floors; i++) f.at(trimPool, 0, plinth + i * floorH, 0.07, width, 0.16, 0.14);
    if (!windows) return;
    for (let c = 0; c <= cols; c += pilasterEvery) {
      const u = -width / 2 + c * colW;
      const uu = Math.max(-width / 2 + 0.35, Math.min(width / 2 - 0.35, u));
      f.at(trimPool, uu, plinth + (height - plinth - cornice) / 2, 0.14, 0.7, height - plinth - cornice, 0.28);
    }
    const ww = Math.min(1.5, colW * 0.48);
    const wh = floorH * 0.56;
    for (let r = 0; r < floors; r++) {
      for (let c = 0; c < cols; c++) {
        const u = -width / 2 + (c + 0.5) * colW;
        const v = plinth + r * floorH + floorH * 0.52;
        f.at(trimPool, u, v + wh / 2 + 0.07, 0.08, ww + 0.28, 0.14, 0.16);
        f.at(trimPool, u, v - wh / 2 - 0.07, 0.08, ww + 0.28, 0.14, 0.16);
        f.at(trimPool, u - ww / 2 - 0.07, v, 0.08, 0.14, wh, 0.16);
        f.at(trimPool, u + ww / 2 + 0.07, v, 0.08, 0.14, wh, 0.16);
        f.at(trimPool, u, v, 0.05, 0.07, wh, 0.1);
        f.at(trimPool, u, v - wh / 2 - 0.2, 0.14, ww + 0.55, 0.1, 0.28);
        f.at(rand() < litChance ? litPool : glassPool, u, v, -0.02, ww, wh, 0.06);
      }
    }
  }

  function solid(w, h, d, material, x, y, z, { cast = true, uv = 2, rotY = 0 } = {}) {
    const geo = worldUV(new THREE.BoxGeometry(w, h, d), uv);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y + h / 2, z);
    mesh.rotation.y = rotY;
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  const boxFrom = (x0, x1, z0, z1, y0, y1, mat, opts) =>
    solid(x1 - x0, y1 - y0, z1 - z0, mat, (x0 + x1) / 2, y0, (z0 + z1) / 2, opts);

  const arch = (w, h, depth, bevel = 0.08) => {
    const s = new THREE.Shape();
    const r = w / 2;
    s.moveTo(-r, 0);
    s.lineTo(-r, h - r);
    s.absarc(0, h - r, r, Math.PI, 0, true);
    s.lineTo(r, 0);
    s.lineTo(-r, 0);
    return new THREE.ExtrudeGeometry(s, {
      depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 48
    });
  };
  function scaleUV(geo, k) {
    const uv = geo.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * k, uv.getY(i) * k);
    return geo;
  }
  function addMesh(geo, mat, x, y, z, rotY = 0) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = rotY;
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  }

  // --- prism builder: walls with metre UVs + flat roof ------------------------
  // Geometry is collected per material, so the district is a handful of draw calls.
  const batches = new Map();
  function batch(material) {
    if (!batches.has(material)) batches.set(material, { pos: [], nor: [], uv: [], idx: [] });
    return batches.get(material);
  }
  function wallsInto(B, p, y0, y1, uOff, uSize, vSize, onEdge) {
    let dist = uOff;
    for (let i = 0; i < p.length; i++) {
      const a = p[i];
      const b = p[(i + 1) % p.length];
      const dx = b[0] - a[0];
      const dz = b[1] - a[1];
      const len = Math.hypot(dx, dz);
      if (len < 0.05) continue;
      const nx = dz / len;
      const nz = -dx / len;
      const base = B.pos.length / 3;
      B.pos.push(a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y1, a[1]);
      for (let k = 0; k < 4; k++) B.nor.push(nx, 0, nz);
      const u0 = dist / uSize;
      const u1 = (dist + len) / uSize;
      B.uv.push(u0, y0 / vSize, u1, y0 / vSize, u1, y1 / vSize, u0, y1 / vSize);
      B.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
      dist += len;
      if (onEdge) onEdge(a, b, len, nx, nz);
    }
  }
  function roofInto(R, p, y, uvSize = 12) {
    const shape = new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ShapeGeometry(shape);
    g.rotateX(-Math.PI / 2);
    const base = R.pos.length / 3;
    const gp = g.attributes.position;
    for (let i = 0; i < gp.count; i++) {
      R.pos.push(gp.getX(i), y, gp.getZ(i));
      R.nor.push(0, 1, 0);
      R.uv.push(gp.getX(i) / uvSize, gp.getZ(i) / uvSize);
    }
    g.index.array.forEach(v => R.idx.push(base + v));
  }
  function prism(poly, y0, y1, wallMat, roofMat, uOff = 0) {
    const p = ccw(poly);
    wallsInto(batch(wallMat), p, y0, y1, uOff, TILE_U, TILE_V);
    if (roofMat) roofInto(batch(roofMat), p, y1);
  }
  function flushBatches({ cast = true } = {}) {
    batches.forEach((B, material) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(B.pos, 3));
      g.setAttribute("normal", new THREE.Float32BufferAttribute(B.nor, 3));
      g.setAttribute("uv", new THREE.Float32BufferAttribute(B.uv, 2));
      g.setIndex(B.idx);
      const m = new THREE.Mesh(g, material);
      m.castShadow = cast;
      m.receiveShadow = true;
      scene.add(m);
    });
    batches.clear();
  }

  function area(poly, material, y, uvFn) {
    const p = ccw(poly);
    const shape = new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z)));
    const g = new THREE.ShapeGeometry(shape);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const uv = g.attributes.uv;
    for (let i = 0; i < pos.count; i++) {
      const [u, v] = uvFn ? uvFn(pos.getX(i), pos.getZ(i)) : [pos.getX(i) / 6, pos.getZ(i) / 6];
      uv.setXY(i, u, v);
    }
    const m = new THREE.Mesh(g, material);
    m.position.y = y;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  }

  // ===========================================================================
  // The gymnasium, on its real footprint
  // ===========================================================================
  const H = 15.2;
  const PH = H + 1.8;
  const CH = 19.5;
  const school = ccw(SCHOOL);
  const pavS = [3.5, 14.7, -28.0, -15.1];
  const pavN = [3.3, 14.1, 25.2, 37.0];
  const centre = [-7, 8.8, -2.4, 11.9];
  const overlays = [pavS, pavN, centre];
  const underOverlay = (x, z) =>
    overlays.some(([x0, x1, z0, z1]) => x > x0 - 0.3 && x < x1 + 0.3 && z > z0 - 0.3 && z < z1 + 0.3);

  // brick body with dressed walls
  wallsInto(batch(M.brick), school, 0, H, 0, 2, 2, (a, b, len, nx, nz) => {
    const mx = (a[0] + b[0]) / 2;
    const mz = (a[1] + b[1]) / 2;
    if (underOverlay(mx + nx * 0.6, mz + nz * 0.6)) return;
    const f = face(mx, mz, nx, nz);
    if (len >= 2.6) dress(f, { width: len, height: H, floors: 4, cols: Math.max(1, Math.round(len / 3.1)) });
    else dress(f, { width: len, height: H, floors: 4, cols: 1, windows: false });
  });
  roofInto(batch(M.roof), school, H - 0.05, 9);
  flushBatches();
  {
    const bb = bbox(school);
    for (let i = 0; i < 30; i++) {
      const x = range(bb[0] + 2, bb[2] - 2);
      const z = range(bb[1] + 2, bb[3] - 2);
      if (!inPoly(x, z, school) || underOverlay(x, z)) continue;
      solid(range(0.9, 1.6), range(0.6, 1.1), range(0.8, 1.2), M.unit, x, H, z);
    }
  }

  // end pavilions: white, taller, arched gable toward the street
  [pavS, pavN].forEach(([x0, x1, z0, z1]) => {
    // clinker tile like the wings, framed by white pilasters on every bay (as on the photos)
    boxFrom(x0, x1, z0, z1, 0, PH, M.brick);
    const w = z1 - z0;
    const d = x1 - x0;
    dress(face(x1, (z0 + z1) / 2, 1, 0), { width: w, height: PH, floors: 4, cols: 4, pilasterEvery: 1 });
    dress(face((x0 + x1) / 2, z0, 0, -1), { width: d, height: PH, floors: 4, cols: 3, pilasterEvery: 1 });
    dress(face((x0 + x1) / 2, z1, 0, 1), { width: d, height: PH, floors: 4, cols: 3, pilasterEvery: 1 });
    // broad white corner piers
    [[x1, z0], [x1, z1]].forEach(([cx, cz]) => boxFrom(cx - 1.1, cx + 0.25, cz - 0.6, cz + 0.6, 0, PH - 0.2, M.trim));
    boxFrom(x0 + 0.3, x1 - 0.3, z0 + 0.3, z1 - 0.3, PH, PH + 0.25, M.roof);
    addMesh(arch(w - 1.6, 6.4, 0.7), M.trim, x1 - 0.6, PH, (z0 + z1) / 2, Math.PI / 2);
    addMesh(scaleUV(arch(w - 4.4, 4.8, 0.3, 0), 0.5), M.brick, x1 - 0.2, PH + 0.45, (z0 + z1) / 2, Math.PI / 2);
  });

  // centre block: cream frame, glass atrium, arched pediment, porch
  {
    const [x0, x1, z0, z1] = centre;
    const zc = (z0 + z1) / 2;
    const w = z1 - z0;
    boxFrom(x0, x1, z0, z1, 0, CH, M.plaster);
    boxFrom(x0 + 0.3, x1 - 0.3, z0 + 0.3, z1 - 0.3, CH, CH + 0.25, M.roof);
    const front = face(x1, zc, 1, 0);
    front.at(trimPool, 0, 0.6, 0.06, w + 0.1, 1.2, 0.12);
    front.at(trimPool, 0, CH - 0.5, 0.25, w + 0.6, 1.0, 0.5);
    [-1, 1].forEach(s => {
      front.at(trimPool, s * (w / 2 - 0.7), CH / 2, 0.2, 1.4, CH - 1, 0.4);
      boxFrom(x1, x1 + 0.35, zc + s * 4.6 - 1.2, zc + s * 4.6 + 1.2, 4.8, 18.2, M.brick);
    });
    dress(face((x0 + x1) / 2, z0, 0, -1), { width: x1 - x0, height: CH, floors: 5, cols: 4, windows: false });
    dress(face((x0 + x1) / 2, z1, 0, 1), { width: x1 - x0, height: CH, floors: 5, cols: 4, windows: false });
    const gw = 7.6;
    const gh = 13.4;
    const curtain = new THREE.Mesh(new THREE.BoxGeometry(0.2, gh, gw), M.curtain);
    curtain.position.set(x1 + 0.05, 4.8 + gh / 2, zc);
    scene.add(curtain);
    for (let i = 0; i <= 6; i++) front.at(trimPool, -gw / 2 + (i * gw) / 6, 4.8 + gh / 2, 0.14, 0.09, gh, 0.14);
    for (let j = 0; j <= 8; j++) front.at(trimPool, 0, 4.8 + (j * gh) / 8, 0.14, gw, 0.09, 0.14);
    addMesh(arch(w - 0.6, 7, 0.9), M.trim, x1 - 0.5, CH - 1.4, zc, Math.PI / 2);
    addMesh(arch(w - 3.4, 5.3, 0.3, 0), M.pedPanel, x1 + 0.35, CH - 0.7, zc, Math.PI / 2);
    const medal = addMesh(new THREE.CylinderGeometry(1.15, 1.15, 0.3, 64), M.gold, x1 + 0.75, CH + 1.6, zc);
    medal.rotation.z = Math.PI / 2;
    boxFrom(x1, x1 + 5.6, zc - 7.2, zc + 7.2, 4.4, 5.1, M.trim);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(9, 0.62),
      new THREE.MeshStandardMaterial({ map: signMap("ГИМНАЗИЯ", "#f4f1ea", "#7a2a20"), roughness: 0.6 })
    );
    sign.position.set(x1 + 5.62, 4.75, zc);
    sign.rotation.y = Math.PI / 2;
    scene.add(sign);
    [-5.1, -1.7, 1.7, 5.1].forEach(dz => addMesh(new THREE.CylinderGeometry(0.42, 0.5, 4.4, 32), M.trim, x1 + 5, 2.2, zc + dz));
    for (let i = 0; i < 4; i++)
      boxFrom(x1 + 5.4 + i * 0.4, x1 + 7.6, zc - 6.5 + i * 0.5, zc + 6.5 - i * 0.5, i * 0.18, i * 0.18 + 0.18, M.stone);
  }

  // flag on the roof
  addMesh(new THREE.CylinderGeometry(0.08, 0.1, 10, 12), M.unit, -3, CH + 5, 4.7);
  const flagTex = tex(
    makeCanvas(360, 180, (g, w, h) => {
      g.fillStyle = "#cc0000";
      g.fillRect(0, 0, w, (h * 2) / 7);
      g.fillStyle = "#ffffff";
      g.fillRect(0, (h * 2) / 7, w, (h * 3) / 7);
      g.fillStyle = "#006600";
      g.fillRect(0, (h * 5) / 7, w, (h * 2) / 7);
      g.fillStyle = "#e8b400";
      g.beginPath();
      g.arc(w / 2, h / 2 + 6, 16, Math.PI, 0);
      g.fill();
    }),
    { repeat: false }
  );
  const flagGeo = new THREE.PlaneGeometry(4.2, 2.1, 24, 8);
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.85 }));
  flag.position.set(-3, CH + 8.8, 4.7 + 2.15);
  flag.rotation.y = Math.PI / 2;
  flag.castShadow = true;
  scene.add(flag);
  const flagBase = flagGeo.attributes.position.array.slice();

  // school grounds: yard, lawns along the front, fence on the street side
  area([[-48, -42], [31, -42], [31, 50], [-48, 50]], M.campus, 0.06, (x, z) => [x / 2, z / 2]);
  [[16, 29, -38, -9], [16, 29, 17, 46]].forEach(([x0, x1, z0, z1]) =>
    area([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], M.grass, 0.09, (x, z) => [x / 4, z / 4])
  );
  for (let z = -41; z <= 49; z += 2.5) {
    if (Math.abs(z - 4.75) < 6) continue;
    solid(0.08, 1.8, 0.08, M.metalDark, 31, 0, z, { uv: 1 });
  }
  [[-41, -1.25], [10.75, 49]].forEach(([z0, z1]) => {
    boxFrom(30.8, 31.2, z0, z1, 0, 0.4, M.stone);
    boxFrom(30.95, 31.05, z0, z1, 1.55, 1.62, M.metalDark, { uv: 1 });
  });

  // ===========================================================================
  // The real district around it
  // ===========================================================================
  const buildings = data.buildings || [];
  const grid = new Map();
  const cellKey = (x, z) => `${Math.floor(x / 25)},${Math.floor(z / 25)}`;
  function indexPoly(p) {
    const b = bbox(p);
    for (let x = Math.floor(b[0] / 25); x <= Math.floor(b[2] / 25); x++)
      for (let z = Math.floor(b[1] / 25); z <= Math.floor(b[3] / 25); z++) {
        const k = `${x},${z}`;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(p);
      }
  }
  indexPoly(school);
  const blocked = (x, z) => (grid.get(cellKey(x, z)) || []).some(p => inPoly(x, z, p));

  buildings.forEach((b, i) => {
    const p = b.p;
    const a = Math.abs(signedArea(p));
    const h = Math.max(3, b.h);
    let mat;
    if (b.k === "office") mat = "office";
    else if (b.k === "gov") mat = "gov";
    else if (b.l >= 12) mat = i % 2 ? "tower" : "towerB";
    else if (b.k === "apt" || b.l >= 5) mat = pick(["panelA", "panelB", "panelC"]);
    else mat = i % 3 ? "low" : "lowB";
    const roofM = b.l <= 3 && (b.k === "house" || (a < 220 && rand() < 0.5)) ? tinRoof : pick(roofMats);
    prism(p, 0, h, facadeMat[mat], roofM, Math.floor(rand() * 4) * 3.3);
    if (b.l >= 5 && a > 200) {
      const c = centroid(p);
      for (let k = 0; k < Math.min(4, a / 250); k++) {
        const x = c[0] + range(-4, 4);
        const z = c[1] + range(-4, 4);
        if (inPoly(x, z, p)) solid(range(1.2, 2.4), range(1, 2.2), range(1.2, 2.4), M.unit, x, h, z);
      }
    }
    indexPoly(p);
  });
  flushBatches();

  // --- streets ---------------------------------------------------------------
  const roads = data.roads || [];
  const ROAD_Y = {
    footway: 0.2, path: 0.2, cycleway: 0.2, steps: 0.2, pedestrian: 0.2, service: 0.24, residential: 0.27,
    living_street: 0.27, unclassified: 0.27, tertiary: 0.3, secondary: 0.32, primary: 0.34, trunk: 0.34
  };
  const MAJOR = new Set(["secondary", "primary", "trunk", "tertiary"]);
  function ribbon(pts, width, y, B, uvMode) {
    const n = pts.length;
    if (n < 2) return;
    let dist = 0;
    const base = B.pos.length / 3;
    for (let i = 0; i < n; i++) {
      const prev = pts[Math.max(0, i - 1)];
      const next = pts[Math.min(n - 1, i + 1)];
      let dx = next[0] - prev[0];
      let dz = next[1] - prev[1];
      const l = Math.hypot(dx, dz) || 1;
      dx /= l;
      dz /= l;
      let px = -dz;
      let pz = dx;
      if (i > 0 && i < n - 1) {
        const ax = pts[i][0] - prev[0];
        const az = pts[i][1] - prev[1];
        const al = Math.hypot(ax, az) || 1;
        const cos = (-az / al) * px + (ax / al) * pz;
        const k = Math.min(2, 1 / Math.max(0.5, cos));
        px *= k;
        pz *= k;
      }
      if (i > 0) dist += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const [x, z] = pts[i];
      const hw = width / 2;
      B.pos.push(x + px * hw, y, z + pz * hw, x - px * hw, y, z - pz * hw);
      B.nor.push(0, 1, 0, 0, 1, 0);
      if (uvMode === "dash") B.uv.push(dist / 9, 0, dist / 9, 1);
      else B.uv.push((x + px * hw) / 8, (z + pz * hw) / 8, (x - px * hw) / 8, (z - pz * hw) / 8);
      if (i > 0) {
        const a = base + (i - 1) * 2;
        B.idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
      }
    }
  }
  const drivable = [];
  roads.forEach(r => {
    const y = ROAD_Y[r.k] ?? 0.26;
    const foot = y <= 0.2;
    const major = MAJOR.has(r.k);
    if (major) ribbon(r.p, r.w + 7, 0.16, batch(M.paving));
    ribbon(r.p, r.w, y, batch(foot ? M.paving : major ? M.asphalt : M.asphaltMinor));
    if (major && !r.o) ribbon(r.p, 0.18, 0.36, batch(M.line), "dash");
    if (major || r.k === "residential") drivable.push(r);
  });
  flushBatches({ cast: false });

  // --- areas: stadium, pitches, parks, parking ------------------------------------
  const areas = data.areas || [];
  const AREA = {
    sport: [M.paving, 0.1], campus: [M.campus, 0.1], parking: [M.asphaltMinor, 0.12],
    grass: [M.grass, 0.13], construction: [M.ground, 0.1], track: [M.track, 0.14]
  };
  const pitchMat = new THREE.MeshStandardMaterial({ map: pitchMap(), roughness: 1 });
  let spartak = null;
  const parkings = [];
  const parks = [];
  areas.forEach(a => {
    if (a.k === "pitch") {
      const p = a.p;
      let best = 0;
      let ang = 0;
      p.forEach((q, i) => {
        const r = p[(i + 1) % p.length];
        const l = Math.hypot(r[0] - q[0], r[1] - q[1]);
        if (l > best) {
          best = l;
          ang = Math.atan2(r[1] - q[1], r[0] - q[0]);
        }
      });
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const b = bbox(p.map(([x, z]) => [x * ca + z * sa, -x * sa + z * ca]));
      const big = (b[2] - b[0]) * (b[3] - b[1]) > 3000;
      area(p, big ? pitchMat : M.grass, 0.16, (x, z) => {
        const u = x * ca + z * sa;
        const v = -x * sa + z * ca;
        return big ? [(u - b[0]) / (b[2] - b[0]), (v - b[1]) / (b[3] - b[1])] : [x / 4, z / 4];
      });
      if (big) a.obb = { ang, b, ca, sa };
      return;
    }
    const [mat, y] = AREA[a.k] || [M.paving, 0.1];
    area(a.p, mat, y, (x, z) => (a.k === "grass" ? [x / 4, z / 4] : a.k === "track" ? [x / 6, z / 6] : [x / 2.5, z / 2.5]));
    if (a.n && /спартак/i.test(a.n)) spartak = a;
    if (a.k === "parking") parkings.push(a.p);
    if (a.k === "grass") parks.push(a.p);
  });

  // stands and floodlights at the big pitch inside Spartak
  areas.filter(a => a.obb).forEach(a => {
    const c = centroid(a.p);
    if (!spartak || !inPoly(c[0], c[1], spartak.p)) return;
    const { b, ca, sa, ang } = a.obb;
    const L = b[2] - b[0];
    const W = b[3] - b[1];
    const cu = (b[0] + b[2]) / 2;
    const cv = (b[1] + b[3]) / 2;
    const toWorld = (u, v) => [u * ca - v * sa, u * sa + v * ca];
    [-1, 1].forEach(s => {
      for (let t = 0; t < 5; t++) {
        const [tx, tz] = toWorld(cu, cv + s * (W / 2 + 9 + t * 1.6));
        solid(L * 0.9, 0.8 * (t + 1), 1.6, M.stone, tx, 0, tz, { rotY: -ang, uv: 3 });
      }
      const [x, z] = toWorld(cu, cv + s * (W / 2 + 12));
      solid(L * 0.9, 0.35, 9, M.roof, x, 8, z, { rotY: -ang, uv: 4 });
    });
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([su, sv]) => {
      const [x, z] = toWorld(cu + su * (L / 2 + 8), cv + sv * (W / 2 + 8));
      solid(0.6, 30, 0.6, M.unit, x, 0, z);
      solid(4, 2.4, 0.6, M.lamp, x, 29, z, { rotY: -ang });
    });
  });

  // --- trees: along streets, in parks and yards ------------------------------------
  const crownParts = [];
  const CARDS = small ? 70 : 95;
  for (let c = 0; c < CARDS; c++) {
    const card = new THREE.PlaneGeometry(range(1.2, 1.8), range(1.2, 1.8));
    card.rotateX(range(-1.2, 1.2));
    card.rotateY(range(0, 6.28));
    card.rotateZ(range(-1.2, 1.2));
    const a = range(0, 6.28);
    const y = range(-1, 1);
    const ring = Math.sqrt(1 - y * y) * Math.pow(rand(), 0.35);
    const cx = Math.cos(a) * ring * 2.6;
    const cy = y * 2.2 + 0.2;
    const cz = Math.sin(a) * ring * 2.6;
    card.translate(cx, cy, cz);
    // normals point out from the crown centre so the light falls softly
    const n = new THREE.Vector3(cx, cy * 1.2 + 0.6, cz).normalize();
    const nor = card.attributes.normal;
    for (let k = 0; k < nor.count; k++) nor.setXYZ(k, n.x, n.y, n.z);
    crownParts.push(card);
  }
  const crownGeo = mergeGeometries(crownParts);
  const MAX_TREES = small ? 1700 : 2800;
  const leaves = leafMap();
  const foliage = new THREE.MeshStandardMaterial({ map: leaves, alphaTest: 0.35, side: THREE.DoubleSide, roughness: 0.9 });
  foliage.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <normal_fragment_begin>",
      "#include <normal_fragment_begin>\n#ifdef DOUBLE_SIDED\n  normal *= faceDirection;\n#endif"
    );
  };
  const crowns = new THREE.InstancedMesh(
    crownGeo,
    foliage,
    MAX_TREES
  );
  crowns.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: leaves, alphaTest: 0.35 });
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.28, 1, 5, 1, true),
    new THREE.MeshStandardMaterial({ color: "#5b4636", roughness: 1 }),
    MAX_TREES
  );
  crowns.castShadow = trunks.castShadow = true;
  crowns.receiveShadow = true;
  crowns.count = trunks.count = 0;
  const leaf = new THREE.Color();
  // Candidates are collected first, then planted nearest-first, so the budget
  // is spent around the school and not on far-away paths.
  const treeSpots = [];
  function plantTree(x, z, s) {
    treeSpots.push([x, z, s]);
  }
  function growTree(x, z, s) {
    if (crowns.count >= MAX_TREES || blocked(x, z)) return;
    put(trunks, x, 1.5 * s, z, s, 3 * s, s);
    dummy.position.set(x, 4.4 * s, z);
    dummy.rotation.set(0, rand() * 6.28, 0);
    dummy.scale.set(s, s * 1.1, s);
    dummy.updateMatrix();
    crowns.setMatrixAt(crowns.count, dummy.matrix);
    leaf.setHSL(range(0.17, 0.27), range(0.1, 0.28), range(0.72, 1));
    crowns.setColorAt(crowns.count++, leaf);
  }
  // Dushanbe streets are lined with plane trees on both sides
  roads.forEach(r => {
    const major = MAJOR.has(r.k);
    if (!(major || r.k === "residential" || r.k === "footway")) return;
    const off = r.w / 2 + (major ? 4.6 : 2.2);
    for (let i = 0; i < r.p.length - 1; i++) {
      const [ax, az] = r.p[i];
      const [bx, bz] = r.p[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1) continue;
      const nx = -(bz - az) / len;
      const nz = (bx - ax) / len;
      for (let d = 4; d < len; d += 9) {
        const x = ax + ((bx - ax) * d) / len;
        const z = az + ((bz - az) * d) / len;
        [-1, 1].forEach(s => {
          if (r.k === "footway" && rand() < 0.6) return;
          plantTree(x + nx * off * s + range(-0.5, 0.5), z + nz * off * s + range(-0.5, 0.5), range(0.95, 1.45));
        });
      }
    }
  });
  parks.forEach(p => {
    const b = bbox(p);
    const n = Math.min(260, Math.abs(signedArea(p)) / 60);
    for (let i = 0; i < n * 2; i++) {
      const x = range(b[0], b[2]);
      const z = range(b[1], b[3]);
      if (inPoly(x, z, p)) plantTree(x, z, range(0.9, 1.5));
    }
  });
  // courtyards between the blocks
  for (let i = 0; i < 1400; i++) {
    const x = range(-560, 560);
    const z = range(-560, 560);
    if (Math.hypot(x, z) > 570 || (x > -50 && x < 34 && z > -44 && z < 52)) continue;
    plantTree(x, z, range(0.85, 1.35));
  }

  // --- traffic: cars drive the real street lines -----------------------------------
  const carColours = ["#f2f2f0", "#c9ccd0", "#1f2224", "#8d1d1d", "#2c4a6e", "#e8e6df", "#6b6e72", "#ededea"];
  // sedan drawn as side profiles; length along x, wheels on the ground (y = 0)
  const profile = (pts, width) => {
    const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const geo = new THREE.ExtrudeGeometry(shape, { depth: width - 0.2, bevelThickness: 0.1, bevelSize: 0.08, bevelSegments: 2 });
    geo.translate(0, 0, -(width - 0.2) / 2);
    return geo;
  };
  const carBody = mergeGeometries([
    profile([[-2.15, 0.34], [2.15, 0.34], [2.22, 0.7], [1.9, 0.86], [0.95, 0.98], [-1.45, 1.02], [-2.18, 0.92], [-2.22, 0.55]], 1.82),
    profile([[-0.95, 1.46], [0.2, 1.46], [0.12, 1.56], [-0.85, 1.56]], 1.56)
  ]);
  const carCabin = profile([[-1.5, 1.0], [1.0, 0.96], [0.28, 1.48], [-0.9, 1.5]], 1.6);
  const carWheels = mergeGeometries(
    [[-1.38, -0.82], [-1.38, 0.82], [1.38, -0.82], [1.38, 0.82]].map(([x, z]) => {
      const w = new THREE.CylinderGeometry(0.34, 0.34, 0.24, 14);
      w.rotateX(Math.PI / 2);
      w.translate(x, 0.34, z);
      return w;
    })
  );
  const tyre = new THREE.MeshStandardMaterial({ color: "#141414", roughness: 0.85 });
  const paints = carColours.map(c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.25, metalness: 0.6, clearcoat: 1 }));
  const tail = new THREE.MeshStandardMaterial({ color: "#550000", emissive: "#ff2a1a", emissiveIntensity: 0 });
  const head = new THREE.MeshStandardMaterial({ color: "#dddddd", emissive: "#fff1c9", emissiveIntensity: 0 });
  nightMats.push([tail, 3], [head, 5]);
  const lightGeo = new THREE.BoxGeometry(0.1, 0.18, 1.5);
  const routes = drivable
    .map(r => {
      const cum = [0];
      for (let i = 1; i < r.p.length; i++) cum.push(cum[i - 1] + Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]));
      return { r, cum, len: cum[cum.length - 1], major: MAJOR.has(r.k) };
    })
    .filter(rt => rt.len > 30);
  const weighted = [];
  routes.forEach(rt => {
    const wgt = Math.ceil(rt.len / 40) * (rt.major ? 4 : 1);
    for (let i = 0; i < wgt; i++) weighted.push(rt);
  });
  const cars = [];
  const CAR_N = weighted.length ? (small ? 34 : 60) : 0;
  for (let i = 0; i < CAR_N; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(carBody, pick(paints));
    body.castShadow = true;
    const cabin = new THREE.Mesh(carCabin, M.glass);
    const wheels = new THREE.Mesh(carWheels, tyre);
    const hl = new THREE.Mesh(lightGeo, head);
    hl.position.set(2.24, 0.68, 0);
    const tl = new THREE.Mesh(lightGeo, tail);
    tl.position.set(-2.26, 0.74, 0);
    g.add(body, cabin, wheels, hl, tl);
    scene.add(g);
    const rt = pick(weighted);
    cars.push({ g, rt, s: rand() * rt.len, dir: rt.r.o || rand() < 0.5 ? 1 : -1, speed: rt.major ? range(9, 15) : range(5, 8) });
  }
  function placeCar(c) {
    const { rt } = c;
    const p = rt.r.p;
    let i = 1;
    while (i < rt.cum.length - 1 && rt.cum[i] < c.s) i++;
    const t = (c.s - rt.cum[i - 1]) / (rt.cum[i] - rt.cum[i - 1] || 1);
    const ax = p[i - 1][0];
    const az = p[i - 1][1];
    const dx = p[i][0] - ax;
    const dz = p[i][1] - az;
    const l = Math.hypot(dx, dz) || 1;
    const lane = rt.r.o ? 0 : rt.r.w * (rt.major ? 0.27 : 0.22);
    // right-hand traffic: offset to the right of the travel direction
    const ox = (-dz / l) * lane * -c.dir;
    const oz = (dx / l) * lane * -c.dir;
    c.g.position.set(ax + dx * t + ox, rt.major ? 0.14 : 0.1, az + dz * t + oz);
    c.g.rotation.y = Math.atan2(-dz * c.dir, dx * c.dir);
  }

  // parked cars in car parks and along Tursunzade next to the school
  {
    const spots = [];
    parkings.forEach(p => {
      const b = bbox(p);
      const n = Math.min(60, Math.abs(signedArea(p)) / 28);
      for (let i = 0; i < n * 2 && spots.length < 260; i++) {
        const x = range(b[0], b[2]);
        const z = range(b[1], b[3]);
        if (inPoly(x, z, p) && !blocked(x, z)) spots.push([x, z]);
      }
    });
    for (let z = -120; z < 160; z += 6.5) if (rand() < 0.55 && Math.abs(z - 4.75) > 10) spots.push([33.8, z, Math.PI / 2]);
    const parked = new THREE.InstancedMesh(
      carBody,
      new THREE.MeshPhysicalMaterial({ roughness: 0.3, metalness: 0.5, clearcoat: 1 }),
      Math.max(1, spots.length)
    );
    parked.count = spots.length;
    const col = new THREE.Color();
    spots.forEach(([x, z, r], i) => {
      dummy.position.set(x, 0.12, z);
      dummy.rotation.set(0, r ?? (Math.round(rand()) * Math.PI) / 2, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      parked.setMatrixAt(i, dummy.matrix);
      parked.setColorAt(i, col.set(pick(carColours)));
    });
    parked.castShadow = true;
    [carCabin, carWheels].forEach(geo => {
      const part = new THREE.InstancedMesh(geo, geo === carWheels ? tyre : M.glass, Math.max(1, spots.length));
      part.count = spots.length;
      part.instanceMatrix = parked.instanceMatrix;
      scene.add(part);
    });
    scene.add(parked);
  }

  // street lamps along the major streets
  const lampPole = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.14, 9, 6), M.metalDark, 700);
  const lampHead = new THREE.InstancedMesh(new THREE.BoxGeometry(0.9, 0.22, 0.45), M.lamp, 700);
  lampPole.count = lampHead.count = 0;
  roads.filter(r => MAJOR.has(r.k)).forEach(r => {
    for (let i = 0; i < r.p.length - 1; i++) {
      const [ax, az] = r.p[i];
      const [bx, bz] = r.p[i + 1];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 1) continue;
      const nx = -(bz - az) / len;
      const nz = (bx - ax) / len;
      for (let d = 10; d < len; d += 28) {
        [-1, 1].forEach(s => {
          const x = ax + ((bx - ax) * d) / len + nx * (r.w / 2 + 1.2) * s;
          const z = az + ((bz - az) * d) / len + nz * (r.w / 2 + 1.2) * s;
          put(lampPole, x, 4.5, z, 1, 1, 1);
          put(lampHead, x - nx * 0.8 * s, 9, z - nz * 0.8 * s, 1, 1, 1);
        });
      }
    }
  });
  scene.add(lampPole, lampHead);

  // Alif office: rooftop letters on its building
  const alifPoi = (data.pois || []).find(p => /алиф|alif/i.test(p.n));
  let alifTop = null;
  if (alifPoi) {
    let host = buildings.find(b => inPoly(alifPoi.x, alifPoi.z, b.p));
    if (!host) {
      let bestD = Infinity;
      buildings.forEach(b => {
        const c = centroid(b.p);
        const d = Math.hypot(c[0] - alifPoi.x, c[1] - alifPoi.z);
        if (d < bestD) {
          bestD = d;
          host = b;
        }
      });
    }
    if (host) {
      const bb = bbox(host.p);
      const h = Math.max(3, host.h);
      const zc = (bb[1] + bb[3]) / 2;
      const signMat = new THREE.MeshStandardMaterial({
        map: signMap("alif", "#1f9d55", "#ffffff"),
        emissive: "#ffffff",
        emissiveMap: signMap("alif", "#0f4f2a", "#ffffff"),
        emissiveIntensity: 0.25,
        roughness: 0.5
      });
      nightMats.push([signMat, 1.6]);
      const s = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.25), signMat);
      s.position.set(bb[2] - 1.2, h + 1.7, zc);
      s.rotation.y = Math.PI / 2;
      scene.add(s);
      solid(0.2, 0.6, 8, M.metalDark, bb[2] - 1.4, h, zc);
      alifTop = new THREE.Vector3(alifPoi.x, h + 4, alifPoi.z);
    }
  }

  // ===========================================================================
  // Beyond the mapped area: generic city to the haze, then the mountains
  // ===========================================================================
  const groundGeo = new THREE.CircleGeometry(4200, 64);
  groundGeo.rotateX(-Math.PI / 2);
  {
    const p = groundGeo.attributes.position;
    const t = groundGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) t.setXY(i, p.getX(i) / 30, p.getZ(i) / 30);
  }
  const ground = new THREE.Mesh(groundGeo, M.ground);
  ground.receiveShadow = true;
  scene.add(ground);

  {
    const panelGeo = new THREE.BoxGeometry(56, 15, 12);
    const p = panelGeo.attributes.position;
    const uv = panelGeo.attributes.uv;
    const n = panelGeo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const u = Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i);
      // generic blocks keep the 13.2 m bay rhythm on the larger tile
      uv.setXY(i, u / TILE_U, (p.getY(i) + 7.5) / TILE_V);
    }
    const mats = ["panelA", "panelB", "panelC", "tower"].map(k => facadeMat[k]);
    const lists = mats.map(() => []);
    for (let x = -1700; x <= 1700; x += 78) {
      for (let z = -1700; z <= 1700; z += 46) {
        const px = x + range(-6, 6);
        const pz = z + range(-5, 5);
        const d = Math.hypot(px, pz);
        if (d < 640 || d > 1750 || rand() < 0.2) continue;
        const tall = rand() < 0.12;
        lists[tall ? 3 : Math.floor(rand() * 3)].push([px, pz, tall ? range(2.2, 4.4) : range(0.8, 1.3), rand() < 0.3 ? Math.PI / 2 : 0]);
        if (d < 900) for (let k = 0; k < 2; k++) plantTree(px + range(-30, 30), pz + (rand() < 0.5 ? -11 : 11), range(0.9, 1.4));
      }
    }
    lists.forEach((list, i) => {
      if (!list.length) return;
      const m = new THREE.InstancedMesh(panelGeo, [mats[i], mats[i], roofMats[i], roofMats[i], mats[i], mats[i]], list.length);
      list.forEach(([x, z, sy, r], k) => {
        dummy.position.set(x, 7.5 * sy, z);
        dummy.rotation.set(0, r, 0);
        dummy.scale.set(1, sy, 1);
        dummy.updateMatrix();
        m.setMatrixAt(k, dummy.matrix);
      });
      m.receiveShadow = true;
      scene.add(m);
    });
  }
  treeSpots.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1])).forEach(t => growTree(...t));
  scene.add(crowns, trunks);

  // tower cranes beside the tallest new blocks nearby
  const craneMat = new THREE.MeshStandardMaterial({ map: latticeMap(), alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 });
  function crane(x, z, h, jibRot) {
    const m = new THREE.Mesh(worldUV(new THREE.BoxGeometry(1.8, h, 1.8), 1.8), craneMat);
    m.position.set(x, h / 2, z);
    m.castShadow = true;
    scene.add(m);
    const jib = new THREE.Group();
    const arm = new THREE.Mesh(worldUV(new THREE.BoxGeometry(56, 1.6, 1.6), 1.6), craneMat);
    arm.position.x = 16;
    const weight = new THREE.Mesh(new THREE.BoxGeometry(5, 2.2, 2.4), M.stone);
    weight.position.x = -10;
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), new THREE.MeshStandardMaterial({ color: "#e0b21f" }));
    cab.position.set(0, -1.8, 1.8);
    jib.add(arm, weight, cab);
    jib.children.forEach(c => (c.castShadow = true));
    jib.position.set(x, h + 0.8, z);
    jib.rotation.y = jibRot;
    scene.add(jib);
    return jib;
  }
  const jibs = buildings
    .filter(b => b.l >= 12)
    .map(b => ({ b, c: centroid(b.p) }))
    .filter(({ c }) => Math.hypot(c[0], c[1]) < 260)
    .sort((a, b) => b.b.h - a.b.h)
    .slice(0, 2)
    .map(({ b, c }, i) => {
      const bb = bbox(b.p);
      return crane(bb[0] - 4, c[1], b.h + 16, i ? -2.2 : 0.7);
    });

  // mountains around Dushanbe, higher to the north
  {
    const N = 360;
    const R = 3200;
    const pos = [];
    const idx = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const n = Math.sin(a * 3 + 1.3) * 0.5 + Math.sin(a * 7 + 0.4) * 0.3 + Math.sin(a * 17) * 0.15 + Math.sin(a * 41) * 0.05;
      const northness = Math.max(0, -Math.sin(a)) * 0.7 + 0.35;
      const h = (380 + n * 280) * northness + 90;
      pos.push(Math.cos(a) * R, -40, Math.sin(a) * R, Math.cos(a) * R * 0.96, h, Math.sin(a) * R * 0.96);
      if (i < N) {
        const k = i * 2;
        idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: "#8c8f94", roughness: 1, side: THREE.DoubleSide })));
  }

  [trimPool, plinthPool, glassPool, litPool, trunks, crowns, lampPole, lampHead].forEach(p => (p.instanceMatrix.needsUpdate = true));
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;

  // --- light --------------------------------------------------------------------
  const sun = new THREE.DirectionalLight("#fff1dd", 3);
  sun.castShadow = true;
  const SM = 2048;
  sun.shadow.mapSize.set(SM, SM);
  Object.assign(sun.shadow.camera, { left: -170, right: 170, top: 170, bottom: -170, near: 10, far: 900 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.06;
  scene.add(sun, sun.target);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.background = new THREE.Color("#c9d3dc");
  scene.fog = new THREE.Fog("#c9d3dc", 420, 3400);

  const hdrCache = {};
  const loader = new RGBELoader();
  function loadSky(kind) {
    if (hdrCache[kind]) return Promise.resolve(hdrCache[kind]);
    return new Promise(resolve => {
      loader.load(
        HDRI[kind],
        t => {
          t.mapping = THREE.EquirectangularReflectionMapping;
          hdrCache[kind] = t;
          resolve(t);
        },
        undefined,
        () => resolve(null)
      );
    });
  }

  const TIME = {
    day: { fog: "#c6cfd8", exposure: 0.82, sun: "#fff3e2", sunI: 3.2, sunPos: [-260, 170, 230], env: 0.85, bg: 1, bloom: 0 },
    dusk: { fog: "#57525e", exposure: 0.6, sun: "#ff9a5c", sunI: 1.1, sunPos: [-320, 60, 160], env: 0.22, bg: 0.8, bloom: 0.45 }
  };
  const themeMode = () => (document.documentElement.getAttribute("data-theme") === "light" ? "day" : "dusk");

  // --- post-processing -----------------------------------------------------------
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(pr);
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null;
  if (!small) {
    gtao = new GTAOPass(scene, camera, 1, 1);
    gtao.blendIntensity = 0.8;
    gtao.updateGtaoMaterial({ radius: 3, distanceExponent: 1.5, thickness: 2, scale: 1.2, samples: 12 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    composer.addPass(gtao);
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0, 0.4, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  async function applyTimeOfDay() {
    const mode = themeMode();
    const t = TIME[mode];
    renderer.toneMappingExposure = t.exposure;
    scene.fog.color.set(t.fog);
    sun.color.set(t.sun);
    sun.intensity = t.sunI;
    sun.position.set(...t.sunPos);
    renderer.shadowMap.needsUpdate = true;
    scene.environmentIntensity = t.env;
    scene.backgroundIntensity = t.bg;
    nightMats.forEach(([m, k]) => (m.emissiveIntensity = mode === "dusk" ? k : 0));
    bloom.strength = t.bloom;
    bloom.enabled = t.bloom > 0;
    stage.dataset.time = mode;
    const sky = await loadSky(mode);
    if (sky && mode === themeMode()) {
      scene.background = sky;
      scene.environment = sky;
    }
  }

  // --- camera: drone flight ------------------------------------------------------------
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.minPolarAngle = 0.35;
  controls.maxPolarAngle = 1.38;
  controls.rotateSpeed = 0.5;
  canvas.style.touchAction = "pan-y";

  // starts high above the block looking down, then descends toward the facade
  const sph = new THREE.Spherical(520, 0.12, Math.PI / 2 + 0.6);
  let flying = true;
  let dragging = false;
  let lastTouch = -10;
  controls.addEventListener("start", () => {
    flying = false;
    dragging = true;
    stage.classList.add("is-dragged");
  });
  controls.addEventListener("end", () => {
    dragging = false;
    lastTouch = clock.elapsedTime;
  });

  const clock = new THREE.Clock();
  let tWarp = 0;
  const tmp = new THREE.Vector3();
  let portrait = false;
  function droneStep(t, dt) {
    if (!flying && !calm && t - lastTouch > 4 && !dragging) {
      sph.setFromVector3(tmp.copy(camera.position).sub(target));
      flying = true;
    }
    if (!flying) {
      controls.update();
      return;
    }
    const base = portrait ? 128 : 104;
    const radius = base + Math.sin(t * 0.05) * 40;
    const phi = 1.0 + Math.sin(t * 0.04 + 1) * 0.14;
    const k = 1 - Math.exp(-dt * (t < 10 ? 0.5 : 0.32));
    sph.radius += (radius - sph.radius) * k;
    sph.phi += (phi - sph.phi) * k;
    if (!calm) sph.theta += dt * 0.06;
    camera.position.setFromSpherical(sph).add(target);
    camera.position.y += Math.sin(t * 1.1) * 0.25 + Math.sin(t * 2.3) * 0.08;
    camera.lookAt(target.x + Math.sin(t * 0.7) * 0.4, target.y, target.z);
    controls.target.copy(target);
  }
  if (calm) sph.set(160, 1.02, Math.PI / 2 + 0.5);
  camera.position.setFromSpherical(sph).add(target);
  camera.lookAt(target);

  // --- map labels pinned to real places --------------------------------------------
  const pins = [];
  function pin(id, pos) {
    const el = document.getElementById(id);
    if (el && pos) pins.push({ el, pos });
  }
  pin("pinSchool", new THREE.Vector3(2, CH + 12, 4.7));
  if (spartak) {
    const c = centroid(spartak.p);
    pin("pinStadium", new THREE.Vector3(c[0], 14, c[1]));
  }
  pin("pinAlif", alifTop);
  const tursun = roads.filter(r => /турсун/i.test(r.n || "")).flatMap(r => r.p);
  if (tursun.length) {
    const spot = tursun.reduce((a, p) => (Math.abs(p[1] - 110) < Math.abs(a[1] - 110) ? p : a));
    pin("pinStreet", new THREE.Vector3(spot[0], 3, spot[1]));
  }
  const park = areas.find(a => a.k === "grass" && a.n);
  if (park) {
    const c = centroid(park.p);
    pin("pinPark", new THREE.Vector3(c[0], 8, c[1]));
  }
  const proj = new THREE.Vector3();
  let W = 1;
  let Hh = 1;
  function placePins() {
    pins.forEach(({ el, pos }) => {
      proj.copy(pos).project(camera);
      const on = proj.z < 1 && Math.abs(proj.x) < 0.9 && proj.y < 0.82 && proj.y > -0.8;
      el.classList.toggle("is-on", on);
      if (on) el.style.transform = `translate3d(${(((proj.x + 1) / 2) * W).toFixed(1)}px, ${(((1 - proj.y) / 2) * Hh).toFixed(1)}px, 0)`;
    });
  }

  // --- HUD ------------------------------------------------------------------------------
  const hudTime = document.getElementById("hudTime");
  const hudAlt = document.getElementById("hudAlt");
  const hudDist = document.getElementById("hudDist");
  const hudHead = document.getElementById("hudHead");
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  let hudAt = 0;
  const pad = n => String(n).padStart(2, "0");
  function hud(t) {
    if (t - hudAt < 0.1) return;
    hudAt = t;
    const s = Math.floor(t);
    if (hudTime) hudTime.textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(Math.floor((t % 1) * 25))}`;
    if (hudAlt) hudAlt.textContent = `${Math.round(camera.position.y)} m`;
    if (hudDist) hudDist.textContent = `${Math.round(Math.hypot(camera.position.x, camera.position.z))} m`;
    if (hudHead) {
      camera.getWorldDirection(tmp);
      const deg = (Math.round((Math.atan2(tmp.x, -tmp.z) * 180) / Math.PI) + 360) % 360;
      hudHead.textContent = `${dirs[Math.round(deg / 45) % 8]} ${String(deg).padStart(3, "0")}°`;
    }
  }

  // --- size -------------------------------------------------------------------------------
  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    W = width;
    Hh = height;
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    camera.aspect = width / height;
    portrait = width / height < 1.05;
    camera.fov = portrait ? 56 : 38;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);

  new MutationObserver(applyTimeOfDay).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // --- loop -------------------------------------------------------------------------------
  let visible = true;
  new IntersectionObserver(entries => (visible = entries[0].isIntersecting)).observe(stage);

  // Adaptive quality: if frames are slow, drop ambient occlusion, then resolution.
  let frame = 0;
  let slow = 0;
  let level = 0;
  let lastNow = performance.now();
  function adapt() {
    const now = performance.now();
    const ms = now - lastNow;
    lastNow = now;
    if (document.hidden || ms > 400) return;
    slow = slow * 0.95 + (ms > 30 ? 1 : 0) * 0.05;
    if (frame > 90 && slow > 0.6 && level < 3) {
      level++;
      slow = 0;
      frame = 0;
      if (level === 1 && gtao) gtao.enabled = false;
      else {
        const next = level === 2 ? Math.min(pr, 1.25) : 1;
        renderer.setPixelRatio(next);
        composer.setPixelRatio(next);
        resize();
      }
    }
  }

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!visible || document.hidden) return;
    const t = clock.elapsedTime + tWarp;
    frame++;
    if (frame % 8 === 0) renderer.shadowMap.needsUpdate = true;
    adapt();

    droneStep(t, dt);

    const p = flagGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = flagBase[i * 3];
      const y = flagBase[i * 3 + 1];
      p.setZ(i, Math.sin(x * 1.7 - t * 3.4 + y * 0.5) * 0.3 * ((x + 2.1) / 4.2));
    }
    p.needsUpdate = true;

    cars.forEach(c => {
      c.s += c.dir * c.speed * dt;
      if (c.s > c.rt.len || c.s < 0) {
        c.rt = pick(weighted);
        c.dir = c.rt.r.o || rand() < 0.5 ? 1 : -1;
        c.s = c.dir > 0 ? 0 : c.rt.len;
        c.speed = c.rt.major ? range(9, 15) : range(5, 8);
      }
      placeCar(c);
    });
    jibs.forEach((j, i) => (j.rotation.y += dt * (i ? -0.025 : 0.018)));

    hud(t);
    composer.render(dt);
    placePins();
  });

  if (location.search.includes("debug3d")) window.__s3d = { renderer, composer, scene, camera, warp: sec => { for (let i = 0; i < sec * 30; i++) { tWarp += 1 / 30; droneStep(clock.elapsedTime + tWarp, 1 / 30); } } };

  resize();
  applyTimeOfDay().then(() => stage.classList.add("is-ready"));
  setTimeout(() => stage.classList.add("is-ready"), 2500);
}
