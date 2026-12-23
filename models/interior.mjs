// Writes interior.sculta: the hall, the staircase, the gallery and the second-floor corridor of the gymnasium.
//   node models/interior.mjs
//   npx sculta-3d eval --strict --scene --out interior.glb models/interior.sculta
// Metres, z up, the entrance doors are at y = 0 and the hall runs toward +y.
// Shapes and finishes follow the video of the opening: square white columns with sand panels, white frames on the
// walls, ceilings with blue light, granite stairs with steel rails, mosaic over the landing, a corridor under a
// white and peach ceiling. The plan is a model, not a survey.
import fs from "node:fs";
import { n, pt, box, span, cyl, move, lathe, rod, poly, loft, both, seq, model } from "./kit.mjs";

const F = 4.2; // second floor
const C = 8.8; // top ceiling
const S = 8.3; // its lower layer
const G = 3.75; // ceiling under the gallery
const D = 19.4; // depth of the hall
const STEPS = 13;
const R = 2.1 / STEPS;
const RUN = 0.32;
const YS = 12.6; // first step
const YL = YS + 12 * RUN; // landing
const YB = 17.1; // front edge of the side flights
const XE = 2.2 + 12 * RUN; // where the side flights meet the gallery
const H = 7.5; // ceiling of the corridor

const MAT = {
  tile: "color=(0.91,0.90,0.86), roughness=0.12",
  ochre: "color=(0.74,0.51,0.30), roughness=0.14",
  umber: "color=(0.29,0.19,0.13), roughness=0.14",
  wall: "color=(0.93,0.915,0.88), roughness=0.75",
  white: "color=(0.96,0.955,0.935), roughness=0.5",
  sand: "color=(0.80,0.70,0.565), roughness=0.7",
  granite: "color=(0.55,0.53,0.50), roughness=0.3",
  oak: "color=(0.52,0.33,0.19), roughness=0.4",
  wenge: "color=(0.17,0.10,0.075), roughness=0.35",
  steel: "color=(0.80,0.81,0.83), metallic=1, roughness=0.22",
  clay: "color=(0.66,0.35,0.23), roughness=0.6",
  checker: "color=(0.92,0.86,0.78), roughness=0.85",
  blind: "color=(0.93,0.86,0.74), roughness=0.9",
  carpet: "color=(0.16,0.165,0.18), roughness=1",
  black: "color=(0.03,0.03,0.035), roughness=0.4",
  gold: "color=(0.90,0.70,0.32), metallic=1, roughness=0.28",
  art: "color=(0.8,0.7,0.5), roughness=0.4",
  glass: "color=(0.86,0.94,0.93), alpha=0.14, roughness=0.03",
  led: "color=(0.2,0.3,1), emissive=(0.12,0.22,1), emissive_strength=6",
  lamp: "color=(1,1,0.97), emissive=(1,0.97,0.9), emissive_strength=10",
  pane: "color=(1,0.98,0.92), emissive=(1,0.95,0.84), emissive_strength=2",
  digit: "color=(1,0.1,0.05), emissive=(1,0.06,0.03), emissive_strength=6"
};
const { add, write } = model(MAT);

// what Blender needs to know: where the lamps, the blue strips and the plants are
const INFO = { spots: [], lamps: [], leds: [], plants: [] };

// ---------------------------------------------------------------- walls as drawing boards
// [the way the wall looks, its plane]; on it u runs along, z up, o out of the wall
const WALL = {
  L: ["x+", -8], R: ["x-", 8], B: ["y-", D], FR: ["y+", 0], N: ["y-", 12.1], S: ["y+", 8.9], E: ["x-", 26],
  U: ["y-", YB], GL: ["x+", -4.5], GR: ["x-", 4.5], GF: ["y+", 3.6]
};
const alongX = w => WALL[w][0][0] === "y";
const at = (w, u, o) => {
  const [way, p] = WALL[w];
  const q = way[1] === "+" ? p + o : p - o;
  return alongX(w) ? [u, q] : [q, u];
};
const wbox = (w, su, so, sz, u, o, z) => {
  const [x, y] = at(w, u, o);
  return alongX(w) ? box(su, so, sz, x, y, z) : box(so, su, sz, x, y, z);
};
const wpt = (w, u, o, z) => [...at(w, u, o), z];
/** Turns a shape drawn flat (x along, y up, z out of the wall) into place; k mirrors x where the wall needs it. */
const TURN = { "y-": 0, "y+": 180, "x+": 90, "x-": -90 };
const flip = w => (WALL[w][0] === "y+" || WALL[w][0] === "x-" ? -1 : 1);
const hang = (w, solid) => {
  const [way, p] = WALL[w];
  const [x, y] = alongX(w) ? [0, p] : [p, 0];
  return `(${solid} | rot(90,0,0) | rot(0,0,${TURN[way]}) | move(${n(x)},${n(y)},0))`;
};

