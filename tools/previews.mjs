// Writes previews.js: a tiny blurred stand-in for every photo and every picture of the light (100-300 bytes each).
// It fills the frame until the picture itself has come, so a slow line never shows an empty box.
//   node tools/previews.mjs --lib <folder with node_modules/sharp>      after tools/photos.mjs or tools/hours.mjs
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const at = process.argv.indexOf("--lib");
const sharp = createRequire(at > 0 ? pathToFileURL(path.join(path.resolve(process.argv[at + 1]), "x.js")) : import.meta.url)("sharp");

const big = new Map(); // photo/director -> images/photo/director-860.webp
for (const f of fs.readdirSync(path.join(ROOT, "images", "photo"))) {
  const [, name, w] = f.match(/^(.+)-(\d+)\.webp$/) || [];
  if (name && !(big.get(`photo/${name}`)?.w > +w)) big.set(`photo/${name}`, { f: `images/photo/${f}`, w: +w });
}
for (const f of fs.readdirSync(path.join(ROOT, "images", "light"))) big.set(`light/${f.replace(".webp", "")}`, { f: `images/light/${f}`, w: 0 });

const lines = [];
for (const [key, { f }] of [...big].sort()) {
  const small = await sharp(path.join(ROOT, f)).resize({ width: 28, height: 28, fit: "inside" }).blur(0.6).webp({ quality: 42, effort: 6 }).toBuffer();
  lines.push(`  "${key}": "${small.toString("base64")}"`);
}
fs.writeFileSync(path.join(ROOT, "previews.js"), `// written by tools/previews.mjs
const SMALL = {
${lines.join(",\n")}
};
/** Lays the tiny stand-in under a picture, e.g. underlay(img, "photo/director"). */
export function underlay(img, key, place = "50% 50%") {
  if (SMALL[key]) img.style.background = \`url(data:image/webp;base64,\${SMALL[key]}) \${place} / cover no-repeat\`;
}
`);
console.log(lines.length, "previews,", Math.round(fs.statSync(path.join(ROOT, "previews.js")).size / 1024), "KB");
