// Pictures of the 3D model for the first moment of the page, for weak devices and for the light of the day.
// They are taken from the live model itself, so they always match it.
//   node tools/renders.mjs --lib <folder with playwright-core and sharp> [hero|walk|share|light] [day|dusk]
// `light` is the day of the school from hours.mjs; it does not depend on day and dusk.
// Needs the installed Chrome and the site served on http://127.0.0.1:5600 (or --url).
import path from "path";
import { createRequire } from "module";
import { fileURLToPath } from "url";
import { HOURS, STAND, sunAt } from "./hours.mjs";

const args = process.argv.slice(2);
const option = name => {
  const i = args.indexOf(name);
  return i < 0 ? null : args.splice(i, 2)[1];
};
const lib = option("--lib") ?? ".";
const url = option("--url") ?? "http://127.0.0.1:5600/";
const need = createRequire(path.resolve(lib, "x.js"));
const sharp = need("sharp");
const { chromium } = need("playwright-core");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pick = (list, all) => (list.length ? list : all);
const whats = pick(args.filter(a => /hero|walk|share|light/.test(a)), ["hero", "walk", "share", "light"]);
const kinds = pick(args.filter(a => /day|dusk/.test(a)), ["day", "dusk"]);

// where one stands inside: across, along, height of the floor, turn and tilt of the head
export const EYES = {
  hall: { wide: [0, 1.6, 0, 0, 0.02], tall: [0, 1.6, 0, 0, 0.06] },
  upper: { wide: [6.6, 1.6, 4.2, 0.5, -0.12], tall: [6.4, 1.4, 4.2, 0.4, -0.1] },
  wing: { wide: [8.4, 10.5, 4.2, -Math.PI / 2, 0], tall: [8.4, 10.5, 4.2, -Math.PI / 2, 0.02] }
};
const browser = await chromium.launch({ channel: "chrome", headless: true, args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--hide-scrollbars"] });
/** Opens the model in a box of w x h points, drawn with `over` pixels for each point. */
async function open(kind, w, h, over) {
  const page = await (await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: over })).newPage();
  page.on("pageerror", e => console.log("ERROR", String(e).slice(0, 300)));
  await page.goto(url + "tools/frame.html?" + kind, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("html.ok", { timeout: 120000 });
  return page;
}
const shot = page => page.screenshot({ type: "png", timeout: 90000 });
const save = async (png, w, h, name, quality) => {
  const file = path.join(ROOT, "images", name);
  const image = sharp(png).resize(w, h, { fit: "cover", kernel: "lanczos3" });
  const info = await (name.endsWith(".jpg") ? image.jpeg({ quality, mozjpeg: true }) : image.webp({ quality, effort: 6, smartSubsample: true })).toFile(file);
  console.log(name, `${w}x${h}`, Math.round(info.size / 1024), "KB");
};

/** The light of the lamps laid over the light of the sky, as in nature: in linear light. */
const linear = Float32Array.from({ length: 256 }, (_, i) => (i / 255 <= 0.04045 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4));
const curve = v => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.min(1, v) ** (1 / 2.4) - 0.055));
async function together(sky, lamps, share) {
  const [a, b] = await Promise.all([sky, lamps].map(png => sharp(png).removeAlpha().raw().toBuffer({ resolveWithObject: true })));
  const sum = a.data.map((v, i) => curve(1 - (1 - linear[v]) * (1 - share * linear[b.data[i]])));
  return sharp(sum, { raw: a.info }).png().toBuffer();
}

const jobs = [];
if (whats.includes("light")) for (const [shape, w, h, W, H, over] of [["wide", 1440, 654, 1920, 872, 2], ["tall", 480, 600, 1080, 1350, 3]]) for (const half of [0, 1]) jobs.push(async () => {
  const page = await open("day", w, h, over);
  await page.evaluate(stand => window.stand(stand), STAND[shape]);
  for (const [i, hour] of HOURS.entries()) if (i % 2 === half) {
    await page.evaluate(light => window.hour(light), hour.night ? hour : { ...hour, sun: sunAt(hour.at) });
    let png = await shot(page);
    if (hour.lamps) {
      await page.evaluate(() => window.hour({ night: true, lampsOnly: true }));
      png = await together(png, await shot(page), hour.lamps);
    }
    await save(png, W, H, `light/${shape}-${i}.webp`, 74);
  }
  await page.context().close();
});
for (const kind of kinds) {
  if (whats.includes("hero")) for (const [shape, w, h, W] of [["wide", 1440, 1067, 1920], ["tall", 540, 871, 1080]]) jobs.push(async () => {
    const page = await open(kind, w, h, shape === "wide" ? 2 : 3);
    const png = await page.evaluate(() => window.first()).then(() => shot(page));
    await save(png, W, Math.round((W * h) / w), `hero/${kind}-${shape}.webp`, 80);
    if (shape === "wide" && kind === "dusk" && whats.includes("share")) await save(png, 1200, 630, "share.jpg", 82);
    await page.context().close();
  });
  if (whats.includes("walk")) for (const [shape, w, h] of [["wide", 1200, 750], ["tall", 450, 700]]) jobs.push(async () => {
    const page = await open(kind, w, h, 2);
    for (const place of ["yard", "top", "hall", "upper", "wing"]) {
      await page.evaluate(([p, eye]) => window.place(p, eye), [place, EYES[place]?.[shape]]);
      const png = await shot(page);
      if (shape === "tall") await save(png, 900, 1400, `walk/${place}-${kind}-tall.webp`, 76);
      else await save(png, 1600, 1000, `walk/${place}-${kind}-1600.webp`, 78);
    }
    await page.context().close();
  });
}
// two at a time: the graphics card is shared
await Promise.all([0, 1].map(async () => {
  while (jobs.length) await jobs.shift()();
}));
await browser.close();
