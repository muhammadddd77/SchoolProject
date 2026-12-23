// The district around the school: houses, streets, pavements, parks, the stadium, lamps.
// Footprints, storeys and streets are real (data/district.json, © OpenStreetMap contributors, ODbL);
// the look of the houses follows what stands in this part of Dushanbe: cream and peach blocks with
// loggias, a stone-clad tower, low houses under metal roofs.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { dice, sheet, tex, plain, bricks, lawn, ribs, mottle } from "./tex3d.js";
import { STYLE, wallMaterial, wallBuilder } from "./houses3d.js";
import { glowPoints, town, underLamps } from "./lights3d.js";

// Real outline of the gymnasium (OSM way 1060992041), metres from 38.580069 N 68.793269 E
const SCHOOL = [
  [14.3, -27], [-24.3, -27.6], [-24.1, -31], [-32.6, -31], [-32.7, -16.1], [-14.7, -16], [-14.7, -10.5],
  [-33.2, -10.9], [-33.6, 19.5], [-14.8, 20], [-15.1, 25.6], [-34, 25.3], [-34.3, 38.5], [-26.9, 38.8],
  [-26.8, 35.4], [13.7, 36.4], [13.6, 26.1], [3.6, 25.6], [3.9, 11.5], [6.1, 11.5], [6.1, 8.7], [8.3, 8.7],
  [8.4, 0.8], [6.4, 0.7], [6.5, -1.9], [3.8, -2], [4, -15.9], [13.9, -15.5]
];
const YARD = [-56, 31.4, -39, 47.2]; // the ground of the school: x from, to, z from, to

// --- polygons, points are [x, z]
const signed = p => p.reduce((a, q, i) => a + q[0] * p[(i + 1) % p.length][1] - p[(i + 1) % p.length][0] * q[1], 0) / 2;
const ccw = p => (signed(p) < 0 ? p.slice().reverse() : p);
const centre = p => [p.reduce((a, q) => a + q[0], 0) / p.length, p.reduce((a, q) => a + q[1], 0) / p.length];
const bbox = p => p.reduce((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [1e9, 1e9, -1e9, -1e9]);
const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export function inside(x, z, p) {
  let on = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i];
    const [xj, zj] = p[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) on = !on;
  }
  return on;
}
// drops corners that do not turn the wall
function simple(p) {
  const out = p.filter((q, i) => {
    const a = p[(i + p.length - 1) % p.length];
    const b = p[(i + 1) % p.length];
    const area = Math.abs((b[0] - a[0]) * (q[1] - a[1]) - (q[0] - a[0]) * (b[1] - a[1]));
    return length(a, q) > 0.2 && area / Math.max(0.1, length(a, b)) > 0.35;
  });
  return out.length >= 3 ? out : p;
}
// moves every wall outwards by d
function grow(p, d) {
  return p.map((q, i) => {
    const a = p[(i + p.length - 1) % p.length];
    const b = p[(i + 1) % p.length];
    const n = (u, v) => {
      const l = length(u, v) || 1;
      return [(v[1] - u[1]) / l, -(v[0] - u[0]) / l];
    };
    const [n1, n2] = [n(a, q), n(q, b)];
    const k = d / Math.max(0.35, 1 + n1[0] * n2[0] + n1[1] * n2[1]);
    return [q[0] + (n1[0] + n2[0]) * k, q[1] + (n1[1] + n2[1]) * k];
  });
}

const rgb = c => new THREE.Color(c).toArray();
const PAINT = Object.fromEntries(
  Object.entries({
    peach: "#d9b596", cream: "#e6d7b8", sand: "#d2bc97", rose: "#d8b09c", milk: "#ebe5d8", grey: "#c4c1b9", ochre: "#cdb185",
    mint: "#c6cfbb", brick: "#a4664c", clay: "#b39479", white: "#efece4", brown: "#7c695b", stone: "#dacbb0", dark: "#5f5046"
  }).map(([k, v]) => [k, rgb(v)])
);
const TIN = ["#8c3a2c", "#7d3a30", "#9b4a34", "#4f6b56", "#5b7387", "#a9adad", "#8f8a80", "#6f4a3a", "#96573f"].map(rgb);

// The houses that are seen behind and beside the school, by their middle [x, z]
const NEAR = [
  { at: [-90, 1], paint: "peach", trim: "white", style: "panel", stacks: 30 },
  { at: [-116, -43], paint: "cream", trim: "white", style: "panel", stacks: 41 },
  { at: [-125, 15], paint: "sand", trim: "milk", style: "panel", stacks: 30 },
  { at: [-78, 57], paint: "cream", trim: "clay", style: "modern", stacks: 30 },
  { at: [-6, -90], paint: "stone", trim: "brown", style: "modern", stacks: 31, shops: true },
  { at: [8, 92], paint: "peach", trim: "white", style: "panel", stacks: 41, shops: true },
  { at: [-34, 103], paint: "grey", trim: "white", style: "office" },
  { at: [-75, 87], paint: "milk", trim: "peach", style: "modern", stacks: 30 },
  { at: [-119, 87], paint: "sand", trim: "brown", style: "modern", stacks: 30 },
  { at: [64, -66], paint: "white", trim: "stone", style: "public", shops: true },
  { at: [-175, 35], paint: "cream", trim: "white", style: "panel", stacks: 30 },
  { at: [-175, -59], paint: "peach", trim: "milk", style: "panel", stacks: 41 }
];

const MAJOR = new Set(["secondary", "primary", "trunk", "tertiary"]);
const FOOT = new Set(["footway", "path", "cycleway", "steps", "pedestrian"]);

