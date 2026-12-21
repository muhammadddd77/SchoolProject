// Drone view of the gymnasium building, Dushanbe, Mirzo Tursunzade St. 76.
//
// The building follows photos of the facade: brick-red wings with white
// pilasters and cornices, a cream central block with a glass atrium under an
// arched pediment, a four-column porch and white end pavilions. Around it:
// the street with traffic, Spartak stadium next door, panel housing, new
// high-rises with tower cranes, and mountains in the haze.
//
// Light comes from real sky HDRIs (Poly Haven, CC0). The page theme picks the
// time of day: light = midday, dark = dusk with lit windows.
// The camera flies a slow orbit like a drone; dragging takes over, and the
// flight resumes a few seconds after the visitor lets go.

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
        build();
      }
    },
    { rootMargin: "400px 0px" }
  );
  io.observe(stage);
}

// ---------------------------------------------------------------------------
// Small helpers
// ---------------------------------------------------------------------------

// deterministic random, so the city looks the same on every visit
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

// grain on top of a fill colour
function speckle(g, w, h, amount, alpha) {
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
    d[i + 3] = alpha ?? d[i + 3];
  }
  g.putImageData(img, 0, 0);
}

// normal map from a greyscale height canvas (Sobel)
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

// UVs in metres, so textures tile at a real-world size on any box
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

// ---------------------------------------------------------------------------
// Textures
// ---------------------------------------------------------------------------

function brickMaps() {
  // 2 m x 2 m of brickwork
  const S = 512;
  const rowH = S / 30;
  const brickW = S / 8;
  const color = makeCanvas(S, S, g => {
    g.fillStyle = "#c9b9a6";
    g.fillRect(0, 0, S, S);
    for (let r = 0; r < 30; r++) {
      const off = r % 2 ? brickW / 2 : 0;
      for (let c = -1; c < 9; c++) {
        const l = 30 + rand() * 9;
        const hue = 6 + rand() * 6;
        g.fillStyle = `hsl(${hue} ${42 + rand() * 12}% ${l}%)`;
        g.fillRect(c * brickW + off + 1.5, r * rowH + 1.5, brickW - 3, rowH - 3);
      }
    }
    speckle(g, S, S, 22);
  });
  const height = makeCanvas(S, S, g => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, S, S);
    g.fillStyle = "#fff";
    for (let r = 0; r < 30; r++) {
      const off = r % 2 ? brickW / 2 : 0;
      for (let c = -1; c < 9; c++) g.fillRect(c * brickW + off + 1.5, r * rowH + 1.5, brickW - 3, rowH - 3);
    }
  });
  return { map: tex(color), normalMap: tex(normalFromHeight(height, 1.5), { srgb: false }) };
}

