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

// "Go inside" may be pressed before the model has loaded: remember it
let goInside = null;
let wantsIn = false;
document.addEventListener("click", e => {
  if (!e.target.closest("[data-enter]")) return;
  if (!goInside) wantsIn = true;
  else setTimeout(goInside, small ? 0 : 500); // let the page scroll to the model first
});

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
        const x = rand() * w;
        const y = rand() * h;
        const q = 20 + rand() * 90;
        const c = rand() < 0.5 ? "50,44,38" : "255,250,240";
        [-w, 0, w].forEach(ox =>
          [-h, 0, h].forEach(oy => {
            if (x + ox + q < 0 || x + ox - q > w || y + oy + q < 0 || y + oy - q > h) return;
            const f = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, q);
            f.addColorStop(0, `rgba(${c},0.05)`);
            f.addColorStop(1, `rgba(${c},0)`);
            g.fillStyle = f;
            g.fillRect(x + ox - q, y + oy - q, q * 2, q * 2);
          })
        );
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

// Sheer curtains seen through a window: folds, a darker gap, shade at the top.
function curtainMap() {
  return tex(
    makeCanvas(128, 256, (g, w, h) => {
      g.fillStyle = "#b9ad98";
      g.fillRect(0, 0, w, h);
      for (let x = 0; x < w; x++) {
        const v = Math.sin(x * 0.42) * 0.5 + Math.sin(x * 0.97 + 1) * 0.3;
        g.fillStyle = v > 0 ? `rgba(255,248,232,${v * 0.4})` : `rgba(60,48,36,${-v * 0.4})`;
        g.fillRect(x, 0, 1, h);
      }
      g.fillStyle = "rgba(30,34,40,0.72)";
      g.fillRect(w * 0.42, h * 0.1, w * 0.16, h);
      const top = g.createLinearGradient(0, 0, 0, h * 0.35);
      top.addColorStop(0, "rgba(25,25,28,0.7)");
      top.addColorStop(1, "rgba(25,25,28,0)");
      g.fillStyle = top;
      g.fillRect(0, 0, w, h);
    }),
    { repeat: false }
  );
}