export function buildCity(data, { small, plants, white = [] }) {
  const { rand, range, pick } = dice(1789);
  const group = new THREE.Group();
  const add = (geo, mat, { cast = false, order = 0 } = {}) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    m.renderOrder = order;
    group.add(m);
    return m;
  };
  const o3 = new THREE.Object3D();
  const instances = (geo, mat, list, { cast = true } = {}) => {
    const m = new THREE.InstancedMesh(geo, mat, Math.max(1, list.length));
    m.count = list.length;
    list.forEach(([x, y, z, sx = 1, sy = 1, sz = 1, turn = 0, c], i) => {
      o3.position.set(x, y, z);
      o3.rotation.set(0, turn, 0);
      o3.scale.set(sx, sy, sz);
      o3.updateMatrix();
      m.setMatrixAt(i, o3.matrix);
      if (c) m.setColorAt(i, c);
    });
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };

  // --- what stands where: a grid of footprints and streets
  const buildings = (data.buildings || []).map(b => ({ ...b, p: simple(ccw(b.p)) }));
  const roads = data.roads || [];
  const areas = data.areas || [];
  const CELL = 25;
  const grid = new Map();
  const note = (box, what) => {
    for (let x = Math.floor(box[0] / CELL); x <= Math.floor(box[2] / CELL); x++)
      for (let z = Math.floor(box[1] / CELL); z <= Math.floor(box[3] / CELL); z++) {
        const k = `${x},${z}`;
        if (!grid.has(k)) grid.set(k, []);
        grid.get(k).push(what);
      }
  };
  const near = (x, z) => grid.get(`${Math.floor(x / CELL)},${Math.floor(z / CELL)}`) || [];
  buildings.forEach(b => {
    b.bb = bbox(b.p);
    b.c = centre(b.p);
    b.d = Math.hypot(...b.c);
    b.area = Math.abs(signed(b.p));
    note([b.bb[0] - 3, b.bb[1] - 3, b.bb[2] + 3, b.bb[3] + 3], { house: b });
  });
  roads.forEach(r => {
    r.major = MAJOR.has(r.k);
    r.foot = FOOT.has(r.k);
    for (let i = 1; i < r.p.length; i++) {
      const [a, b] = [r.p[i - 1], r.p[i]];
      const w = r.w / 2 + 3;
      note([Math.min(a[0], b[0]) - w, Math.min(a[1], b[1]) - w, Math.max(a[0], b[0]) + w, Math.max(a[1], b[1]) + w], { road: r, a, b });
    }
  });
  areas.forEach(a => (a.bb = bbox(a.p)));
  const inHouse = (x, z, m = 0) => near(x, z).some(({ house: h }) => h && x > h.bb[0] - m && x < h.bb[2] + m && z > h.bb[1] - m && z < h.bb[3] + m && (m === 0 ? inside(x, z, h.p) : inside(x, z, (h.wide ??= grow(h.p, 1.6)))));
  function onRoad(x, z, m = 0, except = null) {
    return near(x, z).some(({ road: r, a, b }) => {
      if (!r || r.foot || r === except) return false;
      const [dx, dz] = [b[0] - a[0], b[1] - a[1]];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)));
      return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < r.w / 2 + m;
    });
  }
  const inYard = (x, z, m = 0) => x > YARD[0] - m && x < YARD[1] + m && z > YARD[2] - m && z < YARD[3] + m;

  // --- houses --------------------------------------------------------------------------
  const walls = wallBuilder();
  const flatRoof = { pos: [], nor: [], uv: [], idx: [] };
  const tin = { pos: [], nor: [], uv: [], col: [], idx: [] };
  const coolers = [];
  const dishes = [];
  const roofBits = [];
  const REACH = small ? 135 : 190; // up to here balconies are real

  function roofFlat(p, y) {
    const g = new THREE.ShapeGeometry(new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z))));
    const at = flatRoof.pos.length / 3;
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      flatRoof.pos.push(q.getX(i), y, -q.getY(i));
      flatRoof.nor.push(0, 1, 0);
      flatRoof.uv.push(q.getX(i) / 9, q.getY(i) / 9);
    }
    g.index.array.forEach(v => flatRoof.idx.push(at + v));
  }
  function sheetOf(points, colour) {
    // points: the eave first (a, b), then the ridge
    const [a, b] = points;
    const e1 = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
    const n = new THREE.Vector3().crossVectors(e1, new THREE.Vector3(...points[points.length - 1]).sub(new THREE.Vector3(...a))).normalize();
    if (n.y < 0) n.negate();
    const u = e1.clone().normalize();
    const v = new THREE.Vector3().crossVectors(n, u);
    const at = tin.pos.length / 3;
    points.forEach(q => {
      const w = new THREE.Vector3(...q).sub(new THREE.Vector3(...a));
      tin.pos.push(...q);
      tin.nor.push(n.x, n.y, n.z);
      tin.uv.push(w.dot(u) / 1.6, w.dot(v) / 1.6);
      tin.col.push(...colour);
    });
    for (let i = 2; i < points.length; i++) tin.idx.push(at, at + i - 1, at + i);
  }
  /** A roof with four slopes over a house with four corners. */
  function roofHip(p, y, colour, slope = 0.42) {
    let q = grow(p, 0.5);
    if (length(q[0], q[1]) < length(q[1], q[2])) q = [q[1], q[2], q[3], q[0]];
    const w = (length(q[1], q[2]) + length(q[3], q[0])) / 2;
    const L = (length(q[0], q[1]) + length(q[2], q[3])) / 2;
    const h = y + (w / 2) * slope;
    const mid = (a, b, t = 0.5) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const [m0, m1] = [mid(q[3], q[0]), mid(q[1], q[2])];
    const k = Math.min(0.49, (w / 2 / L) * 0.95);
    const [r0, r1] = [mid(m0, m1, k), mid(m1, m0, k)];
    const at = (s, yy) => [s[0], yy, s[1]];
    const e = y - 0.12;
    sheetOf([at(q[0], e), at(q[1], e), at(r1, h), at(r0, h)], colour);
    sheetOf([at(q[2], e), at(q[3], e), at(r0, h), at(r1, h)], colour);
    sheetOf([at(q[3], e), at(q[0], e), at(r0, h)], colour);
    sheetOf([at(q[1], e), at(q[2], e), at(r1, h)], colour);
    for (let i = 0; i < 4; i++) walls.wall(q[i], q[(i + 1) % 4], e - 0.16, e + 0.02, { look: [STYLE.plain, 1, 1, 0], paint: colour.map(c => c * 0.7), trim: colour });
    walls.flat(q.map(c => c).reverse(), e - 0.16, PAINT.milk.map(c => c * 0.6), -1);
    return h;
  }

  function house(b) {
    const own = NEAR.find(n => length(n.at, b.c) < 5);
    const { p, area, d, l } = b;
    const seed = Math.floor(rand() * 97) + 1;
    let style = own?.style;
    if (!style) style = b.k === "office" ? "office" : l >= 12 ? "modern" : b.k === "gov" || (l >= 3 && l <= 4 && b.k !== "apt") ? "public" : l >= 4 || (b.k === "apt" && l > 2) ? "panel" : "low";
    const paint = PAINT[own?.paint ?? pick({ panel: ["peach", "cream", "sand", "rose", "milk", "ochre", "grey"], modern: ["cream", "milk", "stone", "sand", "peach"], public: ["milk", "cream", "rose", "sand", "mint", "brick"], office: ["grey", "white"], low: ["cream", "milk", "sand", "clay", "white", "mint", "rose", "brick"] }[style])];
    const trim = PAINT[own?.trim ?? pick(style === "modern" ? ["clay", "brown", "white", "peach"] : ["white", "milk", "white", "cream"])];
    const bay = { panel: 3.3, modern: 3.5, public: 3.1, office: 3, low: 3.4 }[style];
    const tall = l >= 5;
    const shops = own ? !!own.shops : tall && rand() < 0.22;
    const ground = shops ? 3.9 : tall ? 1.15 : style === "public" ? 0.9 : 0.55;
    const storey = l <= 2 ? 3.1 : style === "office" ? 3.5 : 3.05;
    const H = Math.max(b.h, ground + storey * (shops ? l - 1 : l) + 0.25);
    b.top = H;
    const real = d < REACH && tall && style !== "office"; // balconies as boxes
    const stacks = own?.stacks ?? (style === "panel" ? pick([30, 31, 41, 42]) : style === "modern" ? pick([30, 31, 20]) : 0);
    const pitched = p.length === 4 && (style === "low" || (l <= 4 && rand() < 0.6));
    const lift = pitched ? 0 : style === "low" ? 0.35 : 0.85; // parapet
    const pattern = shops ? -1 : 0;
    p.forEach((a, i) => {
      const c = p[(i + 1) % p.length];
      const len = length(a, c);
      const blank = len < (style === "low" ? 2.4 : 3) || (style === "panel" && len < 14 && p.length <= 8); // end walls of panel blocks have no windows
      const kind = blank ? "panel" : style;
      walls.wall(a, c, 0, H + lift, {
        size: [len, blank ? ground + 0.01 : H, storey, blank ? ground : ground],
        look: [blank && len < 3 ? STYLE.plain : STYLE[kind], bay, seed + i * 3, real || blank ? pattern : stacks],
        paint, trim
      });
      // a light cap on the parapet
      if (lift && d < 330) {
        const dir = [(c[0] - a[0]) / len, (c[1] - a[1]) / len];
        const [mx, mz] = [(a[0] + c[0]) / 2, (a[1] + c[1]) / 2];
        const crown = style === "modern" || style === "public";
        walls.box(mx, mz, H + lift - 0.02, len + 0.5, 0.14, 0.5, dir, { look: [STYLE.plain, 1, seed, 0], paint: PAINT.milk, under: true });
        if (crown) walls.box(mx, mz, H - 0.35, len + 0.7, 0.35, 0.72, dir, { look: [STYLE.plain, 1, seed, 0], paint: trim.map((v, k) => (v + PAINT.milk[k]) / 2), under: true });
        // balconies
        if (real && !blank) {
          const n = Math.max(1, Math.floor(len / bay + 0.35));
          const bw = len / n;
          const floors = Math.floor((H - ground) / storey + 0.02);
          const [period, first] = [Math.floor(stacks / 10), stacks % 10];
          const out = [dir[1], -dir[0]];
          for (let k = 0; k < n; k++) {
            const u = (k + 0.5) * bw;
            const balcony = period && (k + first) % period === 0 && n > 1 && bw > 2.4;
            for (let f = 0; f < floors; f++) {
              const y = ground + f * storey;
              const mid = [a[0] + dir[0] * u, a[1] + dir[1] * u];
              if (balcony && (f > 0 || shops)) {
                const glazed = rand() < (style === "modern" ? 0.86 : 0.55);
                const deep = 1.15;
                const w = bw * (style === "modern" ? 0.9 : 0.84);
                const at = [mid[0] + (out[0] * deep) / 2, mid[1] + (out[1] * deep) / 2];
                walls.box(...at, y - 0.14, w, glazed ? storey - 0.06 : 1.16, deep, dir, {
                  look: [glazed ? STYLE.balcony : STYLE.plain, bw, seed + k * 13 + f * 7, 1],
                  paint, trim: glazed ? trim : trim, top: glazed ? PAINT.milk : [0.2, 0.18, 0.16], under: true
                });
                if (!glazed) walls.box(...at, y + 1.0, w + 0.04, 0.05, deep + 0.06, dir, { look: [STYLE.plain, 1, 1, 0], paint: PAINT.white, top: [0.12, 0.11, 0.1] });
              } else if (rand() < 0.13) {
                const s = rand() < 0.5 ? -1 : 1;
                coolers.push([mid, dir, out, u + s * bw * 0.42 - u, y + 0.62]);
              }
              if (balcony && f > 1 && rand() < 0.07) dishes.push([mid[0] + out[0] * 1.35 + dir[0] * bw * 0.3, y + 1.35, mid[1] + out[1] * 1.35 + dir[1] * bw * 0.3, Math.atan2(out[0], out[1])]);
            }
          }
        }
      }
    });
    if (pitched) b.top = roofHip(p, H, style === "low" ? pick(TIN) : pick(TIN.slice(3)));
    else roofFlat(p, H);
    if (tall && d < 420) {
      // heads of the staircases, ventilation, aerials
      const long = p.map((q, i) => [q, p[(i + 1) % p.length]]).sort((s, t) => length(...t) - length(...s))[0];
      const L = length(...long);
      const dir = [(long[1][0] - long[0][0]) / L, (long[1][1] - long[0][1]) / L];
      const n = Math.max(1, Math.round(L / 22));
      for (let i = 0; i < n; i++) {
        const t = ((i + 0.5) / n - 0.5) * L;
        const [x, z] = [b.c[0] + dir[0] * t, b.c[1] + dir[1] * t];
        if (!inside(x, z, p)) continue;
        walls.box(x, z, H, 5.2, style === "modern" ? 3.4 : 2.7, 3.6, dir, { look: [STYLE.plain, 1, seed, 0], paint, top: [0.3, 0.29, 0.27] });
        roofBits.push([x + dir[0] * 6 + 1, H, z + dir[1] * 6, 0.9, 1.3, 0.9], [x - dir[0] * 5.5, H, z - dir[1] * 5.5 + 1, 0.7, 1.7, 1.5]);
        if (rand() < 0.5) roofBits.push([x, H, z, 0.07, 7, 0.07]);
      }
      b.top += 2;
    }
  }
  buildings.forEach(house);

  // the city goes on to the haze
  {
    const far = small ? 1300 : 1700;
    for (let x = -far; x <= far; x += 82) {
      for (let z = -far; z <= far; z += 52) {
        const [cx, cz] = [x + range(-8, 8), z + range(-7, 7)];
        const d = Math.hypot(cx, cz);
        if (d < 640 || d > far + 60 || rand() < 0.2) continue;
        const turn = rand() < 0.3;
        const [w, t] = turn ? [13, range(36, 56)] : [range(36, 62), 13];
        const l = rand() < 0.14 ? 12 + Math.floor(rand() * 5) : rand() < 0.35 ? 9 : 4 + Math.floor(rand() * 2);
        const q = [[cx - w / 2, cz - t / 2], [cx + w / 2, cz - t / 2], [cx + w / 2, cz + t / 2], [cx - w / 2, cz + t / 2]];
        const paint = PAINT[pick(["cream", "peach", "milk", "sand", "grey", "rose"])];
        const h = 1.2 + l * 3.05;
        const style = l >= 12 ? STYLE.modern : STYLE.panel;
        const seed = Math.floor(rand() * 97);
        const box = ccw(q);
        box.forEach((a, i) => walls.wall(a, box[(i + 1) % 4], 0, h + 0.8, { size: [length(a, box[(i + 1) % 4]), h, 3.05, 1.15], look: [style, 3.4, seed + i, 30], paint, trim: PAINT.white }));
        roofFlat(box, h);
      }
    }
  }

  const wallMat = wallMaterial();
  const geometry = B => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(B.pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(B.nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(B.uv, 2));
    if (B.col) g.setAttribute("color", new THREE.Float32BufferAttribute(B.col, 3));
    g.setIndex(B.idx);
    return g;
  };
  const lit = (options, more, key) => underLamps(new THREE.MeshStandardMaterial(options), more, key);
  add(geometry(flatRoof), lit({ map: plain({ base: "#a39c91", tone: 0.55, grain: 16, cells: 6, specks: 2500, rand }), roughness: 0.95 }), { cast: true });
  {
    const m = ribs({ count: 8, base: "#e4e2de", rand });
    add(geometry(tin), lit({ ...m, vertexColors: true, roughness: 0.55, metalness: 0.15, side: THREE.DoubleSide }), { cast: true });
  }
  // air conditioners and dishes
  {
    const unit = wallBuilder();
    coolers.forEach(([mid, dir, out, shift, y], i) => {
      unit.box(mid[0] + dir[0] * shift + out[0] * 0.2, mid[1] + dir[1] * shift + out[1] * 0.2, y, 0.8, 0.54, 0.3, dir, { look: [STYLE.cooler, 1, i, 0], paint: [0.72, 0.72, 0.69], under: true });
    });
    if (coolers.length) group.add(unit.mesh(wallMat));
    const dish = new THREE.SphereGeometry(0.5, 14, 5, 0, Math.PI * 2, 0, 0.75).rotateX(Math.PI / 2).translate(0, 0, -0.35);
    const m = new THREE.InstancedMesh(dish, lit({ color: "#c9cac8", roughness: 0.5, side: THREE.DoubleSide }), Math.max(1, dishes.length));
    m.count = dishes.length;
    dishes.forEach(([x, y, z], i) => {
      o3.position.set(x, y, z);
      o3.rotation.set(-0.6, 0.55, 0, "YXZ"); // all look at the same satellite in the south
      o3.scale.setScalar(0.9);
      o3.updateMatrix();
      m.setMatrixAt(i, o3.matrix);
    });
    m.castShadow = true;
    group.add(m);
    instances(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), lit({ color: "#b3ada2", roughness: 0.9 }), roofBits);
  }

  // --- ground ---------------------------------------------------------------------------
  // everything lies at the same height; the order of the layers is kept by a small depth offset
  const layer = (options, n, more, key) => lit({ ...options, polygonOffset: true, polygonOffsetFactor: -n, polygonOffsetUnits: -n * 4 }, more, key);
  const grass = lawn({ rand });
  const earth = plain({ size: 1024, base: "#948a7b", tone: 0.4, grain: 22, cells: 5, specks: 9000, rand });
  const soft = (() => {
    const t = new THREE.DataTexture(Uint8Array.from(mottle(256, 4, 5, rand), v => v * 255), 256, 256, THREE.RedFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.needsUpdate = true;
    return t;
  })();
  // soft patches so that no picture is seen to repeat
  const patches = (amount, green = 0) => s => {
    Object.assign(s.uniforms, { uSoft: { value: soft }, uGrass: { value: grass } });
    s.fragmentShader = s.fragmentShader.replace("varying vec3 vTown;", "varying vec3 vTown;\nuniform sampler2D uSoft;\nuniform sampler2D uGrass;").replace(
      "#include <map_fragment>",
      `#include <map_fragment>
      float tone = texture2D( uSoft, vTown.xz * 0.0113 ).r * 0.55 + texture2D( uSoft, vTown.zx * 0.047 + 0.3 ).r * 0.45;
      ${green ? "diffuseColor.rgb = mix( diffuseColor.rgb, texture2D( uGrass, vTown.xz * 0.29 ).rgb * vec3( 1.02, 0.96, 0.8 ), smoothstep( 0.5, 0.56, tone ) * 0.92 );" : ""}
      diffuseColor.rgb *= 1.0 + ( texture2D( uSoft, vTown.xz * 0.021 + 0.6 ).r - 0.5 ) * ${amount.toFixed(2)};`
    );
  };
  const paving = bricks({ size: 1024, cols: 8, rows: 16, joint: 2.4, base: "#7d766c", bump: 1, rough: [0.75, 0.92], grain: 16, rand, tone: { field: mottle(256, 4, 4, rand), amount: 0.25 }, colour: (a, b, c) => `hsl(${20 + a * 16} ${7 + b * 7}% ${52 + c * 9}%)` });
  const G = {
    earth: lit({ map: earth, roughness: 1 }, patches(0.5, 1), "earth"),
    side: layer({ map: paving.map, normalMap: paving.normalMap, roughness: 0.9 }, 1, patches(0.3), "side"),
    grass: layer({ map: grass, color: "#d6dcc0", roughness: 1 }, 1, patches(0.5), "grass"),
    minor: layer({ map: plain({ base: "#605f5e", tone: 0.3, grain: 24, specks: 5000, rand }), roughness: 0.95 }, 2, patches(0.36), "minor"),
    road: layer({ map: plain({ base: "#474849", tone: 0.26, grain: 26, specks: 7000, rand }), roughness: 0.88 }, 3, patches(0.3), "road"),
    line: layer({ color: "#dcdad2", roughness: 0.7 }, 5, undefined, "line"),
    dash: layer({ color: "#dcdad2", roughness: 0.7, alphaTest: 0.5, alphaMap: tex(sheet(64, 4, g => { g.fillStyle = "#000"; g.fillRect(0, 0, 64, 4); g.fillStyle = "#fff"; g.fillRect(0, 0, 24, 4); }), { srgb: false }) }, 5, undefined, "dash"),
    track: layer({ map: plain({ base: "#a3523d", tone: 0.18, grain: 14, rand }), roughness: 0.95 }, 2, undefined, "track")
  };
  {
    const g = new THREE.CircleGeometry(4200, 48).rotateX(-Math.PI / 2);
    const [p, t] = [g.attributes.position, g.attributes.uv];
    for (let i = 0; i < p.count; i++) t.setXY(i, p.getX(i) / 7, p.getZ(i) / 7);
    add(g, G.earth).position.y = -0.03;
  }

  const strips = new Map();
  const strip = m => strips.get(m) ?? strips.set(m, { pos: [], nor: [], uv: [], idx: [] }).get(m);
  // the line of points moved sideways by off
  function beside(pts, off) {
    return pts.map((q, i) => {
      const a = pts[Math.max(0, i - 1)];
      const b = pts[Math.min(pts.length - 1, i + 1)];
      const l = length(a, b) || 1;
      let [px, pz] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l];
      if (i > 0 && i < pts.length - 1) {
        const m = length(a, q) || 1;
        const k = Math.min(1.8, 1 / Math.max(0.55, (-(q[1] - a[1]) / m) * px + ((q[0] - a[0]) / m) * pz));
        px *= k;
        pz *= k;
      }
      return [q[0] + px * off, q[1] + pz * off];
    });
  }
  function ribbon(pts, from, to, y, m, size = 4, dash = 0) {
    if (pts.length < 2) return;
    const B = strip(m);
    const [l, r] = [beside(pts, to), beside(pts, from)];
    let run = 0;
    const at = B.pos.length / 3;
    pts.forEach((q, i) => {
      if (i) run += length(pts[i - 1], q);
      B.pos.push(l[i][0], y, l[i][1], r[i][0], y, r[i][1]);
      B.nor.push(0, 1, 0, 0, 1, 0);
      if (dash) B.uv.push(run / dash, 0, run / dash, 1);
      else B.uv.push(l[i][0] / size, l[i][1] / size, r[i][0] / size, r[i][1] / size);
      if (i) B.idx.push(at + i * 2 - 2, at + i * 2, at + i * 2 - 1, at + i * 2 - 1, at + i * 2, at + i * 2 + 1);
    });
  }
  function ground(poly, m, size = 4, uvOf) {
    const g = new THREE.ShapeGeometry(new THREE.Shape(ccw(poly).map(([x, z]) => new THREE.Vector2(x, -z))));
    const B = strip(m);
    const at = B.pos.length / 3;
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const [x, z] = [q.getX(i), -q.getY(i)];
      B.pos.push(x, 0, z);
      B.nor.push(0, 1, 0);
      B.uv.push(...(uvOf ? uvOf(x, z) : [x / size, z / size]));
    }
    g.index.array.forEach(v => B.idx.push(at + v));
  }

  const kerb = { grey: [], yellow: [], black: [] };
  const lamps = [];
  roads.forEach(r => {
    if (r.foot) return ribbon(r.p, -r.w / 2, r.w / 2, 0, G.side);
    if (r.major) {
      ribbon(r.p, -r.w / 2 - 3.6, r.w / 2 + 3.6, 0, G.side);
      ribbon(r.p, -r.w / 2, r.w / 2, 0, G.road);
      if (!r.o) {
        // two lines in the middle, dashes between the lanes
        [-0.16, 0.16].forEach(s => ribbon(r.p, s - 0.06, s + 0.06, 0, G.line));
        if (r.w > 12) [-r.w / 4, r.w / 4].forEach(s => ribbon(r.p, s - 0.06, s + 0.06, 0, G.dash, 4, 8));
      }
    } else ribbon(r.p, -r.w / 2, r.w / 2, 0, G.minor);
    // kerb stones, cut where another street joins
    if (r.k === "service" && r.p.every(q => Math.hypot(...q) > 220)) return;
    [-1, 1].forEach(s => {
      const line = beside(r.p, s * (r.w / 2 + 0.1));
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        const len = length(a, b);
        const n = Math.round(len);
        const turn = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
        for (let k = 0; k < n; k++) {
          const t = (k + 0.5) / n;
          const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
          if (Math.hypot(x, z) > (small ? 170 : 260) || onRoad(x, z, 0.4, r) || inYard(x, z)) continue;
          const school = r.major && Math.abs(z - 4) < 78 && Math.abs(x - 41.7) < 9;
          kerb[school ? (Math.floor((z + 500) / 2) % 2 ? "yellow" : "black") : "grey"].push([x, 0, z, len / n + 0.004, 1, 1, turn]);
        }
      }
    });
  });
  // a crossing opposite the gates
  for (let i = 0; i < 9; i++) ribbon([[41.75 - 5.9 + i * 1.45, 2.4], [41.75 - 5.9 + i * 1.45, 7]], -0.29, 0.29, 0, G.line);
  // pavement between the fence of the school and the street
  ground([[31.1, -44], [35.6, -44], [35.4, 50], [31.1, 50]], G.side);

  areas.forEach(a => {
    if (a.k === "campus" && a.bb[0] < 0 && a.bb[2] > -20 && Math.abs(a.bb[1]) < 90) return; // the school has its own ground
    if (a.k === "pitch") {
      const long = a.p.map((q, i) => [q, a.p[(i + 1) % a.p.length]]).sort((s, t) => length(...t) - length(...s))[0];
      const ang = Math.atan2(long[1][1] - long[0][1], long[1][0] - long[0][0]);
      const [ca, sa] = [Math.cos(ang), Math.sin(ang)];
      const b = bbox(a.p.map(([x, z]) => [x * ca + z * sa, -x * sa + z * ca]));
      const big = (b[2] - b[0]) * (b[3] - b[1]) > 3000;
      if (!big) return ground(a.p, G.grass, 3.2);
      a.obb = { ca, sa, b, ang };
      G.pitch ??= layer({ map: pitchPicture(rand), roughness: 1 }, 3, undefined, "pitch");
      return ground(a.p, G.pitch, 1, (x, z) => [(x * ca + z * sa - b[0]) / (b[2] - b[0]), (-x * sa + z * ca - b[1]) / (b[3] - b[1])]);
    }
    ground(a.p, { grass: G.grass, parking: G.minor, track: G.track, sport: G.side }[a.k] ?? G.side, a.k === "grass" ? 3.2 : 4);
  });
  strips.forEach((B, m) => add(geometry(B), m));

  // kerb stones
  {
    const stone = new THREE.BoxGeometry(1, 0.17, 0.2).translate(0, 0.065, 0);
    instances(stone, lit({ color: "#a9a49b", roughness: 0.9 }), kerb.grey, { cast: false });
    instances(stone, lit({ color: "#d3a51e", roughness: 0.75 }), kerb.yellow, { cast: false });
    instances(stone, lit({ color: "#26262a", roughness: 0.75 }), kerb.black, { cast: false });
  }

  // --- stadium: stands, roofs over them, floodlights --------------------------------------
  const spartak = areas.find(a => a.n && /спартак/i.test(a.n));
  areas.filter(a => a.obb).forEach(a => {
    const c = centre(a.p);
    if (!spartak || !inside(...c, spartak.p)) return;
    const { b, ca, sa } = a.obb;
    const [L, D] = [b[2] - b[0], b[3] - b[1]];
    const [cu, cv] = [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2];
    const world = (u, v) => [u * ca - v * sa, u * sa + v * ca];
    const dir = [ca, sa];
    [-1, 1].forEach(s => {
      for (let t = 0; t < 7; t++) {
        const [x, z] = world(cu, cv + s * (D / 2 + 9 + t * 1.1));
        walls.box(x, z, 0, L * 0.86, 0.55 * (t + 1), 1.1, dir, { look: [STYLE.plain, 1, t, 0], paint: [0.5, 0.49, 0.46], top: t % 2 ? [0.1, 0.22, 0.42] : [0.55, 0.55, 0.53] });
      }
      const [x, z] = world(cu, cv + s * (D / 2 + 13.4));
      walls.box(x, z, 8.2, L * 0.86, 0.3, 9, dir, { look: [STYLE.plain, 1, 3, 0], paint: [0.62, 0.64, 0.66], under: true });
    });
  });

  group.add(walls.mesh(wallMat));

  // --- street lamps ------------------------------------------------------------------------
  roads.filter(r => r.major).forEach(r => {
    [-1, 1].forEach(s => {
      let left = 9;
      for (let i = 1; i < r.p.length; i++) {
        const [a, b] = [r.p[i - 1], r.p[i]];
        const len = length(a, b);
        const [dx, dz] = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
        for (; left < len; left += 30) {
          const [px, pz] = [-dz * s, dx * s];
          const x = a[0] + dx * left + px * (r.w / 2 + 0.9);
          const z = a[1] + dz * left + pz * (r.w / 2 + 0.9);
          if (Math.hypot(x, z) > 620 || onRoad(x, z, 0.5, r) || inHouse(x, z)) continue;
          if (x > 28 && x < 40 && z > -8 && z < 17) continue; // not in front of the gates
          lamps.push([x, z, -px, -pz]);
        }
        left -= len;
      }
    });
  });
  const lampGeo = mergeGeometries([
    new THREE.CylinderGeometry(0.06, 0.11, 8.6, 8).translate(0, 4.3, 0),
    new THREE.CylinderGeometry(0.15, 0.17, 0.9, 8).translate(0, 0.45, 0),
    new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 8.5, 0), new THREE.Vector3(0.1, 9.5, 0), new THREE.Vector3(1.7, 9.55, 0)), 7, 0.045, 6, false)
  ]);
  const headGeo = new THREE.BoxGeometry(0.75, 0.11, 0.28).rotateZ(0.06).translate(2, 9.55, 0);
  const bulb = new THREE.MeshStandardMaterial({ color: "#d8d8d2", emissive: "#ffb467", emissiveIntensity: 0, roughness: 0.4 });
  const spotsOf = lamps.map(([x, z, dx, dz]) => [x, 0, z, 1, 1, 1, Math.atan2(-dz, dx)]);
  instances(lampGeo, lit({ color: "#6d7275", metalness: 0.5, roughness: 0.5 }), spotsOf);
  instances(headGeo, bulb, spotsOf, { cast: false });
  const evening = new THREE.Group();
  evening.add(glowPoints(lamps.map(([x, z, dx, dz]) => [x + dx * 2, 9.45, z + dz * 2, 1]), { color: "#ff9c45", core: "#ffe9c4", size: 2.6, min: 3, heart: 0.045, strength: 0.75, lift: 0.4 }));
  group.add(evening);

  // --- signs of the bank on its roof ----------------------------------------------------------
  const pins = {};
  const alif = (data.pois || []).find(p => /алиф|alif/i.test(p.n));
  const glowing = [];
  if (alif) {
    const host = buildings.find(b => inside(alif.x, alif.z, b.p)) ?? buildings.slice().sort((a, b) => length(a.c, [alif.x, alif.z]) - length(b.c, [alif.x, alif.z]))[0];
    const picture = sheet(512, 128, g => {
      g.fillStyle = "#17834a";
      g.beginPath();
      g.roundRect(0, 0, 512, 128, 22);
      g.fill();
      g.fillStyle = "#fff";
      g.font = "700 92px Arial, sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("alif", 256, 60);
    });
    const map = tex(picture, { repeat: false });
    const m = new THREE.MeshStandardMaterial({ map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0, transparent: true, roughness: 0.4 });
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.25), m);
    const top = host.top + 0.4;
    sign.position.set(host.bb[2] - 1.2, top + 1.5, (host.bb[1] + host.bb[3]) / 2);
    sign.rotation.y = Math.PI / 2;
    group.add(sign);
    glowing.push([m, 0.8]);
    pins.pinAlif = [alif.x, top + 5, alif.z];
  }

  // --- trees ------------------------------------------------------------------------------------
  const bare = areas.filter(a => ["pitch", "track", "parking"].includes(a.k));
  const spots = [];
  const taken = new Set();
  function tree(x, z, s, kind) {
    if (inYard(x, z, 1.5) || inHouse(x, z, 1.6) || onRoad(x, z, 1.1)) return;
    if (x > 30 && x < 66 && z > -40 && z < 50 && (x < 48.5 || Math.abs(z - 4.7) < 34)) return; // the view of the school stays open
    if (bare.some(a => x > a.bb[0] && x < a.bb[2] && z > a.bb[1] && z < a.bb[3] && inside(x, z, a.p))) return;
    const k = `${Math.round(x / 3.4)},${Math.round(z / 3.4)}`;
    if (taken.has(k)) return;
    taken.add(k);
    spots.push([x, z, s, 0, kind]);
  }
  roads.forEach(r => {
    if (r.k === "service") return;
    const off = r.w / 2 + (r.major ? 2.4 : 1.9);
    [-1, 1].forEach(s => {
      const line = beside(r.p, s * off);
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]];
        const len = length(a, b);
        for (let d = 3; d < len; d += r.major ? 7.5 : 10) {
          if (rand() < (r.foot ? 0.55 : 0.12)) continue;
          tree(a[0] + ((b[0] - a[0]) * d) / len + range(-0.5, 0.5), a[1] + ((b[1] - a[1]) * d) / len + range(-0.5, 0.5), range(0.85, 1.35));
        }
      }
    });
  });
  areas.filter(a => a.k === "grass").forEach(a => {
    const n = Math.min(420, Math.abs(signed(a.p)) / 55);
    for (let i = 0; i < n * 2; i++) {
      const [x, z] = [range(a.bb[0], a.bb[2]), range(a.bb[1], a.bb[3])];
      if (inside(x, z, a.p)) tree(x, z, range(0.8, 1.5));
    }
  });
  // behind the fence of the school and in the courtyards
  for (let z = -34; z < 46; z += 6.5) tree(-60 + range(-2, 1), z, range(0.8, 1.15));
  for (let i = 0; i < (small ? 1300 : 2100); i++) {
    const [r, a] = [70 + Math.pow(rand(), 0.75) * 540, rand() * 6.283];
    tree(Math.cos(a) * r, Math.sin(a) * r, range(0.75, 1.3));
  }
  for (let i = 0; i < (small ? 260 : 700); i++) {
    const [r, a] = [range(640, 1000), rand() * 6.283];
    spots.push([Math.cos(a) * r, Math.sin(a) * r, range(1.1, 1.8), 0, rand() < 0.9 ? 0 : 2]);
  }
  for (let i = 0; i < (small ? 420 : 620); i++) {
    const [r, a] = [48 + Math.sqrt(rand()) * 190, rand() * 6.283];
    tree(Math.cos(a) * r, Math.sin(a) * r, range(0.75, 1.3));
  }
  spots.sort((a, b) => Math.hypot(a[0], a[1]) - Math.hypot(b[0], b[1]));
  group.add(plants.forest(spots.slice(0, small ? 1500 : 2700)));

  // --- the picture of light on the ground -----------------------------------------------------
  {
    const S = small ? 768 : 1024;
    const M = 640;
    const c = sheet(S, S, g => {
      const k = S / M;
      g.setTransform(k, 0, 0, k, S / 2, S / 2);
      g.fillStyle = "#f00";
      g.fillRect(-M / 2, -M / 2, M, M);
      const path = p => {
        g.beginPath();
        p.forEach(([x, z], i) => g[i ? "lineTo" : "moveTo"](x, z));
        g.closePath();
      };
      g.lineJoin = "round";
      // the closer to a wall, the less sky
      buildings.filter(b => b.d < 480).forEach(b => {
        const reach = Math.min(16, 3 + b.top * 0.4);
        for (let i = 1; i <= 6; i++) {
          path(b.p);
          g.strokeStyle = g.fillStyle = `rgba(0,0,0,${0.09 + 0.012 * i})`;
          g.lineWidth = (reach * 2 * (7 - i)) / 6;
          g.stroke();
        }
      });
      spots.forEach(([x, z, s]) => {
        const f = g.createRadialGradient(x, z, 0, x, z, 3.6 * s);
        f.addColorStop(0, "rgba(0,0,0,0.42)");
        f.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = f;
        g.fillRect(x - 5, z - 5, 10, 10);
      });
      g.globalCompositeOperation = "lighter";
      const shine = (x, z, r, colour) => {
        const f = g.createRadialGradient(x, z, 0, x, z, r);
        [[0, 1], [0.18, 0.74], [0.4, 0.34], [0.7, 0.09], [1, 0]].forEach(([t, a]) => f.addColorStop(t, colour(a)));
        g.fillStyle = f;
        g.fillRect(x - r, z - r, r * 2, r * 2);
      };
      lamps.forEach(([x, z, dx, dz]) => shine(x + dx * 2.4, z + dz * 2.4, 19, a => `rgba(0,255,0,${a * 0.72})`));
      white.forEach(([x, z]) => shine(x, z, 13, a => `rgba(0,0,255,${a * 0.8})`));
      // a few lamps in the courtyards
      buildings.filter(b => b.l >= 5 && b.d < 330).forEach(b => {
        const q = grow(b.p, 6);
        q.forEach(([x, z], i) => i % 2 === 0 && shine(x, z, 11, a => `rgba(0,255,0,${a * 0.4})`));
      });
    });
    const t = new THREE.CanvasTexture(c);
    t.flipY = false;
    t.colorSpace = THREE.NoColorSpace;
    t.anisotropy = 4;
    town.map.value = t;
    town.box.value.set(-M / 2, -M / 2, 1 / M, 1 / M);
  }

  // --- places on the map ---------------------------------------------------------------------------
  if (spartak) {
    const c = centre(spartak.p);
    pins.pinStadium = [c[0], 14, c[1]];
  }
  const street = roads.filter(r => /турсун/i.test(r.n || "")).flatMap(r => r.p);
  if (street.length) {
    const q = street.reduce((a, p) => (Math.abs(p[1] - 110) < Math.abs(a[1] - 110) ? p : a));
    pins.pinStreet = [q[0], 3, q[1]];
  }
  const park = areas.find(a => a.k === "grass" && a.n);
  if (park) {
    const c = centre(park.p);
    pins.pinPark = [c[0], 8, c[1]];
  }

  const heights = [...buildings.map(b => ({ top: b.top + 1.5, bb: b.bb, p: b.p })), { top: 22, bb: bbox(SCHOOL), p: SCHOOL }];
  function setTime(kind, sun) {
    const night = kind === "dusk";
    evening.visible = night;
    wallMat.uniforms_.uNight.value = night ? 1 : 0;
    if (sun) wallMat.uniforms_.uSunAt.value.set(...sun).normalize();
    bulb.emissiveIntensity = night ? 7 : 0;
    glowing.forEach(([m, v]) => (m.emissiveIntensity = night ? v : 0));
  }
  return { group, setTime, heights, inside, pins, roads, areas, onRoad, inHouse, lamps, spots, walls: walls.count() };
}

