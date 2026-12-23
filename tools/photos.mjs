// Prepares the photos of the site: originals/ -> images/photo/<name>-<width>.webp
//   npm i --no-save sharp        (or: node tools/photos.mjs --lib <folder with node_modules/sharp>)
//   node tools/photos.mjs [name …] [--sheet before-after.jpg]
//
// Plain darkroom work on the whole frame only: white balance, levels, noise, local contrast, sharpness, crop, size.
// No neural networks and nothing local on faces: a person must stay exactly the person of the original.
// The three portraits of the leaders share one calm dark ground: `studio` is a line drawn by hand around the person,
// outside of it the light is turned down and the colour goes to navy, inside of it nothing is touched.
// "green" instead of a line: the person stood before a green screen, the screen itself shows where the ground is.
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = k => { const i = args.indexOf(k); return i < 0 ? null : args.splice(i, 2)[1]; };
const lib = opt("--lib");
const sheet = opt("--sheet");
const sharp = createRequire(lib ? pathToFileURL(path.join(path.resolve(lib), "x.js")) : import.meta.url)("sharp");

const LINES = {
  director: "=490,1154.5 505,1154.5 522,1157 540,1162.5 557,1168 572,1173.5 587,1181 600,1187 610,1188.5 632,1191.5 650,1194.5 667,1196 670,1191 671,1185 660,1184.8 651.5,1183.8 646.5,1181 642,1177.5 636.5,1172.5 631.5,1166.5 626,1160.5 623.3,1155 622.3,1148 623,1140 625,1133 628,1126 630.3,1118 632,1111.5 635.5,1106 639,1100 641.3,1090 642.5,1080 643,1068 643.8,1057 647.5,1050 650,1041 650,1034.5 652,1030 655.5,1025 659.5,1018 664,1010 669,1003 672,998.5 672.8,992 672.5,988 675,985 678.3,981 681.7,977 686,974.8 695,973.3 707,972.5 712,969 716,966.5 722,962.5 729,958.3 735,955.8 741,955.6 744,957.2 744,948 745,944.5 747.3,939 746,932 742.5,921 740.3,912.5 739,905 738.1,899.7 736.6,894.8 735.1,889.9 733.6,885 732.6,877.1 732.6,870.2 733,862.4 734.5,855.5 736.5,849.5 738.4,844.6 741.9,839.7 745.3,834.7 750.2,829.8 755.7,824.9 762.5,820 771.4,816 779.8,812.1 788.2,809.6 794.6,807.1 801,805.1 807.9,803.8 814.3,804.6 821.7,806.6 828.6,810 834.5,814 839.4,818.9 846.3,824.9 851.7,831.8 856.1,839.7 860.6,849.6 864,859.4 866.2,870.2 867.9,880.1 869.4,889.9 870.9,898.8 869.9,904.7 868.5,910.6 867,918.5 866.8,927.5 867.3,939 866.8,949 865.8,957.5 863.8,966 862.8,975 859.5,974.5 861,965 862.3,955 862.3,948 861,943 858,949 854,956 850,963 850,968 853,973 858,978 865,979 872,979.3 880,979.5 890,980 900,982 910,985 920,987.5 930,989.3 936,990 939.5,992.5 941.3,996 943.5,1001 947,1009 950,1016 952.8,1024 955.8,1032.5 958,1040 960.3,1048 964,1062 968,1078 971,1094 974,1108 976,1122 978,1134 980.3,1148 983,1162 986,1176 989,1190 991.6,1204 993,1218 994,1222 1005,1225.5 1020,1231 1040,1241.5 1060,1251.5 1080,1259 1097,1264.5 1111,1268.5 1111,1364 1048,1388.5 1052,1394 1057.5,1398.5 1058.5,1401 1058.5,1411 1055,1425 1048,1431 998,1466 525,1466 518,1425 490,1410 490,1361.5 510,1356 520.5,1354.5 520.5,1349 505,1345.5 490,1343.5",
  rahimov: "420,725 440,690 470,640 487,560 480,520 480,430 495,350 520,330 600,320 738,318 735,290 748,270 745,200 765,160 800,125 850,108 900,104 950,112 1000,135 1030,165 1035,200 1035,260 1030,290 1025,340 1090,350 1140,370 1160,400 1165,480 1162,530 1180,580 1205,650 1210,720 1240,760 1290,850 1310,930 1310,1000 1340,1060 1350,1100 1340,1145 1380,1170 1380,1250 420,1250",
  // dark hair before a dark board: the line runs exactly along the hair, the ears and the earrings
  gafurova: "=925,1080 925,1060 913,1057 922,1013 927,970 932,913 937,863 943,807 952,753 957,717 962,677 967,643 972,623 980,610 1000,597 1027,583 1047,573 1063,560 1072,548 1073,540 1067,518 1055,503 1048,495 1044,493 1038,496 1032,493 1030,486 1032,480 1036,476 1035,467 1032,457 1031,447 1030,438 1027,430 1024,420 1023,410 1021,397 1020,383 1023,367 1028,352 1036,337 1048,323 1062,311 1079,304 1093,301 1108,300 1123,302 1134,307 1144,313 1155,324 1163,335 1171,348 1176,363 1179,378 1181,390 1183,398 1188,398 1191,405 1192,418 1191,433 1189,447 1186,457 1189,463 1190,472 1186,478 1187,490 1191,503 1194,511 1197,520 1210,540 1223,552 1250,560 1283,575 1317,583 1330,597 1340,620 1348,647 1355,687 1362,727 1367,780 1371,820 1375,870 1378,920 1376,970 1373,1010 1368,1020 1363,1080"
};

