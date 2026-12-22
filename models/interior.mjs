// Writes interior.sculta: the grand hall, the staircase, the gallery and the
// second-floor corridor of the gymnasium. Build it with
//   node models/interior.mjs
//   npx sculta-3d eval --strict --scene --out interior.glb models/interior.sculta
// Metres, z up, the entrance doors are at y = 0 and the hall runs toward +y.
// Finishes follow photos of the school; the layout is a model, not a survey.
import { n, pt, box, span, cyl, move, lathe, rod, poly, cut, both, seq, model } from "./kit.mjs";

const F = 4.2; // second floor
const C = 8.8; // hall ceiling
const D = 19.4; // hall depth
const STEPS = 13;
const R = 2.1 / STEPS;
const RUN = 0.32;
const YS = 12.6; // first step
const YL = YS + 12 * RUN; // landing
const YB = 17.1; // front edge of the side flights
const XE = 2.2 + 12 * RUN; // where the side flights meet the gallery

const MAT = {
  floor: "color=(0.90,0.88,0.84), roughness=0.12",
  honey: "color=(0.70,0.47,0.22), roughness=0.14",
  emperador: "color=(0.20,0.13,0.10), roughness=0.14",
  stucco: "color=(0.93,0.90,0.84), roughness=0.8",
  white: "color=(0.95,0.94,0.91), roughness=0.55",
  marble: "color=(0.90,0.88,0.85), roughness=0.16",
  walnut: "color=(0.36,0.21,0.12), roughness=0.42",
  fluted: "color=(0.34,0.20,0.12), roughness=0.45",
  leather: "color=(0.55,0.42,0.30), roughness=0.5",
  carpet: "color=(0.16,0.165,0.18), roughness=1",
  pot: "color=(0.94,0.93,0.90), roughness=0.3",
  shade: "color=(0.86,0.80,0.70), roughness=0.9",
  caseback: "color=(0.90,0.88,0.84), roughness=0.6",
  gold: "color=(0.90,0.76,0.52), metallic=1, roughness=0.2",
  bronze: "color=(0.10,0.085,0.075), metallic=0.8, roughness=0.36",
  glass: "color=(0.86,0.94,0.93), alpha=0.14, roughness=0.03",
  led: "color=(1,0.95,0.85), emissive=(1,0.86,0.66), emissive_strength=6",
  lamp: "color=(1,0.97,0.9), emissive=(1,0.92,0.78), emissive_strength=10",
  lattice: "color=(0.80,0.63,0.32), metallic=0.6, roughness=0.35",
  seal: "color=(0.9,0.9,0.9), roughness=0.5"
};

const { add, write } = model(MAT);

// a box in the plane of a wall: along it, out of it, up
const WALL = {
  L: (u, o) => [-8 + o, u], R: (u, o) => [8 - o, u], B: (u, o) => [u, D - o], FR: (u, o) => [u, o],
  N: (u, o) => [u, 12.1 - o], S: (u, o) => [u, 8.9 + o], E: (u, o) => [26 - o, u]
};
const alongX = { B: 1, FR: 1, N: 1, S: 1 };
function wbox(w, su, so, sz, u, o, z) {
  const [x, y] = WALL[w](u, o);
  return alongX[w] ? box(su, so, sz, x, y, z) : box(so, su, sz, x, y, z);
}
const wpt = (w, u, o, z) => [...WALL[w](u, o), z];
// rectangular moulding on a wall
const frame = (w, su, sz, u, z, t = 0.05, o = 0.02) => [
  ...both(s => wbox(w, su, o, t, u, o / 2, z + (s * (sz - t)) / 2)),
  ...both(s => wbox(w, t, o, sz - 2 * t, u + (s * (su - t)) / 2, o / 2, z))
];

