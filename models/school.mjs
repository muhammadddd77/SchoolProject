// Writes school.sculta: the gymnasium from outside with its yard,
// build/out/school.json: windows, lamps and lettering for Blender, and
// school-parts.json: glowing lines, lamps, flags and palms that the site adds itself.
//   node models/school.mjs
// Metres, z up. The outline is the OpenStreetMap one, straightened by up to 0.4 m;
// the front faces east (+x), north is +y. Details follow the video of the opening (PLAN.md).
import fs from "node:fs";
import { n, box, span, cyl, loft, poly, rod, both, seq, model } from "./kit.mjs";

const PL = 1.3; // top of the granite plinth
const FL = 1.4; // floor of the main porch
const FS = 1.3; // floor of the side porches
const B1 = 4.9; // belt over the ground floor
const B2 = 14.5; // belt over the fourth floor
const H = 16.2; // top of the wall
const CH = 19.5; // ridge of the gables
const BACK = -0.3; // the cladding stands in front of a plain core
const GLASS = -0.17;
const FLOORS = [6.84, 9.92, 13.0]; // window centres, floors 2 to 4
const WW = 1.02;
const WH = 1.9;
const STRIP = 1.42; // white strip with one window column
const GAP = 0.34;
const PIER = 1.3;
const ZC = -4.725; // axis of the entrance

const { add, write } = model({
  tile: "color=(0.56,0.28,0.22), roughness=0.5",
  stone: "color=(0.94,0.92,0.87), roughness=0.62",
  clay: "color=(0.45,0.16,0.12), roughness=0.6",
  granite: "color=(0.17,0.13,0.12), roughness=0.3",
  step: "color=(0.55,0.53,0.53), roughness=0.5",
  frame: "color=(0.95,0.95,0.94), roughness=0.4",
  glass: "color=(0.16,0.22,0.28), metallic=0.4, roughness=0.05",
  bronze: "color=(0.13,0.10,0.085), metallic=0.85, roughness=0.34",
  gold: "color=(0.72,0.50,0.24), metallic=1, roughness=0.36",
  pipe: "color=(0.27,0.09,0.08), roughness=0.5",
  roof: "color=(0.36,0.46,0.42), metallic=0.3, roughness=0.5",
  rail: "color=(0.10,0.27,0.20), metallic=0.3, roughness=0.5",
  led: "color=(1,1,1), emissive=(0.95,0.97,1), emissive_strength=8",
  lamp: "color=(1,0.95,0.86), emissive=(1,0.86,0.62), emissive_strength=8",
  pave: "color=(0.60,0.34,0.29), roughness=0.8",
  campus: "color=(0.56,0.53,0.49), roughness=0.85",
  concrete: "color=(0.66,0.62,0.55), roughness=0.9",
  asphalt: "color=(0.17,0.17,0.18), roughness=0.95",
  turf: "color=(0.20,0.36,0.17), roughness=1",
  pebble: "color=(0.50,0.50,0.45), roughness=0.9",
  terra: "color=(0.52,0.22,0.15), roughness=0.85",
  lawn: "color=(0.20,0.32,0.12), roughness=1"
});

const P = [
  [13.9, 27.1], [-24.2, 27.1], [-24.2, 31], [-32.6, 31], [-32.6, 16], [-14.7, 16], [-14.7, 10.7], [-33.4, 10.7],
  [-33.4, -19.75], [-14.95, -19.75], [-14.95, -25.45], [-34.1, -25.45], [-34.1, -38.65], [-26.85, -38.65],
  [-26.85, -36.1], [13.9, -36.1], [13.9, -25.8], [3.8, -25.8], [3.8, -11.45], [6.3, -11.45], [6.3, -8.7],
  [8.35, -8.7], [8.35, -0.75], [6.3, -0.75], [6.3, 2], [3.8, 2], [3.8, 15.7], [13.9, 15.7]
];
const at = i => P[(i + P.length) % P.length];
// for Blender: windows, doors, letters and every lamp; for the site: what glows, waves or grows
const out = { windows: [], doors: [], letters: [], teeth: [], leds: [], ambers: [], beams: [], sconces: [], posts: [] };
const yard = { flags: [], palms: [], masts: [], shrubs: [] };
const led = (a, b, o) => out.leds.push({ a, b, o });

// ---------------------------------------------------------------- walls and mouldings
// a wall runs from a to b with the street on its right; u along it, k outward, z up
function wall(a, b) {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
  const o = [d[1], -d[0]];
  const p = (u, k, z) => [a[0] + d[0] * u + o[0] * k, a[1] + d[1] * u + o[1] * k, z];
  const turn = Math.round((Math.atan2(d[1], d[0]) * 180) / Math.PI);
  return {
    L, d, o, p,
    bx(u0, u1, k0, k1, z0, z1) {
      const c = p((u0 + u1) / 2, (k0 + k1) / 2, (z0 + z1) / 2);
      return Math.abs(d[0]) > 0.5 ? box(u1 - u0, k1 - k0, z1 - z0, ...c) : box(k1 - k0, u1 - u0, z1 - z0, ...c);
    },
    // a flat shape drawn as (u, z) and extruded outward
    put: prim => `(${prim} | rot(90,0,0) | rot(0,0,${turn}) | move(${n(a[0])},${n(a[1])},0))`
  };
}
// parallel line at distance k outside a chain of right-angled walls
function offset(chain, k) {
  const nrm = chain.slice(1).map((b, i) => {
    const a = chain[i];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l];
  });
  return chain.map(([x, y], i) => {
    const p = nrm[i - 1];
    const q = nrm[i];
    if (!p || !q || Math.abs(p[0] * q[0] + p[1] * q[1]) > 0.5) return [x + (p || q)[0] * k, y + (p || q)[1] * k];
    return [x + (p[0] + q[0]) * k, y + (p[1] + q[1]) * k];
  });
}
/** A moulding along the walls: profile is a list of [projection, height], heights rising. */
const band = (chain, profile, inner = BACK) => loft(profile.map(([k, z]) => [z, [...offset(chain, k), ...offset(chain, inner).reverse()]]));
/** A glowing line along the walls: a thin strip and its entry for the light. */
function glowLine(chain, k, z) {
  const line = offset(chain, k);
  line.slice(1).forEach((b, i) => {
    const a = line[i];
    const W = wall(a, b);
    if (W.L < 0.1) return;
    add("s_led", "led", W.bx(0, W.L, -0.03, 0.015, z - 0.02, z + 0.02));
    led([...a, z], [...b, z], W.o);
  });
}