// a moulding swept around a rectangle: one piece with mitred corners. Slopes stay under 45 degrees,
// so each side takes one strip of the light map.
const THIN = [[0, 0], [0.018, 0.017], [0.05, 0.017], [0.066, 0.004], [0.066, 0]];
const WIDE = [[0, 0], [0.014, 0.013], [0.042, 0.013], [0.06, 0.03], [0.096, 0.03], [0.122, 0.006], [0.122, 0]];
const swept = (prof, su, sz, u, z) => {
  const [a, b] = [su / 2, sz / 2];
  const path = [[u - a, z - b], [u + a, z - b], [u + a, z + b], [u - a, z + b]].map(p => pt(...p, 0)).join(",");
  return `sweep([${prof.map(([i, o]) => pt(-i, -o)).reverse().join(",")}], [${path}], closed=true)`;
};
const HOLES = {}; // what covers each wall: the wall itself is left out there, so no light is computed for hidden places
const hide = (w, u0, u1, z0, z1) => (HOLES[w] ||= []).push([[u0, z0], [u1, z0], [u1, z1], [u0, z1]]);
/** A wall 30 cm thick: its outline (along, up) without everything that hangs on it. */
const wall = (name, w, line, more = []) => {
  const k = flip(w);
  const turn = p => (k > 0 ? p : p.map(([u, z]) => [-u, z]).reverse());
  add(name, "wall", hang(w, poly(turn(line), -0.3, 0, [...(HOLES[w] || []), ...more].map(turn))));
};
/** White frame with a sand field; names keep the region letter first. */
function panel(reg, w, u0, u1, z0, z1, { prof = WIDE, field = "sand" } = {}) {
  hide(w, u0 + 0.05, u1 - 0.05, z0 + 0.05, z1 - 0.05);
  const [su, sz, u, z] = [u1 - u0, z1 - z0, (u0 + u1) / 2, (z0 + z1) / 2];
  add(`${reg}_fr`, "white", hang(w, swept(prof, su, sz, flip(w) * u, z)));
  const i = prof === WIDE ? 0.114 : 0.06;
  if (field) add(`${reg}_field`, field, wbox(w, su - 2 * i, 0.012, sz - 2 * i, u, 0.006, z));
}
const art = (reg, key, w, su, sz, u, z, o = 0.035, t = 0.03) => add(`${reg}_art_${key}`, "art", wbox(w, su, t, sz, u, o, z));
function disc(reg, key, w, r, u, z, o = 0.03) {
  const [x, y] = at(w, u, o);
  add(`${reg}_art_${key}`, "art", `cyl(${n(r)},0.03, segs=64, axis=${alongX(w) ? "y" : "x"}, at=${pt(x, y, z)})`);
}

// ---------------------------------------------------------------- outlines on plan
const inset = (p, d) => p.map((b, i) => {
  const a = p[(i + p.length - 1) % p.length];
  const c = p[(i + 1) % p.length];
  const nrm = (s, e) => { const L = Math.hypot(e[0] - s[0], e[1] - s[1]); return [-(e[1] - s[1]) / L, (e[0] - s[0]) / L]; };
  const [n1, n2] = [nrm(a, b), nrm(b, c)];
  const k = d / (1 + n1[0] * n2[0] + n1[1] * n2[1]);
  return [b[0] + (n1[0] + n2[0]) * k, b[1] + (n1[1] + n2[1]) * k];
});
const rrect = (x0, x1, y0, y1, r, m = 5) => [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]].flatMap(([x, y, a]) =>
  seq(m + 1, i => { const t = ((a + (i / m) * 90) * Math.PI) / 180; return [x + r * Math.cos(t), y + r * Math.sin(t)]; }));
const ringAt = (x, y, r, m = 64, a0 = 0, a1 = 360) => seq(a1 - a0 === 360 ? m : m + 1, i => { const t = ((a0 + ((a1 - a0) * i) / m) * Math.PI) / 180; return [x + r * Math.cos(t), y + r * Math.sin(t)]; });
const mirror = p => p.map(([x, y]) => [-x, y]).reverse();
/** A recess in a ceiling: a blue line along its edge and light on what is above. Its top is at height top. */
function glowing(reg, hole, z, k, thick, top) {
  if (top > z + thick) {
    add(`${reg}_niche`, "white", poly(inset(hole, -0.22), z + thick - 0.002, top + 0.03, [inset(hole, -0.2)]));
    add(`${reg}_nichetop`, "white", poly(inset(hole, -0.21), top, top + 0.03));
  }
  else add(`${reg}_nichetop`, "white", poly(inset(hole, -0.03), top, top + 0.03));
  add(`${reg}_led`, "led", poly(hole, z + 0.03, z + 0.062, [inset(hole, 0.03)]));
  const p = inset(hole, 0.07);
  // short sides of a curve are gathered into longer ones
  let from = p[0];
  let run = 0;
  p.forEach((q, i) => {
    const to = p[(i + 1) % p.length];
    run += Math.hypot(to[0] - q[0], to[1] - q[1]);
    if (run > 0.7 || i === p.length - 1) {
      INFO.leds.push([...from, ...to, z + 0.09, k].map(v => +v.toFixed(3)));
      from = to;
      run = 0;
    }
  });
}
function lamp(reg, x, y, z, w, h, power, r = 0.12) {
  add(`${reg}_rim`, "white", poly(rrect(x - w / 2 - 0.03, x + w / 2 + 0.03, y - h / 2 - 0.03, y + h / 2 + 0.03, r + 0.02), z - 0.03, z + 0.001));
  add(`${reg}_lamp`, "lamp", poly(rrect(x - w / 2, x + w / 2, y - h / 2, y + h / 2, r), z - 0.045, z - 0.02));
  INFO.lamps.push([x, y, z - 0.06, w, h, power]);
}
function spot(reg, x, y, z, power = 30) {
  add(`${reg}_spot`, "lamp", cyl(0.05, 0.012, x, y, z - 0.012, 16));
  add(`${reg}_spotrim`, "steel", move("pipe(0.07,0.052,0.014, segs=16)", x, y, z - 0.006));
  INFO.spots.push([x, y, z - 0.06, power].map(v => +v.toFixed(3)));
}
// cornice: slope between a wall and a ceiling
const cornice = (w, u0, u1, z, k = 0.12) => {
  const [way, p] = WALL[w];
  const s = way[1] === "+" ? 1 : -1;
  const pts = [[p, z + 0.001], [p, z - k], [p + s * 0.02, z - k], [p + s * (k - 0.02), z - 0.03], [p + s * k, z - 0.03], [p + s * k, z + 0.001]];
  const ccw = s > 0 ? [...pts].reverse() : pts;
  // (p, z) drawn flat, then stood along the wall
  const flat = k => poly(k, 0, u1 - u0);
  return alongX(w) ? `(${flat(s > 0 ? pts : [...pts].reverse())} | rot(90,0,90) | move(${n(u0)},0,0))` : `(${flat(s > 0 ? pts : ccw.reverse())} | rot(90,0,0) | move(0,${n(u1)},0))`;
};