// ---------------------------------------------------------------- floors
add("h_floor", "floor", box(16, D, 0.1, 0, D / 2, -0.05));
{
  const ring = (w, h, t, cy) => [
    ...both(s => box(w, t, 0.006, 0, cy + (s * (h - t)) / 2, 0.001)),
    ...both(s => box(t, h - 2 * t, 0.006, (s * (w - t)) / 2, cy, 0.001))
  ];
  add("h_inlay", "emperador", ring(8.2, 7.8, 0.34, 7.9));
  add("h_inlay", "honey", ring(7.3, 6.9, 0.12, 7.9));
  add("h_rose", "emperador", move("pipe(2.1,1.86,0.006, segs=96)", 0, 7.9, 0.001));
  const star = (a, b, k) => seq(16, i => [(i % 2 ? b : a) * Math.cos((Math.PI * (i + k)) / 8), (i % 2 ? b : a) * Math.sin((Math.PI * (i + k)) / 8)]);
  add("h_rose", "honey", move("pipe(1.79,1.7,0.006, segs=96)", 0, 7.9, 0.001), move(poly(star(1.62, 0.9, 0), -0.002, 0.004), 0, 7.9, 0));
  add("h_star", "emperador", move(poly(star(0.82, 0.46, 0), -0.002, 0.006), 0, 7.9, 0));
}
add("h_mat", "carpet", box(5.2, 1.7, 0.02, 0, 1.15, 0.01));

const deck = [[-8, 0], [8, 0], [8, D], [XE, D], [XE, YB], [4.5, YB], [4.5, 3.6], [-4.5, 3.6], [-4.5, YB], [-XE, YB], [-XE, D], [-8, D]];
add("h_slab", "white", poly(deck, 3.75, 4.16));
add("h_floor2", "floor", poly(deck, 4.16, F));
const mid = (YB + 3.6) / 2;
[[0.05, 4.1], [0.03, 3.8]].forEach(([t, z]) =>
  add("h_fascia", "gold", both(s => box(0.02, YB - 3.6, t, s * 4.49, mid, z)), box(9, 0.02, t, 0, 3.61, z))
);
add("h_fascia", "led", both(s => box(0.03, YB - 3.7, 0.02, s * 4.62, mid, 3.745)), box(9.2, 0.03, 0.02, 0, 3.48, 3.745));
// downlights under the gallery and the soffit
const spots = [];
both(s => seq(8, i => spots.push([s * 6.5, 4.6 + i * 1.65, 3.75])));
seq(7, i => spots.push([-6 + i * 2, 1.8, 3.75]));
both(s => seq(8, i => spots.push([s * 6.4, 4.6 + i * 1.65, 8.3])));
seq(7, i => spots.push([-6 + i * 2, 1.7, 8.3]));
seq(5, i => spots.push([-5 + i * 2.5, 18.2, 8.3]));
add("h_spot", "lamp", spots.map(([x, y, z]) => cyl(0.055, 0.012, x, y, z - 0.01, 20)));
add("h_spot", "gold", spots.map(([x, y, z]) => move("pipe(0.075,0.057,0.018, segs=14)", x, y, z - 0.008)));

// ---------------------------------------------------------------- shell
const FW = [-5.5, -2.75, 0, 2.75, 5.5]; // tall windows over the entrance
add("h_front", "stucco", cut(span(-8.3, 8.3, -0.3, 0, -0.1, 8.9), [
  span(-2.7, 2.7, -1, 1, -0.05, 3.1), ...both(s => span(s * 6 - 0.85, s * 6 + 0.85, -1, 1, 0.8, 3.1)),
  ...FW.map(x => span(x - 0.95, x + 0.95, -1, 1, 4.65, 8.05))
]));
add("h_right", "stucco", cut(span(8, 8.3, 0, D, -0.1, 8.9), [span(7, 9, 8.9, 12.1, F, 7.5)]));
add("h_left", "stucco", span(-8.3, -8, 0, D, -0.1, 8.9));
add("h_back", "stucco", span(-8.3, 8.3, D, D + 0.3, -0.1, 8.9));
add("h_under", "marble", both(s => span(Math.min(s * XE, s * 8), Math.max(s * XE, s * 8), YB, YB + 0.14, 0, 3.75)));