const BELT = z => [[0.06, z - 0.3], [0.06, z - 0.18], [0.1, z - 0.15], [0.1, z - 0.02], [0.14, z + 0.02], [0.22, z + 0.06], [0.27, z + 0.1], [0.27, z + 0.18], [0.24, z + 0.2], [0.02, z + 0.27]];
const CORNICE = [[0.05, 15.34], [0.05, 15.42], [0.11, 15.47], [0.11, 15.68], [0.16, 15.7], [0.3, 15.75], [0.44, 15.77], [0.44, 15.93], [0.5, 15.96], [0.58, 16.03], [0.64, 16.14], [0.66, 16.2], [0.66, 16.27], [0.1, 16.42]];

// all the way round, with a hair's breadth left open at the back
const round = [[-33.4, -4.01], ...seq(P.length, i => at(8 + i)), [-33.4, -3.99]];
add("s_plinth", "granite", band(round, [[0.14, -0.1], [0.14, PL - 0.2], [0.1, PL - 0.14], [0.1, PL - 0.08], [0.04, PL], [0.02, PL + 0.02]]));
add("s_belt", "stone", band(round, BELT(B1)));
{
  // the upper mouldings stop at the gables; a plain red-brown band runs between them
  const upper = [
    [[13.9, 25.85], ...seq(16, i => at(i)), [13.9, -34.9]],
    [[13.9, -27], at(16), at(17), at(18), at(19), at(20), at(21), [8.35, -8.2]],
    [[8.35, -1.25], at(22), at(23), at(24), at(25), at(26), at(27), [13.9, 16.9]]
  ];
  upper.forEach(c => {
    add("s_cornice", "stone", band(c, BELT(B2)), band(c, CORNICE));
    add("s_clayband", "clay", band(c, [[0.035, B2 + 0.24], [0.035, 15.36]]));
  });
  upper.slice(1).forEach(c => glowLine(c, 0.67, 16.3));
}
add("s_core", "tile", poly(offset(round, BACK).slice(1, -1), 0.1, H));