// ---------------------------------------------------------------- floors
const line = (x0, x1, y0, y1, z = 0) => span(x0, x1, y0, y1, z - 0.004, z + 0.003);
const outline = (x0, x1, y0, y1, t, z = 0) => [line(x0, x1, y0, y0 + t, z), line(x0, x1, y1 - t, y1, z), line(x0, x0 + t, y0 + t, y1 - t, z), line(x1 - t, x1, y0 + t, y1 - t, z)];
add("h_floor", "tile", box(16, D, 0.1, 0, D / 2, -0.05));
add("h_line", "ochre", both(s => span(s * 4.95 - 0.47, s * 4.95 + 0.47, 0.35, YB, -0.004, 0.003)), line(-4.48, 4.48, 3.7, 4.26));
[[3.3, 5.1, 11.6], [2.9, 5.5, 11.2]].forEach(([x, a, b]) => add("h_line", "umber", outline(-x, x, a, b, 0.075)));
both(s => add("h_line", "umber", [[5.75, 7.7, 4.7, 11.7], [6.02, 7.43, 4.97, 11.43]].flatMap(([a, b, c, d]) => outline(Math.min(s * a, s * b), Math.max(s * a, s * b), c, d, 0.06))));
add("h_mat", "carpet", box(4.6, 1.5, 0.018, 0, 1.05, 0.009));

const deck = [[-8, 0], [8, 0], [8, D], [XE, D], [XE, YB], [4.5, YB], [4.5, 3.6], [-4.5, 3.6], [-4.5, YB], [-XE, YB], [-XE, D], [-8, D]];
// recesses under the gallery
const LOW = [...both(s => [[4.65, 7.45], [8.75, 11.6], [12.9, 15.8]].map(([a, b]) => rrect(Math.min(s * 5.65, s * 7.3), Math.max(s * 5.65, s * 7.3), a, b, 0.22))).flat(), ...[[-6.7, -3.3], [-1.9, 1.9], [3.3, 6.7]].map(([a, b]) => rrect(a, b, 0.95, 2.75, 0.22))];
add("h_slab", "white", poly(deck, G, G + 0.15, LOW));
add("h_edge", "white", both(s => span(s * 4.55 - 0.05, s * 4.55 + 0.05, 3.5, YB, G + 0.14, 4.17)), span(-4.6, 4.6, 3.5, 3.6, G + 0.14, 4.17), both(s => span(Math.min(s * 4.5, s * (XE + 0.1)), Math.max(s * 4.5, s * (XE + 0.1)), YB - 0.1, YB, G + 0.14, 4.17)));
LOW.forEach(p => glowing("h", p, G, 0.8, 0.15, G + 0.15));
both(s => [6.05, 10.17, 14.35].forEach(y => lamp("h", s * 6.475, y, G + 0.15, 0.6, 0.6, 62)));
[-5, 0, 5].forEach(x => lamp("h", x, 1.85, G + 0.15, 0.6, 0.6, 62));
both(s => [4.15, 8.1, 12.25, 16.45].forEach(y => both(k => spot("h", s * 6.475 + k * 0.55, y, G, 22))));
both(s => [0.45, 3.2].forEach(y => [2.6, 7.4].forEach(x => spot("h", s * x, y, G, 22))));
add("h_floor2", "tile", poly(deck, 4.16, F));
add("h_line2", "ochre", both(s => span(s * 4.95 - 0.38, s * 4.95 + 0.38, 3.6, YB, F - 0.004, F + 0.003)), line(-5.33, 5.33, 2.95, 3.55, F));
// edge of the gallery: sand fields in white frames
["GL", "GR"].forEach(w => seq(4, i => panel("h", w, 3.78 + i * 3.32, 3.78 + i * 3.32 + 3.2, G + 0.04, F - 0.04, { prof: THIN })));
seq(3, i => panel("h", "GF", -4.42 + i * 2.98, -4.42 + i * 2.98 + 2.88, G + 0.04, F - 0.04, { prof: THIN }));

// ---------------------------------------------------------------- shell
const FW = [-5.5, -2.75, 0, 2.75, 5.5]; // tall windows over the entrance