add("h_ceiling", "white", span(-8, 8, 0, D, C, C + 0.2));
add("h_soffit", "white", poly([[-8, 0], [8, 0], [8, D], [-8, D]], 8.3, 8.45, [[[-4.3, 3.4], [4.3, 3.4], [4.3, 17], [-4.3, 17]]]));
add("h_lip", "white", both(s => box(0.06, 13.6, 0.14, s * 4.27, 10.2, 8.44)), box(8.48, 0.06, 0.14, 0, 3.43, 8.44), box(8.48, 0.06, 0.14, 0, 16.97, 8.44));
add("h_lip", "gold", both(s => box(0.02, 13.64, 0.04, s * 4.23, 10.2, 8.4)), box(8.44, 0.02, 0.04, 0, 3.47, 8.4), box(8.44, 0.02, 0.04, 0, 16.93, 8.4));
add("h_cove", "led", both(s => box(0.05, 13.4, 0.03, s * 4.5, 10.2, 8.47)), box(8.6, 0.05, 0.03, 0, 3.2, 8.47), box(8.6, 0.05, 0.03, 0, 17.2, 8.47));
{
  const xs = [-2.9, 0, 2.9];
  const ys = [4.72, 7.465, 10.2, 12.935, 15.68];
  add("h_beam", "white", [-1.45, 1.45].map(x => box(0.2, 15, 0.15, x, 10.2, C - 0.07)), [6.1, 8.83, 11.57, 14.3].flatMap(y => [[-3.6, 4.1], [0, 2.7], [3.6, 4.1]].map(([x, w]) => box(w, 0.2, 0.15, x, y, C - 0.07))));
  add("h_coffer", "gold", xs.flatMap(x => ys.flatMap(y => [
    ...both(s => box(2.3, 0.025, 0.02, x, y + s * 0.95, C - 0.01)), ...both(s => box(0.025, 1.875, 0.02, x + s * 1.137, y, C - 0.01))
  ])));
}

// ---------------------------------------------------------------- columns
const colY = [3.98, 8.1, 12.25, 16.4];
[[0, 3.75], [F, 4.1]].forEach(([z, h]) =>
  both(s =>
    colY.forEach(y => {
      const at = p => move(p, s * 4.95, y, z);
      add("h_column", "marble", at(lathe([[0, 0.2], [0.285, 0.2], [0.285, 1.2], [0.265, h - 0.42], [0, h - 0.42]], 48)));
      add("h_column", "gold", at(lathe([[0, 0], [0.38, 0], [0.38, 0.09], [0.345, 0.11], [0.345, 0.15], [0.305, 0.2], [0, 0.2]], 40)));
      add("h_column", "gold", at(lathe([[0, h - 0.42], [0.28, h - 0.42], [0.28, h - 0.37], [0.267, h - 0.35], [0.272, h - 0.2], [0.35, h - 0.1], [0.35, h - 0.07], [0, h - 0.07]], 40)));
      add("h_abacus", "white", box(0.78, 0.78, 0.07, s * 4.95, y, z + h - 0.035));
    })
  )
);

// ---------------------------------------------------------------- staircase
{
  const y0 = YS + RUN / 2;
  add("h_riser", "marble", box(4.9, RUN, R - 0.04, 0, y0, (R - 0.04) / 2), both(s => cyl(RUN / 2, R - 0.04, s * 2.45, y0, 0)));
  add("h_tread", "marble", box(4.9, RUN + 0.05, 0.04, 0, y0, R - 0.02), both(s => cyl(RUN / 2 + 0.025, 0.04, s * 2.45, y0, R - 0.04)));
  for (let i = 1; i < STEPS; i++) {
    const y = YS + i * RUN;
    add("h_riser", "marble", span(-2.2, 2.2, y, i === 12 ? D : y + RUN + 0.01, i * R - 0.04, (i + 1) * R - 0.04));
    add("h_tread", "marble", span(-2.2, 2.2, y - 0.03, i === 12 ? D : y + RUN, (i + 1) * R - 0.04, (i + 1) * R));
    add("h_step", "led", box(4.2, 0.012, 0.012, 0, y - 0.008, (i + 1) * R - 0.047));
  }
  // the closed sides of the flight
  add("h_string", "marble", both(s => span(Math.min(s * 2.2, s * 2.24), Math.max(s * 2.2, s * 2.24), YS + RUN, YB, 0, R - 0.02)));
  for (let i = 1; i < STEPS; i++) add("h_core", "marble", span(-2.19, 2.19, YS + i * RUN + 0.02, YB + 0.1, Math.max(0, (i - 1) * R - 0.05), i * R - 0.041));
  both(s => {
    const sx = (a, b, ...rest) => span(Math.min(s * a, s * b), Math.max(s * a, s * b), ...rest);
    add("h_side", "marble", sx(2.2, XE, YB, D, 0, 2.06));
    for (let i = 0; i < 12; i++) {
      const x = 2.2 + i * RUN;
      const z = 2.1 + i * R;
      add("h_side", "marble", sx(x, XE, YB, D, z - 0.04, z + R - 0.04));
      add("h_tread2", "marble", sx(x - 0.03, x + RUN, YB, D, z + R - 0.04, z + R));
      add("h_step", "led", box(0.012, D - YB - 0.3, 0.012, s * (x - 0.008), (YB + D) / 2, z + R - 0.047));
    }
  });
}