function pitchPicture(rand) {
  return tex(
    sheet(1024, 640, (g, w, h) => {
      for (let i = 0; i < 14; i++) {
        g.fillStyle = i % 2 ? "#4d7f35" : "#5b9040";
        g.fillRect((i * w) / 14, 0, w / 14 + 1, h);
      }
      for (let i = 0; i < 9000; i++) {
        g.fillStyle = `rgba(${rand() < 0.5 ? "30,60,20" : "150,170,90"},0.12)`;
        g.fillRect(rand() * w, rand() * h, 3, 3);
      }
      g.strokeStyle = "rgba(255,255,255,0.88)";
      g.lineWidth = 3.2;
      const [x0, y0, x1, y1] = [30, 26, w - 30, h - 26];
      g.strokeRect(x0, y0, x1 - x0, y1 - y0);
      g.beginPath();
      g.moveTo(w / 2, y0);
      g.lineTo(w / 2, y1);
      g.stroke();
      g.beginPath();
      g.arc(w / 2, h / 2, 78, 0, 7);
      g.stroke();
      [[x0, 1], [x1, -1]].forEach(([x, s]) => {
        g.strokeRect(Math.min(x, x + s * 142), h / 2 - 170, 142, 340);
        g.strokeRect(Math.min(x, x + s * 48), h / 2 - 78, 48, 156);
      });
    }),
    { repeat: false }
  );
}