// ---------------------------------------------------------------- top ceiling: circles of blue light
{
  const CY = 7.9;
  const big = ringAt(0, CY, 3.55, 72);
  const mid = ringAt(0, 14.75, 1.7, 48);
  const half = [...ringAt(4.2, 14.75, 1.45, 24, 90, 270)];
  const L = [[3.05, 4.0], [4.2, 4.0], [4.2, 5.15], [3.86, 5.15], [3.86, 4.34], [3.05, 4.34]];
  const L2 = L.map(([x, y]) => [x, 2 * CY - y]).reverse();
  const long = [[4.7, 9.0], [10.7, 15.6]].map(([a, b]) => rrect(5.75, 7.2, a, b, 0.22));
  const holes = [big, mid, half, mirror(half), L, mirror(L), L2, mirror(L2), ...long, ...long.map(mirror)];
  add("h_soffit", "white", poly([[-8, 0], [8, 0], [8, D], [-8, D]], S, S + 0.14, holes));
  holes.forEach(p => glowing("h", p, S, p === big ? 1.3 : 0.8, 0.14, C));
  // the round plate in the middle, lit from behind
  add("h_plate", "white", cyl(2.15, 0.08, 0, CY, C - 0.3, 72));
  add("h_led", "led", move("pipe(2.2,2.15,0.03, segs=72)", 0, CY, C - 0.25));
  ringAt(0, CY, 2.0, 12).forEach((p, i, a) => INFO.leds.push([...p, ...a[(i + 1) % 12], C - 0.18, 1].map(v => +v.toFixed(3))));
  add("h_rim", "white", move("pipe(0.62,0.55,0.05, segs=48)", 0, CY, C - 0.32));
  add("h_lamp", "lamp", cyl(0.55, 0.03, 0, CY, C - 0.34, 48), cyl(0.36, 0.03, 0, 14.75, C - 0.04, 40), both(s => cyl(0.24, 0.03, s * 3.6, 14.75, C - 0.04, 32)));
  INFO.lamps.push([0, CY, C - 0.38, 1.0, 1.0, 330], [0, 14.75, C - 0.06, 0.6, 0.6, 130], [3.6, 14.75, C - 0.06, 0.4, 0.4, 60], [-3.6, 14.75, C - 0.06, 0.4, 0.4, 60]);
  both(s => [6.85, 13.15].forEach(y => lamp("h", s * 6.475, y, C, 0.6, 0.6, 70)));
  // sand bands between the recesses, with small spotlights
  add("h_band", "sand", move("pipe(4.02,3.68,0.006, segs=72)", 0, CY, S + 0.001), span(-4.35, 4.35, 12.35, 12.78, S - 0.002, S + 0.004), span(-4.35, 4.35, 16.72, 17.15, S - 0.002, S + 0.004), both(s => span(s * 4.95 - 0.3, s * 4.95 + 0.3, 0.3, D - 0.3, S - 0.002, S + 0.004)));
  ringAt(0, CY, 3.85, 16, 11.25, 371.25).forEach(([x, y]) => spot("h", x, y, S - 0.002, 30));
  [-3.6, -1.8, 0, 1.8, 3.6].forEach(x => { spot("h", x, 12.56, S - 0.002, 34); spot("h", x, 16.93, S - 0.002, 34); });
  both(s => [2.0, 6.05, 10.2, 14.3, 18.3].forEach(y => spot("h", s * 4.95, y, S - 0.002, 30)));
  both(s => [1.6, 9.85, 17.6].forEach(y => spot("h", s * 6.6, y, S, 30)));
  [-2.2, 2.2].forEach(x => { spot("h", x, 1.7, S, 34); spot("h", x, 18.4, S, 46); });
}

// ---------------------------------------------------------------- columns
const square = r => [[-r, -r], [r, -r], [r, r], [-r, r]];
[[0, G], [F, S - F]].forEach(([z, h]) =>
  both(s =>
    [3.98, 8.1, 12.25, 16.4].forEach(y => {
      const lv = [[0, 0.37], [0.17, 0.37], [0.205, 0.335], [0.92, 0.335], [0.955, 0.37], [1.0, 0.37], [1.055, 0.315], [h - 0.36, 0.315], [h - 0.32, 0.355], [h - 0.25, 0.355], [h - 0.2, 0.405], [h, 0.405]];
      add("h_col", "white", move(loft(lv.map(([a, r]) => [a, square(r)])), s * 4.95, y, z));
      seq(4, k => {
        const put = (solid, o) => `(${solid} | rot(90,0,0) | move(0,${n(-o)},0) | rot(0,0,${k * 90}) | move(${n(s * 4.95)},${n(y)},${n(z)}))`;
        add("h_colfr", "white", put(swept(THIN, 0.5, 0.56, 0, 0.56), 0.335), put(swept(THIN, 0.48, h - 1.62, 0, 1.16 + (h - 1.62) / 2), 0.315));
        add("h_colfield", "sand", put(box(0.38, 0.44, 0.012, 0, 0.56, 0.006), 0.335), put(box(0.36, h - 1.74, 0.012, 0, 1.16 + (h - 1.62) / 2, 0.006), 0.315));
      });
    })
  )
);

// ---------------------------------------------------------------- staircase: grey granite
const FRONT = []; // white walls in front of the side flights
{
  for (let i = 0; i < STEPS; i++) {
    const y = YS + i * RUN;
    const end = i === STEPS - 1 ? D : y + RUN + 0.02;
    add("h_step", "granite", span(-2.2, 2.2, y, end, Math.max(0, i * R - 0.05), (i + 1) * R - 0.03), span(-2.2, 2.2, y - 0.022, end - 0.0, (i + 1) * R - 0.03, (i + 1) * R));
  }
  both(s => {
    const sx = (a, b, ...rest) => span(Math.min(s * a, s * b), Math.max(s * a, s * b), ...rest);
    for (let i = 0; i < 12; i++) {
      const x = 2.2 + i * RUN;
      const z = 2.1 + i * R;
      // the ends of the steps stand a little in front of the white wall under them
      add("h_step", "granite", sx(x, x + RUN + 0.02, YB - 0.012, D, z - 0.05, z + R - 0.03), sx(x - 0.022, x + RUN, YB - 0.022, D, z + R - 0.03, z + R));
    }
    // white strings: beside the main flight and in front of the side one
    const side = [[YS - 0.03, 0], [YB + 0.02, 0], [YB + 0.02, 2.17], [YL + 0.02, 2.17], [YS - 0.03, R + 0.12]];
    add("h_string", "white", `(${poly(side, 0, 0.1)} | rot(90,0,90) | move(${n(s > 0 ? 2.2 : -2.3)},0,0))`);
    const front = [[2.2, 0], [8, 0], [8, G + 0.02], [XE + 0.04, G + 0.02], [XE + 0.04, F + 0.05], [XE - RUN, F + 0.05], [2.2, 2.1 + R + 0.05]].map(([x, z]) => [s * x, z]);
    FRONT.push(s > 0 ? front : [...front].reverse());
  });
}