// ---------------------------------------------------------------- railings
{
  const up = F + 1.02;
  both(s => {
    add("h_rail", "gold",
      rod([s * 2.1, YS + 0.1, R + 0.95], [s * 2.1, YL + 0.16, 3.05]), rod([s * 2.1, YL + 0.13, 3.05], [s * 2.1, YB + 0.09, 3.05]),
      rod([s * 2.1, YB + 0.09, 3.05], [s * XE, YB + 0.09, F + 0.95]), rod([s * 4.6, 3.66, up], [s * 4.6, YB - 0.06, up]),
      rod([s * 4.58, YB - 0.06, up], [s * XE, YB - 0.06, up]));
    add("h_shoe", "gold", box(0.05, YB - 3.72, 0.07, s * 4.6, mid, F + 0.035), box(XE - 4.6, 0.05, 0.07, (s * (XE + 4.6)) / 2, YB - 0.06, F + 0.035));
    seq(5, k => add("h_post", "gold", cyl(0.019, 0.95, s * 2.1, YS + 0.16 + k * 3 * RUN, Math.min(13, 1 + k * 3) * R, 14)));
    seq(4, k => add("h_post", "gold", cyl(0.019, 0.95, s * (2.36 + k * 3 * RUN), YB + 0.09, 2.1 + (1 + k * 3) * R, 14)));
    add("h_newel", "gold", move(lathe([[0, 0], [0.075, 0], [0.075, 0.05], [0.045, 0.08], [0.04, 0.9], [0.06, 0.94], [0.06, 0.97], [0.035, 1], [0.075, 1.07], [0.075, 1.11], [0.03, 1.17], [0, 1.17]], 28), s * 2.1, YS + 0.12, R));
    const side = `(${poly([[YS + 0.24, R + 0.14], [YL, 2.19], [YL, 2.96], [YS + 0.24, R + 0.91]], -0.006, 0.006)} | rot(90,0,0) | rot(0,0,90))`;
    const slope = [[2.24, 2.3], [XE - 0.06, F + 0.1], [XE - 0.06, F + 0.86], [2.24, 3.02]].map(([x, z]) => [s * x, z]);
    add("h_guard", "glass", move(side, s * 2.1, 0, 0), move(`(${poly(s > 0 ? slope : slope.reverse(), -0.006, 0.006)} | rot(90,0,0))`, 0, YB + 0.09, 0));
    seq(8, k => add("h_guard", "glass", box(0.012, 1.62, 0.9, s * 4.6, 4.52 + k * 1.655, F + 0.5)));
    add("h_guard", "glass", box(XE - 4.7, 0.012, 0.9, (s * (XE + 4.62)) / 2, YB - 0.06, F + 0.5));
  });
  add("h_rail", "gold", rod([-4.62, 3.68, up], [4.62, 3.68, up]));
  add("h_shoe", "gold", box(9.2, 0.05, 0.07, 0, 3.68, F + 0.035));
  seq(5, k => add("h_guard", "glass", box(1.8, 0.012, 0.9, (k - 2) * 1.83, 3.68, F + 0.5)));
}

// ---------------------------------------------------------------- doors
function door(region, w, u, z, width = 1.7, height = 2.5) {
  add(`${region}_door`, "bronze", both(s => wbox(w, 0.07, 0.12, height + 0.07, u + s * (width / 2 + 0.035), 0.06, z + (height + 0.07) / 2)), wbox(w, width, 0.12, 0.07, u, 0.06, z + height + 0.035));
  both(s => {
    const c = u + (s * width) / 4;
    add(`${region}_door`, "walnut", wbox(w, width / 2 - 0.006, 0.06, height - 0.012, c, 0.03, z + height / 2));
    add(`${region}_door`, "gold", [0.34, 2.1].map(v => wbox(w, width / 2 - 0.05, 0.004, 0.014, c, 0.061, z + v)));
    const h = u + s * 0.09;
    add(`${region}_handle`, "gold", rod(wpt(w, h, 0.12, z + 0.75), wpt(w, h, 0.12, z + 1.75), 0.013), [0.85, 1.65].map(v => rod(wpt(w, h, 0.05, z + v), wpt(w, h, 0.12, z + v), 0.009)));
  });
}
const sconce = (region, w, u, z, h = 1.1) => {
  add(`${region}_sconce`, "gold", wbox(w, 0.1, 0.03, h + 0.12, u, 0.015, z));
  add(`${region}_sconce`, "lamp", wbox(w, 0.036, 0.034, h, u, 0.045, z));
};

