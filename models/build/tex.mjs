// Draws the finishes of the hall and the corridor into models/build/tex/. Everything is drawn here, nothing is a photo.
//   node models/build/tex.mjs <folder with node_modules/sharp>
// Patterns follow frames of the opening video: white and peach ceiling squares, suzani panels, stands with an
// ornamental border, mosaic over the landing. Portraits are left out on purpose.
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
const need = createRequire(path.resolve(process.argv[2] || ".", "x.js"));
const sharp = need("sharp");
const OUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "tex");
let seed = 7;
const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const R = v => Math.round(v * 100) / 100;
const save = (svg, name, q = 86) => sharp(Buffer.from(svg)).jpeg({ quality: q, chromaSubsampling: "4:4:4" }).toFile(path.join(OUT, name));
const svg = (w, h, body) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${body}</svg>`;

// a picture made pixel by pixel; f(x, y) returns [r, g, b] in 0..255
async function pixels(n, f, name, q = 84) {
  const d = Buffer.alloc(n * n * 3);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) f(x, y).forEach((v, i) => (d[(y * n + x) * 3 + i] = Math.max(0, Math.min(255, v))));
  return sharp(d, { raw: { width: n, height: n, channels: 3 } }).jpeg({ quality: q }).toFile(path.join(OUT, name));
}
// soft noise that repeats at the edge of the picture
function cloud(n, step) {
  const c = n / step;
  const g = Array.from({ length: c * c }, rand);
  const s = t => t * t * (3 - 2 * t);
  return (x, y) => {
    const [fx, fy] = [x / step, y / step];
    const [i, j] = [Math.floor(fx), Math.floor(fy)];
    const [u, v] = [s(fx - i), s(fy - j)];
    const at = (a, b) => g[(((b % c) + c) % c) * c + (((a % c) + c) % c)];
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
}

// --- floors ---------------------------------------------------------------------------
{
  const n = 1024;
  const [a, b, c] = [cloud(n, 256), cloud(n, 64), cloud(n, 16)];
  const tint = Array.from({ length: 16 }, () => (rand() - 0.5) * 7);
  await pixels(n, (x, y) => {
    const t = n / 4;
    const e = Math.min(x % t, t - (x % t), y % t, t - (y % t));
    const v = tint[Math.floor(y / t) * 4 + Math.floor(x / t)] + (a(x, y) - 0.5) * 9 + (b(x, y) - 0.5) * 5 + (c(x, y) - 0.5) * 3;
    return e < 1.6 ? [196, 189, 178] : [234 + v, 230 + v, 221 + v * 0.95];
  }, "t_tile.jpg");
}
{
  const n = 512;
  const [a, b, c] = [cloud(n, 128), cloud(n, 32), cloud(n, 8)];
  await pixels(n, (x, y) => {
    const t = n / 2;
    const e = Math.min(x % t, t - (x % t), y % t, t - (y % t));
    const v = (a(x, y) - 0.5) * 34 + (b(x, y) - 0.5) * 26 + (c(x, y) - 0.5) * 12;
    return e < 1.4 ? [138, 102, 68] : [182 + v, 137 + v * 0.85, 95 + v * 0.65];
  }, "t_ochre.jpg");
}
{
  // speckled granite of the stairs
  const n = 512;
  const a = cloud(n, 64);
  const k = [cloud(n, 4), cloud(n, 2)];
  await pixels(n, (x, y) => {
    const s = k[0](x, y) * 0.62 + k[1](x, y) * 0.38 + (a(x, y) - 0.5) * 0.12;
    const v = s < 0.34 ? 98 : s < 0.5 ? 138 : s < 0.66 ? 162 : 186;
    const w = (rand() - 0.5) * 16;
    return [v + 5 + w, v - 1 + w, v - 8 + w];
  }, "t_granite.jpg");
}

// --- ceiling squares, 60 cm, white and peach ---------------------------------------------
{
  const q = 256;
  const dots = Array.from({ length: 900 }, () => `<circle cx="${R(rand() * 512)}" cy="${R(rand() * 512)}" r="${R(0.6 + rand() * 0.9)}" fill="#000" opacity=".07"/>`).join("");
  await save(svg(512, 512, `<rect width="512" height="512" fill="#f3eee6"/><rect width="${q}" height="${q}" fill="#e6bf97"/><rect x="${q}" y="${q}" width="${q}" height="${q}" fill="#e6bf97"/>${dots}
    <path d="M0 0H512M0 256H512M0 512H512M0 0V512M256 0V512M512 0V512" stroke="#fbf8f2" stroke-width="9"/><path d="M0 5H512M0 261H512M5 0V512M261 0V512" stroke="#8d7f6e" stroke-width="1.6" opacity=".55"/>`), "t_checker.jpg");
}

// --- day-and-night blinds ------------------------------------------------------------------
await save(svg(64, 512, Array.from({ length: 8 }, (_, i) => `<rect y="${i * 64}" width="64" height="36" fill="#cfb287"/><rect y="${i * 64 + 36}" width="64" height="28" fill="#fbf5e8"/><rect y="${i * 64 + 34}" width="64" height="3" fill="#8f744b" opacity=".5"/>`).join("")), "t_blind.jpg");

// --- wood of the classroom doors: the walnut picture, lighter and warmer ---------------------
await sharp(path.join(OUT, "t_walnut.jpg")).modulate({ brightness: 1.32, saturation: 1.12, hue: 4 }).gamma(1.25).jpeg({ quality: 84 }).toFile(path.join(OUT, "t_oak.jpg"));

// --- ornament ----------------------------------------------------------------------------------
const petal = (r, w, fill, k, off = 0) => Array.from({ length: k }, (_, i) => `<path d="M0 0C${R(w)} ${R(-r * 0.35)} ${R(w)} ${R(-r * 0.8)} 0 ${-r}C${R(-w)} ${R(-r * 0.8)} ${R(-w)} ${R(-r * 0.35)} 0 0Z" fill="${fill}" transform="rotate(${R((360 / k) * i + off)})"/>`).join("");
const beads = (r, d, fill, k) => Array.from({ length: k }, (_, i) => `<circle cx="${R(r * Math.cos((i / k) * 6.2832))}" cy="${R(r * Math.sin((i / k) * 6.2832))}" r="${d}" fill="${fill}"/>`).join("");
const at = (x, y, s, body, turn = 0) => `<g transform="translate(${R(x)} ${R(y)}) scale(${R(s)}) rotate(${turn})">${body}</g>`;
/** A suzani rosette of radius 100. */
const rosette = ([a, b, c, d, e]) =>
  `<circle r="100" fill="${a}"/><circle r="93" fill="${b}"/>${petal(90, 15, c, 16)}<circle r="62" fill="${a}"/>${beads(56, 4.4, d, 24)}<circle r="49" fill="${d}"/>${petal(47, 12, e, 10, 18)}<circle r="22" fill="${c}"/><circle r="14" fill="${a}"/><circle r="6" fill="${d}"/>`;
const SETS = [["#1f3f7a", "#f3ead2", "#b3202c", "#f1b83a", "#24588f"], ["#8c1420", "#f0dfb8", "#1d4f86", "#e8a92f", "#a51d2b"], ["#14506b", "#f6eed8", "#d8862a", "#efe0b4", "#a3202b"], ["#6e1220", "#f4e4bd", "#c3302f", "#f3c14d", "#1f5a63"]];
const vine = (x0, y0, x1, y1, n, amp, col) => {
  let d = `M${x0} ${y0}`;
  let out = "";
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i + 0.5) / n, (i + 1) / n];
    const s = i % 2 ? -1 : 1;
    const [dx, dy] = [x1 - x0, y1 - y0];
    const L = Math.hypot(dx, dy);
    const [nx, ny] = [(-dy / L) * amp * s, (dx / L) * amp * s];
    d += `Q${R(x0 + dx * a + nx * 2)} ${R(y0 + dy * a + ny * 2)} ${R(x0 + dx * b)} ${R(y0 + dy * b)}`;
    out += at(x0 + dx * a + nx * 0.2, y0 + dy * a + ny * 0.2, 0.13 * (amp / 14), petal(100, 26, col[i % col.length], 5, i * 31) + `<circle r="26" fill="#f3e3ba"/>`);
  }
  return `<path d="${d}" fill="none" stroke="#35603a" stroke-width="4"/>${out}`;
};
function suzani(name, sets, ground) {
  const [w, h] = [360, 1000];
  const rows = [0.17, 0.5, 0.83];
  return save(svg(w, h, `<rect width="${w}" height="${h}" fill="${ground}"/><rect x="12" y="12" width="${w - 24}" height="${h - 24}" fill="none" stroke="#f0cf7c" stroke-width="5"/><rect x="24" y="24" width="${w - 48}" height="${h - 48}" fill="none" stroke="#1c3f6e" stroke-width="7"/>
    ${vine(52, 40, 52, h - 40, 16, 13, ["#e8a92f", "#f3e3ba", "#4f8fb8"])}${vine(w - 52, 40, w - 52, h - 40, 16, 13, ["#f3e3ba", "#e8a92f", "#4f8fb8"])}
    ${rows.map((r, i) => at(w / 2, h * r, [1.16, 1.36, 1.16][i], rosette(sets[i]))).join("")}
    ${[0.335, 0.665].flatMap(r => [-1, 1].map(s => at(w / 2 + s * 78, h * r, 0.34, rosette(sets[(s + 3) % 3])))).join("")}
    ${[0.335, 0.665].map(r => at(w / 2, h * r, 0.42, petal(100, 24, "#f0cf7c", 8) + '<circle r="30" fill="#8c1420"/>')).join("")}`), name, 88);
}
await suzani("t_suzani1.jpg", [SETS[0], SETS[1], SETS[2]], "#8f1a26");
await suzani("t_suzani2.jpg", [SETS[3], SETS[0], SETS[1]], "#23406b");

// --- stands: a title, an ornamental border, drawings instead of portraits ---------------------------
const FONT = 'font-family="Arial, sans-serif" font-weight="700"';
const books = (x, y, cols) => cols.map((c, i) => `<g transform="translate(${x + (i % 3) * 92} ${y + Math.floor(i / 3) * 124})"><rect width="78" height="108" rx="3" fill="${c}"/><rect x="5" y="0" width="5" height="108" fill="#000" opacity=".18"/><rect x="18" y="20" width="50" height="7" fill="#f3dfa6"/><rect x="24" y="34" width="38" height="5" fill="#f3dfa6" opacity=".8"/><circle cx="43" cy="70" r="13" fill="none" stroke="#f3dfa6" stroke-width="3"/></g>`).join("");
function stand(name, title, middle, sides) {
  const [w, h] = [1300, 760];
  const band = Array.from({ length: 19 }, (_, i) => at(38 + i * 68, h - 46, 0.31, rosette(SETS[i % 4]))).join("");
  return save(svg(w, h, `<rect width="${w}" height="${h}" fill="#d9a24b"/><rect x="10" y="10" width="${w - 20}" height="${h - 20}" fill="#f0d9a8"/><rect x="26" y="112" width="${w - 52}" height="${h - 220}" fill="#f7ecd2"/>
    <rect x="10" y="10" width="${w - 20}" height="88" fill="#e9bf6b"/><text x="${w / 2}" y="73" text-anchor="middle" ${FONT} font-size="54" fill="#1d2f7a" letter-spacing="3">${title}</text>
    <rect x="10" y="${h - 92}" width="${w - 20}" height="82" fill="#8f1a26"/>${band}
    ${[0, 1].map(s => `<g transform="translate(${s ? w : 0} 0) scale(${s ? -1 : 1} 1)">${at(330, 390, 2.1, `<g opacity=".5">${petal(100, 17, "#e2b762", 14)}</g>`)}</g>`).join("")}
    ${middle}${sides}`), name, 88);
}
const disc = (r, body) => `<circle r="${r + 16}" fill="#c98f35"/><circle r="${r + 8}" fill="#fbf4e2"/><circle r="${r}" fill="#1d4f9a"/>${body}`;
const openBook = k => `<g transform="scale(${k})"><path d="M0 26C-26 6-66 4-96 14V-40C-66-50-26-46 0-26Z" fill="#fdfaf1"/><path d="M0 26C26 6 66 4 96 14V-40C66-50 26-46 0-26Z" fill="#f1e8d2"/><path d="M0 34C-28 14-70 12-104 22V10C-68 2-28 4 0 24C28 4 68 2 104 10V22C70 12 28 14 0 34Z" fill="#c33b2e"/><path d="M0-26V26" stroke="#b9a77d" stroke-width="3"/></g>`;
const beams = Array.from({ length: 24 }, (_, i) => `<path d="M0 0L${R(150 * Math.sin(((i - 0.25) / 24) * 6.283))} ${R(-150 * Math.cos(((i - 0.25) / 24) * 6.283))}L${R(150 * Math.sin(((i + 0.25) / 24) * 6.283))} ${R(-150 * Math.cos(((i + 0.25) / 24) * 6.283))}Z" fill="#fff" opacity=".85"/>`).join("");
const BOOK = `${beams}<circle r="34" cy="-18" fill="#f4c64a"/><g transform="translate(0 44)">${openBook(0.92)}</g>`;
await stand("t_stand1.jpg", "КИТОБХОНӢ", at(650, 388, 1.3, disc(150, BOOK)), books(64, 236, ["#1f4a86", "#8f1a26", "#24604a", "#b5762a", "#473a7a", "#1b6b7c"]) + books(970, 236, ["#8f1a26", "#24604a", "#1f4a86", "#1b6b7c", "#b5762a", "#473a7a"]));
{
  // the capital: hills, the arch of a gate and a row of houses, drawn simply
  const hills = `<path d="M-150 40C-110-10-80-30-44-6C-20-50 20-64 52-22C84-46 120-24 150 24V150H-150Z" fill="#7fa7c9"/><path d="M-150 70C-90 30-40 44 0 62C50 34 100 40 150 66V150H-150Z" fill="#4f8a5b"/>`;
  const gate = `<path d="M-52 104V-34C-52-66-26-88 0-88S52-66 52-34V104H30V-30C30-50 16-62 0-62S-30-50-30-30V104Z" fill="#f6efdd" stroke="#c98f35" stroke-width="3"/><path d="M-18-92L-12-110L0-98L12-110L18-92Z" fill="#f4c64a"/>`;
  const city = `<clipPath id="c"><circle r="150"/></clipPath><g clip-path="url(#c)"><rect x="-150" y="-150" width="300" height="300" fill="#cfe5f3"/>${hills}${[-128, -100, -76, 72, 98, 124].map((x, i) => `<rect x="${x - 11}" y="${[34, 10, 44, 38, 4, 40][i]}" width="22" height="110" fill="${i % 2 ? "#e7d7bb" : "#f3e8d3"}"/>`).join("")}${gate}<rect x="-150" y="104" width="300" height="46" fill="#3f7a4d"/></g>`;
  const card = (x, y, c, i) => `<g transform="translate(${x} ${y})"><rect width="250" height="112" rx="6" fill="#fff" stroke="#d9a24b" stroke-width="4"/><rect x="10" y="10" width="92" height="92" fill="${c}"/>${at(56, 56, 0.4, petal(100, 20, "#fff", 8 + i))}${[24, 44, 64, 84].map((q, k) => `<rect x="116" y="${q - 6}" width="${[118, 104, 112, 76][k]}" height="8" fill="#51607f" opacity=".55"/>`).join("")}</g>`;
  await stand("t_stand2.jpg", "ПОЙТАХТИ АЗИЗАМ ДУШАНБЕ", at(650, 388, 1.3, `<circle r="166" fill="#c98f35"/><circle r="158" fill="#fbf4e2"/>${city}`), [0, 1, 2].map(i => card(56, 150 + i * 142, ["#1d4f9a", "#24604a", "#b5762a"][i], i) + card(994, 150 + i * 142, ["#8f1a26", "#1b6b7c", "#473a7a"][i], i)).join(""));
}
{
  const rules = [0, 1, 2, 3, 4, 5, 6].map(i => `<circle cx="78" cy="${232 + i * 60}" r="9" fill="#8f1a26"/><rect x="108" y="${225 + i * 60}" width="${[318, 284, 330, 262, 300, 322, 240][i]}" height="13" fill="#51607f" opacity=".6"/>`).join("");
  await stand("t_stand3.jpg", "ҲАЁТИ ГИМНАЗИЯ", at(650, 388, 1.3, disc(150, at(0, 0, 1.36, rosette(SETS[0])))), rules + `<g transform="translate(812 0)">${rules}</g>`);
}

// --- mosaic over the landing -----------------------------------------------------------------------
{
  const [w, h, t] = [1024, 512, 8];
  const cols = ["#cfc7b8", "#bdb3a2", "#ddd6c9", "#a99f8f", "#c5b48f", "#e9e4d9", "#9b9488", "#d5c49b"];
  let body = "";
  for (let y = 0; y < h; y += t) for (let x = 0; x < w; x += t) body += `<rect x="${x + 0.6}" y="${y + 0.6}" width="${t - 1.2}" height="${t - 1.2}" fill="${cols[Math.floor(rand() * cols.length)]}"/>`;
  const curl = (x, y, s, f) => `<g transform="translate(${x} ${y}) scale(${s * f} ${s})" fill="none" stroke="#6d6250" stroke-width="7" stroke-linecap="round"><path d="M0 0C30-70 110-70 118-8C122 34 70 46 62 12C58-8 82-14 88 2"/><path d="M20-20C50-120 150-130 176-60"/><path d="M118-8C150 20 190 10 200-26"/></g><g transform="translate(${x + 118 * s * f} ${y - 74 * s}) scale(${s * 0.24})">${petal(100, 26, "#8c7b58", 6)}</g>`;
  const all = [-1, 1].map(f => curl(w / 2 + f * 60, h / 2 + 60, 1.7, f) + curl(w / 2 + f * 90, h - 40, 1.25, f) + curl(w / 2 + f * 250, 190, 1.1, f)).join("");
  await save(svg(w, h, `<rect width="${w}" height="${h}" fill="#857b6b"/>${body}<g opacity=".78">${all}</g>`), "t_mosaic.jpg", 88);
}
// the two discs over the side flights: the flag, and the book in the sun as on the arch outside
await save(svg(512, 512, `<rect width="512" height="512" fill="#cfc7b8"/><g transform="translate(256 256) scale(1.52)"><circle r="166" fill="#c98f35"/><circle r="156" fill="#fff"/><clipPath id="f"><circle r="148"/></clipPath><g clip-path="url(#f)"><rect x="-150" y="-150" width="300" height="86" fill="#c4161c"/><rect x="-150" y="-64" width="300" height="128" fill="#fbfaf6"/><rect x="-150" y="64" width="300" height="86" fill="#0c7a35"/></g>
  <g fill="#e2a91b"><path d="M-40 34L-50-6L-26 10L-14-20L0 4L14-20L26 10L50-6L40 34Z"/>${Array.from({ length: 7 }, (_, i) => { const a = Math.PI * (1 + (i + 0.5) / 7); const [x, y] = [62 * Math.cos(a), 8 + 56 * Math.sin(a)]; return `<path d="${Array.from({ length: 10 }, (_, k) => `${k ? "L" : "M"}${R(x + (k % 2 ? 4 : 9.5) * Math.sin((k * Math.PI) / 5))} ${R(y - (k % 2 ? 4 : 9.5) * Math.cos((k * Math.PI) / 5))}`).join("")}Z"/>`; }).join("")}</g></g>`), "t_disc1.jpg", 90);
await save(svg(512, 512, `<rect width="512" height="512" fill="#cfc7b8"/><g transform="translate(256 256) scale(1.46)">${disc(150, BOOK)}</g>`), "t_disc2.jpg", 90);

// --- gold scrolls on the lower panels of the entrance doors -----------------------------------------
{
  const s = f => `<g transform="translate(256 262) scale(${f} 1)" fill="none" stroke="#c9973f" stroke-width="13" stroke-linecap="round"><path d="M8 110C20 20 70-40 140-30C196-20 196 60 140 62C104 62 100 20 130 16"/><path d="M8-120C40-60 100-90 150-120"/><path d="M8 40C60 60 90 120 160 120"/></g>`;
  await save(svg(512, 512, `<rect width="512" height="512" fill="#2c1912"/><rect x="26" y="26" width="460" height="460" fill="none" stroke="#c9973f" stroke-width="9"/><rect x="44" y="44" width="424" height="424" fill="none" stroke="#7d5a24" stroke-width="4"/>${s(1)}${s(-1)}${at(256, 210, 0.62, petal(100, 22, "#d8a84c", 8) + '<circle r="24" fill="#2c1912"/>')}`), "t_scroll.jpg", 88);
}
// --- one sheet for all pictures on the walls; art.json keeps the place of each -----------------------
const SEAL = path.join(OUT, "../../../originals/logo.jpg");
const honey = p => p.linear([0.98, 0.84, 0.62], [8, 5, 3]); // the wood is warmer than walnut
const door = await honey(sharp(path.join(OUT, "t_door.jpg"))).toBuffer();
await honey(sharp(path.join(OUT, "t_oak.jpg"))).jpeg({ quality: 84 }).toFile(path.join(OUT, "t_casing.jpg"));
const ART = {
  stand1: ["t_stand1.jpg", 0, 0, 1000, 585], stand2: ["t_stand2.jpg", 1012, 0, 1000, 585], stand3: ["t_stand3.jpg", 0, 597, 1000, 585],
  mosaic: ["t_mosaic.jpg", 1012, 597, 1000, 500], suzani1: ["t_suzani1.jpg", 0, 1194, 300, 833], suzani2: ["t_suzani2.jpg", 312, 1194, 300, 833],
  door: [door, 624, 1194, 440, 676], disc1: ["t_disc1.jpg", 1076, 1194, 380, 380], disc2: ["t_disc2.jpg", 1468, 1194, 380, 380],
  seal: [SEAL, 1076, 1586, 440, 440], scroll: ["t_scroll.jpg", 1528, 1586, 380, 380],
  diploma: ["t_diplomas.jpg", 624, 1876, 340, 170]
};
const parts = await Promise.all(Object.values(ART).map(async ([f, left, top, w, h]) => ({ left, top, input: await sharp(Buffer.isBuffer(f) || f === SEAL ? f : path.join(OUT, f)).resize(w, h, { fit: "fill" }).toBuffer() })));
await sharp({ create: { width: 2048, height: 2048, channels: 3, background: "#b9aa92" } }).composite(parts).jpeg({ quality: 90, chromaSubsampling: "4:4:4" }).toFile(path.join(OUT, "t_art.jpg"));
(await import("node:fs")).writeFileSync(path.join(OUT, "art.json"), JSON.stringify(Object.fromEntries(Object.entries(ART).map(([k, [, x, y, w, h]]) => [k, [x + 1, y + 1, w - 2, h - 2].map(v => v / 2048)]))));
console.log("textures done");