// ---------------------------------------------------------------- stainless rails
{
  const T = 0.011;
  let k = 0;
  /** A rail between two floor points: handrail, three tubes under it, posts. */
  const rail = (a, b, posts, endPost = true) => {
    const up = (p, h) => [p[0], p[1], p[2] + h];
    const mix = t => a.map((v, i) => v + (b[i] - v) * t);
    add(`h_rail${k++}`, "steel", rod(up(a, 0.98), up(b, 0.98), 0.026), [0.24, 0.47, 0.7].map(h => rod(up(a, h), up(b, h), T)));
    seq(posts + (endPost ? 1 : 0), i => add("h_post", "steel", cyl(0.021, 0.97, ...mix(i / posts), 14), cyl(0.045, 0.012, ...mix(i / posts), 18)));
  };
  both(s => {
    rail([s * 2.08, YS + 0.16, R], [s * 2.08, YL + 0.16, 2.1], 4, false);
    rail([s * 2.08, YL + 0.16, 2.1], [s * 2.08, YB + 0.1, 2.1], 1);
    rail([s * 2.08, YB + 0.1, 2.12], [s * (XE + 0.05), YB + 0.1, F], 4);
    rail([s * 4.6, 3.7, F], [s * 4.6, YB - 0.02, F], 10);
    rail([s * 4.6, YB - 0.02, F], [s * (XE + 0.05), YB - 0.02, F], 1);
  });
  rail([-4.6, 3.7, F], [4.6, 3.7, F], 7);
}

// ---------------------------------------------------------------- doors
function door(reg, w, u, z, width = 1.4) {
  const h = 2.15;
  const top = h + 0.42;
  const c = 0.11;
  hide(w, u - width / 2 - 0.04, u + width / 2 + 0.04, z + 0.002, z + top + 0.04);
  add(`${reg}_casing`, "oak", both(s => wbox(w, c, 0.06, top + c, u + s * (width / 2 + c / 2), 0.03, z + (top + c) / 2)), wbox(w, width, 0.06, c, u, 0.03, z + top + c / 2), wbox(w, width, 0.05, 0.07, u, 0.025, z + h + 0.035));
  art(reg, "door", w, width, h, u, z + h / 2, 0.012, 0.024);
  add(`${reg}_pane`, "pane", wbox(w, width, 0.012, top - h - 0.07, u, 0.008, z + h + 0.07 + (top - h - 0.07) / 2));
  add(`${reg}_casing`, "oak", wbox(w, 0.035, 0.03, top - h - 0.07, u + width * 0.157, 0.018, z + h + 0.07 + (top - h - 0.07) / 2));
}

// ---------------------------------------------------------------- walls of the ground floor
["L", "R"].forEach(w => {
  door("h", w, 2.35, 0);
  door("h", w, 14.1, 0);
  (w === "L" ? [[0.25, 1.4], [3.35, 4.65], [11.75, 13.1], [15.1, 16.95]] : [[0.25, 1.4], [3.35, 6.35], [6.6, 9.6], [9.85, 13.1], [15.1, 16.95]]).forEach(([a, b]) => {
    panel("h", w, a, b, 0.2, 0.86, { prof: THIN });
    panel("h", w, a, b, 0.98, 3.5);
  });
  [2.35, 14.1].forEach(u => panel("h", w, u - 0.8, u + 0.8, 2.82, 3.5, { prof: THIN }));
  add("h_cornice", "white", cornice(w, 0, YB, G));
  add("h_skirt", "ochre", [[0, 1.54], [3.16, 13.29], [14.91, YB]].map(([a, b]) => wbox(w, b - a, 0.018, 0.1, (a + b) / 2, 0.009, 0.05)));
});
// the case with the awards of the gymnasium: dark frame, white back, glass shelves, a sign with gold letters
{
  const [a, b] = [4.9, 11.5];
  const [u, len, d] = [(a + b) / 2, b - a, 0.42];
  hide("L", a + 0.02, b - 0.02, 0.002, 3.4);
  add("h_caseback", "white", wbox("L", len - 0.1, 0.02, 2.4, u, 0.01, 1.65));
  add("h_case", "wenge", wbox("L", len, d, 0.45, u, d / 2, 0.225), wbox("L", len, d + 0.03, 0.56, u, (d + 0.03) / 2, 3.14), seq(7, i => wbox("L", 0.06, d, 2.41, a + 0.03 + (i * (len - 0.06)) / 6, d / 2, 1.655)));
  add("h_shelf", "glass", [0.96, 1.45, 1.94, 2.42].map(z => wbox("L", len - 0.1, d - 0.08, 0.012, u, d / 2, z)), wbox("L", len - 0.08, 0.01, 2.4, u, d - 0.012, 1.655));
  add("h_clip", "steel", seq(6, i => [0.62, 1.2, 1.7, 2.2, 2.68].flatMap(z => both(k => (([x, y]) => `cyl(0.016,0.012, segs=12, axis=x, at=${pt(x, y, z)})`)(at("L", a + 0.03 + ((i + 0.5) * (len - 0.06)) / 6 + k * 0.46, d)))))
  );
}
art("h", "suzani2", "L", 0.6, 1.667, 4.0, 2.24);
art("h", "suzani1", "L", 0.6, 1.667, 12.42, 2.24);
art("h", "suzani1", "L", 0.7, 1.944, 16.02, 2.24);
art("h", "stand3", "R", 2.3, 1.346, 4.85, 2.25);
[7.5, 8.7].forEach((u, i) => art("h", `suzani${2 - i}`, "R", 0.72, 2.0, u, 2.24));
art("h", "stand1", "R", 2.3, 1.346, 11.47, 2.25);
art("h", "suzani2", "R", 0.7, 1.944, 16.02, 2.24);
// under the side flights: a door on the left, an emblem on the right
door("h", "U", -5.0, 0);
panel("h", "U", -7.8, -6.05, 0.98, 3.4);
panel("h", "U", -7.8, -6.05, 0.2, 0.86, { prof: THIN });
panel("h", "U", 4.35, 7.65, 0.98, 3.2);
panel("h", "U", 4.35, 7.65, 0.2, 0.86, { prof: THIN });
disc("h", "disc2", "U", 0.8, 6.0, 2.09);