// ---------------------------------------------------------------- ground floor walls
["L", "R"].forEach(w => {
  door("h", w, 2.35, 0);
  door("h", w, 14.1, 0);
  // marble slabs with gold strips between them
  [[0.02, 1.42], [3.28, 4.5], [11.9, 13.17], [15.03, 17.08]].forEach(([a, b]) => {
    add("h_clad", "marble", wbox(w, b - a, 0.03, 3.6, (a + b) / 2, 0.015, 1.8));
    [a + 0.01, b - 0.01].forEach(u => add("h_clad", "gold", wbox(w, 0.02, 0.045, 3.6, u, 0.0225, 1.8)));
  });
  add("h_over", "marble", [2.35, 14.1].map(u => wbox(w, 1.84, 0.03, 3.6 - 2.57, u, 0.015, 2.57 + (3.6 - 2.57) / 2)));
  add("h_skirt", "bronze", [[0.02, 1.42], [3.28, 4.5], [11.9, 13.17], [15.03, 17.08]].map(([a, b]) => wbox(w, b - a, 0.05, 0.1, (a + b) / 2, 0.025, 0.05)));
});
// the award cabinet
{
  const [a, b] = [4.5, 11.9];
  const u = (a + b) / 2;
  const len = b - a;
  const d = 0.46;
  add("h_case", "caseback", wbox("L", len, 0.02, 3.6, u, 0.01, 1.8));
  add("h_case", "walnut", wbox("L", len, d, 0.45, u, d / 2, 0.225), wbox("L", len, d, 0.5, u, d / 2, 3.35), seq(7, i => wbox("L", 0.06, d, 2.65, a + 0.03 + (i * (len - 0.06)) / 6, d / 2, 1.775)));
  add("h_case", "gold", wbox("L", len, 0.012, 0.014, u, d + 0.012, 3.095), wbox("L", len, 0.012, 0.014, u, d + 0.012, 0.455));
  add("h_case", "led", seq(6, i => wbox("L", len / 6 - 0.16, 0.025, 0.014, a + 0.03 + ((i + 0.5) * (len - 0.06)) / 6, 0.06, 3.09)));
  add("h_shelf", "glass", [1.0, 1.55, 2.1, 2.62].map(z => wbox("L", len - 0.1, d - 0.08, 0.012, u, d / 2, z)));
  add("h_front", "glass", wbox("L", len, 0.01, 2.62, u, d - 0.01, 1.78));
}
// the photo wall opposite: fluted walnut
{
  const [a, b] = [4.5, 11.9];
  add("h_panel", "fluted", wbox("R", b - a, 0.05, 3.6, (a + b) / 2, 0.025, 1.8));
  add("h_panel", "gold", [a, b].map(u => wbox("R", 0.02, 0.06, 3.6, u, 0.03, 1.8)));
  [5.95, 8.2, 10.45].forEach((u, i) => {
    add("h_picture", "gold", frame("R", 1.9, 1.35, u, 1.95, 0.035, 0.09));
    add("h_picture", "led", both(s => wbox("R", 0.012, 0.012, 1.2, u + s * 0.93, 0.056, 1.95)));
    add(`h_photo${i + 1}`, "seal", wbox("R", 1.83, 0.02, 1.28, u, 0.075, 1.95));
  });
}
// ---------------------------------------------------------------- second floor walls of the hall
["L", "R"].forEach(w => {
  door("h", w, 5.4, F);
  door("h", w, 15.4, F);
  if (w === "L") {
    door("h", w, 10.5, F, 2.6, 2.9);
  }
  [[0.35, 4.1], [6.7, 8.6], [12.4, 14.1], [16.7, 19.1]].forEach(([a, b]) => {
    add("h_mould", "white", frame(w, b - a, 2.4, (a + b) / 2, F + 2.3), frame(w, b - a, 0.62, (a + b) / 2, F + 0.55));
    if (b - a > 1.8) sconce("h", w, (a + b) / 2, F + 2.3);
  });
  add("h_skirt2", "bronze", [[0, 4.48], [6.32, 8.8], [12.2, 14.48], [16.32, D]].map(([a, b]) => wbox(w, b - a, 0.02, 0.12, (a + b) / 2, 0.01, F + 0.06)));
});
// portal of the corridor
add("h_portal", "marble", both(s => span(7.96, 8.34, 10.5 + s * 1.6 - (s > 0 ? 0.12 : 0), 10.5 + s * 1.6 + (s < 0 ? 0.12 : 0), F, 7.5)), span(7.96, 8.34, 9.02, 11.98, 7.36, 7.5));
add("h_portal", "gold", both(s => box(0.02, 0.02, 3.16, 7.95, 10.5 + s * 1.47, F + 1.58)), box(0.02, 2.96, 0.02, 7.95, 10.5, 7.35));