// Bronze relief in the arch over the entrance: rays, laurel branches, open book.
function reliefMaps() {
  const W = 1024;
  const H = 340;
  const height = makeCanvas(W, H, g => {
    g.fillStyle = "#4a4a4a";
    g.fillRect(0, 0, W, H);
    g.save();
    g.translate(W / 2, H * 0.8);
    for (let i = 0; i < 46; i++) {
      const a = Math.PI + (i / 45) * Math.PI;
      g.fillStyle = i % 2 ? "#8a8a8a" : "#6a6a6a";
      g.beginPath();
      g.moveTo(Math.cos(a) * 90, Math.sin(a) * 70);
      g.lineTo(Math.cos(a - 0.025) * 560, Math.sin(a - 0.025) * 330);
      g.lineTo(Math.cos(a + 0.025) * 560, Math.sin(a + 0.025) * 330);
      g.fill();
    }
    g.fillStyle = "#dddddd";
    [-1, 1].forEach(s => {
      for (let i = 0; i < 15; i++) {
        const t = i / 14;
        const x = s * (60 + t * 330);
        const y = 40 - Math.sin(t * 2.2) * 120;
        [-1, 1].forEach(k => {
          g.save();
          g.translate(x, y);
          g.rotate(s * (-0.5 - t * 0.9) + k * 0.7);
          g.beginPath();
          g.ellipse(0, k * 14, 26, 9, 0, 0, 7);
          g.fill();
          g.restore();
        });
      }
      g.fillStyle = "#ffffff";
      g.beginPath();
      g.moveTo(0, -58);
      g.quadraticCurveTo(s * 45, -88, s * 100, -66);
      g.lineTo(s * 100, 8);
      g.quadraticCurveTo(s * 45, -14, 0, 14);
      g.fill();
      g.fillStyle = "#dddddd";
    });
    g.beginPath();
    g.arc(0, -120, 30, 0, 7);
    g.fill();
    g.restore();
  });
  const src = height.getContext("2d").getImageData(0, 0, W, H).data;
  const color = makeCanvas(W, H, g => {
    const img = g.createImageData(W, H);
    for (let i = 0; i < src.length; i += 4) {
      const v = src[i] / 255;
      img.data[i] = 92 + v * 130;
      img.data[i + 1] = 58 + v * 98;
      img.data[i + 2] = 26 + v * 46;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    speckle(g, W, H, 22);
  });
  return { map: tex(color, { repeat: false }), normalMap: tex(normalFromHeight(height, 2.4), { srgb: false, repeat: false }) };
}

// Pale metal letters with a shadow edge on a transparent strip.
function lettersMap(text) {
  return tex(
    makeCanvas(2048, 88, (g, w, h) => {
      g.font = "700 66px Arial, Roboto, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "rgba(20,10,8,0.6)";
      g.fillText(text, w / 2 + 3, h / 2 + 5, w - 30);
      g.fillStyle = "#f1ede4";
      g.fillText(text, w / 2, h / 2 + 2, w - 30);
    }),
    { repeat: false, aniso: 16 }
  );
}

// One palm frond: narrow leaflets along a midrib, pointing outward.
function frondMap() {
  return tex(
    makeCanvas(256, 96, (g, w, h) => {
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < 46; i++) {
        const x = 6 + (i / 46) * (w - 30);
        const len = h * 0.47 * Math.sin(Math.min(1, 0.25 + (i / 46) * 1.1) * Math.PI * 0.92 + 0.12);
        [-1, 1].forEach(s => {
          g.strokeStyle = `hsl(${88 + rand() * 22} ${32 + rand() * 14}% ${25 + rand() * 17}%)`;
          g.lineWidth = 3.4;
          g.beginPath();
          g.moveTo(x, h / 2);
          g.quadraticCurveTo(x + 10, h / 2 + s * len * 0.6, x + 22, h / 2 + s * len);
          g.stroke();
        });
      }
      g.strokeStyle = "#8a8a4a";
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(0, h / 2);
      g.lineTo(w - 6, h / 2);
      g.stroke();
    }),
    { repeat: false }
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
  const curtainTex = curtainMap();
  const M = {
    brick: new THREE.MeshStandardMaterial({ ...brick, roughness: 1, normalScale: new THREE.Vector2(0.9, 0.9) }),
    plaster: new THREE.MeshStandardMaterial({ map: plasterMap("#ebe5d9"), roughness: 0.85 }),
    trim: new THREE.MeshStandardMaterial({ map: plasterMap("#f4f1ea"), roughness: 0.7 }),
    relief: new THREE.MeshStandardMaterial({ ...reliefMaps(), roughness: 0.42, metalness: 0.55 }),
    granite: new THREE.MeshStandardMaterial({ map: plasterMap("#4a4341"), roughness: 0.45 }),
    wood: new THREE.MeshStandardMaterial({ color: "#4a2c1c", roughness: 0.5 }),
    kerbY: new THREE.MeshStandardMaterial({ color: "#d9a92b", roughness: 0.8 }),
    kerbB: new THREE.MeshStandardMaterial({ color: "#1d1d1d", roughness: 0.8 }),
    courtyard: new THREE.MeshStandardMaterial({ ...pavingMap(-6), color: "#c08a78", roughness: 0.8 }),
    stone: new THREE.MeshStandardMaterial({ map: plasterMap("#c9c0b2"), roughness: 0.95 }),
    roof: new THREE.MeshStandardMaterial({ ...roof, color: "#c3cdc4", roughness: 0.6, metalness: 0.2, normalScale: new THREE.Vector2(0.45, 0.45) }),
    glass: new THREE.MeshPhysicalMaterial({ color: "#33424f", roughness: 0.05, metalness: 0.6, envMapIntensity: 1.5, clearcoat: 1 }),
    // glass with sheer curtains behind it; lit from inside at dusk
    glassLit: new THREE.MeshPhysicalMaterial({
      map: curtainTex, roughness: 0.12, metalness: 0, envMapIntensity: 1.1, clearcoat: 1, clearcoatRoughness: 0.03,
      emissive: "#ffc77a", emissiveMap: curtainTex, emissiveIntensity: 0
    }),
    curtain: new THREE.MeshPhysicalMaterial({
      color: "#5d7d99", roughness: 0.04, metalness: 0.7, envMapIntensity: 1.8, clearcoat: 1,
      emissive: "#ffd394", emissiveIntensity: 0
    }),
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
    [M.glassLit, 1.9],
    [M.curtain, 0.3],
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
  const plinthPool = instancedPool(M.granite, 200);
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
      cx, cz, rot,
      at(pool, u, v, n, su, sv, sn) {
        put(pool, cx + ux * u + nx * n, v, cz + uz * u + nz * n, su, sv, sn, rot);
      }
    };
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
  // The gymnasium on its real footprint, dressed after the photos: dark plinth,
  // framed windows under a white belt, then full-height white strips of windows
  // between tile piers, a second belt, a tile frieze and a white cornice.
  // ===========================================================================
  const PL = 1.1;
  const BELT1 = 4.9;
  const BELT2 = 14.5;
  const H = 16.2;
  const CH = 19.3; // ridge of the gables
  const STRIP = 1.42;
  const GAP = 0.34;
  const PIER = 1.3;
  const WIN_W = 1.02;
  const WIN_H = 1.9;
  const FLOORS = [6.72, 9.82, 12.92]; // window centres, floors 2 to 4
  const school = ccw(SCHOOL);

  const pane = () => (rand() < 0.68 ? litPool : glassPool);
  function windowAt(f, u, v, w, h) {
    f.at(pane(), u, v, 0.03, w, h, 0.04);
    f.at(trimPool, u, v, 0.06, 0.07, h, 0.06);
    [-1, 1].forEach(s => {
      f.at(trimPool, u, v + s * (h / 2 - 0.035), 0.06, w, 0.07, 0.06);
      f.at(trimPool, u + s * (w / 2 - 0.035), v, 0.06, 0.07, h, 0.06);
    });
    f.at(trimPool, u, v - h / 2 - 0.03, 0.17, w + 0.16, 0.06, 0.3);
  }
  // white strip with three windows one above another
  function strip(f, u) {
    const y0 = BELT1;
    const y1 = BELT2;
    const jamb = (STRIP - WIN_W) / 2;
    [-1, 1].forEach(s => f.at(trimPool, u + s * (STRIP - jamb) / 2, (y0 + y1) / 2, 0.095, jamb, y1 - y0, 0.19));
    let y = y0;
    FLOORS.forEach(v => {
      const top = v - WIN_H / 2;
      f.at(trimPool, u, (y + top) / 2, 0.095, WIN_W, top - y, 0.19);
      windowAt(f, u, v, WIN_W, WIN_H);
      y = v + WIN_H / 2;
    });
    f.at(trimPool, u, (y + y1) / 2, 0.095, WIN_W, y1 - y, 0.19);
  }
  function groundWindow(f, u, w = 1.12) {
    const h = 2.05;
    const v = 3.0;
    windowAt(f, u, v, w, h);
    [-1, 1].forEach(s => {
      f.at(trimPool, u + s * (w / 2 + 0.11), v, 0.08, 0.22, h + 0.44, 0.16);
      f.at(trimPool, u, v + s * (h / 2 + 0.11), 0.08, w, 0.22, 0.16);
    });
  }
  function belts(f, width, { cornice = true, belt2 = true } = {}) {
    f.at(plinthPool, 0, PL / 2, 0.06, width + 0.24, PL, 0.12);
    f.at(trimPool, 0, PL + 0.06, 0.09, width + 0.3, 0.12, 0.18);
    f.at(trimPool, 0, BELT1 - 0.05, 0.1, width + 0.36, 0.3, 0.2);
    f.at(trimPool, 0, BELT1 + 0.14, 0.15, width + 0.5, 0.1, 0.3);
    if (belt2) {
      f.at(trimPool, 0, BELT2 + 0.05, 0.1, width + 0.36, 0.3, 0.2);
      f.at(trimPool, 0, BELT2 + 0.24, 0.17, width + 0.56, 0.1, 0.34);
    }
    if (cornice) {
      f.at(trimPool, 0, H - 0.62, 0.14, width + 0.4, 0.24, 0.28);
      f.at(trimPool, 0, H - 0.36, 0.26, width + 0.8, 0.3, 0.52);
      f.at(trimPool, 0, H - 0.1, 0.36, width + 1.2, 0.24, 0.72);
    }
  }
  function wallBays(width, edge) {
    const usable = width - edge * 2;
    let best = null;
    for (let n = 1; n < 40; n++) {
      const k = Math.ceil(n / 4);
      const groups = Array.from({ length: k }, (_, i) => Math.floor(n / k) + (i < n % k ? 1 : 0));
      const total = n * STRIP + (n - k) * GAP + (k - 1) * PIER;
      if (total > usable) break;
      best = { groups, slack: (usable - total) / (k + 1) };
    }
    return best;
  }
  function dressWall(f, width, reverse) {
    belts(f, width);
    if (width > 6) [-1, 1].forEach(s => f.at(trimPool, s * (width / 2 - 0.3), (PL + BELT2) / 2, 0.1, 0.42, BELT2 - PL, 0.2));
    const plan = wallBays(width, width > 6 ? 0.7 : 0.2);
    if (!plan) return;
    if (reverse) plan.groups.reverse();
    let u = -width / 2 + (width > 6 ? 0.7 : 0.2) + plan.slack;
    plan.groups.forEach(n => {
      for (let i = 0; i < n; i++) {
        strip(f, u + STRIP / 2);
        groundWindow(f, u + STRIP / 2);
        u += STRIP + GAP;
      }
      u += PIER + plan.slack - GAP;
    });
  }

  // --- pieces drawn in the plane of a wall: x along it, y up, z outward ---------
  function onWall(f, geo, mat, x = 0, y = 0, z = 0, rotZ = 0) {
    const g = new THREE.Group();
    g.position.set(f.cx, 0, f.cz);
    g.rotation.y = f.rot;
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.z = rotZ;
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    scene.add(g);
    return m;
  }
  const extrude = (shape, depth, bevel = 0) =>
    new THREE.ExtrudeGeometry(shape, {
      depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 40
    });
  // pitched gable of tile with a white raking cornice
  function gable(f, w, y0, rise) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, H - 1.4);
    s.lineTo(w / 2, H - 1.4);
    s.lineTo(w / 2, y0);
    s.lineTo(0, y0 + rise);
    s.lineTo(-w / 2, y0);
    onWall(f, scaleUV(extrude(s, 0.42), 0.5), M.brick, 0, 0, -0.4);
    const half = w / 2 + 0.55;
    const drop = (rise / (w / 2)) * 0.55;
    const len = Math.hypot(half, rise + drop);
    const ang = Math.atan2(rise + drop, half);
    [-1, 1].forEach(side => {
      [[0.3, 0.3, 0.52], [0.24, 0.02, 0.78]].forEach(([th, off, dep], i) => {
        const geo = new THREE.BoxGeometry(len + (i ? 0.1 : -0.1), th, dep);
        onWall(f, geo, M.trim, (side * half) / 2, y0 + (rise - drop) / 2 + 0.2 - off, dep / 2 - 0.3, -side * ang);
      });
    });
  }
  // white field with an arched top; holes are [x, y0, y1, width]
  function archField(f, w, rise, y0, spring, holes, depth = 0.14, filled = true) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, y0);
    s.lineTo(w / 2, y0);
    s.lineTo(w / 2, spring);
    if (filled) s.absellipse(0, spring, w / 2, rise, 0, Math.PI, false, 0);
    else s.lineTo(-w / 2, spring);
    s.lineTo(-w / 2, y0);
    holes.forEach(([x, a, b, hw]) => {
      const h = new THREE.Path();
      h.moveTo(x - hw / 2, a);
      h.lineTo(x - hw / 2, b);
      h.lineTo(x + hw / 2, b);
      h.lineTo(x + hw / 2, a);
      h.lineTo(x - hw / 2, a);
      s.holes.push(h);
    });
    onWall(f, scaleUV(extrude(s, depth), 0.12), M.trim, 0, 0, 0.02);
    // moulding over the arch, two steps
    [[0.34, 0.24, 0], [0.16, 0.34, 0.2]].forEach(([t, d, out]) => {
      const r = new THREE.Shape();
      r.absellipse(0, 0, w / 2 + out + t, rise + out + t, 0, Math.PI, false, 0);
      r.lineTo(-w / 2 - out, 0);
      r.absellipse(0, 0, w / 2 + out, rise + out, Math.PI, 0, true, 0);
      r.lineTo(w / 2 + out + t, 0);
      onWall(f, scaleUV(extrude(r, d, 0.02), 0.12), M.trim, 0, spring, 0.02);
    });
  }

  function pavilionFront(f, w) {
    belts(f, w, { cornice: false, belt2: false });
    gable(f, w, H - 0.1, CH - H);
    const pw = w * 0.66;
    const cols = [-1, 0, 1].map(i => i * pw * 0.29);
    archField(f, pw, pw * 0.27, BELT1 + 0.2, BELT2 - 0.1, cols.map(x => [x, BELT1 + 0.75, FLOORS[2] + WIN_H / 2, 1.16]));
    cols.forEach(x => {
      FLOORS.forEach(v => windowAt(f, x, v, 1.16, WIN_H));
      groundWindow(f, x, 1.2);
    });
    [-1, 1].forEach(s => {
      f.at(trimPool, s * (pw / 2 + 0.17), (BELT1 + BELT2) / 2, 0.14, 0.34, BELT2 - BELT1 - 0.2, 0.28);
      f.at(trimPool, s * (w / 2 - 1.1), BELT2 + 0.05, 0.1, 2.4, 0.3, 0.2);
    });
  }

  function centreFront(f, w) {
    belts(f, w, { cornice: false, belt2: false });
    gable(f, w + 0.5, H + 0.8, CH - H - 0.8);
    const pw = w - 1.0;
    const gw = 1.42;
    const y0 = BELT1 + 0.55;
    const y1 = BELT2 - 0.15;
    const cols = [-1, 0, 1].map(i => i * (gw + 0.82));
    archField(f, pw, 2.25, BELT1 + 0.2, BELT2 + 0.15, cols.map(x => [x, y0, y1, gw]), 0.2, false);
    cols.forEach(x => {
      onWall(f, new THREE.BoxGeometry(gw, y1 - y0, 0.06), M.curtain, x, (y0 + y1) / 2, 0.05);
      f.at(trimPool, x, (y0 + y1) / 2, 0.1, 0.07, y1 - y0, 0.07);
      for (let j = 0; j <= 10; j++) f.at(trimPool, x, y0 + (j * (y1 - y0)) / 10, 0.1, gw, 0.06, 0.07);
    });
    // fluted look of the white pilasters
    [-1.5, -0.5, 0.5, 1.5].forEach(i => {
      const x = i * (gw + 0.82);
      [-0.2, 0, 0.2].forEach(d => f.at(trimPool, x + d, (y0 + y1) / 2, 0.25, 0.09, y1 - y0 - 0.5, 0.08));
    });
    const t = new THREE.Shape();
    t.absellipse(0, 0, pw / 2, 2.25, 0, Math.PI, false, 0);
    t.lineTo(pw / 2, 0);
    const tg = new THREE.ShapeGeometry(t, 40);
    const uv = tg.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / pw + 0.5, uv.getY(i) / 2.25);
    onWall(f, tg, M.relief, 0, BELT2 + 0.15, 0.08);
  }

  // narrow bays beside the glass front: one column of windows, tile between them
  function flankBay(f, w) {
    belts(f, w);
    FLOORS.forEach(v => windowAt(f, 0, v, 1.1, WIN_H));
    [-1, 1].forEach(s => f.at(trimPool, s * 0.65, (BELT1 + BELT2) / 2, 0.09, 0.16, BELT2 - BELT1, 0.18));
  }

  let porchFace = null;
  wallsInto(batch(M.brick), school, 0, H, 0, 2, 2, (a, b, len, nx, nz) => {
    const mx = (a[0] + b[0]) / 2;
    const mz = (a[1] + b[1]) / 2;
    const f = face(mx, mz, nx, nz);
    if (nx > 0.9 && mx > 13) pavilionFront(f, len);
    else if (nx > 0.9 && mx > 8) {
      centreFront(f, len);
      porchFace = f;
    } else if (nx > 0.9 && mx > 5.8) flankBay(f, len);
    else if (len > 2.6) dressWall(f, len, nx > 0.9 && mz < 5);
    else belts(f, len);
  });
  roofInto(batch(M.roof), school, H - 0.25, 9);

  // --- standing-seam roofs behind the cornice -------------------------------------
  function roofPlane(pts, eave) {
    const B = batch(M.roof);
    const [a, b, c] = pts.map(p => new THREE.Vector3(...p));
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    const flip = n.y < 0;
    if (flip) n.negate();
    const e = new THREE.Vector3(...eave);
    const s = n.clone().cross(e);
    const base = B.pos.length / 3;
    pts.forEach(p => {
      const v = new THREE.Vector3(...p);
      B.pos.push(...p);
      B.nor.push(n.x, n.y, n.z);
      B.uv.push(v.dot(e) / 5.5, v.dot(s) / 5.5);
    });
    for (let i = 2; i < pts.length; i++) B.idx.push(base, base + (flip ? i : i - 1), base + (flip ? i - 1 : i));
  }
  // ridge along x or z; an end is hipped (1) or left as a gable (0)
  function pitchedRoof(axis, a0, a1, c0, c1, y, rise, hip0, hip1) {
    const half = (c1 - c0) / 2;
    const mid = (c0 + c1) / 2;
    const r0 = a0 + half * hip0;
    const r1 = a1 - half * hip1;
    const P = axis === "x" ? (a, c, h) => [a, y + h, c] : (a, c, h) => [c, y + h, a];
    const along = axis === "x" ? [1, 0, 0] : [0, 0, 1];
    const across = axis === "x" ? [0, 0, 1] : [1, 0, 0];
    roofPlane([P(a0, c0, 0), P(a1, c0, 0), P(r1, mid, rise), P(r0, mid, rise)], along);
    roofPlane([P(a0, c1, 0), P(a1, c1, 0), P(r1, mid, rise), P(r0, mid, rise)], along);
    if (hip0) roofPlane([P(a0, c0, 0), P(a0, c1, 0), P(r0, mid, rise)], across);
    if (hip1) roofPlane([P(a1, c0, 0), P(a1, c1, 0), P(r1, mid, rise)], across);
  }
  const RY = H - 0.15;
  pitchedRoof("z", -26.8, 35.6, -14.6, 3.7, RY, 2.7, 1, 1);
  pitchedRoof("x", -32.3, 3.6, -30.8, -16.2, RY, 2.2, 1, 1);
  pitchedRoof("x", -33.1, -4, -10.4, 19.6, RY, 2.6, 1, 0);
  pitchedRoof("x", -34, 3.4, 25.6, 38.4, RY, 1.95, 1, 1);
  pitchedRoof("x", -5, 14.1, -26.9, -15.7, RY, CH - H, 0, 0);
  pitchedRoof("x", -5, 13.7, 26.0, 36.3, RY, CH - H, 0, 0);
  pitchedRoof("x", -5, 8.4, 0.5, 9.0, H + 0.72, CH - H - 0.8, 0, 0);
  boxFrom(4.2, 8.1, 0.85, 8.65, H - 0.3, H + 0.72, M.brick);
  // vents and stair hatches
  [[-10, -20], [-24, -23], [-22, 0], [-28, 11], [-9, 31], [-25, 33]].forEach(([x, z]) => {
    solid(1.1, 1.3, 1.1, M.unit, x, H + 1.1, z);
    solid(1.35, 0.12, 1.35, M.metalDark, x, H + 2.4, z);
  });

  // --- porch: paired columns, tile band with the name, steps ------------------------
  {
    const zc = porchFace.cz;
    const [z0, z1] = [zc - 6.7, zc + 6.7];
    const xf = 13.4;
    boxFrom(6.4, xf, z0, z1, 0, 0.9, M.stone);
    for (let i = 0; i < 5; i++) boxFrom(xf, xf + 0.4 * (5 - i), z0 + 0.4, z1 - 0.4, i * 0.18, (i + 1) * 0.18, M.stone);
    boxFrom(6.4, xf, z0, z1, 3.7, 4.05, M.trim);
    boxFrom(6.4, xf - 0.12, z0 + 0.12, z1 - 0.12, 4.05, 4.75, M.brick);
    boxFrom(6.4, xf + 0.15, z0 - 0.15, z1 + 0.15, 4.75, 4.95, M.trim);
    boxFrom(6.4, xf + 0.35, z0 - 0.35, z1 + 0.35, 4.95, 5.15, M.trim);
    boxFrom(8.6, xf - 0.1, z0 + 0.1, z1 - 0.1, 5.15, 5.2, M.unit);
    [-5.95, -2.1, 2.1, 5.95].forEach(d =>
      [-0.38, 0.38].forEach(e => {
        const z = zc + d + e;
        boxFrom(xf - 0.72, xf - 0.28, z - 0.22, z + 0.22, 0.9, 3.7, M.trim);
        boxFrom(xf - 0.8, xf - 0.2, z - 0.3, z + 0.3, 0.9, 1.15, M.trim);
        boxFrom(xf - 0.8, xf - 0.2, z - 0.3, z + 0.3, 3.45, 3.7, M.trim);
      })
    );
    [-2.7, 0, 2.7].forEach(d => {
      boxFrom(8.3, 8.52, zc + d - 1.05, zc + d + 1.05, 0.9, 3.65, M.wood);
      boxFrom(8.5, 8.56, zc + d - 0.03, zc + d + 0.03, 0.9, 3.3, M.metalDark);
      [-0.5, 0.5].forEach(e => boxFrom(8.5, 8.55, zc + d + e - 0.32, zc + d + e + 0.32, 1.9, 3.2, M.glass));
    });
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(11.6, 0.5),
      new THREE.MeshStandardMaterial({ map: lettersMap("ГИМНАЗИЯИ БА НОМИ АСАДУЛЛО ҒУЛОМОВ"), transparent: true, roughness: 0.4, metalness: 0.2 })
    );
    sign.position.set(xf - 0.09, 4.4, zc);
    sign.rotation.y = Math.PI / 2;
    scene.add(sign);
  }
  flushBatches();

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

  // school grounds, as on the photos: red paving in front, two lawns with white
  // kerbs, an iron fence with tiled gate posts
  area([[-48, -42], [31, -42], [31, 50], [-48, 50]], M.campus, 0.06, (x, z) => [x / 2, z / 2]);
  area([[3, -41.5], [30.8, -41.5], [30.8, 49.5], [3, 49.5]], M.courtyard, 0.085, (x, z) => [x / 2, z / 2]);
  [[5.6, 12.6, -13.6, -3.6], [5.6, 12.6, 13.2, 23.6], [17.5, 28, -39, -17], [17.5, 28, 27, 47]].forEach(([x0, x1, z0, z1]) => {
    area([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], M.grass, 0.13, (x, z) => [x / 4, z / 4]);
    boxFrom(x0 - 0.2, x1 + 0.2, z0 - 0.2, z0, 0, 0.24, M.trim);
    boxFrom(x0 - 0.2, x1 + 0.2, z1, z1 + 0.2, 0, 0.24, M.trim);
    boxFrom(x0 - 0.2, x0, z0, z1, 0, 0.24, M.trim);
    boxFrom(x1, x1 + 0.2, z0, z1, 0, 0.24, M.trim);
  });
  const railPool = instancedPool(M.metalDark, 900);
  [[-41, -1.6], [11.1, 49]].forEach(([z0, z1]) => {
    boxFrom(30.8, 31.2, z0, z1, 0, 0.5, M.brick);
    boxFrom(30.74, 31.26, z0, z1, 0.5, 0.58, M.trim);
    [0.8, 1.85].forEach(y => boxFrom(30.97, 31.03, z0, z1, y, y + 0.06, M.metalDark, { uv: 1 }));
    for (let z = z0 + 0.1; z < z1; z += 0.17) put(railPool, 31, 1.32, z, 0.025, 1.45, 0.025);
    for (let z = z0; z <= z1 + 0.1; z += (z1 - z0) / 8) {
      boxFrom(30.72, 31.28, z - 0.28, z + 0.28, 0, 2.15, M.brick);
      boxFrom(30.64, 31.36, z - 0.36, z + 0.36, 2.15, 2.3, M.trim);
    }
  });
  // black and yellow kerb along Tursunzade
  const kerbs = [instancedPool(M.kerbY, 160), instancedPool(M.kerbB, 160)];
  for (let i = 0; i < 150; i++) {
    const z = -70 + i;
    const mid = z < -44.7 ? 42.1 : z < 15.9 ? 42.2 - ((z + 44.7) / 60.6) * 0.5 : 41.5;
    put(kerbs[Math.floor(i / 2) % 2], mid - 6.6, 0.24, z, 0.24, 0.42, 0.98);
  }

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
  const bare = areas.filter(a => ["pitch", "track", "parking"].includes(a.k)).map(a => ({ p: a.p, b: bbox(a.p) }));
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
      if (x < 125 && z > -50 && z < 60) return;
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
    // the pavement in front of the school has clipped thuja, not tall trees
    if (x > 14 && x < 39 && z > -47 && z < 56) return;
    treeSpots.push([x, z, s]);
  }
  function growTree(x, z, s) {
    if (crowns.count >= MAX_TREES || blocked(x, z)) return;
    if (bare.some(({ p, b }) => x > b[0] && x < b[2] && z > b[1] && z < b[3] && inPoly(x, z, p))) return;
    put(trunks, x, 1.5 * s, z, s, 3 * s, s);
    dummy.position.set(x, 4.4 * s, z);
    dummy.rotation.set(0, rand() * 6.28, 0);
    dummy.scale.set(s, s * 1.1, s);
    dummy.updateMatrix();
    crowns.setMatrixAt(crowns.count, dummy.matrix);
    leaf.setHSL(range(0.17, 0.27), range(0.1, 0.28), range(0.72, 1));
    crowns.setColorAt(crowns.count++, leaf);
  }
  // clipped thuja along the fence and palms in the front court
  {
    const cards = [];
    for (let c = 0; c < 130; c++) {
      const h = Math.pow(rand(), 0.8);
      const rad = 0.95 * Math.sin(Math.min(1, (1 - h) * 1.25 + 0.06) * Math.PI * 0.5) * (h < 0.12 ? 0.75 : 1);
      const a = range(0, 6.28);
      const card = new THREE.PlaneGeometry(range(0.55, 0.85), range(0.6, 0.95));
      card.rotateX(range(-0.5, 0.2));
      card.rotateY(Math.PI / 2 - a + range(-0.6, 0.6));
      const n = new THREE.Vector3(Math.cos(a), 0.35, Math.sin(a)).normalize();
      card.translate(Math.cos(a) * rad * 0.86, 0.35 + h * 3.3, Math.sin(a) * rad * 0.86);
      for (let k = 0; k < 4; k++) card.attributes.normal.setXYZ(k, n.x, n.y, n.z);
      cards.push(card);
    }
    const geo = mergeGeometries(cards);
    const core = new THREE.ConeGeometry(0.72, 3.1, 9);
    core.translate(0, 1.75, 0);
    const spots = [];
    for (let z = -39; z <= 48; z += 4.1) if (z < -4 || z > 13.5) spots.push([33, z + range(-0.3, 0.3)]);
    [[27, -14.6], [27, 25.4], [15, -14.4], [15, 24.6]].forEach(p => spots.push(p));
    const thuja = new THREE.InstancedMesh(geo, foliage, spots.length);
    const inner = new THREE.InstancedMesh(core, new THREE.MeshStandardMaterial({ color: "#2c3f1e", roughness: 1 }), spots.length);
    const c = new THREE.Color();
    spots.forEach(([x, z], i) => {
      const k = range(0.9, 1.2);
      dummy.position.set(x, 0.1, z);
      dummy.rotation.set(0, range(0, 6.28), 0);
      dummy.scale.set(k, k * range(0.92, 1.12), k);
      dummy.updateMatrix();
      thuja.setMatrixAt(i, dummy.matrix);
      inner.setMatrixAt(i, dummy.matrix);
      thuja.setColorAt(i, c.setHSL(range(0.27, 0.32), 0.22, range(0.42, 0.55)));
    });
    thuja.customDepthMaterial = crowns.customDepthMaterial;
    thuja.castShadow = thuja.receiveShadow = inner.castShadow = true;
    scene.add(thuja, inner);

    // palm: a fan of drooping fronds on a rough trunk
    const fronds = [];
    for (let i = 0; i < 26; i++) {
      const L = range(1.5, 2.1);
      const g = new THREE.PlaneGeometry(L, 0.75, 6, 1);
      const p = g.attributes.position;
      const lift = range(-0.2, 0.9);
      for (let k = 0; k < p.count; k++) {
        const t = p.getX(k) / L + 0.5;
        const y = p.getY(k);
        p.setXYZ(k, t * L * 0.95, lift * t - t * t * 1.15 - Math.abs(y) * 0.25, -y);
      }
      g.rotateY((i / 26) * Math.PI * 2 * 2.6 + range(-0.2, 0.2));
      g.translate(0, 3.3 + range(-0.15, 0.2), 0);
      g.computeVertexNormals();
      fronds.push(g);
    }
    const frondMat = new THREE.MeshStandardMaterial({ map: frondMap(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.7 });
    const palmGeo = mergeGeometries(fronds);
    const trunkGeo = new THREE.CylinderGeometry(0.13, 0.19, 3.3, 9, 6);
    trunkGeo.translate(0, 1.65, 0);
    const bark = new THREE.MeshStandardMaterial({ color: "#6b543f", roughness: 1 });
    [[9.4, -10.6], [9.4, -6.2], [9.4, 16], [9.4, 20.8], [22, -9], [22, 18.5]].forEach(([x, z]) => {
      const k = range(0.95, 1.25);
      const crown = addMesh(palmGeo, frondMat, x, 0.1, z, range(0, 6.28));
      const trunk = addMesh(trunkGeo, bark, x, 0.1, z);
      crown.scale.setScalar(k);
      trunk.scale.setScalar(k);
    });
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
  const shadeGeo = new THREE.PlaneGeometry(5.6, 3).rotateX(-Math.PI / 2).translate(-0.2, 0.05, -0.25);
  const shadeMat = new THREE.MeshBasicMaterial({
    map: tex(
      makeCanvas(128, 64, (g, w, h) => {
        g.filter = "blur(7px)";
        g.fillStyle = "rgba(0,0,0,0.75)";
        g.fillRect(14, 12, w - 28, h - 24);
      }),
      { repeat: false }
    ),
    transparent: true,
    depthWrite: false
  });
  const CAR_N = weighted.length ? (small ? 34 : 60) : 0;
  for (let i = 0; i < CAR_N; i++) {
    const g = new THREE.Group();
    const body = new THREE.Mesh(carBody, pick(paints));
    const shade = new THREE.Mesh(shadeGeo, shadeMat);
    const cabin = new THREE.Mesh(carCabin, M.glass);
    const wheels = new THREE.Mesh(carWheels, tyre);
    const hl = new THREE.Mesh(lightGeo, head);
    hl.position.set(2.24, 0.68, 0);
    const tl = new THREE.Mesh(lightGeo, tail);
    tl.position.set(-2.26, 0.74, 0);
    g.add(body, cabin, wheels, hl, tl, shade);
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
    for (let z = -120; z < 160; z += 6.5) if (rand() < 0.55 && Math.abs(z - 4.75) > 46) spots.push([36.7, z, Math.PI / 2]);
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
          if (x > 28 && x < (z > -10 && z < 20 ? 52 : 41) && z > -50 && z < 54) return;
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

  const flood = [
    [[12.9, 5.6, 4.75], [8.4, 15, 4.75], 0.95, 130],
    [[13, 1, -9], [4, 9.5, -9], 0.95, 260],
    [[13, 1, 18.5], [4, 9.5, 18.5], 0.95, 260],
    [[23, 1, -21.5], [14, 10, -21.5], 0.85, 300],
    [[23, 1, 31.2], [13.7, 10, 31.2], 0.85, 300]
  ]
    .slice(0, small ? 3 : 5)
    .map(([from, to, angle, power]) => {
      const l = new THREE.SpotLight("#ffd2a0", power, 70, angle, 0.9, 2);
      l.position.set(...from);
      l.target.position.set(...to);
      scene.add(l, l.target);
      return l;
    });

  // A sky painted on the spot: it shows at once, the sky photo replaces it when loaded.
  const painted = {};
  function paintSky(kind, sunPos) {
    if (painted[kind]) return painted[kind];
    const w = 1024;
    const h = 512;
    const N = 128;
    const grid = Float32Array.from({ length: N * N }, () => rand());
    const noise = (x, y) => {
      const xi = Math.floor(x);
      const yi = Math.floor(y);
      const fx = x - xi;
      const fy = y - yi;
      const u = fx * fx * (3 - 2 * fx);
      const v = fy * fy * (3 - 2 * fy);
      const at = (i, j) => grid[(((yi + j) & (N - 1)) * N) + ((xi + i) & (N - 1))];
      return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
    };
    const day = kind === "day";
    const zenith = day ? [74, 122, 184] : [38, 48, 82];
    const low = day ? [196, 212, 226] : [214, 142, 112];
    const cloud = day ? [250, 250, 250] : [150, 108, 112];
    const dark = day ? [176, 184, 196] : [70, 62, 84];
    const ground = day ? [134, 128, 118] : [48, 46, 52];
    const s = new THREE.Vector3(...sunPos).normalize();
    const canvas = makeCanvas(w, h, g => {
      const img = g.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        const el = (0.5 - (y + 0.5) / h) * Math.PI;
        const dy = Math.sin(el);
        const flat = Math.cos(el);
        for (let x = 0; x < w; x++) {
          const az = ((x + 0.5) / w - 0.5) * Math.PI * 2;
          const dx = Math.cos(az) * flat;
          const dz = Math.sin(az) * flat;
          const toSun = Math.max(0, dx * s.x + dy * s.y + dz * s.z);
          const glow = Math.pow(toSun, 90) * 0.8 + Math.pow(toSun, 7) * 0.2;
          const k = Math.pow(Math.max(0, dy), day ? 0.55 : 0.42);
          let c = 0;
          let shade = 0;
          if (dy > 0.015) {
            const px = (dx / (dy + 0.16)) * 2.2 + 40;
            const pz = (dz / (dy + 0.16)) * 2.2 + 40;
            let f = 0;
            for (let o = 0, a = 0.5, m = 1; o < 5; o++, a *= 0.5, m *= 2.07) f += a * noise(px * m, pz * m);
            c = THREE.MathUtils.smoothstep(f, 0.5, 0.68) * Math.min(1, dy * 7) * 0.9;
            shade = THREE.MathUtils.smoothstep(f, 0.6, 0.86);
          }
          const i = (y * w + x) * 4;
          for (let n = 0; n < 3; n++) {
            let v = dy > 0 ? low[n] + (zenith[n] - low[n]) * k : low[n] + (ground[n] - low[n]) * Math.min(1, -dy * 9);
            v += (cloud[n] + (dark[n] - cloud[n]) * shade - v) * c;
            img.data[i + n] = v + (255 - v) * Math.min(1, glow);
          }
          img.data[i + 3] = 255;
        }
      }
      g.putImageData(img, 0, 0);
    });
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.mapping = THREE.EquirectangularReflectionMapping;
    return (painted[kind] = t);
  }

  // yaw that puts the sun of the sky photo where the light comes from
  function skyTurn(sky, [sx, , sz]) {
    if (sky.userData.sunAngle === undefined) {
      const { data: px, width: w, height: h } = sky.image;
      let best = -1;
      let at = 0;
      for (let i = 0; i < w * h; i++) {
        const v = px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2];
        if (v > best) {
          best = v;
          at = i;
        }
      }
      sky.userData.sunAngle = (((at % w) + 0.5) / w - 0.5) * Math.PI * 2;
    }
    return sky.userData.sunAngle - Math.atan2(sz, sx);
  }

  const TIME = {
    day: { fog: "#c6cfd8", exposure: 0.95, sun: "#fff3e2", sunI: 4.6, sunPos: [165, 255, 160], env: 0.6, bg: 1, bloom: 0, paint: 2.2, paintBg: 1.3 },
    dusk: { fog: "#57525e", exposure: 0.62, sun: "#ff9a5c", sunI: 1.1, sunPos: [-320, 60, 160], env: 0.22, bg: 0.42, bloom: 0.35, paint: 9, paintBg: 2.6 }
  };
  let inside = false; // the visitor is in the hall
  let timeChoice = null; // set by the day/evening button, otherwise follows the site theme
  const themeMode = () => timeChoice || (document.documentElement.getAttribute("data-theme") === "light" ? "day" : "dusk");

  const leafy = [];
  scene.traverse(o => {
    if (o.isMesh && (o.material === foliage || o.material.transparent)) leafy.push(o);
  });

  // --- post-processing -----------------------------------------------------------
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(pr);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);
  let gtao = null;
  if (!small) {
    gtao = new GTAOPass(scene, camera, 1, 1);
    gtao.blendIntensity = 0.8;
    gtao.updateGtaoMaterial({ radius: 3, distanceExponent: 1.5, thickness: 2, scale: 1.2, samples: 12 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    const aoSize = gtao.setSize.bind(gtao);
    gtao.setSize = (w, h) => aoSize(Math.ceil(w / 2), Math.ceil(h / 2));
    const hide = gtao.overrideVisibility.bind(gtao);
    gtao.overrideVisibility = () => {
      hide();
      leafy.forEach(m => (m.visible = false));
    };
    composer.addPass(gtao);
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0, 0.4, 1.7);
  bloom.highPassUniforms.smoothWidth.value = 1.2;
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
    nightMats.forEach(([m, k]) => (m.emissiveIntensity = mode === "dusk" ? k : 0));
    flood.forEach(l => (l.visible = mode === "dusk"));
    bloom.strength = t.bloom;
    bloom.enabled = t.bloom > 0;
    stage.dataset.time = mode;
    if (inside) dressInside();
    timeBtn.setAttribute("aria-pressed", String(mode === "dusk"));
    if (!hdrCache[mode]) {
      // the painted sky is an ordinary image, dimmer than the photo's full range
      scene.environmentIntensity = t.env * t.paint;
      scene.backgroundIntensity = t.paintBg;
      scene.background = scene.environment = paintSky(mode, t.sunPos);
      scene.backgroundRotation.set(0, 0, 0);
      scene.environmentRotation.set(0, 0, 0);
    }
    const sky = await loadSky(mode);
    if (sky && mode === themeMode()) {
      const turn = skyTurn(sky, t.sunPos);
      scene.backgroundRotation.set(0, turn, 0);
      scene.environmentRotation.set(0, turn, 0);
      scene.background = scene.environment = sky;
      scene.environmentIntensity = t.env;
      scene.backgroundIntensity = t.bg;
      if (inside) dressInside(); // the sky outside the windows has changed too
    }
  }

  // --- camera: drone flight, saved views, free look -----------------------------------
  // auto: the drone circles the block; fly: a move to a chosen view; free: the visitor steers
  const controls = new OrbitControls(camera, canvas);
  const look = controls.target;
  look.copy(target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.08;
  controls.enablePan = false;
  controls.minDistance = 20;
  controls.maxDistance = 420;
  controls.minPolarAngle = 0.03;
  controls.maxPolarAngle = 1.53;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.9;
  canvas.style.touchAction = "pan-y";

  // starts high above the block looking down, then descends toward the facade
  const sph = new THREE.Spherical(520, 0.12, Math.PI / 2 + 0.6);
  let mode = "auto";
  let move = null;
  const clock = new THREE.Clock();
  let tWarp = 0;
  const tmp = new THREE.Vector3();
  let portrait = false;

  const heights = buildings.map(b => ({ p: b.p, bb: bbox(b.p), top: Math.max(3, b.h) + 3 })).concat({ p: school, bb: bbox(school), top: CH + 2 });
  const topAt = (x, z) =>
    heights.reduce((m, b) => (b.top > m && x > b.bb[0] - 2 && x < b.bb[2] + 2 && z > b.bb[1] - 2 && z < b.bb[3] + 2 && inPoly(x, z, b.p) ? b.top : m), 1.7);
  // never fly through a building or the ground: tilt up until the lens is clear
  const off = new THREE.Spherical();
  function keepClear() {
    const p = camera.position;
    if (p.y >= topAt(p.x, p.z)) return;
    off.setFromVector3(tmp.copy(p).sub(look));
    for (let i = 0; i < 70 && p.y < topAt(p.x, p.z) && off.phi > 0.05; i++) {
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
    facade: () => ({ to: [9, 8.5, 4.7], dir: [1, 0.22, 0], dist: fit(74, 26) }),
    entrance: () => ({ to: [9, 9.6, 4.75], dir: [1, -0.1, 0.2], dist: Math.max(26, fit(20, 24)) }),
    street: () => ({ to: [5, 8.5, 1], dir: [0.7, -0.05, -0.72], dist: 62 }),
    yard: () => ({ to: [-16, 5, 4], dir: [-1, 0.75, 0.25], dist: fit(80, 46) }),
    top: () => ({ to: [-8, 0, 4], dir: [0, 1, 0.05], dist: fit(66, 84) + 14 })
  };
  const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

  function setMode(next) {
    mode = next;
    stage.classList.toggle("is-auto", mode === "auto");
    flyBtn?.setAttribute("aria-pressed", String(mode === "auto"));
    if (mode === "auto") markView(null);
  }
  function markView(name) {
    viewBtns.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.view === name)));
  }
  function flyTo(to, sphTo, dur) {
    const from = new THREE.Spherical().setFromVector3(tmp.copy(camera.position).sub(look));
    let dTheta = (sphTo.theta - from.theta) % (Math.PI * 2);
    if (dTheta > Math.PI) dTheta -= Math.PI * 2;
    if (dTheta < -Math.PI) dTheta += Math.PI * 2;
    move = { a: look.clone(), b: to.clone(), from, dTheta, end: sphTo, k: 0, dur: calm ? 0.001 : dur };
    setMode("fly");
  }
  function goView(name) {
    if (inside) return leave(name);
    const v = VIEWS[name]();
    const dir = new THREE.Vector3(...v.dir).normalize().multiplyScalar(v.dist);
    flyTo(new THREE.Vector3(...v.to), new THREE.Spherical().setFromVector3(dir), 2.2);
    markView(name);
    stage.classList.add("is-dragged");
  }
  // small steps from the current position: zoom buttons and arrow keys
  function nudge({ zoom = 1, theta = 0, phi = 0 }) {
    const s = move ? move.end.clone() : new THREE.Spherical().setFromVector3(tmp.copy(camera.position).sub(look));
    if (move) s.theta = move.from.theta + move.dTheta;
    const to = move ? move.b : look;
    s.radius = THREE.MathUtils.clamp(s.radius * zoom, controls.minDistance, controls.maxDistance);
    s.phi = THREE.MathUtils.clamp(s.phi + phi, 0.05, 1.5);
    s.theta += theta;
    flyTo(to, s, 0.45);
    markView(null);
    stage.classList.add("is-dragged");
  }
  controls.addEventListener("start", () => {
    if (entering) return;
    move = null;
    setMode("free");
    markView(null);
    stage.classList.add("is-dragged");
  });

  function droneStep(t, dt) {
    if (mode === "fly") {
      move.k = Math.min(1, move.k + dt / move.dur);
      const e = ease(move.k);
      look.lerpVectors(move.a, move.b, e);
      sph.radius = move.from.radius * Math.pow(move.end.radius / move.from.radius, e);
      sph.phi = move.from.phi + (move.end.phi - move.from.phi) * e;
      sph.theta = move.from.theta + move.dTheta * e;
      camera.position.setFromSpherical(sph).add(look);
      camera.lookAt(look);
      keepClear();
      if (move.k === 1) {
        move = null;
        setMode("free");
      }
      return;
    }
    if (mode === "free") {
      controls.update();
      keepClear();
      return;
    }
    const base = portrait ? 128 : 104;
    const radius = base + Math.sin(t * 0.05) * 36;
    const phi = 0.9 + Math.sin(t * 0.04 + 1) * 0.12;
    const k = 1 - Math.exp(-dt * (t < 10 ? 0.5 : 0.32));
    look.lerp(target, k);
    sph.radius += (radius - sph.radius) * k;
    sph.phi += (phi - sph.phi) * k;
    sph.theta += dt * 0.06;
    camera.position.setFromSpherical(sph).add(look);
    camera.position.y += Math.sin(t * 1.1) * 0.25 + Math.sin(t * 2.3) * 0.08;
    camera.lookAt(look.x + Math.sin(t * 0.7) * 0.4, look.y, look.z);
    keepClear();
  }

  // --- buttons, keys, wheel, full screen -------------------------------------------------
  const view = stage.closest(".building-view");
  const viewBtns = [...view.querySelectorAll("[data-view]")];
  const flyBtn = document.getElementById("toolFly");
  const timeBtn = document.getElementById("toolTime");
  const fullBtn = document.getElementById("toolFull");
  viewBtns.forEach(b => b.addEventListener("click", () => goView(b.dataset.view)));
  document.getElementById("toolIn").addEventListener("click", () => nudge({ zoom: 0.72 }));
  document.getElementById("toolOut").addEventListener("click", () => nudge({ zoom: 1 / 0.72 }));
  flyBtn.addEventListener("click", () => {
    if (mode === "auto") return setMode("free");
    move = null;
    sph.setFromVector3(tmp.copy(camera.position).sub(look));
    setMode("auto");
  });
  timeBtn.addEventListener("click", () => {
    timeChoice = themeMode() === "day" ? "dusk" : "day";
    applyTimeOfDay();
  });
  canvas.addEventListener("keydown", e => {
    const act = {
      ArrowLeft: { theta: -0.3 }, ArrowRight: { theta: 0.3 }, ArrowUp: { phi: -0.14 }, ArrowDown: { phi: 0.14 },
      "+": { zoom: 0.8 }, "=": { zoom: 0.8 }, "-": { zoom: 1.25 }
    }[e.key];
    if (!act || inside || entering) return;
    e.preventDefault();
    nudge(act);
  });
  // the wheel scrolls the page; Ctrl + wheel (or full screen) zooms the model
  const isFull = () => view.classList.contains("is-full");
  let nudgeTimer = 0;
  stage.addEventListener(
    "wheel",
    e => {
      if (e.ctrlKey || e.metaKey || isFull()) return;
      e.stopPropagation();
      stage.classList.add("is-nudged");
      clearTimeout(nudgeTimer);
      nudgeTimer = setTimeout(() => stage.classList.remove("is-nudged"), 1400);
    },
    { capture: true, passive: true }
  );
  function fullChanged() {
    const on = isFull();
    view.classList.toggle("is-open", on);
    fullBtn.setAttribute("aria-pressed", String(on));
    canvas.style.touchAction = on ? "none" : "pan-y";
  }
  // The view covers the page at once; real full screen is added where the browser allows it.
  let pageY = 0;
  function setFull(on) {
    if (on) pageY = window.scrollY;
    view.classList.toggle("is-full", on);
    document.documentElement.classList.toggle("is-locked", on);
    if (on) view.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (!on) window.scrollTo({ top: pageY, behavior: "instant" });
    fullChanged();
  }
  fullBtn.addEventListener("click", () => setFull(!isFull()));
  document.addEventListener("fullscreenchange", () => {
    if (!document.fullscreenElement && isFull()) setFull(false);
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && isFull()) setFull(false);
  });

  // --- inside: the hall, the stairs and the second floor (interior3d.js) ------------------
  const fade = document.getElementById("viewFade");
  const enterBtn = document.getElementById("enterBtn");
  const walkPad = document.getElementById("walkPad");
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const roomBar = document.getElementById("roomBar");
  let rooms = null;
  let entering = false;
  let openedFull = false; // on phones the walk takes the whole screen

  // what is seen through the windows of the hall: this very street, from the entrance
  let streetShot = null;
  function streetView(kind) {
    const w = small ? 1024 : 2048;
    streetShot = streetShot || new THREE.WebGLRenderTarget(w, w / 2, { type: THREE.HalfFloatType, samples: 4 });
    const eye = new THREE.PerspectiveCamera(66, 2, 1, 5000);
    eye.position.set(15.5, 4, porchFace ? porchFace.cz : 4.75);
    eye.lookAt(80, 4, eye.position.z);
    const was = renderer.getRenderTarget();
    renderer.setRenderTarget(streetShot);
    renderer.render(scene, eye);
    renderer.setRenderTarget(was);
    return { texture: streetShot.texture, exposure: TIME[kind].exposure };
  }
  function dressInside() {
    const t = rooms.setTime(themeMode());
    renderer.toneMappingExposure = t.exposure;
  }
  async function enter() {
    if (inside || entering) return;
    entering = true;
    stage.classList.add("is-dragged", "is-entering");
    controls.enabled = false;
    markView(null);
    if (small && !isFull()) {
      openedFull = true;
      setFull(true);
    }
    enterBtn.setAttribute("aria-pressed", "true");
    // the rooms load while the camera walks up to the doors
    const opening = import("./interior3d.js").then(({ buildInterior }) => {
      rooms = rooms || buildInterior({ renderer, small, calm, street: streetView, changed: () => inside && dressInside() });
      rooms.resize(W, Hh, renderer.getPixelRatio());
      return rooms.prepare(themeMode());
    });
    opening.catch(() => {});
    // walk up to the doors, then the frame goes white as if stepping in from the street
    const s = new THREE.Spherical().setFromVector3(new THREE.Vector3(1, 0.03, 0));
    s.radius = 4;
    flyTo(new THREE.Vector3(8.6, 2.5, porchFace ? porchFace.cz : 4.75), s, 2);
    await wait(calm ? 0 : 1250);
    fade.classList.add("is-on");
    await wait(420);
    try {
      await opening;
      rooms.reset();
      rooms.resize(W, Hh, renderer.getPixelRatio());
      inside = true;
      move = null;
      settled = false;
      before = frame = 0;
      outside = level;
      level = Math.max(1, level); // step 1 only turns ambient occlusion off, and there is none in here
      rooms.quality(level);
      dressInside();
      stage.classList.add("is-inside");
      walkPad.hidden = roomBar.hidden = false;
      canvas.focus({ preventScroll: true });
      // let a few frames through before the reveal
      await wait(120);
    } catch (e) {
      console.warn("The hall could not be opened.", e);
      inside = false;
      applyTimeOfDay();
      controls.enabled = true;
      enterBtn.setAttribute("aria-pressed", "false");
      setMode("free");
      entering = false;
      if (openedFull && isFull()) setFull(false);
      openedFull = false;
      goView("entrance");
    }
    entering = false;
    stage.classList.remove("is-entering");
    fade.classList.remove("is-on");
  }
  async function leave(to = "entrance") {
    if (!inside || entering) return;
    entering = true;
    fade.classList.add("is-on");
    await wait(420);
    if (openedFull && isFull()) {
      setFull(false);
      stage.scrollIntoView({ block: "center", behavior: "instant" });
    }
    openedFull = false;
    inside = false;
    rooms.setWalk(0);
    walkPad.hidden = roomBar.hidden = true;
    stage.classList.remove("is-inside");
    enterBtn.setAttribute("aria-pressed", "false");
    setLevel(outside);
    renderer.shadowMap.needsUpdate = true;
    applyTimeOfDay();
    look.set(8.6, 3, 4.75);
    camera.position.set(15, 3.2, 4.75);
    camera.lookAt(look);
    controls.enabled = true;
    entering = false;
    goView(to);
    fade.classList.remove("is-on");
  }
  goInside = enter;
  enterBtn.addEventListener("click", () => (inside ? leave() : enter()));
  document.getElementById("leaveBtn").addEventListener("click", () => leave());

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

  // hold a button or a key to walk
  walkPad.querySelectorAll("[data-walk]").forEach(b => {
    const dir = Number(b.dataset.walk);
    const stop = () => rooms?.setWalk(0);
    b.addEventListener("pointerdown", e => {
      e.preventDefault();
      rooms?.setWalk(dir);
      b.setPointerCapture(e.pointerId);
    });
    ["pointerup", "pointercancel", "lostpointercapture", "blur"].forEach(n => b.addEventListener(n, stop));
    b.addEventListener("keydown", e => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        rooms?.setWalk(dir);
      }
    });
    b.addEventListener("keyup", stop);
    b.addEventListener("contextmenu", e => e.preventDefault());
  });
  // the hall, the second floor, the corridor: walk there, a second press goes at once
  const roomBtns = [...roomBar.querySelectorAll("[data-room]")];
  roomBtns.forEach(b => b.addEventListener("click", () => inside && rooms.visit(b.dataset.room)));
  let roomNow = "";
  function markRoom() {
    const r = rooms.room();
    if (r === roomNow) return;
    roomNow = r;
    roomBtns.forEach(b => b.setAttribute("aria-pressed", String(b.dataset.room === r)));
  }

  const WALK = { ArrowUp: 1, KeyW: 1, ArrowDown: -1, KeyS: -1 };
  canvas.addEventListener("keydown", e => {
    if (!inside) return;
    if (WALK[e.code]) rooms.setWalk(WALK[e.code]);
    else if (e.code === "ArrowLeft" || e.code === "KeyA") rooms.turn(0.16, 0);
    else if (e.code === "ArrowRight" || e.code === "KeyD") rooms.turn(-0.16, 0);
    else return;
    e.preventDefault();
  });
  canvas.addEventListener("keyup", e => {
    if (inside && WALK[e.code]) rooms.setWalk(0);
  });
  canvas.addEventListener("blur", () => inside && rooms.setWalk(0));

  if (calm) {
    sph.set(160, 1.02, Math.PI / 2 + 0.5);
    setMode("free");
  } else setMode("auto");
  camera.position.setFromSpherical(sph).add(look);
  camera.lookAt(look);

  // --- map labels pinned to real places --------------------------------------------
  const pins = [];
  function pin(id, pos) {
    const el = document.getElementById(id);
    if (!el || !pos) return;
    pins.push({ el, pos });
    el.addEventListener("click", () => {
      if (id === "pinSchool") return goView("facade");
      const dir = tmp.copy(camera.position).sub(pos).setY(0).normalize();
      const [dist, up] = { pinStadium: [190, 0.8], pinAlif: [95, 0.35], pinStreet: [90, 0.45], pinPark: [170, 0.8] }[id];
      const s = new THREE.Spherical().setFromVector3(dir.setY(up));
      s.radius = dist * (portrait ? 1.25 : 1);
      flyTo(new THREE.Vector3(pos.x, id === "pinAlif" ? pos.y - 14 : 2, pos.z), s, 2.4);
      markView(null);
      stage.classList.add("is-dragged");
    });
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
      const x = ((proj.x + 1) / 2) * W;
      const y = ((1 - proj.y) / 2) * Hh;
      const on = proj.z < 1 && x > 80 && x < W - 130 && y > 96 && y < Hh - 60;
      el.classList.toggle("is-on", on);
      if (on) el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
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
  let cap = pr;
  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    W = width;
    Hh = height;
    const ratio = Math.max(0.75, Math.min(cap, Math.sqrt((small ? 1.1e6 : 2e6) / (width * height))));
    renderer.setPixelRatio(ratio);
    composer.setPixelRatio(ratio);
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    camera.aspect = width / height;
    portrait = width / height < 1.05;
    camera.fov = portrait ? 56 : 38;
    camera.updateProjectionMatrix();
    rooms?.resize(width, height, ratio);
  }
  new ResizeObserver(resize).observe(stage);

  new MutationObserver(() => {
    timeChoice = null;
    applyTimeOfDay();
  }).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });

  // --- loop -------------------------------------------------------------------------------
  let visible = true;
  new IntersectionObserver(entries => (visible = entries.at(-1).isIntersecting)).observe(stage);

  // Adaptive quality: if frames are slow, drop ambient occlusion, then resolution.
  // When a step brings nothing (a screen capped at 30 fps), it is taken back.
  let frame = 0;
  let level = 0;
  let avg = 16;
  let before = 0;
  let settled = false;
  let outside = 0; // the level to go back to on leaving the building
  let lastNow = performance.now();
  function setLevel(n) {
    level = n;
    if (gtao) gtao.enabled = n < 1;
    if (inside) rooms.quality(n);
    cap = [pr, pr, Math.min(pr, 1.25), 1][n];
    resize();
  }
  function adapt() {
    const now = performance.now();
    const ms = now - lastNow;
    lastNow = now;
    if (document.hidden || ms > 400) return;
    avg += (ms - avg) * 0.04;
    if (settled || frame < 150) return;
    if (before && avg > before * 0.87 && avg < 45) {
      setLevel(level - 1);
      settled = true;
    } else if (avg > (inside ? 20 : 27) && level < 3) {
      before = avg;
      setLevel(level + 1);
    } else before = 0;
    frame = 0;
  }

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!visible || document.hidden) return;
    const t = clock.elapsedTime + tWarp;
    frame++;
    adapt();

    if (inside) {
      rooms.step(dt);
      markRoom();
      rooms.render();
      return;
    }
    droneStep(t, dt);
    const dist = camera.position.distanceTo(look);
    const reach = dist < 150 && look.distanceTo(target) < 45 ? 72 : 170;
    if (reach !== sun.shadow.camera.right) {
      Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach });
      sun.shadow.camera.updateProjectionMatrix();
      renderer.shadowMap.needsUpdate = true;
    }
    const near = dist < 75 ? 1 : 5;
    if (near !== camera.near) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }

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

  if (location.search.includes("debug3d")) window.__s3d = { enter, leave, room: () => rooms, stats: () => ({ avg, level, inside }), renderer, composer, scene, camera, look, goView, step: droneStep, warp: sec => { for (let i = 0; i < sec * 30; i++) { tWarp += 1 / 30; droneStep(clock.elapsedTime + tWarp, 1 / 30); } } };

  resize();
  applyTimeOfDay();
  // prepare the shaders of the other time of day, so the switch is instant
  setTimeout(() => {
    const on = flood[0].visible;
    flood.forEach(l => (l.visible = !on));
    renderer.setRenderTarget(composer.readBuffer);
    renderer.compileAsync(scene, camera).catch(() => {});
    renderer.setRenderTarget(null);
    flood.forEach(l => (l.visible = on));
    loadSky(themeMode() === "day" ? "dusk" : "day");
  }, 5000);
  setTimeout(() => {
    stage.classList.add("is-ready");
    if (wantsIn) enter();
  }, 300);
}