// ---------------------------------------------------------------- walls of the second floor
["L", "R"].forEach(w => {
  const doors = w === "L" ? [5.4, 10.5, 15.4] : [5.4, 15.4];
  doors.forEach(u => door("h", w, u, F));
  const runs = w === "L" ? [[0.3, 2.2], [2.4, 4.4], [6.4, 9.5], [11.5, 14.4], [16.4, 19.2]] : [[0.3, 2.2], [2.4, 4.4], [6.4, 8.55], [12.45, 14.4], [16.4, 19.2]];
  runs.forEach(([a, b]) => {
    panel("h", w, a, b, F + 0.2, F + 0.86, { prof: THIN });
    panel("h", w, a, b, F + 0.98, F + 3.7);
  });
  doors.forEach(u => panel("h", w, u - 0.8, u + 0.8, F + 2.82, F + 3.7, { prof: THIN }));
  add("h_cornice", "white", cornice(w, 0, D, S));
  const gaps = [0, ...doors.flatMap(u => [u - 0.81, u + 0.81]), D];
  if (w === "R") gaps.splice(3, 0, 8.7, 12.3);
  for (let i = 0; i < gaps.length; i += 2) add("h_skirt2", "ochre", wbox(w, gaps[i + 1] - gaps[i], 0.018, 0.1, (gaps[i] + gaps[i + 1]) / 2, 0.009, F + 0.05));
});
art("h", "suzani1", "L", 0.76, 2.11, 3.4, F + 2.34);
art("h", "stand3", "L", 2.3, 1.346, 7.95, F + 2.34);
art("h", "suzani2", "L", 0.76, 2.11, 12.95, F + 2.34);
art("h", "suzani2", "R", 0.76, 2.11, 3.4, F + 2.34);
art("h", "suzani1", "R", 0.76, 2.11, 7.47, F + 2.34);
art("h", "suzani1", "R", 0.76, 2.11, 13.42, F + 2.34);
// the opening into the corridor
add("h_portal", "white", both(s => span(7.9, 8.34, 10.5 + s * 1.6 - (s > 0 ? 0.02 : 0.16), 10.5 + s * 1.6 + (s > 0 ? 0.16 : 0.02), F, H + 0.14)), span(7.9, 8.34, 8.92, 12.08, H - 0.02, H + 0.14));

// ---------------------------------------------------------------- mosaic over the landing
panel("h", "B", -1.95, 1.95, 2.72, 3.62, { field: null });
art("h", "mosaic", "B", 3.68, 0.68, 0, 3.17, 0.006, 0.012);
[[0, 5.55, 3.9, 2.9, "seal", 1.02], [-4.55, 6.15, 3.1, 2.6, "disc1", 0.86], [4.55, 6.15, 3.1, 2.6, "disc2", 0.86]].forEach(([x, z, su, sz, key, r]) => {
  panel("h", "B", x - su / 2, x + su / 2, z - sz / 2, z + sz / 2, { field: null });
  art("h", "mosaic", "B", su - 0.228, sz - 0.228, x, z, 0.006, 0.012);
  disc("h", key, "B", r, x, z, 0.03);
});
add("h_cornice", "white", cornice("B", -8, 8, S), cornice("FR", -8, 8, S));

// a clock on the beam over the stairs
{
  const [x, y, z] = [-2.55, 12.56, 6.75];
  add("h_clock", "black", box(1.5, 0.09, 0.44, x, y, z));
  add("h_clock", "steel", both(s => rod([x + s * 0.55, y, z + 0.2], [x + s * 0.55, y, S], 0.008)));
  const seg = { a: [0, 0.13, 1], b: [0.075, 0.065, 0], c: [0.075, -0.065, 0], d: [0, -0.13, 1], e: [-0.075, -0.065, 0], f: [-0.075, 0.065, 0], g: [0, 0, 1] };
  [["-0.5", "bc", ""], ["-0.22", "abc", "def"], ["0.22", "ab", "dge"], ["0.5", "bc", "fg"]].forEach(([dx, p, q]) => [...(p + q)].forEach(k => {
    const [sx, sz, flat] = seg[k];
    add("h_digit", "digit", flat ? box(0.13, 0.012, 0.026, x + +dx + sx, y - 0.048, z + sz) : box(0.026, 0.012, 0.11, x + +dx + sx, y - 0.048, z + sz));
  }));
  add("h_digit", "digit", both(s => box(0.03, 0.012, 0.03, x, y - 0.048, z + s * 0.06)));
}