// crop: [left, top, width, height] in pixels of the original; ev: brightness of the middle tones (1 = as measured);
// wb: how much of the colour cast is removed; pop: local contrast; sat: colour; noise: 0..1
export const PHOTOS = {
  "director": { src: "director.jpg", crop: [490, 690, 620, 775], widths: [480, 860], wb: 0.35, ev: 1.04, pop: 1.2, sat: 1.03, noise: 0.6, studio: LINES.director },
  "rahimov": { src: "rahimov.jpg", crop: [420, 50, 960, 1200], widths: [480, 960], wb: 0.4, ev: 1.0, pop: 1.12, sat: 1.05, noise: 0.4, studio: LINES.rahimov },
  "gafurova": { src: "gafurova.jpg", crop: [752, 200, 688, 860], widths: [480, 688], wb: 0.35, ev: 1.0, pop: 1.12, sat: 1.0, noise: 0.5, studio: LINES.gafurova },
  "russian-week": { src: "russian-week-award.jpg", crop: [0, 180, 1350, 900], widths: [640, 1350], wb: 0.45, ev: 1.0, pop: 1.14, sat: 1.05, noise: 0.5 },
  "class-hour": { src: "class-5a-teacher.jpg", crop: [0, 60, 1440, 960], widths: [640, 1440], wb: 0.3, ev: 1.02, pop: 1.12, sat: 0.95, noise: 0.5 },
  "certificates-6b": { src: "awards-6b.jpg", crop: [40, 190, 1400, 933], widths: [640, 1400], wb: 0.5, ev: 1.06, pop: 1.16, sat: 1.04, noise: 0.5 },
  "sattorov": { src: "sattorov-portrait.jpg", crop: [140, 40, 1160, 1450], widths: [560, 1160], wb: 0, ev: 1.0, pop: 1.08, sat: 0.95, noise: 0.2, studio: "green" },
  "dehkanov": { src: "dehkanov.jpg", crop: [200, 0, 1215, 810], widths: [640, 1215], wb: 0.2, ev: 1.05, pop: 1.12, sat: 1.05, noise: 0.35 },
  "open-lesson": { src: "russian-week-lesson.jpg", crop: [0, 120, 1440, 960], widths: [640, 1440], wb: 0.4, ev: 1.05, pop: 1.16, sat: 1.05, noise: 0.6 },
  "jury": { src: "russian-week-jury.jpg", crop: [0, 100, 1440, 960], widths: [640, 1440], wb: 0.45, ev: 1.03, pop: 1.14, sat: 1.03, noise: 0.5 },
  "pupils-5a": { src: "class-5a-pupils.jpg", crop: [20, 60, 1320, 990], widths: [640, 1320], wb: 0.35, ev: 1.05, pop: 1.12, sat: 0.95, noise: 0.5 },
  "desks-5a": { src: "class-5a-desks.jpg", crop: [0, 60, 1440, 1020], widths: [640, 1440], wb: 0.35, ev: 1.1, pop: 1.12, sat: 0.95, noise: 0.5 },
  "class-photo": { src: "class-group.jpg", crop: [0, 170, 1080, 640], widths: [640, 1080], wb: 0.4, ev: 1.03, pop: 1.14, sat: 1.05, noise: 0.6 }
};