// ---------------------------------------------------------------- front wall: glazing
{
  const y = -0.12;
  const sash = (x0, x1, z0, z1, cols, rows) => {
    const t = 0.055;
    add("h_window", "bronze", [z0 + t / 2, z1 - t / 2].map(z => box(x1 - x0, 0.08, t, (x0 + x1) / 2, y, z)), seq(cols + 1, i => box(t, 0.08, z1 - z0 - 2 * t, x0 + t / 2 + (i * (x1 - x0 - t)) / cols, y, (z0 + z1) / 2)));
    rows.forEach(z => seq(cols, i => add("h_window", "bronze", box((x1 - x0 - t) / cols - t, 0.06, 0.04, x0 + t / 2 + ((i + 0.5) * (x1 - x0 - t)) / cols, y, z))));
    add("h_pane", "glass", box(x1 - x0 - 0.02, 0.012, z1 - z0 - 0.02, (x0 + x1) / 2, y - 0.01, (z0 + z1) / 2));
  };
  sash(-2.7, 2.7, 0, 3.1, 4, [2.45]);
  both(s => sash(s * 6 - 0.85, s * 6 + 0.85, 0.8, 3.1, 2, [2.45]));
  FW.forEach(x => sash(x - 0.95, x + 0.95, 4.65, 8.05, 2, [7.1]));
  add("h_entry", "gold", [-1.35, 1.35].flatMap(x => both(s => rod([x + s * 0.12 - (x > 0 ? 0 : 0), 0.05, 0.7], [x + s * 0.12, 0.05, 1.7], 0.015))));
  add("h_reveal", "marble", FW.map(x => box(2.06, 0.2, 0.04, x, 0.06, 4.63)), both(s => box(1.84, 0.2, 0.04, s * 6, 0.06, 0.78)));
  add("h_case2", "white", FW.flatMap(x => frame("FR", 2.2, 3.7, x, 6.35, 0.12, 0.04)), both(s => frame("FR", 2, 2.6, s * 6, 1.95, 0.12, 0.04)));
  // sheer curtains gathered at the sides of the tall windows
  FW.forEach(x => both(s => seq(5, i => add("h_curtain", "shade", cyl(0.045, 3.5, x + s * (0.84 + i * 0.055), 0.12 + (i % 2) * 0.03, 4.7, 10)))));
  add("h_curtain", "gold", rod([-6.8, 0.13, 8.22], [6.8, 0.13, 8.22], 0.014));
}

// ---------------------------------------------------------------- back wall above the landing
// fluted walnut, so the seal and the gold letters stand out
add("h_feature", "fluted", wbox("B", 5.6, 0.06, 6.06, 0, 0.09, 5.2));
add("h_feature", "gold", both(s => wbox("B", 0.03, 0.08, 6.06, s * 2.8, 0.09, 5.2)));
add("h_halo", "led", both(s => wbox("B", 0.02, 0.02, 5.9, s * 2.72, 0.035, 5.2)));
add("h_seal", "gold", `(torus(1.22,0.045, segs=96, rings=8) | rot(90,0,0) | move(0,${n(D - 0.17)},5.75))`, `(torus(1.42,0.012, segs=96, rings=6) | rot(90,0,0) | move(0,${n(D - 0.14)},5.75))`);
add("h_sealhalo", "led", `(pipe(1.3,1.27,0.02, segs=96) | rot(90,0,0) | move(0,${n(D - 0.135)},5.75))`);
add("h_sealdisc", "seal", `(cyl(1.19,0.04, segs=96, axis=y, at=${pt(0, D - 0.14, 5.75)}))`);
both(s => {
  add("h_lattice", "lattice", wbox("B", 1.5, 0.03, 3.1, s * 4.35, 0.045, 6.5));
  add("h_lattice", "gold", frame("B", 1.6, 3.2, s * 4.35, 6.5, 0.05, 0.08));
  add("h_mould", "white", frame("B", 1.7, 3.2, s * 6.75, 6.5));
  // the wall below the side flights
  add("h_apron", "gold", span(Math.min(s * 2.4, s * 7.8), Math.max(s * 2.4, s * 7.8), YB - 0.012, YB, 1.96, 1.98));
});