// ---------------------------------------------------------------- entrance: dark doors with gold scrolls
{
  const y = -0.1;
  const bar = (x0, x1, z0, z1, d = 0.1) => span(x0, x1, y - d / 2, y + d / 2, z0, z1);
  add("h_entry", "wenge", bar(-2.7, 2.7, 3.0, 3.1, 0.16), both(s => bar(s * 2.65 - 0.05, s * 2.65 + 0.05, 0, 3.0, 0.16)), bar(-2.6, 2.6, 2.4, 2.52, 0.14), [-1.3, 0, 1.3].map(x => bar(x - 0.07, x + 0.07, 2.52, 3.0, 0.13)));
  [-1.95, -0.65, 0.65, 1.95].forEach(x => {
    const [a, b] = [x - 0.645, x + 0.645];
    add("h_entry", "wenge", bar(a, a + 0.13, 0, 2.4), bar(b - 0.13, b, 0, 2.4), bar(a + 0.13, b - 0.13, 0, 0.14), bar(a + 0.13, b - 0.13, 0.86, 1.0), bar(a + 0.13, b - 0.13, 2.27, 2.4), bar(a + 0.13, b - 0.13, 0.14, 0.86, 0.05));
    add("h_art_scroll", "art", box(1.0, 0.012, 0.7, x, y + 0.03, 0.5));
    add("h_glass", "glass", box(1.02, 0.012, 1.26, x, y, 1.63), box(1.16, 0.012, 0.46, x, y, 2.76));
    add("h_handle", "steel", rod([x + (x === -1.95 || x === 0.65 ? 0.56 : -0.56), y + 0.1, 1.0], [x + (x === -1.95 || x === 0.65 ? 0.56 : -0.56), y + 0.1, 1.5], 0.014));
  });
  // casing with a heavy cornice
  add("h_entry", "wenge", both(s => span(s * 2.8 - 0.12, s * 2.8 + 0.12, -0.02, 0.07, 0, 3.12)), span(-2.98, 2.98, -0.02, 0.09, 3.1, 3.28), span(-3.06, 3.06, -0.02, 0.15, 3.28, 3.36));
  // white plastic windows with striped blinds and radiators
  const sash = (x0, x1, z0, z1, cols, bars) => {
    const t = 0.06;
    add("h_sash", "white", [z0 + t / 2, z1 - t / 2].map(z => box(x1 - x0, 0.08, t, (x0 + x1) / 2, y, z)), seq(cols + 1, i => box(t, 0.08, z1 - z0 - 2 * t, x0 + t / 2 + (i * (x1 - x0 - t)) / cols, y, (z0 + z1) / 2)), bars.map(z => box(x1 - x0 - 2 * t, 0.07, 0.06, (x0 + x1) / 2, y, z)));
    add("h_glass", "glass", box(x1 - x0 - 0.02, 0.01, z1 - z0 - 0.02, (x0 + x1) / 2, y - 0.02, (z0 + z1) / 2));
  };
  both(s => {
    const x = s * 6.2;
    sash(x - 0.85, x + 0.85, 0.9, 3.0, 2, []);
    add("h_blind", "blind", span(x - 0.84, x + 0.84, -0.03, -0.02, 1.02, 2.98));
    add("h_sill", "white", box(1.86, 0.24, 0.04, x, 0.02, 0.88));
    radiator("h", "FR", x, 0, 1.5);
    panel("h", "FR", Math.min(s * 3.25, s * 5.1), Math.max(s * 3.25, s * 5.1), 0.98, 3.5);
    panel("h", "FR", Math.min(s * 3.25, s * 5.1), Math.max(s * 3.25, s * 5.1), 0.2, 0.86, { prof: THIN });
  });
  add("h_cornice", "white", cornice("FR", -8, 8, G));
  FW.forEach((x, i) => {
    sash(x - 0.95, x + 0.95, 4.95, 8.05, 2, [7.05]);
    const low = [6.6, 6.3, 6.45, 6.3, 6.6][i];
    add("h_blind", "blind", span(x - 0.94, x + 0.94, -0.03, -0.02, low, 8.03));
    add("h_sill", "white", box(2.1, 0.24, 0.04, x, 0.02, 4.93));
    radiator("h", "FR", x, F, 1.5);
  });
  [-6.9, -4.12, -1.37, 1.37, 4.12, 6.9].forEach(x => panel("h", "FR", x - 0.3, x + 0.3, F + 0.98, F + 3.7, { prof: THIN }));
}
function radiator(reg, w, u, z, len) {
  // ribs as one zigzag, so the front is one piece of the light map
  const k = Math.round(len / 0.08);
  const teeth = seq(2 * k + 1, i => [-len / 2 + (i * len) / (2 * k), i % 2 ? 0.115 : 0.085]);
  const pts = [[-len / 2, 0.03], [len / 2, 0.03], ...teeth.reverse()];
  const [x, y] = at(w, u, 0);
  const turn = { "y+": 0, "x-": 90 }[WALL[w][0]];
  add(`${reg}_radiator`, "white", `(${poly(pts, 0, 0.5)} | rot(0,0,${turn}) | move(${n(x)},${n(y)},${n(z + 0.14)}))`);
}