const lin = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const gam = v => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

/** Mean over a square of (2r+1)², the same time for any radius. */
function mean(a, w, h, r) {
  const t = new Float32Array(a.length);
  const o = new Float32Array(a.length);
  for (let y = 0; y < h; y++) {
    let s = 0;
    const k = y * w;
    for (let x = -r; x <= r; x++) s += a[k + clamp(x, 0, w - 1)];
    for (let x = 0; x < w; x++) { t[k + x] = s / (2 * r + 1); s += a[k + Math.min(w - 1, x + r + 1)] - a[k + Math.max(0, x - r)]; }
  }
  for (let x = 0; x < w; x++) {
    let s = 0;
    for (let y = -r; y <= r; y++) s += t[clamp(y, 0, h - 1) * w + x];
    for (let y = 0; y < h; y++) { o[y * w + x] = s / (2 * r + 1); s += t[Math.min(h - 1, y + r + 1) * w + x] - t[Math.max(0, y - r) * w + x]; }
  }
  return o;
}
/** Guided filter: smooths p where the guide g is flat and keeps its edges. */
function guided(g, p, w, h, r, eps) {
  const mul = (a, b) => a.map((v, i) => v * b[i]);
  const [mg, mp] = [mean(g, w, h, r), mean(p, w, h, r)];
  const [gg, gp] = [mean(mul(g, g), w, h, r), mean(mul(g, p), w, h, r)];
  const a = gg.map((v, i) => (gp[i] - mg[i] * mp[i]) / (v - mg[i] * mg[i] + eps));
  const b = mp.map((v, i) => v - a[i] * mg[i]);
  const [ma, mb] = [mean(a, w, h, r), mean(b, w, h, r)];
  return g.map((v, i) => ma[i] * v + mb[i]);
}
const at = (a, q) => { const s = Float32Array.from({ length: Math.min(60000, a.length) }, (_, i) => a[Math.floor((i * a.length) / Math.min(60000, a.length))]).sort(); return s[Math.floor(q * (s.length - 1))]; };