// ---------------------------------------------------------------- chandelier: three light rings
[[2.05, 6.95, 4, 0], [1.5, 6.35, -7, 5], [0.95, 5.85, 6, -8]].forEach(([r, z, a, b]) => {
  const tilt = (p, dz = 0) => `(${p}${dz ? ` | move(0,0,${n(dz)})` : ""} | rot(${a},${b},0) | move(0,8.6,${n(z)}))`;
  add("h_ring", "gold", tilt(`pipe(${n(r)},${n(r - 0.022)},0.1, segs=128)`));
  add("h_ring", "lamp", tilt(`pipe(${n(r - 0.023)},${n(r - 0.05)},0.08, segs=128)`));
  seq(3, i => {
    const t = (i / 3) * Math.PI * 2 + r;
    add("h_wire", "gold", rod([Math.cos(t) * (r - 0.012), 8.6 + Math.sin(t) * (r - 0.012), z + Math.sin(t) * r * Math.sin((a * Math.PI) / 180) - Math.cos(t) * r * Math.sin((b * Math.PI) / 180)], [Math.cos(t) * 0.3, 8.6 + Math.sin(t) * 0.3, C], 0.005));
  });
});
add("h_ring", "gold", cyl(0.42, 0.05, 0, 8.6, C - 0.05, 48));

// ---------------------------------------------------------------- second-floor corridor
{
  const x0 = 8.3;
  const x1 = 26;
  const H = 7.5;
  const WX = [10.6, 14.0, 17.4, 20.8, 24.2];
  const DX = [11.4, 16.6, 21.8];
  add("w_floor", "floor", span(8, x1, 8.9, 12.1, F - 0.1, F));
  add("w_line", "honey", [9.08, 11.92].map(y => span(x0 + 0.1, x1, y - 0.05, y + 0.05, F - 0.002, F + 0.004)));
  add("w_ceiling", "white", span(x0, x1, 8.6, 12.4, H, H + 0.2));
  add("w_north", "stucco", span(x0, x1 + 0.3, 12.1, 12.4, F - 0.1, H));
  add("w_south", "stucco", cut(span(x0, x1 + 0.3, 8.6, 8.9, F - 0.1, H), WX.map(x => span(x - 1.05, x + 1.05, 8, 9.5, F + 0.85, F + 2.85))));
  add("w_end", "stucco", span(x1, x1 + 0.3, 8.9, 12.1, F - 0.1, H));
  add("w_ceil", "led", [9.35, 11.65].map(y => span(x0 + 0.4, x1 - 0.4, y - 0.03, y + 0.03, H - 0.012, H + 0.001)));
  add("w_ceil", "white", span(x0 + 0.1, x1 - 0.1, 9.75, 11.25, H - 0.12, H));
  add("w_ceil2", "lamp", seq(8, i => cyl(0.055, 0.012, 9.6 + i * 2.15, 10.5, H - 0.13, 20)));
  DX.forEach(x => door("w", "N", x, F, 1.6, 2.4));
  const runs = [[x0, DX[0] - 0.88], [DX[0] + 0.88, DX[1] - 0.88], [DX[1] + 0.88, DX[2] - 0.88], [DX[2] + 0.88, x1]];
  runs.forEach(([a, b]) => {
    add("w_dado", "marble", wbox("N", b - a, 0.025, 1.05, (a + b) / 2, 0.0125, F + 0.525));
    add("w_dado", "gold", wbox("N", b - a, 0.032, 0.016, (a + b) / 2, 0.016, F + 1.058));
    add("w_skirt", "bronze", wbox("N", b - a, 0.035, 0.1, (a + b) / 2, 0.0175, F + 0.05));
  });
  add("w_dado", "marble", wbox("S", x1 - x0, 0.025, 0.8, (x0 + x1) / 2, 0.0125, F + 0.4));
  add("w_dado", "gold", wbox("S", x1 - x0, 0.032, 0.016, (x0 + x1) / 2, 0.016, F + 0.808));
  add("w_skirt", "bronze", wbox("S", x1 - x0, 0.035, 0.1, (x0 + x1) / 2, 0.0175, F + 0.05));
  [14.0, 19.2].forEach((x, i) => {
    add("w_picture", "gold", frame("N", 1.7, 1.22, x, F + 1.95, 0.03, 0.06));
    add(`w_photo${i + 1}`, "seal", wbox("N", 1.64, 0.02, 1.16, x, 0.03, F + 1.95));
  });
  [9.35, 12.9, 15.1, 18.1, 20.3, 23.3, 25.0].forEach(x => sconce("w", "N", x, F + 2.0, 0.7));
  WX.forEach((x, i) => {
    const y = 8.72;
    const t = 0.055;
    add("w_window", "bronze", [F + 0.85 + t / 2, F + 2.85 - t / 2].map(z => box(2.1, 0.08, t, x, y, z)), [-1, 0, 1].map(k => box(t, 0.08, 2 - 2 * t, x + k * (1.05 - t / 2), y, F + 1.85)));
    add("w_pane", "glass", box(2.08, 0.012, 1.98, x, y - 0.01, F + 1.85));
    add("w_sill", "marble", box(2.3, 0.3, 0.04, x, 8.9, F + 0.84));
    // roller blind, partly lowered
    const drop = [0.55, 0.75, 0.45, 0.7, 0.55][i];
    add("w_blind", "shade", box(1.98, 0.006, drop, x, 8.83, F + 2.83 - drop / 2));
    add("w_blind", "gold", box(1.98, 0.02, 0.025, x, 8.83, F + 2.83 - drop - 0.012));
  });
  add("w_lattice", "lattice", wbox("E", 1.4, 0.03, 2.5, 10.5, 0.045, F + 1.75));
  add("w_lattice", "gold", frame("E", 1.5, 2.6, 10.5, F + 1.75, 0.05, 0.08));
  add("w_halo", "led", both(s => wbox("E", 0.015, 0.015, 2.5, 10.5 + s * 0.78, 0.02, F + 1.75)));
  [12.3, 19.1].forEach(x => {
    add("w_bench", "walnut", span(x - 0.75, x + 0.75, 9.02, 9.42, F + 0.34, F + 0.4));
    add("w_bench", "leather", span(x - 0.74, x + 0.74, 9.03, 9.41, F + 0.4, F + 0.47));
    add("w_bench", "gold", both(s => span(x + s * 0.6 - 0.02, x + s * 0.6 + 0.02, 9.05, 9.39, F, F + 0.34)));
  });
}