// ---------------------------------------------------------------- windows
const fract = v => v - Math.floor(v);
const chance = (a, b) => fract(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
let count = 0;
function window(W, u, z0, w, h, { side = 0.05, face = 0, k = GLASS, sill = true, share = 0.44 } = {}) {
  const f = 0.055;
  add("s_glass", "glass", W.bx(u - w / 2, u + w / 2, k - 0.02, k, z0, z0 + h));
  add("s_frame", "frame",
    both(s => W.bx(u + s * (w / 2 - f / 2) - f / 2, u + s * (w / 2 - f / 2) + f / 2, k, k + 0.06, z0, z0 + h)),
    W.bx(u - w / 2 + f, u + w / 2 - f, k, k + 0.06, z0, z0 + f), W.bx(u - w / 2 + f, u + w / 2 - f, k, k + 0.06, z0 + h - f, z0 + h),
    W.bx(u - 0.045, u + 0.045, k, k + 0.055, z0 + f, z0 + h - f));
  if (sill) add("s_sill", "stone", W.bx(u - w / 2 - side, u + w / 2 + side, k, face + 0.13, z0 - 0.07, z0));
  const [x, y] = W.p(u, k, 0);
  const id = ++count;
  const r = chance(id, 1);
  // some rooms are lit in the evening, a part of them dimly
  out.windows.push({ x, y, z: z0, w, h, o: W.o, r: chance(id, 2), lit: r < share ? 0.45 + 0.55 * chance(id, 3) : 0 });
}
function groundWindow(W, u, w = 1.12) {
  const h = 2.05;
  const z = 1.975;
  window(W, u, z, w, h, { side: 0.3, face: 0.08, share: 0.62 });
  const a = 0.2;
  add("s_surround", "stone",
    both(s => W.bx(u + s * (w / 2 + a / 2) - a / 2, u + s * (w / 2 + a / 2) + a / 2, BACK, 0.08, z, z + h + 0.02)),
    W.bx(u - w / 2 - a, u + w / 2 + a, BACK, 0.08, z + h, z + h + 0.24), W.bx(u - w / 2 - a - 0.06, u + w / 2 + a + 0.06, 0, 0.18, z + h + 0.24, z + h + 0.31),
    W.bx(u - 0.12, u + 0.12, 0, 0.14, z + h - 0.02, z + h + 0.24));
}
// one solid slab of tile per wall, with its openings
let slabs = 0;
const rect = (u0, u1, z0, z1) => [[u0, z0], [u1, z0], [u1, z1], [u0, z1]];
const slab = (W, outline, holes) => add(`s_wall${++slabs}`, "tile", W.put(poly(outline, BACK, 0, holes.length ? holes : null)));
const opening = u => rect(u - 0.76, u + 0.76, 1.905, 4.265);

// white strip with three windows one above another
function strip(W, u, front) {
  const jamb = (STRIP - WW) / 2;
  add("s_strip", "stone", both(s => W.bx(u + (s * (STRIP - jamb)) / 2 - jamb / 2, u + (s * (STRIP - jamb)) / 2 + jamb / 2, BACK, 0.1, B1, B2)));
  let z = B1;
  [...FLOORS, null].forEach(v => {
    const top = v ? v - WH / 2 : B2;
    add("s_strip", "stone", W.bx(u - WW / 2, u + WW / 2, BACK, 0.06, z, top));
    if (front && v && top - z > 1) add("s_strip", "stone", W.bx(u - WW / 2 + 0.16, u + WW / 2 - 0.16, 0.06, 0.09, z + 0.26, top - 0.24));
    if (v) window(W, u, top, WW, WH, { face: 0.06 });
    z = v ? v + WH / 2 : z;
  });
}
function bays(width, edge) {
  const usable = width - edge * 2;
  let best = null;
  for (let c = 1; c < 40; c++) {
    const k = Math.ceil(c / 4);
    const groups = seq(k, i => Math.floor(c / k) + (i < c % k ? 1 : 0));
    const total = c * STRIP + (c - k) * GAP + (k - 1) * PIER;
    if (total > usable) break;
    best = { groups, slack: (usable - total) / (k + 1) };
  }
  return best;
}
const dentils = (W, u0, u1, z, k = 0.1) => {
  const c = Math.floor((u1 - u0) / 0.27);
  const s = (u1 - u0) / c;
  out.teeth.push({ a: W.p(u0, k + 0.08, z), b: W.p(u1, k + 0.08, z), c, o: W.o });
  add("s_dentil", "stone", seq(c, i => W.bx(u0 + (i + 0.5) * s - 0.07, u0 + (i + 0.5) * s + 0.07, k, k + 0.13, z, z + 0.15)));
};
// white corner strip with a base and a capital
const corner = (W, u0, u1, z0 = PL, z1 = B2 - 0.3) => {
  add("s_corner", "stone", W.bx(u0, u1, BACK, 0.09, z0, z1), W.bx(u0 - 0.03, u1 + 0.03, 0, 0.14, z0, z0 + 0.34));
  [z1 - 0.34, B1 - 0.62].forEach(z => add("s_corner", "stone", W.bx(u0 - 0.03, u1 + 0.03, 0, 0.13, z, z + 0.09)));
};
// small lamps of the evening: a narrow beam from the belt, a lamp shining up and down, an amber floodlight
const beam = (W, u) => {
  const p = W.p(u, 0.2, B1 + 0.33);
  out.beams.push({ p, o: W.o });
  add("s_spot", "bronze", box(0.1, 0.1, 0.12, p[0], p[1], p[2]));
};
const sconce = (W, u, z) => {
  const p = W.p(u, 0.1, z);
  out.sconces.push({ p, o: W.o });
  add("s_sconce", "frame", box(0.12, 0.12, 0.26, p[0], p[1], p[2]));
};
const amber = (p, o) => {
  out.ambers.push({ p, o });
  add("s_spot", "bronze", box(0.2, 0.26, 0.16, p[0], p[1], p[2] - 0.1));
};
const pipe = (x, y) => add("s_pipe", "pipe", cyl(0.06, 15.2, x, y, 0.2, 12));

// ---------------------------------------------------------------- the long walls
const convex = i => {
  const [a, b, c] = [at(i - 1), at(i), at(i + 1)];
  return (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > 0;
};
const FRONTS = new Set([15, 21, 27]);
P.forEach((a, i) => {
  if (FRONTS.has(i)) return;
  const W = wall(a, at(i + 1));
  const street = W.o[0] > 0.9 || a[0] > 5 || at(i + 1)[0] > 5; // seen from the street
  const inner = i > 15 && i < 27; // around the yard: these walls are lit in the evening
  // fronts close their own corners, elsewhere the next wall does it
  const u0 = FRONTS.has((i + P.length - 1) % P.length) ? 0.3 : 0;
  const u1 = convex(i + 1) ? W.L - 0.3 : W.L;
  const edge = W.L > 6 ? 0.8 : 0.35;
  const plan = W.L > 2.2 ? bays(W.L, edge) : null;
  const cols = [];
  const piers = [];
  const ends = [];
  if (plan) {
    if (W.o[0] > 0.9 && W.p(0, 0, 0)[1] < -5) plan.groups.reverse();
    let u = edge + plan.slack;
    plan.groups.forEach((g, k) => {
      if (k) piers.push(u - (PIER + plan.slack) / 2);
      ends.push(u + 0.1);
      for (let j = 0; j < g; j++) {
        cols.push(u + STRIP / 2);
        u += STRIP + GAP;
      }
      ends.push(u - GAP - 0.1);
      u += PIER + plan.slack - GAP;
    });
  }
  const gw = 1.12;
  // two slabs that meet behind the belt: Sculta allows 32 openings in one
  slab(W, rect(u0, u1, PL - 0.1, B1), cols.map(opening));
  slab(W, rect(u0, u1, B1, H - 0.3), cols.map(u => rect(u - STRIP / 2, u + STRIP / 2, B1 + 0.1, B2)));
  cols.forEach(u => {
    strip(W, u, street);
    // the wall under a ground window carries on behind the sill
    groundWindow(W, u, gw);
  });
  if (W.L > 6) {
    corner(W, convex(i) ? -0.09 : 0, 0.48);
    corner(W, W.L - 0.48, W.L);
  }
  if (street && W.L > 2) dentils(W, 0.1, W.L - 0.1, 15.52);
  // windows of the cellar in the plinth
  if (inner && W.L > 6) cols.filter((_, k) => k % 2 === 0).forEach(u => window(W, u + 0.4, 0.62, 1.5, 0.4, { k: 0.1, sill: false, share: 0.5 }));
  if (inner && plan) {
    ends.forEach(u => beam(W, u));
    piers.forEach(u => [8.38, 11.46].forEach(z => sconce(W, u, z)));
  }
});
[[3.97, -25.63], [3.97, 15.53], [3.97, -11.62], [3.97, 2.17], [13.2, -25.63], [13.2, 15.53]].forEach(([x, y]) => pipe(x, y));

// ---------------------------------------------------------------- gables
const arc = (c, z, a, b, from, to, count) => seq(count + 1, i => {
  const t = from + ((to - from) * i) / count;
  return [c + a * Math.cos(t), z + b * Math.sin(t)];
});
// moulding around an elliptical arch: profile is a list of [projection, inner edge, outer edge]
const archivolt = (W, c, z, a, b, profile) =>
  W.put(loft(profile.map(([k, t0, t1]) => [k, [...arc(c, z, a + t1, b + t1, 0, Math.PI, 40), ...arc(c, z, a + t0, b + t0, Math.PI, 0, 40)]])));
// sloping cornice: profile is a list of [projection, lower edge below the top line]
function raking(W, c, w, eave, top, profile) {
  const half = w / 2;
  const slope = (top - eave) / half;
  const s = Math.hypot(1, slope);
  const line = (e, t) => [[c - half - e, eave - slope * e + t * s], [c, top + t * s], [c + half + e, eave - slope * e + t * s]];
  add("s_gable", "stone", W.put(loft(profile.map(([k, t, e]) => [k, [...line(e, 0.1), ...line(e, t).reverse()]]))));
  // the glowing outline of the gable
  const [a, b, d] = line(0.63, 0.12).map(([u, z]) => W.p(u, 0.62, z));
  [[a, b], [b, d]].forEach(([p, q]) => {
    add("s_led", "led", rod(p, q, 0.022));
    led(p, q, W.o);
  });
}
const RAKE = [[BACK - 0.6, -0.5, 0.02], [0.05, -0.5, 0.02], [0.06, -0.46, 0.03], [0.12, -0.38, 0.06], [0.14, -0.27, 0.12], [0.3, -0.24, 0.3], [0.44, -0.22, 0.42], [0.45, -0.1, 0.44], [0.54, -0.06, 0.54], [0.62, 0.02, 0.62], [0.63, 0.08, 0.63]];
const keystone = (W, c, z, w = 0.34, h = 0.75) =>
  add("s_keystone", "stone", W.put(loft([[0.05, [[c - w / 2, z - h * 0.55], [c + w / 2, z - h * 0.55], [c + w * 0.72, z + h * 0.45], [c - w * 0.72, z + h * 0.45]]], [0.44, [[c - w / 2 + 0.03, z - h * 0.55 + 0.04], [c + w / 2 - 0.03, z - h * 0.55 + 0.04], [c + w * 0.72 - 0.03, z + h * 0.45 - 0.03], [c - w * 0.72 + 0.03, z + h * 0.45 - 0.03]]]])));

// ---------------------------------------------------------------- porches
// a square column on a pedestal, slightly tapered
function column(x, y, z, top) {
  const w = 0.38;
  const sq = s => [[x - s / 2, y - s / 2], [x + s / 2, y - s / 2], [x + s / 2, y + s / 2], [x - s / 2, y + s / 2]];
  add("s_column", "stone", box(w + 0.2, w + 0.2, 0.5, x, y, z + 0.25), box(w + 0.26, w + 0.26, 0.06, x, y, z + 0.53), box(w + 0.08, w + 0.08, 0.06, x, y, z + 0.59),
    loft([[z + 0.61, sq(w)], [top - 0.3, sq(w * 0.86)]]), box(w - 0.01, w - 0.01, 0.045, x, y, top - 0.33),
    loft([[top - 0.3, sq(w * 0.86)], [top - 0.2, sq(w + 0.02)], [top - 0.12, sq(w + 0.08)]]), box(w + 0.16, w + 0.16, 0.12, x, y, top - 0.06));
}
// the fascia: the belt of the building carried around, a red-brown band for the name, a small cornice
const SOFFIT = B1 - 0.3;
const TOP = 5.94;
function fascia(chain, deep, name) {
  add(`s_porch_${name}`, "stone", band(chain, BELT(B1), deep));
  add(`s_porch_${name}`, "clay", band(chain, [[0.0, B1 + 0.2], [0.0, 5.68]], deep));
  add(`s_porch_${name}`, "stone", band(chain, [[0.03, 5.64], [0.06, 5.69], [0.2, 5.71], [0.3, 5.74], [0.3, 5.83], [0.34, 5.87], [0.34, 5.91], [0.0, 5.96]], deep));
  glowLine(chain, 0.285, B1 + 0.22);
  glowLine(chain, 0.355, 5.92);
  // white posts divide the band
  chain.slice(1).forEach((b, i) => {
    const W = wall(chain[i], b);
    const near = i === 0 ? [W.L - 0.2] : i === 2 ? [0.2] : [0.2, 0.85, W.L - 0.85, W.L - 0.2];
    add(`s_porch_${name}`, "stone", near.map(u => W.bx(u - 0.13, u + 0.13, 0, 0.05, B1 + 0.24, 5.66)));
    dentils(W, 0.1, W.L - 0.1, 5.69, 0.05);
  });
}
const ceilingLamp = (x, y, power) => {
  add("s_ceilinglamp", "lamp", box(0.55, 0.55, 0.03, x, y, SOFFIT - 0.02));
  out.posts.push({ p: [x, y, SOFFIT - 0.06], power, down: 1 });
};
const stub = (x, y, z, h = 0.34) => add("s_stub", "tile", box(0.34, 0.34, h, x, y, z + h / 2)) || add("s_stub", "stone", box(0.42, 0.42, 0.06, x, y, z + h + 0.03));

function pavilion(i, text) {
  const W = wall(at(i), at(i + 1));
  const w = W.L;
  const c = w / 2;
  const pw = w * 0.66;
  const spring = B2 - 0.1;
  const rise = pw * 0.27;
  const cols = [-1, 0, 1].map(k => c + k * pw * 0.29);
  const gw = 1.16;
  // ground floor: a glazed door between two windows
  const door = 2.3;
  const sides = [c - w * 0.3, c + w * 0.3];
  sides.forEach(u => groundWindow(W, u, gw));
  window(W, c, FS, door, 2.85, { sill: false, share: 2 });
  add("s_transom", "frame", W.bx(c - door / 2, c + door / 2, GLASS, GLASS + 0.1, FS + 2.15, FS + 2.25));
  add("s_surround", "stone", both(s => W.bx(c + s * (door / 2 + 0.11) - 0.11, c + s * (door / 2 + 0.11) + 0.11, BACK, 0.08, FS, FS + 2.87)), W.bx(c - door / 2 - 0.22, c + door / 2 + 0.22, BACK, 0.08, FS + 2.85, FS + 3.05));
  const hole = [[c + pw / 2 - 0.03, B1 + 0.1], ...arc(c, spring, pw / 2 - 0.03, rise - 0.03, 0, Math.PI, 40), [c - pw / 2 + 0.03, B1 + 0.1]];
  slab(W, [[0, PL - 0.1], [w, PL - 0.1], [w, H], [c, CH - 0.05], [0, H]], [...sides.map(opening), rect(c - door / 2 - 0.2, c + door / 2 + 0.2, FS - 0.02, FS + 3.0), hole]);
  // white field with an arched top and three columns of windows
  const field = [[c + pw / 2, B1 + 0.2], ...arc(c, spring, pw / 2, rise, 0, Math.PI, 40), [c - pw / 2, B1 + 0.2]];
  const [z0, z1] = [FLOORS[0] - WH / 2 - 0.07, FLOORS[2] + WH / 2];
  add("s_field", "stone", W.put(poly(field, BACK, 0.12, cols.map(u => [[u - gw / 2, z0], [u + gw / 2, z0], [u + gw / 2, z1], [u - gw / 2, z1]]))));
  cols.forEach(u =>
    FLOORS.forEach((v, k) => {
      window(W, u, v - WH / 2, gw, WH, { side: 0.06, face: 0.12 });
      if (k < 2) add("s_spandrel", "tile", W.bx(u - gw / 2, u + gw / 2, BACK, 0.02, v + WH / 2, FLOORS[k + 1] - WH / 2 - 0.07));
    })
  );
  both(s => {
    const u = c + s * (pw / 2 + 0.15);
    add("s_field", "stone", W.bx(u - 0.17, u + 0.17, 0, 0.24, B1 + 0.2, spring - 0.16), W.bx(u - 0.23, u + 0.23, 0, 0.32, spring - 0.24, spring + 0.02), W.bx(u - 0.22, u + 0.22, 0, 0.3, B1 + 0.2, B1 + 0.62));
  });
  add("s_arch", "stone", archivolt(W, c, spring, pw / 2, rise, [[0, -0.02, 0.36], [0.2, -0.02, 0.36], [0.24, 0.02, 0.36], [0.25, 0.16, 0.36], [0.33, 0.19, 0.37], [0.34, 0.27, 0.38], [0.4, 0.3, 0.37]]));
  corner(W, -0.09, 0.48);
  corner(W, w - 0.48, w);
  raking(W, c, w + 0.1, H - 0.1, CH, RAKE);

  // --- the porch in front: paired columns, a canopy with the name, steps with planted slopes
  const x = at(i)[0];
  const xf = x + 2.7;
  const yc = (at(i)[1] + at(i + 1)[1]) / 2;
  const half = w / 2 - 0.75;
  const [y0, y1] = [yc - half, yc + half];
  const chain = [[x, y0], [xf, y0], [xf, y1], [x, y1]];
  const name = i === 15 ? "south" : "north";
  fascia(chain, -0.4, name);
  add("s_canopy", "stone", span(x, xf - 0.3, y0 + 0.3, y1 - 0.3, SOFFIT + 0.02, SOFFIT + 0.12));
  add("s_canopytop", "campus", span(x, xf - 0.3, y0 + 0.3, y1 - 0.3, TOP - 0.16, TOP - 0.06));
  both(s => both(e => column(xf - 0.34, yc + s * (half - 0.72) + e * 0.36, FS, SOFFIT)));
  both(s => add("s_column", "stone", span(x, x + 0.16, yc + s * (half - 0.34) - 0.2, yc + s * (half - 0.34) + 0.2, FS, SOFFIT)));
  both(s => [0.35, 0.8].forEach(d => stub(xf - 0.25, yc + s * (half - d), TOP - 0.06, 0.3)));
  const xs = xf + 0.35;
  add("s_porchside", "granite", span(x, xs, y0 - 0.05, y1 + 0.05, 0, FS - 0.07));
  add("s_porchfloor", "step", span(x, xs + 0.03, y0 - 0.08, y1 + 0.08, FS - 0.07, FS));
  const N = 8;
  const T = 0.31;
  const R = FS / N;
  const cheek = 0.95;
  seq(N - 1, k => add("s_steps", "step", span(xs + T * (N - 2 - k) - 0.02, xs + T * (N - 1 - k), y0 + cheek, y1 - cheek, Math.max(0, k * R - 0.02), (k + 1) * R)));
  const run = T * (N - 1) + 0.2;
  both(s => {
    // seen from the side: a wedge falling from the floor of the porch to the ground
    const y = s < 0 ? y0 + cheek : y1 + 0.02;
    const S = wall([xs, y], [xs + run, y]);
    add("s_cheek", "granite", S.put(poly([[0, 0], [run, 0], [run, 0.2], [0, FS - 0.02]], 0.0, cheek - 0.02)));
    add("s_bed", "pebble", S.put(poly([[0.12, 0.1], [run - 0.12, 0.1], [run - 0.12, 0.29], [0.12, FS - 0.03]], 0.16, cheek - 0.18)));
  });
  [-1, 1].forEach(s => ceilingLamp(x + 1.35, yc + s * half * 0.5, 0.7));
  const strips = [-0.145, 0.145].map(k => c + k * pw).concat(both(s => c + s * (pw * 0.395 + 0.29)));
  strips.forEach(u => amber(W.p(u, 0.62, TOP + 0.12), W.o));
  // glowing belt on both sides of the canopy
  glowLine([[x, at(i)[1]], [x, y0 - 0.3]], 0.285, B1 + 0.22);
  glowLine([[x, y1 + 0.3], [x, at(i + 1)[1]]], 0.285, B1 + 0.22);
  both(s => [8.38, 11.46].forEach(z => sconce(W, c + s * (w / 2 - 0.8), z)));
  out.letters.push({ text, size: 0.4, p: [xf, yc, B1 + 0.37], turn: 90, width: half * 2 - 2.4 });
}
pavilion(15, "ДОБРО ПОЖАЛОВАТЬ");
pavilion(27, "ХУШ ОМАДЕД");
// the glowing belt along the yard, on both sides of the main porch
glowLine([[13.9, -25.8], at(17), [3.8, -11.8]], 0.285, B1 + 0.22);
glowLine([[3.8, 2.35], at(26), [13.9, 15.7]], 0.285, B1 + 0.22);

// ---------------------------------------------------------------- the glazed centre
{
  const W = wall(at(21), at(22));
  const w = W.L;
  const c = w / 2;
  const a = 3.6; // half of the arch
  const spring = B2 + 0.15;
  const rise = 2.25;
  const top = CH + 0.7;
  const eave = H + 0.75;
  const z0 = TOP + 0.3;
  const z1 = B2 - 0.4;
  // doors, then white pilasters with the great window between them, tile only in the gable
  const D = [-2.7, 0, 2.7].map(k => c + k);
  slab(W, rect(0, w, FL - 0.1, B1 + 0.6), D.map(u => rect(u - 1.18, u + 1.18, FL - 0.02, FL + 3.02)));
  slab(W, [[0, spring - 0.3], [c - a, spring - 0.3], [c - a, spring], ...arc(c, spring, a, rise, Math.PI, 0, 48), [c + a, spring - 0.3], [w, spring - 0.3], [w, eave], [c, top - 0.05], [0, eave]], []);
  const gw = 1.42;
  const step = gw + 1.08;
  const glazed = [-1, 0, 1].map(k => c + k * step);
  add("s_field", "stone", W.put(poly(rect(0, w, B1 + 0.6, spring), BACK, 0.05, glazed.map(u => rect(u - gw / 2, u + gw / 2, z0, z1)))));
  add("s_back", "granite", W.bx(0.1, w - 0.1, BACK - 0.04, BACK - 0.02, B1, spring + rise));
  glazed.forEach((u, k) => {
    add("s_glass", "glass", W.bx(u - gw / 2, u + gw / 2, -0.24, -0.22, z0, z1));
    const [x, y] = W.p(u, -0.22, 0);
    out.windows.push({ x, y, z: z0, w: gw, h: z1 - z0, o: W.o, r: 0.4 + k * 0.1, lit: 1, tall: 1 });
    add("s_mullion", "frame",
      both(s => W.bx(u + s * (gw / 2 - 0.04) - 0.04, u + s * (gw / 2 - 0.04) + 0.04, -0.22, -0.08, z0, z1)), W.bx(u - 0.035, u + 0.035, -0.22, -0.1, z0, z1),
      seq(9, j => W.bx(u - gw / 2, u + gw / 2, -0.22, -0.11, z0 + (j * (z1 - z0)) / 8 - 0.03, z0 + (j * (z1 - z0)) / 8 + 0.03)));
  });
  // pilasters in steps, plain bases and capitals
  [-1.5, -0.5, 0.5, 1.5].forEach(k => {
    const u = c + k * step;
    const lo = Math.max(u - 0.5, 0.02);
    const hi = Math.min(u + 0.5, w - 0.02);
    const m = (lo + hi) / 2;
    const half = (hi - lo) / 2;
    add("s_pilaster", "stone", W.bx(m - half + 0.07, m + half - 0.07, 0.05, 0.13, z0 - 0.3, z1 + 0.1), W.bx(m - half + 0.2, m + half - 0.2, 0.13, 0.2, z0 + 0.45, z1 - 0.45),
      W.bx(m - half + 0.02, m + half - 0.02, 0.05, 0.22, z0 - 0.3, z0 + 0.1), W.bx(m - half + 0.02, m + half - 0.02, 0.05, 0.2, z1 - 0.12, z1 + 0.06));
    amber(W.p(m, 0.62, TOP + 0.12), W.o);
  });
  add("s_field", "stone", W.bx(-0.02, w + 0.02, 0.05, 0.16, z1 + 0.1, z1 + 0.24), W.bx(-0.04, w + 0.04, 0.05, 0.26, z1 + 0.24, z1 + 0.42), W.bx(-0.05, w + 0.05, 0.05, 0.33, z1 + 0.42, spring));

  // relief in the arch: an open book under a crown, rays, feather lines and a ribbon, aged gold on red-brown
  const base = spring + 0.02;
  add("s_lunette", "clay", W.put(poly([[c + a, base], ...arc(c, base, a, rise, 0.02, Math.PI - 0.02, 48), [c - a, base]], BACK, -0.16)));
  const flat = (pts, k1) => W.put(poly(pts, -0.17, k1));
  const inside = (x, z) => ((x - c) / (a - 0.22)) ** 2 + ((z - base) / (rise - 0.2)) ** 2 < 1;
  both(s => {
    const side = s > 0 ? "r" : "l";
    const ring = pts => (s > 0 ? pts : pts.slice().reverse());
    // pages of the book
    const page = seq(9, j => [c + s * (0.02 + j * 0.115), base + 0.56 + 0.12 * Math.sin((j / 8) * Math.PI) - 0.07 * (j / 8)]);
    add(`s_book${side}`, "gold", flat(ring([...page.map(([x, z]) => [x, z - 0.2]), ...page.slice().reverse()]), 0.0));
    add(`s_cover${side}`, "gold", flat(ring([[c + s * 0.02, base + 0.2], [c + s * 1.05, base + 0.16], [c + s * 1.05, base + 0.24], [c + s * 0.02, base + 0.3]]), -0.04));
    // rays rise from the book
    seq(5, j => {
      const t = 0.36 + j * 0.2;
      let r = 1;
      const q = (rr, dt) => [c + s * rr * Math.cos(t + dt) * 1.22, base + 0.5 + rr * Math.sin(t + dt)];
      while (r < 3 && inside(...q(r + 0.06, 0))) r += 0.05;
      if (r - 0.85 < 0.3) return;
      add(`s_ray${side}`, "gold", flat(ring([q(0.86, -0.03), q(r, -0.012), q(r, 0.012), q(0.86, 0.03)]), -0.07 + 0.02 * (j % 2)));
    });
    // feather lines toward the corners
    seq(4, j => {
      const z = base + 0.52 + j * 0.2;
      let x1 = 1.5;
      while (inside(c + x1 + 0.08, z + 0.08)) x1 += 0.05;
      if (x1 < 1.75 + j * 0.05) return;
      add(`s_line${side}`, "gold", flat(ring([[c + s * (1.42 + j * 0.05), z], [c + s * x1, z + 0.02], [c + s * x1, z + 0.075], [c + s * (1.42 + j * 0.05), z + 0.1]]), -0.08));
    });
    // a folded ribbon along the bottom
    const wave = seq(15, j => [c + s * (1.18 + j * 0.142), base + 0.2 + 0.055 * Math.sin(j * 0.95)]);
    add(`s_ribbon${side}`, "gold", flat(ring([...wave.map(([x, z]) => [x, z - 0.075]), ...wave.slice().reverse().map(([x, z]) => [x, z + 0.075])]), -0.05));
    // leaves of the crown
    [0.2, 0.5].forEach((d, j) => {
      const x = c + s * d;
      const h = 0.62 - j * 0.16;
      add(`s_crown${side}`, "gold", flat(ring([[x - s * 0.1, base + 0.8], [x + s * 0.1, base + 0.8], [x + s * (0.2 + j * 0.06), base + 0.8 + h * 0.55], [x + s * (0.1 + j * 0.1), base + 0.8 + h], [x - s * 0.03, base + 0.8 + h * 0.55]]), -0.03 - 0.02 * j));
    });
  });
  add("s_crownbase", "gold", flat(rect(c - 0.64, c + 0.64, base + 0.72, base + 0.79), -0.02));
  add("s_crowntop", "gold", flat([[c - 0.08, base + 0.81], [c + 0.08, base + 0.81], [c + 0.13, base + 1.3], [c, base + 1.5], [c - 0.13, base + 1.3]], 0.0));
  seq(7, j => {
    const t = Math.PI * (0.2 + (0.6 * j) / 6);
    const [x, z] = [c + 1.02 * Math.cos(t), base + 0.95 + 0.83 * Math.sin(t)];
    add("s_stars", "gold", flat(seq(10, k => {
      const r = k % 2 ? 0.032 : 0.078;
      const g = Math.PI / 2 + (k * Math.PI) / 5;
      return [x + r * Math.cos(g), z + r * Math.sin(g)];
    }), -0.08));
  });
  add("s_arch", "stone", archivolt(W, c, spring, a, rise, [[BACK, -0.02, 0.3], [0.2, -0.02, 0.32], [0.24, 0.02, 0.33], [0.25, 0.14, 0.33], [0.32, 0.17, 0.34], [0.34, 0.24, 0.35], [0.4, 0.27, 0.34]]));
  raking(W, c, w + 0.5, eave, top, RAKE);
  // side walls of the raised gable, small brick posts at its ends
  [[at(20), at(21), 0, 1.75], [at(22), at(23), 0.3, 2.05]].forEach(([p, q, e0, e1]) => slab(wall(p, q), rect(e0, e1, H - 0.3, eave), []));
  both(s => stub(...W.p(c + s * (w / 2 + 0.05), -0.35, eave + 0.15), 0.75));

  // doors of dark wood with gilded panels
  D.forEach(u => {
    const [g0, g1] = [FL, FL + 2.9];
    add("s_doorcase", "stone", both(s => W.bx(u + s * 1.115 - 0.065, u + s * 1.115 + 0.065, BACK, 0.06, g0, g1)), W.bx(u - 1.18, u + 1.18, BACK, 0.06, g1, g1 + 0.12));
    add("s_door", "bronze", W.bx(u - 1.05, u + 1.05, -0.24, -0.14, g0 + 2.12, g0 + 2.22), W.bx(u - 1.05, u + 1.05, -0.24, -0.14, g1 - 0.07, g1), W.bx(u - 1.05, u + 1.05, -0.24, -0.16, g0, g0 + 0.72),
      [-1.02, -0.045, 0.045, 1.02].map(k => W.bx(u + k - 0.045, u + k + 0.045, -0.24, -0.13, g0, g1)));
    both(s => {
      const m = u + s * 0.53;
      add("s_doorgold", "gold", W.bx(m - 0.36, m + 0.36, -0.16, -0.145, g0 + 0.14, g0 + 0.17), W.bx(m - 0.36, m + 0.36, -0.16, -0.145, g0 + 0.56, g0 + 0.59), both(e => W.bx(m + e * 0.345 - 0.015, m + e * 0.345 + 0.015, -0.16, -0.145, g0 + 0.17, g0 + 0.56)),
        W.put(poly([[m - 0.2, g0 + 0.365], [m, g0 + 0.25], [m + 0.2, g0 + 0.365], [m, g0 + 0.48]], -0.16, -0.14)));
    });
    add("s_glass", "glass", W.bx(u - 1.05, u + 1.05, -0.23, -0.21, g0, g1));
    const [x, y] = W.p(u, -0.21, 0);
    out.doors.push({ x, y, z: g0, w: 2.1, h: g1 - g0, o: W.o });
    add("s_handle", "gold", both(s => rod(W.p(u + s * 0.16, -0.06, g0 + 0.8), W.p(u + s * 0.16, -0.06, g0 + 1.7), 0.018)));
  });
}

// ---------------------------------------------------------------- main porch
{
  const [y0, y1] = [ZC - 6.7, ZC + 6.7];
  const xf = 13.4;
  add("s_porchfloor", "step", span(3.9, xf, y0, y1, FL - 0.3, FL));
  // broad steps on three sides
  const N = 9;
  const T = 0.32;
  const R = FL / N;
  seq(N - 1, k => {
    const e = T * (N - 1 - k);
    const i = e - T - 0.02;
    const u = (o, x) => [[3.9, y0 - o], [xf + o, y0 - o], [xf + o, y1 + o], [3.9, y1 + o]].slice(0, x);
    add("s_steps", "step", poly([...u(e), ...u(i).reverse()], Math.max(0, k * R - 0.02), (k + 1) * R));
  });
  [-5.95, -2.1, 2.1, 5.95].forEach(d => both(e => column(xf - 0.45, ZC + d + e * 0.37, FL, SOFFIT)));
  both(s => add("s_column", "stone", span(6.1, 6.62, ZC + s * 6.42 - 0.24, ZC + s * 6.42 + 0.24, FL, SOFFIT)));
  const chain = [[3.9, y0], [xf, y0], [xf, y1], [3.9, y1]];
  fascia(chain, -0.72, "main");
  add("s_porchroof", "stone", span(3.9, xf - 0.6, y0 + 0.6, y1 - 0.6, SOFFIT + 0.02, SOFFIT + 0.12));
  add("s_porchroof", "campus", span(3.9, xf - 0.5, y0 + 0.5, y1 - 0.5, TOP - 0.16, TOP - 0.06));
  [-4.02, 0, 4.02].forEach(d => [9.6, 12].forEach(x => ceilingLamp(x, ZC + d, 0.55)));
  // floodlights for the flanks of the centre
  both(s => amber([6.92, ZC + s * 5.6, TOP + 0.12], [1, 0]));
  out.letters.push({ text: "ГИМНАЗИЯИ БА НОМИ АСАДУЛЛО ҒУЛОМОВ", size: 0.42, p: [xf, ZC, B1 + 0.36], turn: 90, width: 11.2 });
}

// ---------------------------------------------------------------- roofs
function roof(axis, a0, a1, c0, c1, z, rise, hip0, hip1) {
  const half = (c1 - c0) / 2;
  const m = (c0 + c1) / 2;
  const q = (a, c) => (axis === "x" ? [a, c] : [c, a]);
  const ring = (u0, u1, v0, v1) => (axis === "x" ? [q(u0, v0), q(u1, v0), q(u1, v1), q(u0, v1)] : [q(u0, v0), q(u0, v1), q(u1, v1), q(u1, v0)]);
  add("s_roof", "roof", loft([[z - 0.12, ring(a0, a1, c0, c1)], [z, ring(a0, a1, c0, c1)], [z + rise, ring(a0 + half * hip0, a1 - half * hip1, m - 0.02, m + 0.02)]]));
  // rows of snow guards on both slopes
  const rows = [0.24, 0.5, 0.76];
  rows.forEach((t, r) => {
    const from = a0 + half * hip0 * t + 1.6 + (r % 2) * 1.7;
    const to = a1 - half * hip1 * t - 1.6;
    for (let u = from; u + 1.7 < to; u += 3.4)
      both(s => {
        const v = m + s * half * (1 - t);
        const zz = z + rise * t + 0.07;
        add("s_guard", "rail", axis === "x" ? box(1.7, 0.05, 0.12, u + 0.85, v, zz) : box(0.05, 1.7, 0.12, v, u + 0.85, zz));
      });
  });
}
{
  const z = H + 0.12;
  roof("y", -36.2, 27.2, -15.3, 4.35, z, 2.7, 1, 1);
  roof("x", -33.2, 4.2, 15.4, 31.6, z, 2.25, 1, 1);
  roof("x", -34, -4, -20.35, 11.3, z, 2.7, 1, 0);
  roof("x", -34.7, 4, -39.25, -24.9, z, 2, 1, 1);
  roof("x", -5, 13.7, 15.25, 27.6, z - 0.08, CH - H - 0.1, 0, 0);
  roof("x", -5, 13.7, -36.6, -25.3, z - 0.08, CH - H - 0.1, 0, 0);
  roof("x", -5, 8.2, -8.98, -0.47, H + 0.7, CH - H - 0.12, 0, 0);
  add("s_attic", "tile", span(4.2, 8.05, -8.4, -1.05, H - 0.3, H + 0.75));
  // a green parapet of sheet metal along the outer edges of the wings
  [[-24, 12.6, 27.45], [-26.6, 12.6, -36.45]].forEach(([x0, x1, y]) => add("s_parapet", "rail", span(x0, x1, y - 0.03, y + 0.03, H + 0.3, H + 1.05)));
  // vents and stair hatches
  [[-10, 20], [-24, 23], [-22, 0], [-28, -11], [-9, -31], [-25, -33]].forEach(([x, y]) => {
    add("s_vent", "tile", box(1.1, 1.1, 2, x, y, H + 1.9));
    add("s_vent", "stone", box(1.4, 1.4, 0.14, x, y, H + 2.95));
  });
}

// ---------------------------------------------------------------- the yard
{
  const X = 31; // the fence along the street
  const [Y0, Y1] = [-46.4, 38.2];
  add("g_campus", "campus", span(-55, 3.9, Y0, Y1, -0.1, 0.06));
  add("g_court", "pave", span(3.7, X, Y0, Y1, -0.1, 0.085));
  // a strip of light concrete along the walls
  [[3.85, 4.85, -25.7, -14.05], [4.85, 13.95, -25.7, -24.75], [3.85, 4.85, 4.6, 15.6], [4.85, 13.95, 14.65, 15.6]].forEach(([x0, x1, y0, y1]) => add("g_strip", "concrete", span(x0, x1, y0, y1, 0.02, 0.13)));
  const lawn = (x0, x1, y0, y1) => {
    add("g_lawn", "lawn", span(x0, x1, y0, y1, 0, 0.17));
    const k = 0.12;
    add("g_kerb", "concrete", span(x0 - k, x1 + k, y0 - k, y0, 0, 0.23), span(x0 - k, x1 + k, y1, y1 + k, 0, 0.23), span(x0 - k, x0, y0, y1, 0, 0.23), span(x1, x1 + k, y0, y1, 0, 0.23));
  };
  // two lawns in front of the building, each with a palm, three flags and low shrubs in the corners
  [[-24.6, -15.4], [5.9, 14.5]].forEach(([y0, y1]) => {
    lawn(5, 12.6, y0, y1);
    const c = (y0 + y1) / 2;
    yard.palms.push([7.9, c, 1.12]);
    [-1, 0, 1].forEach(k => {
      yard.flags.push([12.15, c + k * 2.35]);
      add("g_flagbase", "terra", box(0.55, 0.55, 0.16, 12.15, c + k * 2.35, 0.22));
    });
    [[5.7, y0 + 0.7], [5.7, y1 - 0.7], [11.7, y0 + 0.6], [11.7, y1 - 0.6]].forEach(p => yard.shrubs.push([...p, 0.42]));
  });
  // green strip along the fence with palms, open at the gate
  [[-45.6, -9.6], [0.2, 23]].forEach(([y0, y1]) => lawn(27.4, 30.5, y0, y1));
  [-34, -20.5, -13.2, 3.8, 11, 19].forEach((y, i) => yard.palms.push([28.6, y, 0.92 + 0.13 * (i % 3)]));
  [-42, -38, -30, -26.6, -17, 7.4, 15, 22].forEach((y, i) => yard.shrubs.push([29.3, y, 0.5 + 0.12 * (i % 3)]));
  // south side: grass along the wall and a driveway; north side: a lawn
  add("g_drive", "asphalt", span(-55, X - 0.2, Y0 + 0.2, -41.4, 0, 0.1));
  lawn(-26.4, 12.8, -40.9, -37.3);
  lawn(-23.8, 26.6, 28.6, 37.5);
  seq(8, i => yard.shrubs.push([-22 + i * 4.6, -39.3, 0.5 + 0.1 * (i % 3)]));
  // behind the school: a pitch with a mesh fence (the mesh is added by the site)
  add("g_turf", "turf", span(-53.4, -37.6, -20.4, 11.2, 0, 0.1));
  lawn(-54.4, -36, 15, 36.5);
  lawn(-54.4, -37, -40.6, -24.4);
  // terracotta walls around the plot, posts with green caps
  const boundary = (id, x0, y0, x1, y1) => {
    const L = Math.hypot(x1 - x0, y1 - y0);
    const alongX = Math.abs(x1 - x0) > Math.abs(y1 - y0);
    const q = t => [x0 + (x1 - x0) * t, y0 + (y1 - y0) * t];
    const bar = (hw, z0, z1) => (alongX ? span(Math.min(x0, x1), Math.max(x0, x1), y0 - hw, y0 + hw, z0, z1) : span(x0 - hw, x0 + hw, Math.min(y0, y1), Math.max(y0, y1), z0, z1));
    add(`g_wall${id}`, "terra", bar(0.13, 0, 1.95));
    add(`g_wallcap${id}`, "rail", bar(0.2, 1.95, 2.03));
    const c = Math.max(1, Math.round(L / 4.4));
    seq(c + 1, i => {
      const [x, y] = q(i / c);
      add(`g_wallpost${id}`, "terra", box(0.46, 0.46, 2.2, x, y, 1.1));
      add(`g_wallcap${id}`, "rail", box(0.6, 0.6, 0.07, x, y, 2.235));
    });
  };
  boundary(1, X, 24, X, Y1);
  boundary(2, X, Y1, -55, Y1);
  boundary(3, -55.2, Y1, -55.2, Y0);
  boundary(4, -55, Y0, X, Y0);
  // tall slender lamps along the yard, two more behind the school
  [[26.3, ZC - 10.2], [26.3, ZC + 10.2], [26.3, ZC - 30], [26.3, ZC + 27]].forEach(([x, y]) => {
    yard.masts.push([x, y, -1, 0]);
    out.posts.push({ p: [x - 1.1, y, 7.2], power: 5.2, down: 1, aim: [-0.55, 0, -1], r: 0.35 });
  });
  [[-36.6, 13, -1, 0], [-36.6, -23, -1, 0]].forEach(([x, y, dx, dy]) => {
    yard.masts.push([x, y, dx, dy]);
    out.posts.push({ p: [x + dx * 1.1, y + dy * 1.1, 7.2], power: 3, down: 1, aim: [dx * 0.5, dy * 0.5, -1], r: 0.35 });
  });
  // the lamps of the street shine over the fence
  [-36, -8, 20].forEach(y => out.posts.push({ p: [34.6, y, 8.6], power: 4.4, down: 1, street: 1, r: 0.3 }));
}

write(new URL("school.sculta", import.meta.url), "Generated by models/school.mjs. The gymnasium from outside, metres, z up, front to +x.");
fs.mkdirSync(new URL("build/out/", import.meta.url), { recursive: true });
fs.writeFileSync(new URL("build/out/school.json", import.meta.url), JSON.stringify(out));
// the site: x east, y up, z south
const r2 = v => Math.round(v * 100) / 100;
const site = ([x, y, z]) => [r2(x), r2(z), r2(-y)];
fs.writeFileSync(new URL("school-parts.json", import.meta.url), JSON.stringify({
  leds: out.leds.map(({ a, b, o }) => [...site(a), ...site(b), r2(o[0]), r2(-o[1])]),
  ambers: out.ambers.map(({ p }) => site(p)),
  sconces: out.sconces.map(({ p }) => site(p)),
  lamps: out.posts.filter(q => !q.street).map(({ p }) => site(p)),
  flags: yard.flags.map(([x, y]) => [x, r2(-y)]),
  palms: yard.palms.map(([x, y, s]) => [x, r2(-y), r2(s)]),
  shrubs: yard.shrubs.map(([x, y, s]) => [r2(x), r2(-y), r2(s)]),
  masts: yard.masts.map(([x, y, dx, dy]) => [x, r2(-y), dx, r2(-dy)])
}));
console.log(`${out.windows.length} windows, ${out.windows.filter(w => w.lit).length} lit, ${out.leds.length} glowing lines, ${out.ambers.length} floodlights, ${out.beams.length} beams, ${out.sconces.length} wall lamps`);