// ---------------------------------------------------------------- corridor of the second floor
{
  const [x0, x1] = [8.3, 26];
  const mid = 10.5;
  const NX = [11.4, 16.6, 21.8];
  const SX = [14.0, 19.2];
  add("w_floor", "tile", span(8, x1, 8.9, 12.1, F - 0.1, F));
  add("w_line", "ochre", span(x0, x1, 8.9, 9.38, F - 0.004, F + 0.003), span(x0, x1, 11.62, 12.1, F - 0.004, F + 0.003), [9.0, 13.2, 17.4, 21.6, 25.6].map(x => span(x - 0.24, x + 0.24, 9.38, 11.62, F - 0.004, F + 0.003)));
  add("w_ceiling", "checker", span(x0, x1, 8.6, 12.4, H, H + 0.2));
  add("w_edge", "white", [9.0, 12.0].map(y => span(x0, x1, y - (y < mid ? 0.1 : 0), y + (y < mid ? 0 : 0.1), H - 0.03, H + 0.01)));
  add("w_beam", "white", [11.7, 15.9, 20.1, 24.3].map(x => span(x - 0.15, x + 0.15, 8.9, 12.1, H - 0.2, H + 0.01)));
  [9.9, 12.9, 15.3, 17.7, 19.5, 22.5, 25.5].forEach(x => {
    add("w_lamp", "lamp", box(0.56, 0.56, 0.016, x, mid, H - 0.004));
    add("w_rim", "white", both(s => [box(0.6, 0.022, 0.02, x, mid + s * 0.29, H - 0.004), box(0.022, 0.556, 0.02, x + s * 0.29, mid, H - 0.004)]).flat());
    INFO.lamps.push([x, mid, H - 0.05, 0.56, 0.56, 58]);
  });
  add("w_cornice", "white", cornice("N", x0, x1, H - 0.02, 0.1), cornice("S", x0, x1, H - 0.02, 0.1));
  const side = (w, doors, runs) => {
    doors.forEach(x => door("w", w, x, F));
    runs.forEach(([a, b]) => {
      panel("w", w, a, b, F + 0.2, F + 0.86, { prof: THIN });
      panel("w", w, a, b, F + 0.98, F + 3.05);
    });
    const gaps = [x0, ...doors.flatMap(u => [u - 0.81, u + 0.81]), x1];
    for (let i = 0; i < gaps.length; i += 2) add("w_skirt", "ochre", wbox(w, gaps[i + 1] - gaps[i], 0.018, 0.1, (gaps[i] + gaps[i + 1]) / 2, 0.009, F + 0.05));
    doors.forEach(u => panel("w", w, u - 0.8, u + 0.8, F + 2.76, F + 3.05, { prof: THIN }));
  };
  side("N", NX, [[8.6, 10.4], [12.4, 15.6], [17.6, 20.8], [22.8, 25.75]]);
  side("S", SX, [[8.6, 10.7], [10.9, 13.0], [15.0, 18.2], [20.2, 22.9], [23.1, 25.75]]);
  art("w", "suzani1", "N", 0.62, 1.722, 9.5, F + 2.01);
  art("w", "stand2", "N", 2.5, 1.4625, 14.0, F + 2.01);
  art("w", "stand1", "N", 2.5, 1.4625, 19.2, F + 2.01);
  [23.65, 24.9].forEach((x, i) => art("w", `suzani${i + 1}`, "N", 0.62, 1.722, x, F + 2.01));
  art("w", "suzani2", "S", 0.62, 1.722, 9.65, F + 2.01);
  art("w", "suzani1", "S", 0.62, 1.722, 11.95, F + 2.01);
  art("w", "stand3", "S", 2.5, 1.4625, 16.6, F + 2.01);
  art("w", "suzani2", "S", 0.62, 1.722, 21.55, F + 2.01);
  disc("w", "disc2", "S", 0.66, 24.42, F + 2.01);
  // the window at the end
  {
    const x = x1 + 0.1;
    const t = 0.06;
    add("w_sash", "white", [F + 0.98, F + 2.72].map(z => box(0.08, 1.6, t, x, mid, z)), [-1, 0, 1].map(k => box(0.08, t, 1.68, x, mid + k * 0.77, F + 1.85)));
    add("w_glass", "glass", box(0.01, 1.58, 1.78, x + 0.02, mid, F + 1.85));
    add("w_blind", "blind", span(x1 + 0.02, x1 + 0.03, mid - 0.79, mid + 0.79, F + 1.75, F + 2.73));
    add("w_sill", "white", box(0.24, 1.76, 0.04, x1 - 0.02, mid, F + 0.93));
    radiator("w", "E", mid, F, 1.5);
  }
}

// ---------------------------------------------------------------- the walls themselves
{
  const rect = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]];
  const top = S + 0.02;
  const back = [[0, 0], [YB + 0.1, 0], [YB + 0.1, F - 0.05], [D, F - 0.05], [D, top], [0, top]];
  wall("h_left", "L", back);
  wall("h_right", "R", back, [rect(8.9, 12.1, F, H)]);
  wall("h_back", "B", [[-8, F - 0.05], [-XE, F - 0.05], [-2.2, 2.05], [2.2, 2.05], [XE, F - 0.05], [8, F - 0.05], [8, top], [-8, top]]);
  wall("h_front", "FR", rect(-8, 8, 0, top), [rect(-2.7, 2.7, 0.002, 3.1), ...both(s => rect(s * 6.2 - 0.85, s * 6.2 + 0.85, 0.9, 3.0)), ...FW.map(x => rect(x - 0.95, x + 0.95, 4.95, 8.05))]);
  FRONT.forEach(p => {
    const [a, b] = [Math.min(...p.map(q => q[0])), Math.max(...p.map(q => q[0]))];
    add("h_under", "white", hang("U", poly(p, -0.1, 0, HOLES.U.filter(h => h[0][0] > a && h[1][0] < b))));
  });
  wall("w_north", "N", rect(8.3, 26, F, H));
  wall("w_south", "S", rect(8.3, 26, F, H));
  wall("w_end", "E", rect(8.9, 12.1, F, H), [rect(9.7, 11.3, F + 0.95, F + 2.75)]);
}

// ---------------------------------------------------------------- plants in clay pots
INFO.plants = [
  [-3.4, 0.8, 0, 1.15], [3.4, 0.8, 0, 1.15], [-3.05, 12.2, 0, 1.05], [3.05, 12.2, 0, 1.05], [7.45, 13.0, 0, 1], [-7.45, 13.0, 0, 1],
  [-7.4, 0.7, F, 1.1], [7.4, 0.7, F, 1.1], [-7.4, 9.75, F, 0.95], [7.4, 13.0, F, 0.95], [25.45, 9.4, F, 1], [25.45, 11.6, F, 1]
];
INFO.plants.forEach(([x, y, z, k]) =>
  add(`${z && x > 8 ? "w" : "h"}_pot`, "clay", move(lathe([[0, 0], [0.15, 0], [0.205, 0.33], [0.232, 0.335], [0.24, 0.42], [0.215, 0.42], [0.205, 0.38], [0, 0.38]].map(p => p.map(v => v * k)), 36), x, y, z))
);

write(new URL("interior.sculta", import.meta.url), "Generated by models/interior.mjs. Inside of the gymnasium, metres, z up.\n# Build: npx sculta-3d eval --strict --scene --out interior.glb interior.sculta");
fs.writeFileSync(new URL("build/hall.json", import.meta.url), JSON.stringify(INFO));
console.log(`${INFO.leds.length} strips of blue light, ${INFO.lamps.length} lamps, ${INFO.spots.length} spots`);