// ---------------------------------------------------------------- benches and pots of the hall
[6.6, 9.8].forEach(y => {
  add("h_bench", "walnut", span(7.32, 7.78, y - 1, y + 1, 0.34, 0.4));
  add("h_bench", "leather", span(7.33, 7.77, y - 0.99, y + 0.99, 0.4, 0.48));
  add("h_bench", "gold", both(s => span(7.36, 7.74, y + s * 0.8 - 0.02, y + s * 0.8 + 0.02, 0, 0.34)));
});
export const plants = [
  [-3.5, 0.75, 0, 1.15], [3.5, 0.75, 0, 1.15], [-3.05, 12.2, 0, 1], [3.05, 12.2, 0, 1], [7.45, 8.2, 0, 1],
  [-7.4, 0.7, F, 1.1], [7.4, 0.7, F, 1.1], [-7.4, 8.1, F, 0.95], [7.4, 13.0, F, 0.95], [25.45, 9.4, F, 1], [25.45, 11.6, F, 1]
];
plants.forEach(([x, y, z, k]) => {
  const g = z && x > 8 ? "w" : "h";
  add(`${g}_pot`, "pot", move(lathe([[0, 0], [0.15, 0], [0.21, 0.42], [0.215, 0.46], [0.19, 0.46], [0.18, 0.4], [0, 0.4]].map(p => p.map(v => v * k)), 36), x, y, z));
  add(`${g}_pot`, "gold", move(lathe([[0, 0], [0.156, 0], [0.16, 0.035], [0, 0.035]].map(p => p.map(v => v * k)), 36), x, y, z));
});

write(new URL("interior.sculta", import.meta.url), "Generated by models/interior.mjs. Interior of the gymnasium, metres, z up.\n# Build: npx sculta-3d eval --strict --scene --out interior.glb interior.sculta");