async function develop(p) {
  const [left, top, width, height] = p.crop;
  const { data, info } = await sharp(path.join(ROOT, "originals", p.src)).rotate().extract({ left, top, width, height }).removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const n = w * h;
  // white balance from the brighter, uncoloured part of the frame
  const s = [0, 0, 0];
  let c = 0;
  for (let i = 0; i < n; i += 7) {
    const [r, g, b] = [lin[data[i * 3]], lin[data[i * 3 + 1]], lin[data[i * 3 + 2]]];
    const [a, z] = [Math.max(r, g, b), Math.min(r, g, b)];
    if (a > 0.96 || a < 0.12 || (a - z) / a > 0.42) continue;
    s[0] += r; s[1] += g; s[2] += b; c++;
  }
  const m = (s[0] + s[1] + s[2]) / 3 || 1;
  const gain = c > n / 700 ? s.map(v => clamp(m / v, 0.75, 1.35) ** p.wb) : [1, 1, 1];
  const [Y, U, V] = [new Float32Array(n), new Float32Array(n), new Float32Array(n)];
  for (let i = 0; i < n; i++) {
    const [r, g, b] = [0, 1, 2].map(k => gam(Math.min(1, lin[data[i * 3 + k]] * gain[k])));
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    Y[i] = y; U[i] = (b - y) * 0.564; V[i] = (r - y) * 0.713;
  }
  // noise: colour specks strongly, grain only a little
  const q = p.noise;
  const y1 = guided(Y, Y, w, h, 2, (0.012 + 0.016 * q) ** 2).map((v, i) => Y[i] + (v - Y[i]) * (0.35 + 0.4 * q));
  const [u1, v1] = [guided(y1, U, w, h, 5, 0.0009 * q + 0.0002), guided(y1, V, w, h, 5, 0.0009 * q + 0.0002)];
  // light: black and white points, brightness of the middle tones, then local contrast
  const [lo, hi, md] = [at(y1, 0.004), at(y1, 0.996), at(y1, 0.5)];
  const [a, b] = [lo * 0.8, hi + (1 - hi) * 0.25];
  const mid = clamp((md - a) / (b - a), 0.05, 0.95);
  const goal = (0.46 + (mid - 0.46) * 0.55) ** (1 / p.ev);
  const g = clamp(Math.log(goal) / Math.log(mid), 0.72, 1.25);
  const t = y1.map(v => clamp((v - a) / (b - a)) ** g);
  const base = guided(t, t, w, h, Math.round(w / 45), 0.012);
  const y2 = t.map((v, i) => { const d = (v - base[i]) * p.pop; const x = base[i]; return clamp(x + (x * (1 - x) * (x - 0.5)) * 0.35 + d); });
  const out = Buffer.alloc(n * 3);
  for (let i = 0; i < n; i++) {
    // colour follows the light, so brighter shadows do not turn grey
    const k = p.sat * clamp((y2[i] + 0.06) / (y1[i] + 0.06), 0.8, 1.35) ** 0.7;
    const [y, u, v] = [y2[i], u1[i] * k, v1[i] * k];
    const r = y + 1.403 * v;
    const bl = y + 1.773 * u;
    out[i * 3] = clamp(r) * 255 + 0.5;
    out[i * 3 + 1] = clamp((y - 0.299 * r - 0.114 * bl) / 0.587) * 255 + 0.5;
    out[i * 3 + 2] = clamp(bl) * 255 + 0.5;
  }
  if (p.studio) await quiet(out, w, h, p.studio, left, top);
  return sharp(out, { raw: { width: w, height: h, channels: 3 } });
}
/** Turns the light down around the person and softens what is behind: the same calm ground for all. */
async function quiet(px, w, h, line, left, top) {
  const n = w * h, green = line === "green", exact = line[0] === "=";
  const step = (v, lo, hi) => { const k = clamp((v - lo) / (hi - lo)); return k * k * (3 - 2 * k); };
  const light = [0, 1, 2].map(k => Float32Array.from({ length: n }, (_, i) => lin[px[i * 3 + k]]));
  const wide = Math.round(w / 34);
  const soft = a => mean(mean(a, w, h, wide), w, h, wide);
  /** Mean colour of the pixels that count, spread over their surroundings. */
  const spread = (count, blur) => { const share = blur(count); return light.map(c => blur(c.map((v, i) => v * count[i])).map((v, i) => v / (share[i] + 1e-6))); };

  let person; // 1 inside, 0 outside
  if (green) {
    const screen = Float32Array.from({ length: n }, (_, i) => (px[i * 3 + 1] - Math.max(px[i * 3], px[i * 3 + 2])) / 255);
    const r = Math.max(2, Math.round(w / 260));
    const sure = mean(screen.map(v => (v < 0.05 ? 1 : 0)), w, h, r), bare = mean(screen.map(v => (v > 0.22 ? 1 : 0)), w, h, r);
    const own = sure.map(v => (v > 0.999 ? 1 : 0)), away = bare.map(v => (v > 0.999 ? 1 : 0));
    const near = a => mean(mean(a, w, h, r * 3), w, h, r * 3);
    const [front, behind, open] = [spread(own, near), spread(away, near), near(away)];
    person = own.slice();
    for (let i = 0; i < n; i++) {
      if (own[i]) continue;
      if (away[i]) { light.forEach(c => { c[i] = 0; }); continue; }
      if (open[i] < 0.02) { person[i] = 1; continue; } // green cloth, no screen near it
      // how much of the pixel is the person and how much is the screen; the share of the screen is taken out of it
      let [dot, len] = [0, 1e-6];
      for (let k = 0; k < 3; k++) { const d = front[k][i] - behind[k][i]; dot += (light[k][i] - behind[k][i]) * d; len += d * d; }
      person[i] = step(dot / len, 0.02, 0.98);
      for (let k = 0; k < 3; k++) light[k][i] = clamp(light[k][i] - (1 - person[i]) * behind[k][i]);
      light[1][i] = Math.min(light[1][i], (light[0][i] + light[2][i]) / 2 + 0.004);
    }
  } else {
    const shape = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${left} ${top} ${w} ${h}"><rect x="${left}" y="${top}" width="${w}" height="${h}"/><polygon points="${line.replace("=", "")}" fill="#fff"/></svg>`);
    const drawn = Float32Array.from(await sharp(shape).removeAlpha().extractChannel(0).blur(exact ? 1.1 : w / 400).raw().toBuffer(), v => v / 255);
    if (exact) person = drawn.map(v => step(v, 0.2, 0.85));
    else {
      // the line drawn by hand snaps to the real edge: a guided filter over light and colour
      const guide = Float32Array.from({ length: n }, (_, i) => (0.3 * px[i * 3] + 0.59 * px[i * 3 + 1] + 0.11 * px[i * 3 + 2] + 0.8 * (px[i * 3] - px[i * 3 + 2])) / 255);
      person = guided(guide, drawn, w, h, Math.round(w / 60), 0.0016).map(v => step(v, 0.5, 0.92));
      person = mean(person, w, h, 1).map((v, i) => Math.min(1, v * 1.02));
    }
    light.forEach(c => { for (let i = 0; i < n; i++) c[i] *= person[i]; });
  }

  // the ground is softened without the person in it, so nothing bright leaks out
  const whole = [0, 1, 2].map(k => Float32Array.from({ length: n }, (_, i) => lin[px[i * 3 + k]]));
  const free = person.map(v => step(1 - v, 0.9, 1) + 1e-4), share = soft(free);
  const back = whole.map(c => soft(c.map((v, i) => v * free[i])).map((v, i) => v / share[i]));
  // a bright wall and a dark board end at the same tone
  let [sum, count] = [0, 1];
  for (let i = 0; i < n; i += 11) if (free[i] > 0.9) { sum += back[1][i]; count++; }
  const dim = 0.062 / Math.max(0.05, sum / count);
  for (let i = 0; i < n; i++) {
    if (person[i] === 1) continue; // the person stays as photographed
    const y = 0.2126 * back[0][i] + 0.7152 * back[1][i] + 0.0722 * back[2][i];
    [0.52, 0.8, 1.45].forEach((navy, k) => {
      const ground = dim * (back[k][i] * 0.25 + y * navy * 0.75) + [0.004, 0.009, 0.026][k];
      px[i * 3 + k] = gam(clamp(ground * (1 - person[i]) + light[k][i])) * 255 + 0.5;
    });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const OUT = path.join(ROOT, "images", "photo");
  fs.mkdirSync(OUT, { recursive: true });
  const names = args.length ? args : Object.keys(PHOTOS);
  const cells = [];
  const size = {};
  await Promise.all(names.map(async name => {
    const p = PHOTOS[name];
    const img = await (await develop(p)).png({ compressionLevel: 1 }).toBuffer();
    for (const w of p.widths) {
      const f = path.join(OUT, `${name}-${w}.webp`);
      // only edges are sharpened (m1 = 0 leaves flat skin and walls alone)
      const r = await sharp(img).resize(w, null, { kernel: "lanczos3" }).sharpen({ sigma: 0.8, m1: 0, m2: 1.4, x1: 3, y2: 8, y3: 12 }).webp({ quality: w > 700 ? 80 : 82, effort: 5, smartSubsample: true }).toFile(f);
      size[`${name}-${w}`] = `${r.width}x${r.height} ${Math.round(r.size / 1024)} KB`;
    }
    if (sheet) {
      const [left, top, width, height] = p.crop;
      const H = 460;
      const W = Math.round((H * width) / height);
      cells.push([names.indexOf(name), W, await sharp(path.join(ROOT, "originals", p.src)).rotate().extract({ left, top, width, height }).resize(W, H).toBuffer(), await sharp(path.join(OUT, `${name}-${p.widths.at(-1)}.webp`)).resize(W, H).toBuffer()]);
    }
  }));
  names.forEach(n => PHOTOS[n].widths.forEach(w => console.log(`${n}-${w}`, size[`${n}-${w}`])));
  if (sheet) {
    // left: original, right: after
    cells.sort((a, b) => a[0] - b[0]);
    let [x, y, max] = [0, 0, 0];
    const put = [];
    for (const [, w, a, b] of cells) {
      if (x + 2 * w + 20 > 2300) { x = 0; y += 472; }
      put.push({ input: a, left: x, top: y }, { input: b, left: x + w + 3, top: y });
      x += 2 * w + 20;
      max = Math.max(max, x);
    }
    await sharp({ create: { width: max, height: y + 460, channels: 3, background: "#101a30" } }).composite(put).jpeg({ quality: 88 }).toFile(sheet);
  }
}
