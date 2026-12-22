// tileable gradient noise
let sd = 7; const rnd = () => ((sd = (sd * 16807) % 2147483647) - 1) / 2147483646;
const P = new Uint8Array(512); { const a = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const GX = [], GY = []; for (let i = 0; i < 256; i++) { const t = (i / 256) * Math.PI * 2; GX.push(Math.cos(t)); GY.push(Math.sin(t)); }
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
function noise(x, y, p, s) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, m = v => ((v % p) + p) % p;
  const g = (i, j) => { const h = P[(P[(m(xi + i) + s) & 255] + m(yi + j) + s * 3) & 255]; return GX[h] * (fx - i) + GY[h] * (fy - j); };
  const u = fade(fx), v = fade(fy), a = g(0, 0), b = g(1, 0), c = g(0, 1), d = g(1, 1);
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}
function fbm(x, y, p, s, o = 5, g = 0.5) { let f = 0, a = 1, t = 0; for (let i = 0; i < o; i++) { f += a * noise(x, y, p, s + i * 17); t += a; a *= g; x *= 2; y *= 2; p *= 2; } return f / t; }
const mix = (a, b, t) => a + (b - a) * t, sat = v => Math.max(0, Math.min(1, v)), sm = (a, b, v) => { const t = sat((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const mk = (w, h) => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
function pixels(w, h, f) { const c = mk(w, h), g = c.getContext("2d"), im = g.createImageData(w, h), d = im.data; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) { const v = f(x / w, y / h, x, y); d[i] = v[0]; d[i + 1] = v[1]; d[i + 2] = v[2]; d[i + 3] = 255; } g.putImageData(im, 0, 0); return c; }
function normal(src, k) { const w = src.width, h = src.height, s = src.getContext("2d").getImageData(0, 0, w, h).data; const H = (x, y) => s[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255; return pixels(w, h, (u, v, x, y) => { const a = (H(x - 1, y) - H(x + 1, y)) * k, b = (H(x, y + 1) - H(x, y - 1)) * k, l = Math.hypot(a, b, 1); return [(a / l * .5 + .5) * 255, (b / l * .5 + .5) * 255, (1 / l * .5 + .5) * 255]; }); }
async function save(c, name, q = 0.9) { const b = await new Promise(r => c.toBlob(r, name.endsWith("png") ? "image/png" : "image/jpeg", q)); await fetch("/" + name, { method: "POST", body: b }); return name + " " + Math.round(b.size / 1024) + "KB"; }

// Calacatta: warm white, soft grey clouds, grey veins with a golden edge
function marble(S, seed, { base = [240, 236, 229], cloud = 0.5, vein = 1, gold = 0.6 } = {}) {
  return pixels(S, S, (u, v) => {
    const wx = fbm(u * 2, v * 2, 2, seed, 5) * 1.5, wy = fbm(u * 2 + .37, v * 2 + .71, 2, seed + 40, 5) * 1.5;
    const a = (u + v) ; // diagonal flow
    const n1 = fbm(a * 1 + wx * .9, (v - u) * 1 + wy * .9, 2, seed + 80, 4, .55);
    const r1 = 1 - Math.min(1, Math.abs(n1) * 9);
    const n2 = fbm(u * 3 + wx * 1.1, v * 3 + wy * 1.1, 3, seed + 120, 5, .55);
    const r2 = 1 - Math.min(1, Math.abs(n2) * 17);
    const n3 = fbm(u * 6 + wy * 1.2, v * 6 + wx * 1.2, 6, seed + 160, 4);
    const r3 = 1 - Math.min(1, Math.abs(n3) * 26);
    const mask = sm(-.12, .22, fbm(u * 2, v * 2, 2, seed + 200, 3));
    const c = sm(-.25, .45, fbm(u * 2 + wx * .6, v * 2 + wy * .6, 2, seed + 240, 5)) * cloud;
    const V1 = Math.pow(r1, 1.7) * (.35 + .65 * mask) * vein, V2 = Math.pow(r2, 2.4) * .6 * mask * vein, V3 = Math.pow(r3, 3) * .22 * vein;
    const halo = sm(.0, 1, r1) * .16 * vein;
    const t = sat(V1 * .62 + V2 * .5 + V3 + c * .16 + halo);
    const y = sat((sm(.35, .8, r1) - V1 * .55) * gold * mask + V2 * .35 * gold);
    const s = fbm(u * 64, v * 64, 64, seed + 9, 2) * 5;
    const o = [128, 126, 126];
    return [mix(mix(base[0], o[0], t), 190, y * .42) + s, mix(mix(base[1], o[1], t), 158, y * .42) + s, mix(mix(base[2], o[2], t), 112, y * .42) + s];
  });
}
function emper(S) { return pixels(S, S, (u, v) => { const wx = fbm(u * 3, v * 3, 3, 5, 5) * 1.6, wy = fbm(u * 3, v * 3, 3, 55, 5) * 1.6; const c = fbm(u * 4 + wx, v * 4 + wy, 4, 90, 5); const r = Math.pow(1 - Math.min(1, Math.abs(fbm(u * 4 + wy, v * 4 + wx, 4, 130, 5)) * 20), 3); const k = .75 + c * .9; return [mix(62 * k, 205, r * .55), mix(42 * k, 170, r * .55), mix(32 * k, 130, r * .55)]; }); }
function onyx(S) { return pixels(S, S, (u, v) => { const wx = fbm(u * 2, v * 2, 2, 15, 5) * 2, wy = fbm(u * 2, v * 2, 2, 65, 5) * 2; const c = fbm(u * 3 + wx, v * 3 + wy, 3, 100, 5); const b = Math.sin(c * 22) * .5 + .5; const k = .82 + c * .5; return [mix(196, 226, b) * k, mix(136, 176, b) * k, mix(66, 104, b) * k]; }); }
function wood(S, tone) { return pixels(S, S, (u, v) => { const x = u * 6; const w = fbm(u * 3, v * 1, 1, 33, 4) * 1.1 + fbm(u * 8, v * 1, 8, 73, 3) * .2; const ring = Math.sin((x + w * 3) * 7) * .5 + .5; const f = fbm(u * 128, v * 4, 4, 11, 3); const pore = Math.pow(sat(fbm(u * 200, v * 8, 8, 21, 2) * 2.2), 2); const L = .74 + ring * .26 + f * .34 - pore * .3 + fbm(u * 2, v * 2, 2, 3, 3) * .25; return [tone[0] * L, tone[1] * L, tone[2] * L]; }); }
function stuccoH(S) { return pixels(S, S, (u, v) => { const n = fbm(u * 6 + fbm(u * 4, v * 4, 4, 1, 3), v * 6 + fbm(u * 4, v * 4, 4, 51, 3), 6, 99, 6, .55); const g = fbm(u * 80, v * 80, 80, 7, 2) * 14; const q = 128 + n * 150 + g; return [q, q, q]; }); }

function star(g, S, w, col, bg) {
  g.fillStyle = bg; g.fillRect(0, 0, S, S); g.strokeStyle = col; g.lineWidth = w; g.lineJoin = "miter";
  const st = (cx, cy, R, r) => { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, q = i % 2 ? r : R; g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } g.closePath(); g.stroke(); };
  for (const [x, y] of [[S / 2, S / 2], [0, 0], [S, 0], [0, S], [S, S]]) { st(x, y, S * .36, S * .24); st(x, y, S * .17, S * .1); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(a) * S * .17, y + Math.sin(a) * S * .17); g.lineTo(x + Math.cos(a) * S * .5, y + Math.sin(a) * S * .5); g.stroke(); } }
}
async function run() {
  const out = [];
  const S = 1024;
  // floor: 2 x 2 slabs of 1.2 m
  {
    const A = marble(S, 3, { cloud: .5, vein: .8 }), B = marble(S, 91, { cloud: .55, vein: .62 });
    const c = mk(2048, 2048), g = c.getContext("2d");
    [[0, 0, A, 0], [1, 0, B, 1], [0, 1, B, 2], [1, 1, A, 3]].forEach(([i, j, t, r]) => { g.save(); g.translate(i * 1024 + 512, j * 1024 + 512); g.rotate(r * Math.PI / 2); g.drawImage(t, -512, -512); g.restore(); });
    g.fillStyle = "rgba(120,112,100,.75)"; for (const p of [0, 1024]) { g.fillRect(p - 1, 0, 2, 2048); g.fillRect(0, p - 1, 2048, 2); }
    out.push(await save(c, "t_floor.jpg", .86));
  }
  out.push(await save(marble(2048, 201, { cloud: .8, vein: 1.15, gold: .8 }), "t_marble.jpg", .86));
  out.push(await save(emper(512), "t_emperador.jpg"), await save(onyx(512), "t_honey.jpg"));
  out.push(await save(wood(S, [112, 66, 38]), "t_walnut.jpg", .88));
  { // fluted panel: 16 ribs per 0.96 m
    const w = wood(S, [104, 60, 35]), g = w.getContext("2d"); const N = 16, k = S / N;
    for (let i = 0; i < N; i++) { const d = g.createLinearGradient(i * k, 0, (i + 1) * k, 0); d.addColorStop(0, "rgba(0,0,0,.85)"); d.addColorStop(.16, "rgba(0,0,0,.25)"); d.addColorStop(.5, "rgba(255,220,180,.07)"); d.addColorStop(.84, "rgba(0,0,0,.25)"); d.addColorStop(1, "rgba(0,0,0,.85)"); g.fillStyle = d; g.fillRect(i * k, 0, k, S); }
    out.push(await save(w, "t_fluted.jpg", .88));
    out.push(await save(pixels(512, 64, u => { const t = (u * N) % 1 * 2 - 1; const nx = Math.sign(t) * Math.pow(Math.abs(t), 1.6) * .8; const nz = Math.sqrt(1 - nx * nx); return [(nx * .5 + .5) * 255, 128, (nz * .5 + .5) * 255]; }), "t_fluted_n.png"));
  }
  { const h = stuccoH(512); out.push(await save(normal(h, 2.6), "t_stucco_n.jpg", .9)); out.push(await save(pixels(512, 512, (u, v) => { const n = fbm(u * 4 + fbm(u * 3, v * 3, 3, 1, 3), v * 4, 4, 99, 5) * 26; return [238 + n * .5, 230 + n * .55, 214 + n * .7]; }), "t_stucco.jpg", .88)); }
  { const L = mk(512, 512); star(L.getContext("2d"), 512, 20, "#d4a94e", "#8d6a3a"); const g = L.getContext("2d"); out.push(await save(L, "t_lattice.jpg", .9));
    const H = mk(512, 512); const hg = H.getContext("2d"); star(hg, 512, 24, "#888", "#000"); const H2 = mk(512, 512); star(H2.getContext("2d"), 512, 14, "#fff", "#000"); hg.globalCompositeOperation = "lighten"; hg.drawImage(H2, 0, 0); out.push(await save(normal(H, 1.6), "t_lattice_n.jpg", .92));
    const M = mk(512, 512); star(M.getContext("2d"), 512, 20, "#0048ff", "#00b000"); out.push(await save(M, "t_lattice_mr.png")); }
  { // sign of the award cabinet, gold letters as on the photo
    const c = mk(2048, 138), g = c.getContext("2d"); g.drawImage(wood(512, [58, 28, 18]), 0, 0, 2048, 138); g.font = "italic 700 104px Georgia, serif"; g.textAlign = "center"; g.textBaseline = "middle";
    [["ДАСТОВАРДҲОИ", 640], ["ГИМНАЗИЯ", 1480]].forEach(([t, x]) => { g.fillStyle = "rgba(0,0,0,.6)"; g.fillText(t, x + 3, 76); const d = g.createLinearGradient(0, 20, 0, 118); d.addColorStop(0, "#ffe9a0"); d.addColorStop(.5, "#e0ae38"); d.addColorStop(1, "#a87718"); g.fillStyle = d; g.fillText(t, x, 72); });
    out.push(await save(c, "t_heading.jpg", .92)); }
  { // diplomas: the text is only grey lines
    const c = mk(1024, 512), g = c.getContext("2d"); const fr = ["#c79a3c", "#3b2417", "#b8892f", "#171717", "#7d1f2a", "#c79a3c", "#2a2f45", "#5a3a1c"];
    for (let i = 0; i < 8; i++) { const x = (i % 4) * 256, y = Math.floor(i / 4) * 256; g.fillStyle = fr[i]; g.fillRect(x, y, 256, 256); g.fillStyle = "#fbf7ea"; g.fillRect(x + 14, y + 14, 228, 228); g.strokeStyle = "#c9a24d"; g.lineWidth = 4; g.strokeRect(x + 24, y + 24, 208, 208); if (i % 3 === 0) { g.fillStyle = "#1f2a4a"; g.beginPath(); g.moveTo(x + 26, y + 26); g.lineTo(x + 90, y + 26); g.lineTo(x + 26, y + 90); g.fill(); g.fillStyle = "#c9a24d"; g.beginPath(); g.moveTo(x + 230, y + 230); g.lineTo(x + 160, y + 230); g.lineTo(x + 230, y + 160); g.fill(); }
      g.fillStyle = i % 2 ? "#a92f2f" : "#b98a2c"; g.fillRect(x + 62, y + 66, 132, 14); g.fillStyle = "#9a968e"; for (let k = 0; k < 6; k++) g.fillRect(x + 48 + (k % 2) * 12, y + 98 + k * 17, 160 - (k % 2) * 24, 4); g.fillStyle = i % 2 ? "#2456a8" : "#c0392b"; g.beginPath(); g.arc(x + 196, y + 206, 13, 0, 7); g.fill(); }
    out.push(await save(c, "t_diplomas.jpg", .9)); }
  { const S2 = 512; const h = pixels(S2, S2, (u, v) => { const n = Math.abs(fbm(u * 40, v * 40, 40, 3, 3)) * 300; return [n, n, n]; }); out.push(await save(normal(h, 1.2), "t_leather_n.jpg", .88)); }
  document.title = "done"; window.OUT = out; return out;
}
run();