function plasterMap(base) {
  return tex(
    makeCanvas(256, 256, (g, w, h) => {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 60; i++) {
        g.fillStyle = `rgba(90,80,60,${rand() * 0.05})`;
        g.beginPath();
        g.arc(rand() * w, rand() * h, rand() * 40, 0, 7);
        g.fill();
      }
      speckle(g, w, h, 10);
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

function pavingMap() {
  return tex(
    makeCanvas(256, 256, (g, w, h) => {
      g.fillStyle = "#b7b0a5";
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < 8; y++)
        for (let x = 0; x < 8; x++) {
          g.fillStyle = `hsl(35 8% ${66 + rand() * 8}%)`;
          g.fillRect(x * 32 + 1, y * 32 + 1, 30, 30);
        }
      speckle(g, w, h, 12);
    })
  );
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

// a 24 m x 15 m piece of a five-storey panel building, repeated along the facade
function panelFacade(wall) {
  const cw = 8;
  const ch = 5;
  return tex(
    makeCanvas(512, 320, (g, w, h) => {
      g.fillStyle = wall;
      g.fillRect(0, 0, w, h);
      speckle(g, w, h, 16);
      const cellW = w / cw;
      const cellH = h / ch;
      for (let r = 0; r < ch; r++)
        for (let c = 0; c < cw; c++) {
          const x = c * cellW + cellW * 0.22;
          const y = r * cellH + cellH * 0.25;
          g.fillStyle = `hsl(210 ${10 + rand() * 15}% ${18 + rand() * 22}%)`;
          g.fillRect(x, y, cellW * 0.56, cellH * 0.5);
          if (rand() < 0.35) {
            // balcony, often glazed
            g.fillStyle = rand() < 0.5 ? "#d9d4c8" : "#9fa6a8";
            g.fillRect(x - 4, y + cellH * 0.42, cellW * 0.56 + 8, cellH * 0.22);
          }
        }
      g.fillStyle = "rgba(0,0,0,0.12)";
      for (let r = 1; r < ch; r++) g.fillRect(0, r * cellH - 1, w, 2);
    })
  );
}

// glass-and-concrete high-rise, 21 m x 30 m piece (7 cells x 10 floors)
function towerFacade() {
  return tex(
    makeCanvas(448, 640, (g, w, h) => {
      g.fillStyle = "#c8c2b8";
      g.fillRect(0, 0, w, h);
      const cw = 7;
      const ch = 10;
      const cellW = w / cw;
      const cellH = h / ch;
      for (let r = 0; r < ch; r++)
        for (let c = 0; c < cw; c++) {
          g.fillStyle = `hsl(205 ${8 + rand() * 10}% ${26 + rand() * 18}%)`;
          g.fillRect(c * cellW + 6, r * cellH + 10, cellW - 12, cellH * 0.62);
        }
      g.fillStyle = "#e6e1d8";
      for (let r = 0; r < ch; r++) g.fillRect(0, r * cellH, w, 5);
      speckle(g, w, h, 12);
    })
  );
}

const GRID_X = 78;
const GRID_Z = 46;
const CITY = 1800;

function cityGroundMap() {
  const S = 2048;
  const k = S / CITY; // px per metre
  const X = m => (m + CITY / 2) * k;
  return tex(
    makeCanvas(S, S, g => {
      g.fillStyle = "#a39a8b";
      g.fillRect(0, 0, S, S);
      // patches of dust, dry grass and courtyards
      for (let i = 0; i < 1400; i++) {
        const green = rand() < 0.55;
        g.fillStyle = green
          ? `hsla(${80 + rand() * 25}, ${18 + rand() * 18}%, ${30 + rand() * 12}%, ${0.25 + rand() * 0.35})`
          : `hsla(35, 12%, ${55 + rand() * 15}%, ${0.15 + rand() * 0.25})`;
        g.beginPath();
        g.ellipse(rand() * S, rand() * S, 6 + rand() * 40, 6 + rand() * 30, rand() * 3, 0, 7);
        g.fill();
      }
      speckle(g, S, S, 14);
      // street grid between the housing rows
      g.fillStyle = "#55575a";
      for (let x = -900 + GRID_X / 2; x < 900; x += GRID_X) g.fillRect(X(x) - 4 * k, 0, 8 * k, S);
      for (let z = -900 + GRID_Z / 2; z < 900; z += GRID_Z * 2) g.fillRect(0, X(z) - 3.5 * k, S, 7 * k);
    }),
    { repeat: false, aniso: 16 }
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
  // tower-crane lattice: yellow bars with see-through gaps
  return tex(
    makeCanvas(64, 64, (g, w, h) => {
      g.clearRect(0, 0, w, h);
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

// ---------------------------------------------------------------------------
// Scene
// ---------------------------------------------------------------------------

function build() {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  const pr = Math.min(window.devicePixelRatio, small ? 1.5 : 2);
  renderer.setPixelRatio(pr);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 4, 6000);
  const target = new THREE.Vector3(0, 6, 4);

  // --- materials ---------------------------------------------------------
  const brick = brickMaps();
  const roof = roofMaps();
  const M = {
    brick: new THREE.MeshStandardMaterial({ ...brick, roughness: 0.9, color: "#ffffff" }),
    plaster: new THREE.MeshStandardMaterial({ map: plasterMap("#ebe5d9"), roughness: 0.85 }),
    trim: new THREE.MeshStandardMaterial({ map: plasterMap("#f4f1ea"), roughness: 0.7 }),
    pedPanel: new THREE.MeshStandardMaterial({ map: plasterMap("#d9cdb6"), roughness: 0.9 }),
    stone: new THREE.MeshStandardMaterial({ map: plasterMap("#c9c0b2"), roughness: 0.95 }),
    roof: new THREE.MeshStandardMaterial({ ...roof, roughness: 0.45, metalness: 0.55 }),
    glass: new THREE.MeshPhysicalMaterial({
      color: "#4d6274",
      roughness: 0.06,
      metalness: 0.55,
      envMapIntensity: 1.6,
      clearcoat: 1,
      emissive: "#000000"
    }),
    glassLit: new THREE.MeshPhysicalMaterial({
      color: "#4d6274",
      roughness: 0.06,
      metalness: 0.55,
      envMapIntensity: 1.6,
      clearcoat: 1,
      emissive: "#ffc77a",
      emissiveIntensity: 0
    }),
    curtain: new THREE.MeshPhysicalMaterial({
      color: "#5d7d99",
      roughness: 0.04,
      metalness: 0.7,
      envMapIntensity: 1.8,
      clearcoat: 1,
      emissive: "#ffd394",
      emissiveIntensity: 0
    }),
    gold: new THREE.MeshStandardMaterial({ color: "#c9a14a", roughness: 0.3, metalness: 1 }),
    metalDark: new THREE.MeshStandardMaterial({ color: "#2e3134", roughness: 0.5, metalness: 0.7 }),
    unit: new THREE.MeshStandardMaterial({ color: "#b9bcbd", roughness: 0.6, metalness: 0.4 }),
    asphalt: new THREE.MeshStandardMaterial({ map: groundMap("#4a4b4d", 26, 80), roughness: 0.95 }),
    ground: new THREE.MeshStandardMaterial({ map: groundMap("#9c9283", 18, 140), roughness: 1 }),
    paving: new THREE.MeshStandardMaterial({ map: pavingMap(), roughness: 0.9 }),
    grass: new THREE.MeshStandardMaterial({ map: grassMap(), roughness: 1 }),
    line: new THREE.MeshStandardMaterial({ color: "#f1f1ea", roughness: 0.8 }),
    lamp: new THREE.MeshStandardMaterial({ color: "#fff3d6", emissive: "#ffcf86", emissiveIntensity: 0 })
  };
  const nightMats = [
    [M.glassLit, 2.2],
    [M.curtain, 0.7],
    [M.lamp, 6]
  ];

  // --- instanced trim and windows -----------------------------------------
  // One draw call each for all white trim pieces, dark glass and lit glass.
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
  const glassPool = instancedPool(M.glass, 1200, false);
  const litPool = instancedPool(M.glassLit, 1200, false);
  const dummy = new THREE.Object3D();

  function put(pool, x, y, z, sx, sy, sz, rotY = 0) {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, rotY, 0);
    dummy.scale.set(sx, sy, sz);
    dummy.updateMatrix();
    pool.setMatrixAt(pool.count++, dummy.matrix);
  }

  // A wall face: centre point on the wall surface at ground level, outward normal axis.
  function face(cx, cz, nx, nz) {
    const rot = nz === 1 ? 0 : nz === -1 ? Math.PI : nx === 1 ? Math.PI / 2 : -Math.PI / 2;
    const ux = Math.cos(rot);
    const uz = -Math.sin(rot);
    return {
      // u along the wall, v up, n out of the wall
      at(pool, u, v, n, su, sv, sn) {
        put(pool, cx + ux * u + nx * n, v, cz + uz * u + nz * n, su, sv, sn, rot);
      }
    };
  }

  // classic facade: plinth, pilasters, floor bands, cornice, framed windows
  function dress(f, { width, height, floors, cols, pilasterEvery = 2, plinth = 1.1, cornice = 1.0, litChance = 0.55 }) {
    const floorH = (height - plinth - cornice) / floors;
    const colW = width / cols;
    // plinth and cornice
    f.at(trimPool, 0, plinth / 2, 0.06, width + 0.1, plinth, 0.12);
    f.at(trimPool, 0, height - cornice / 2, 0.22, width + 0.5, cornice, 0.44);
    f.at(trimPool, 0, height - cornice - 0.1, 0.1, width + 0.2, 0.2, 0.2);
    for (let i = 1; i < floors; i++) f.at(trimPool, 0, plinth + i * floorH, 0.07, width, 0.16, 0.14);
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
        // frame bars, mullion, sill
        f.at(trimPool, u, v + wh / 2 + 0.07, 0.08, ww + 0.28, 0.14, 0.16);
        f.at(trimPool, u, v - wh / 2 - 0.07, 0.08, ww + 0.28, 0.14, 0.16);
        f.at(trimPool, u - ww / 2 - 0.07, v, 0.08, 0.14, wh, 0.16);
        f.at(trimPool, u + ww / 2 + 0.07, v, 0.08, 0.14, wh, 0.16);
        f.at(trimPool, u, v, 0.05, 0.07, wh, 0.1);
        f.at(trimPool, u, v - wh / 2 - 0.2, 0.14, ww + 0.55, 0.1, 0.28);
        // recessed glass
        f.at(rand() < litChance ? litPool : glassPool, u, v, -0.02, ww, wh, 0.06);
      }
    }
  }

  function solid(w, h, d, material, x, y, z, { cast = true, uv = 2 } = {}) {
    const geo = worldUV(new THREE.BoxGeometry(w, h, d), uv);
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(x, y + h / 2, z);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }

  // flat roof: metal deck inside a parapet, plus rooftop plant
  function roofOn(cx, cz, w, d, h) {
    solid(w - 0.6, 0.25, d - 0.6, M.roof, cx, h, cz, { uv: 4 });
    const units = Math.round((w * d) / 70);
    for (let i = 0; i < units; i++) {
      const x = cx + range(-w / 2 + 2, w / 2 - 2);
      const z = cz + range(-d / 2 + 2, d / 2 - 2);
      solid(range(0.9, 1.6), range(0.6, 1.1), range(0.8, 1.2), M.unit, x, h + 0.25, z);
    }
  }

  const arch = (w, h, depth, bevel = 0.08) => {
    const s = new THREE.Shape();
    const r = w / 2;
    s.moveTo(-r, 0);
    s.lineTo(-r, h - r);
    s.absarc(0, h - r, r, Math.PI, 0, true);
    s.lineTo(r, 0);
    s.lineTo(-r, 0);
    return new THREE.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: bevel > 0,
      bevelSize: bevel,
      bevelThickness: bevel,
      bevelSegments: 2,
      curveSegments: 48
    });
  };
  function addMesh(geo, mat, x, y, z) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    scene.add(m);
    return m;
  }

  // --- the gymnasium --------------------------------------------------------
  const H = 15.2; // four floors
  // wings (x 9..33 on each side), 15 m deep
  [-1, 1].forEach(s => {
    const cx = s * 21;
    solid(24, H, 15, M.brick, cx, 0, 0);
    dress(face(cx, 7.5, 0, 1), { width: 24, height: H, floors: 4, cols: 8 });
    dress(face(cx, -7.5, 0, -1), { width: 24, height: H, floors: 4, cols: 8 });
    roofOn(cx, 0, 24, 15, H);
  });

  // end pavilions, white, a little forward, arched gables
  const PH = H + 1.6;
  [-1, 1].forEach(s => {
    const cx = s * 37.5;
    const cz = 1.5;
    solid(9, PH, 18, M.plaster, cx, 0, cz);
    dress(face(cx, cz + 9, 0, 1), { width: 9, height: PH, floors: 4, cols: 3, pilasterEvery: 3 });
    dress(face(cx, cz - 9, 0, -1), { width: 9, height: PH, floors: 4, cols: 3, pilasterEvery: 3 });
    dress(face(cx + s * 4.5, cz, s, 0), { width: 18, height: PH, floors: 4, cols: 6, pilasterEvery: 3 });
    roofOn(cx, cz, 9, 18, PH);
    addMesh(arch(8, 6.4, 0.7), M.trim, cx, PH, cz + 9 - 0.6);
    addMesh(arch(6, 4.8, 0.3, 0), M.brick, cx, PH + 0.45, cz + 9.05);
  });

  // central block: cream frame, glass atrium, arched pediment
  const CH = 19.5;
  solid(18, CH, 20, M.plaster, 0, 0, 1);
  dress(face(0, -9, 0, -1), { width: 18, height: CH, floors: 5, cols: 6, pilasterEvery: 3 });
  roofOn(0, 1, 18, 20, CH);
  const front = face(0, 11, 0, 1);
  front.at(trimPool, 0, 0.6, 0.06, 18.1, 1.2, 0.12);
  front.at(trimPool, 0, CH - 0.5, 0.25, 18.6, 1.0, 0.5);
  // brick panels either side of the glass
  solid(2.8, 13.4, 0.35, M.brick, -6.5, 4.8, 11.15);
  solid(2.8, 13.4, 0.35, M.brick, 6.5, 4.8, 11.15);
  front.at(trimPool, -8.3, CH / 2, 0.2, 1.4, CH - 1, 0.4);
  front.at(trimPool, 8.3, CH / 2, 0.2, 1.4, CH - 1, 0.4);
  // curtain wall with mullions
  const curtain = new THREE.Mesh(new THREE.BoxGeometry(10, 13.4, 0.2), M.curtain);
  curtain.position.set(0, 4.8 + 6.7, 10.95);
  scene.add(curtain);
  for (let i = 0; i <= 8; i++) front.at(trimPool, -5 + i * 1.25, 4.8 + 6.7, 0.12, 0.09, 13.4, 0.14);
  for (let j = 0; j <= 8; j++) front.at(trimPool, 0, 4.8 + j * 1.675, 0.12, 10, 0.09, 0.14);
  // pediment
  addMesh(arch(14.5, 7, 0.9), M.trim, 0, CH - 1.4, 10.5);
  addMesh(arch(11.6, 5.3, 0.3, 0), M.pedPanel, 0, CH - 0.7, 11.35);
  const medal = addMesh(new THREE.CylinderGeometry(1.25, 1.25, 0.3, 64), M.gold, 0, CH + 1.6, 11.75);
  medal.rotation.x = Math.PI / 2;
  // porch
  solid(15.5, 0.7, 6, M.trim, 0, 4.4, 13.7);
  solid(12, 0.5, 0.15, M.metalDark, 0, 4.5, 16.75);
  [-5.4, -1.8, 1.8, 5.4].forEach(x => {
    addMesh(new THREE.CylinderGeometry(0.42, 0.5, 4.4, 32), M.trim, x, 2.2, 16);
  });
  for (let i = 0; i < 4; i++) solid(14 - i * 1.1, 0.18, 2.4 - i * 0.45, M.stone, 0, i * 0.18, 17.9 - i * 0.2);

  // flag on the roof
  addMesh(new THREE.CylinderGeometry(0.08, 0.1, 10, 12), M.unit, 0, CH + 5, -3);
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
  const flag = new THREE.Mesh(
    flagGeo,
    new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: 0.85 })
  );
  flag.position.set(2.15, CH + 8.8, -3);
  flag.castShadow = true;
  scene.add(flag);
  const flagBase = flagGeo.attributes.position.array.slice();

  // --- school grounds ---------------------------------------------------------
  function flat(w, d, material, x, z, y = 0.02, uv = 2) {
    const geo = new THREE.PlaneGeometry(w, d);
    geo.rotateX(-Math.PI / 2);
    const p = geo.attributes.position;
    const t = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) t.setXY(i, (p.getX(i) + x) / uv, (p.getZ(i) + z) / uv);
    const m = new THREE.Mesh(geo, material);
    m.position.set(x, y, z);
    m.receiveShadow = true;
    scene.add(m);
    return m;
  }

  // city ground out to the haze
  const groundGeo = new THREE.CircleGeometry(3200, 64);
  groundGeo.rotateX(-Math.PI / 2);
  {
    const p = groundGeo.attributes.position;
    const t = groundGeo.attributes.uv;
    for (let i = 0; i < p.count; i++) t.setXY(i, p.getX(i) / CITY + 0.5, 0.5 - p.getZ(i) / CITY);
  }
  const ground = new THREE.Mesh(groundGeo, new THREE.MeshStandardMaterial({ map: cityGroundMap(), roughness: 1 }));
  ground.receiveShadow = true;
  scene.add(ground);

  flat(104, 58, M.paving, 0, 6, 0.03, 2);
  [-1, 1].forEach(s => {
    flat(34, 12, M.grass, s * 27, 26, 0.05, 4);
    flat(40, 14, M.grass, s * 30, -20, 0.05, 4);
  });
  flat(12, 14, M.paving, 0, 28, 0.06, 2); // path to the gate

  // fence with a gate gap
  for (let x = -52; x <= 52; x += 2.5) {
    if (Math.abs(x) < 6) continue;
    solid(0.08, 1.8, 0.08, M.metalDark, x, 0, 35, { uv: 1 });
  }
  [-1, 1].forEach(s => {
    solid(46, 0.06, 0.05, M.metalDark, s * 29, 1.6, 35, { uv: 1 });
    solid(46, 0.06, 0.05, M.metalDark, s * 29, 0.4, 35, { uv: 1 });
    solid(46, 0.4, 0.4, M.stone, s * 29, 0, 35);
  });

  // Mirzo Tursunzade street
  flat(1400, 5, M.paving, 0, 38, 0.04, 2);
  flat(1400, 16, M.asphalt, 0, 48.5, 0.03, 8);
  flat(1400, 5, M.paving, 0, 59, 0.04, 2);
  solid(1400, 0.15, 0.3, M.stone, 0, 0, 40.5, { cast: false });
  solid(1400, 0.15, 0.3, M.stone, 0, 0, 56.5, { cast: false });
  for (let x = -700; x < 700; x += 9) flat(4.5, 0.18, M.line, x, 48.5, 0.05, 1);

  // --- trees -------------------------------------------------------------------
  const crownParts = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.IcosahedronGeometry(range(1.4, 2.1), 1);
    const p = g.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const f = 1 + (rand() - 0.5) * 0.28;
      p.setXYZ(k, p.getX(k) * f, p.getY(k) * f, p.getZ(k) * f);
    }
    g.translate(range(-1.3, 1.3), range(-0.6, 1.2), range(-1.3, 1.3));
    crownParts.push(g);
  }
  const crownGeo = mergeGeometries(crownParts.map(g => (g.index ? g.toNonIndexed() : g)));
  crownGeo.computeVertexNormals();
  const trees = [];
  const addTree = (x, z, s = 1) => trees.push([x, z, s * range(0.8, 1.25)]);
  for (let x = -400; x <= 400; x += 11) {
    addTree(x + range(-1, 1), 37.5);
    addTree(x + range(-1, 1), 60);
  }
  [-1, 1].forEach(s => {
    for (let i = 0; i < 6; i++) addTree(s * range(14, 46), range(22, 31));
    for (let i = 0; i < 10; i++) addTree(s * range(10, 50), range(-30, -13));
    for (let i = 0; i < 4; i++) addTree(s * range(46, 52), range(-20, 30));
  });
  const crowns = new THREE.InstancedMesh(
    crownGeo,
    new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 1 }),
    trees.length + 3200
  );
  const trunks = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.18, 0.28, 1, 8),
    new THREE.MeshStandardMaterial({ color: "#5b4636", roughness: 1 }),
    trees.length + 3200
  );
  crowns.castShadow = trunks.castShadow = true;
  crowns.receiveShadow = true;
  crowns.count = trunks.count = 0;
  const leaf = new THREE.Color();
  function plantTree(x, z, s) {
    if (crowns.count >= crowns.instanceMatrix.count) return;
    put(trunks, x, 1.5 * s, z, s, 3 * s, s);
    dummy.position.set(x, 4.4 * s, z);
    dummy.rotation.set(0, rand() * 6.28, 0);
    dummy.scale.set(s, s * 1.1, s);
    dummy.updateMatrix();
    crowns.setMatrixAt(crowns.count, dummy.matrix);
    leaf.setHSL(range(0.22, 0.3), range(0.3, 0.45), range(0.17, 0.27));
    crowns.setColorAt(crowns.count++, leaf);
  }
  trees.forEach(t => plantTree(...t));
  scene.add(crowns, trunks);

  // street lamps
  for (let x = -260; x <= 260; x += 26) {
    [41.2, 55.8].forEach((z, i) => {
      solid(0.16, 8, 0.16, M.metalDark, x + i * 13, 0, z, { uv: 1 });
      solid(1.6, 0.12, 0.12, M.metalDark, x + i * 13, 8, z + (i ? -0.7 : 0.7), { uv: 1 });
      solid(0.6, 0.2, 0.35, M.lamp, x + i * 13, 7.8, z + (i ? -1.4 : 1.4), { cast: false, uv: 1 });
    });
  }

  // --- traffic -------------------------------------------------------------------
  const carColours = ["#f2f2f0", "#c9ccd0", "#1f2224", "#8d1d1d", "#2c4a6e", "#e8e6df", "#6b6e72"];
  const cars = [];
  for (let i = 0; i < 16; i++) {
    const dir = i % 2 ? 1 : -1;
    const g = new THREE.Group();
    const paint = new THREE.MeshPhysicalMaterial({ color: pick(carColours), roughness: 0.25, metalness: 0.6, clearcoat: 1 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.75, 1.8), paint);
    body.position.y = 0.65;
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.6, 1.6), M.glass);
    cabin.position.set(-0.2, 1.3, 0);
    g.add(body, cabin);
    g.children.forEach(m => (m.castShadow = true));
    g.position.set(range(-500, 500), 0, dir > 0 ? 52.5 : 44.5);
    g.rotation.y = dir > 0 ? Math.PI : 0;
    scene.add(g);
    cars.push({ g, dir, speed: range(9, 14) });
  }
  // a few parked cars along the school fence
  for (let i = 0; i < 10; i++) {
    const g = new THREE.Mesh(
      new THREE.BoxGeometry(4.3, 1.3, 1.8),
      new THREE.MeshPhysicalMaterial({ color: pick(carColours), roughness: 0.3, metalness: 0.5, clearcoat: 1 })
    );
    g.position.set(-90 + i * 7.5 + (i > 5 ? 120 : 0), 0.7, 42);
    g.castShadow = true;
    scene.add(g);
  }

  // --- Spartak stadium, next door ----------------------------------------------------
  const SX = 165;
  const SZ = -25;
  flat(130, 92, new THREE.MeshStandardMaterial({ color: "#8f4a3c", roughness: 0.95 }), SX, SZ, 0.04, 8);
  const pitch = new THREE.Mesh(new THREE.PlaneGeometry(105, 68).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: pitchMap(), roughness: 1 }));
  pitch.position.set(SX, 0.06, SZ);
  pitch.receiveShadow = true;
  scene.add(pitch);
  [-1, 1].forEach(s => {
    for (let t = 0; t < 4; t++) solid(110, 1.1, 3, M.stone, SX, t * 1.1, SZ + s * (49 + t * 3), { uv: 3 });
    solid(110, 0.4, 13, M.roof, SX, 6.5, SZ + s * 52.5, { uv: 4 });
  });
  [
    [-62, -50],
    [62, -50],
    [-62, 50],
    [62, 50]
  ].forEach(([dx, dz]) => {
    solid(0.6, 32, 0.6, M.unit, SX + dx, 0, SZ + dz, { uv: 2 });
    solid(5, 2.5, 0.6, M.lamp, SX + dx, 31, SZ + dz, { uv: 2 });
  });

  // --- the city around: panel housing, new towers, cranes -------------------------------
  const panelGeo = worldUV(new THREE.BoxGeometry(56, 15, 12), 24, 15);
  const panelMats = ["#d8cdb8", "#cfc6b4", "#e0d8c6", "#c4bba9"].map(c => new THREE.MeshStandardMaterial({ map: panelFacade(c), roughness: 0.95 }));
  const flatRoof = new THREE.MeshStandardMaterial({ color: "#6e6a64", roughness: 0.95 });
  const towerGeo = worldUV(new THREE.BoxGeometry(21, 60, 18), 21, 30);
  const towerMat = new THREE.MeshStandardMaterial({ map: towerFacade(), roughness: 0.8 });

  const clear = (x, z) =>
    (x > -75 && x < 75 && z > -45 && z < 70) || // school and street
    (x > SX - 80 && x < SX + 80 && z > SZ - 70 && z < SZ + 70) || // stadium
    (z > 30 && z < 68) || // street line
    Math.hypot(x, z) < 95;

  for (let x = -900 + GRID_X / 2; x < 900; x += GRID_X) {
    if (Math.abs(x) > 460) continue;
    for (let z = -420; z < 420; z += 12) {
      if (clear(x, z)) continue;
      plantTree(x - 6, z + range(-2, 2), range(0.9, 1.3));
      plantTree(x + 6, z + range(-2, 2), range(0.9, 1.3));
    }
  }
  const blocks = panelMats.map(() => []);
  const tallBlocks = [];
  for (let x = -900 + GRID_X; x < 900; x += GRID_X) {
    for (let z = -900 + GRID_Z; z < 900; z += GRID_Z) {
      const px = x + range(-4, 4);
      const pz = z + range(-5, 5);
      if (clear(px, pz) || rand() < 0.2) continue;
      const rot = 0;
      const far = Math.hypot(px, pz);
      const tall = rand() < 0.1 && far > 230 && far < 650;
      (tall ? tallBlocks : blocks[Math.floor(rand() * blocks.length)]).push([px, tall ? 30 : 7.5, pz, rot]);
      if (!tall && far < 560)
        for (let k = 0; k < 4; k++) plantTree(px + range(-32, 32), pz + (rand() < 0.5 ? -11 : 11), range(0.9, 1.4));
    }
  }
  function instancedBlocks(geo, mats, list) {
    if (!list.length) return;
    const m = new THREE.InstancedMesh(geo, mats, list.length);
    list.forEach(([x, y, z, r], i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, r, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    });
    m.receiveShadow = true;
    scene.add(m);
  }
  panelMats.forEach((pm, i) => instancedBlocks(panelGeo, [pm, pm, flatRoof, flatRoof, pm, pm], blocks[i]));
  instancedBlocks(towerGeo, [towerMat, towerMat, flatRoof, flatRoof, towerMat, towerMat], tallBlocks);

  // new high-rises behind the school, as on the photos, two still under construction
  const towers = [
    [-150, -190, 60],
    [-105, -215, 75],
    [-55, -200, 60],
    [60, -235, 75],
    [-235, -120, 60]
  ];
  towers.forEach(([x, z, h], i) => {
    const geo = worldUV(new THREE.BoxGeometry(21, h, 18), 21, 30);
    const m = new THREE.Mesh(geo, [towerMat, towerMat, flatRoof, flatRoof, towerMat, towerMat]);
    const built = i % 2 ? h : h - 15;
    m.position.set(x, built / 2, z);
    m.scale.y = built / h;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    if (built < h) {
      // bare concrete frame on the top floors
      for (let f = 0; f < 5; f++) solid(21, 0.35, 18, M.stone, x, built + f * 3, z, { uv: 4 });
      for (let cx = -9; cx <= 9; cx += 4.5)
        for (let cz = -7.5; cz <= 7.5; cz += 7.5) solid(0.5, 15, 0.5, M.stone, x + cx, built, z + cz, { uv: 2 });
    }
  });

  const lattice = latticeMap();
  const craneMat = new THREE.MeshStandardMaterial({ map: lattice, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6, color: "#ffffff" });
  function crane(x, z, h, jibRot) {
    const mast = new THREE.BoxGeometry(1.8, h, 1.8);
    worldUV(mast, 1.8);
    const m = new THREE.Mesh(mast, craneMat);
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
  const jibs = [crane(-128, -182, 82, 0.7), crane(40, -222, 92, -2.2)];

  // mountains around Dushanbe, softened by haze
  {
    const N = 360;
    const R = 2300;
    const pos = [];
    const idx = [];
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * Math.PI * 2;
      const n =
        Math.sin(a * 3 + 1.3) * 0.5 + Math.sin(a * 7 + 0.4) * 0.3 + Math.sin(a * 17) * 0.15 + Math.sin(a * 41) * 0.05;
      const northness = Math.max(0, -Math.cos(a)) * 0.6 + 0.4; // higher to the north
      const h = (260 + n * 220) * northness + 80;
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
    const mtn = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: "#8c8f94", roughness: 1, side: THREE.DoubleSide }));
    scene.add(mtn);
  }

  [trimPool, glassPool, litPool].forEach(p => (p.instanceMatrix.needsUpdate = true));
  trunks.instanceMatrix.needsUpdate = crowns.instanceMatrix.needsUpdate = true;
  if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;

  // --- light --------------------------------------------------------------------
  const sun = new THREE.DirectionalLight("#fff1dd", 3);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 2048 : 4096, small ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -120, right: 120, top: 110, bottom: -110, near: 10, far: 700 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  sun.target.position.set(0, 0, 10);
  scene.add(sun, sun.target);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const fallbackEnv = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = fallbackEnv;
  scene.background = new THREE.Color("#c9d3dc");
  scene.fog = new THREE.Fog("#c9d3dc", 280, 2700);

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
    day: { fog: "#cbd5de", exposure: 0.95, sun: "#fff3e2", sunI: 3.2, sunPos: [-160, 190, 140], env: 1, bg: 1, bloom: 0 },
    dusk: { fog: "#5e5866", exposure: 0.6, sun: "#ff9a5c", sunI: 1.1, sunPos: [260, 45, -120], env: 0.22, bg: 0.8, bloom: 0.4 }
  };
  let mode = "day";

  async function applyTimeOfDay() {
    mode = document.documentElement.getAttribute("data-theme") === "light" ? "day" : "dusk";
    const t = TIME[mode];
    renderer.toneMappingExposure = t.exposure;
    scene.fog.color.set(t.fog);
    sun.color.set(t.sun);
    sun.intensity = t.sunI;
    sun.position.set(...t.sunPos);
    scene.environmentIntensity = t.env;
    scene.backgroundIntensity = t.bg;
    nightMats.forEach(([m, k]) => (m.emissiveIntensity = mode === "dusk" ? k : 0));
    bloom.strength = t.bloom;
    bloom.enabled = t.bloom > 0;
    stage.dataset.time = mode;
    const sky = await loadSky(mode);
    if (sky && mode === (document.documentElement.getAttribute("data-theme") === "light" ? "day" : "dusk")) {
      scene.background = sky;
      scene.environment = sky;
    } else if (!sky) {
      scene.background = new THREE.Color(t.fog);
    }
  }

  // --- post-processing -----------------------------------------------------------
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(pr);
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null;
  if (!small) {
    gtao = new GTAOPass(scene, camera, 1, 1);
    gtao.blendIntensity = 0.85;
    gtao.updateGtaoMaterial({ radius: 3, distanceExponent: 1.5, thickness: 2, scale: 1.2, samples: 12 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    composer.addPass(gtao);
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0, 0.4, 0.92);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  // --- camera: drone flight ------------------------------------------------------------
  const controls = new OrbitControls(camera, canvas);
  controls.target.copy(target);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.enableZoom = false;
  controls.enablePan = false;
  controls.minPolarAngle = 0.55;
  controls.maxPolarAngle = 1.38;
  controls.rotateSpeed = 0.5;
  canvas.style.touchAction = "pan-y";

  const sph = new THREE.Spherical(340, 0.72, -0.9); // far and high: the fly-in starts here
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
  const tmp = new THREE.Vector3();
  function droneStep(t, dt) {
    if (!flying && !calm && t - lastTouch > 4 && !dragging) {
      // resume the flight from wherever the visitor left the camera
      sph.setFromVector3(tmp.copy(camera.position).sub(target));
      flying = true;
    }
    if (!flying) {
      controls.update();
      return;
    }
    const radius = 128 + Math.sin(t * 0.06) * 18;
    const phi = 1.06 + Math.sin(t * 0.045 + 1) * 0.1;
    const k = 1 - Math.exp(-dt * (t < 9 ? 0.55 : 0.35));
    sph.radius += (radius - sph.radius) * k;
    sph.phi += (phi - sph.phi) * k;
    if (!calm) sph.theta += dt * 0.07;
    camera.position.setFromSpherical(sph).add(target);
    // a drone never hangs perfectly still
    camera.position.y += Math.sin(t * 1.1) * 0.25 + Math.sin(t * 2.3) * 0.08;
    camera.lookAt(target.x + Math.sin(t * 0.7) * 0.4, target.y, target.z);
    controls.target.copy(target);
  }
  if (calm) {
    sph.set(128, 1.06, -0.5);
  }
  camera.position.setFromSpherical(sph).add(target);
  camera.lookAt(target);

  // --- HUD ------------------------------------------------------------------------------
  const hudTime = document.getElementById("hudTime");
  const hudAlt = document.getElementById("hudAlt");
  const hudDist = document.getElementById("hudDist");
  let hudAt = 0;
  function hud(t) {
    if (t - hudAt < 0.1) return;
    hudAt = t;
    const s = Math.floor(t);
    const f = Math.floor((t % 1) * 25);
    const pad = n => String(n).padStart(2, "0");
    if (hudTime) hudTime.textContent = `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}:${pad(f)}`;
    if (hudAlt) hudAlt.textContent = `${Math.round(camera.position.y)} m`;
    if (hudDist) hudDist.textContent = `${Math.round(Math.hypot(camera.position.x, camera.position.z))} m`;
  }

  // --- size -------------------------------------------------------------------------------
  function resize() {
    const { width, height } = stage.getBoundingClientRect();
    if (!width || !height) return;
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    camera.aspect = width / height;
    camera.fov = width / height < 1.05 ? 52 : 38;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);

  new MutationObserver(applyTimeOfDay).observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-theme"]
  });

  // --- loop -------------------------------------------------------------------------------
  let visible = true;
  new IntersectionObserver(entries => (visible = entries[0].isIntersecting)).observe(stage);

  renderer.setAnimationLoop(() => {
    const dt = Math.min(clock.getDelta(), 0.05);
    if (!visible || document.hidden) return;
    const t = clock.elapsedTime;

    droneStep(t, dt);

    // flag
    const p = flagGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = flagBase[i * 3];
      const y = flagBase[i * 3 + 1];
      p.setZ(i, Math.sin(x * 1.7 - t * 3.4 + y * 0.5) * 0.3 * ((x + 2.1) / 4.2));
    }
    p.needsUpdate = true;

    // traffic
    cars.forEach(c => {
      c.g.position.x += c.dir * c.speed * dt;
      if (c.g.position.x > 520) c.g.position.x = -520;
      if (c.g.position.x < -520) c.g.position.x = 520;
    });
    jibs.forEach((j, i) => (j.rotation.y += dt * (i ? -0.025 : 0.018)));

    hud(t);
    composer.render(dt);
  });

  resize();
  applyTimeOfDay().then(() => stage.classList.add("is-ready"));
  // show the scene even if the sky is slow to arrive
  setTimeout(() => stage.classList.add("is-ready"), 2500);
}
