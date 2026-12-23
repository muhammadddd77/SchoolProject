// The check of the whole site before it goes live:  node diagnostics.cjs [files] [pages] [photos] [speed] [3d]
// Without words it does everything, in about three minutes. Needs Node 22 or newer and an installed
// Chrome or Edge; no packages.
//   files   texts in three languages, links, sizes of the files for download
//   pages   the page in ten sizes, two times of day, three languages; buttons, links, contrast
//   photos  the photographs are compared with each other, not just their names
//   speed   a phone with a slow processor on mobile internet
//   3d      the live school: starts, lets one in and out, no words of the page on the building
const fs = require("fs");
const http = require("http");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const ROOT = __dirname;
const SIZES = [[320, 640], [360, 740], [390, 844], [430, 932], [844, 390], [768, 1024], [1024, 768], [1280, 800], [1440, 900], [1920, 1080]];
const LANGS = ["ru", "tj", "en"];
const TYPES = { html: "text/html", js: "text/javascript", mjs: "text/javascript", css: "text/css", json: "application/json", webp: "image/webp", png: "image/png", jpg: "image/jpeg", woff2: "font/woff2", wasm: "application/wasm", glb: "model/gltf-binary", stl: "model/stl" };

const asked = process.argv.slice(2);
const wants = part => !asked.length || asked.includes(part);
const wait = ms => new Promise(r => setTimeout(r, ms));
let good = 0;
const faults = [];
/** One checked fact; `why` is printed only when it is wrong. */
function check(ok, what, why = "") {
  if (ok) good++;
  else {
    faults.push(`${what}${why ? `: ${why}` : ""}`);
    console.log(`  ✗ ${what}${why ? `: ${why}` : ""}`);
  }
}

// --- files and texts, without a browser ------------------------------------------------------
async function checkFiles() {
  const html = fs.readFileSync(path.join(ROOT, "index.html"), "utf8");
  const { TEXTS } = await import(`file://${path.join(ROOT, "texts.js").replace(/\\/g, "/")}`);
  const keys = [...new Set([...html.matchAll(/data-t(?:-alt|-label)?="([^"]+)"/g)].map(m => m[1]))];
  const own = Object.keys(TEXTS.ru);
  for (const lang of ["tj", "en"]) {
    const gone = [...keys, ...own].filter(k => TEXTS[lang][k] === undefined || TEXTS[lang][k] === "");
    check(!gone.length, `texts, ${lang}: every string is translated`, gone.join(", "));
    const extra = Object.keys(TEXTS[lang]).filter(k => k !== "title" && !keys.includes(k) && !own.includes(k));
    check(!extra.length, `texts, ${lang}: nothing is left over`, extra.join(", "));
  }
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(m => m[1]));
  for (const [, href] of html.matchAll(/href="([^"]+)"/g)) {
    if (href.startsWith("#")) check(ids.has(href.slice(1)), `link ${href} has a target`);
    else if (!/^https?:/.test(href)) check(fs.existsSync(path.join(ROOT, href)), `file ${href} exists`);
  }
  for (const [, src, w, h] of html.matchAll(/<img[^>]*?src="([^"]+)"[^>]*?width="(\d+)" height="(\d+)"/g)) check(fs.existsSync(path.join(ROOT, src)) && w > 0 && h > 0, `picture ${src} exists`);
  const size = f => fs.statSync(path.join(ROOT, f)).size;
  for (const [, href, mb] of html.matchAll(/href="(models\/[^"]+)"[^>]*data-mb="([\d.]+)"/g)) check(Math.abs(size(href) / 1048576 - mb) < 0.06, `${href} has the size the page tells`, `${(size(href) / 1048576).toFixed(1)} MB`);
}

// --- a small server and a browser without a window --------------------------------------------
function serve() {
  const server = http.createServer((req, res) => {
    const file = path.join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end();
    res.writeHead(200, { "content-type": TYPES[path.extname(file).slice(1)] || "application/octet-stream", "cache-control": "max-age=600" });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise(r => server.listen(0, "127.0.0.1", () => r(server)));
}
async function browser() {
  const pf = [process.env.PROGRAMFILES, process.env["PROGRAMFILES(X86)"], process.env.LOCALAPPDATA].filter(Boolean);
  const exe = [
    ...pf.flatMap(d => [path.join(d, "Google/Chrome/Application/chrome.exe"), path.join(d, "Microsoft/Edge/Application/msedge.exe")]),
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium", "/usr/bin/chromium-browser"
  ].find(f => fs.existsSync(f));
  if (!exe) throw new Error("Chrome or Edge is not installed.");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gymnasium-check-"));
  const flags = ["--headless=new", "--remote-debugging-port=0", `--user-data-dir=${dir}`, "--no-first-run", "--hide-scrollbars", "--ignore-gpu-blocklist", "--enable-gpu"];
  if (process.platform === "win32") flags.push("--use-angle=d3d11");
  const child = spawn(exe, [...flags, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
  const address = await new Promise((ok, no) => {
    let text = "";
    child.stderr.on("data", d => {
      text += d;
      const m = text.match(/ws:\/\/\S+/);
      if (m) ok(m[0]);
    });
    child.on("exit", () => no(new Error("The browser did not start.")));
    setTimeout(() => no(new Error("The browser is silent.")), 20000);
  });
  const ws = new WebSocket(address);
  await new Promise(r => ws.addEventListener("open", r, { once: true }));
  const sent = new Map();
  const heard = new Map();
  let n = 0;
  ws.addEventListener("message", e => {
    const m = JSON.parse(e.data);
    if (m.id) {
      const { ok, no, method } = sent.get(m.id);
      sent.delete(m.id);
      if (m.error) no(new Error(`${method}: ${m.error.message}`));
      else ok(m.result);
    } else heard.get(m.sessionId)?.(m.method, m.params);
  });
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => {
    sent.set(++n, { ok, no, method });
    ws.send(JSON.stringify({ id: n, method, params, sessionId }));
  });
  async function close() {
    await send("Browser.close").catch(() => {});
    await Promise.race([new Promise(r => child.on("exit", r)), wait(4000)]);
    for (let i = 0; i < 5; i++) try {
      return fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      await wait(400);
    }
  }
  return { send, heard, close };
}
/** A fresh visitor: own storage, own size of the window. */
async function visit(b, url, { w, h, theme = "dark", lang = "ru", calm = false, weak = false }) {
  const { browserContextId } = await b.send("Target.createBrowserContext");
  const { targetId } = await b.send("Target.createTarget", { url: "about:blank", browserContextId });
  const { sessionId } = await b.send("Target.attachToTarget", { targetId, flatten: true });
  const tell = (method, params) => b.send(method, params, sessionId);
  const errors = [];
  let bytes = 0;
  let loaded;
  const ready = new Promise(r => (loaded = r));
  b.heard.set(sessionId, (method, p) => {
    if (method === "Runtime.exceptionThrown") errors.push(p.exceptionDetails.exception?.description ?? p.exceptionDetails.text);
    if (method === "Runtime.consoleAPICalled" && /error|warning/.test(p.type)) errors.push(p.args.map(a => a.value ?? a.description).join(" "));
    if (method === "Log.entryAdded" && /error|warning/.test(p.entry.level)) errors.push(`${p.entry.text} ${p.entry.url ?? ""}`);
    if (method === "Network.responseReceived" && p.response.status >= 400) errors.push(`${p.response.status} ${p.response.url}`);
    if (method === "Network.loadingFinished") bytes += p.encodedDataLength;
    if (method === "Page.loadEventFired") loaded();
  });
  const phone = Math.min(w, h) < 500;
  await Promise.all(["Page.enable", "Runtime.enable", "Network.enable", "Log.enable"].map(m => tell(m)));
  await tell("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: phone ? 2 : 1, mobile: phone });
  if (phone) await tell("Emulation.setTouchEmulationEnabled", { enabled: true });
  if (calm) await tell("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  if (weak) {
    await tell("Emulation.setCPUThrottlingRate", { rate: 4 });
    await tell("Network.emulateNetworkConditions", { offline: false, latency: 70, downloadThroughput: 1.25e6, uploadThroughput: 6e5 }); // 4G, 10 Mbit/s
  }
  await tell("Page.addScriptToEvaluateOnNewDocument", { source: `try { if (!sessionStorage.seen) { localStorage.setItem("gymnasium-theme", "${theme}"); localStorage.setItem("gymnasium-language", "${lang}"); sessionStorage.seen = 1; } } catch {}` });
  await tell("Page.navigate", { url });
  await ready;
  return {
    errors,
    bytes: () => bytes,
    async run(f, ...args) {
      const r = await tell("Runtime.evaluate", { expression: `(${f})(${args.map(a => JSON.stringify(a)).join(",")})`, awaitPromise: true, returnByValue: true, userGesture: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
      return r.result.value;
    },
    close: () => b.send("Target.disposeBrowserContext", { browserContextId })
  };
}

// --- what is looked at inside the page --------------------------------------------------------
/** The first screen: the school alone, below it the name, the phrase and one button. */
function firstScreen() {
  const box = s => document.querySelector(s).getBoundingClientRect();
  const wrong = [];
  const p = box(".picture");
  const over = (a, b) => a.left < b.right - 1 && a.right > b.left + 1 && a.top < b.bottom - 1 && a.bottom > b.top + 1;
  if (document.querySelector(".picture").innerText.trim()) wrong.push("there is text in the picture");
  for (const s of [".name-a", ".name-b", ".phrase", ".enter", ".osm"]) {
    const r = box(s);
    if (over(r, p)) wrong.push(`${s} lies on the picture`);
    if (r.top < 0 || r.left < 0 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || !r.width) wrong.push(`${s} is outside the first screen`);
  }
  const e = box(".enter");
  for (const x of [e.left + 6, e.left + e.width / 2, e.right - 6]) if (!document.elementFromPoint(x, e.top + e.height / 2)?.closest(".enter")) wrong.push("the main button is covered");
  if (document.documentElement.scrollWidth > innerWidth) wrong.push(`the page is ${document.documentElement.scrollWidth - innerWidth}px too wide`);
  return wrong;
}
/** Goes down the page like a visitor and looks at every block. */
async function wholePage() {
  const wrong = new Set();
  const root = document.documentElement;
  const calm = f => new Promise(r => requestAnimationFrame(() => setTimeout(r, f)));
  for (let y = 0; y < root.scrollHeight; y += innerHeight * 0.8) {
    scrollTo({ top: y, behavior: "instant" });
    await calm(25);
  }
  // the row of photos goes to the side
  const row = document.querySelector(".strip");
  row.scrollIntoView({ block: "center", behavior: "instant" });
  for (let x = 0; x <= row.scrollWidth; x += row.clientWidth * 0.8) {
    row.scrollTo({ left: x, behavior: "instant" });
    await calm(25);
  }
  row.scrollTo({ left: 0, behavior: "instant" });
  const still = [...document.images].filter(i => i.getAttribute("src") || i.srcset);
  await Promise.race([Promise.all(still.map(i => (i.complete ? 0 : new Promise(r => (i.onload = i.onerror = r))))), new Promise(r => setTimeout(r, 4000))]);
  for (const i of still) if (!i.naturalWidth) wrong.add(`broken picture ${i.src}`);
  if (root.scrollWidth > innerWidth) wrong.add(`the page is ${root.scrollWidth - innerWidth}px too wide`);
  const phone = Math.min(innerWidth, innerHeight) < 500;
  for (const el of document.querySelectorAll("h1 span, h2, h3, address, .say, p, summary, button, .btn, .link, time, li")) {
    const r = el.getBoundingClientRect();
    if (!r.width || el.closest("[hidden], .hidden, .veil, .strip, dialog, .sprite")) continue;
    if (r.right > innerWidth + 1.5 || r.left < -1.5) wrong.add(`"${el.textContent.trim().slice(0, 30)}" runs out of the screen`);
    if (el.scrollWidth > el.clientWidth + 2 && el.clientWidth && getComputedStyle(el).display !== "inline" && !el.matches(".champions h2")) wrong.add(`"${el.textContent.trim().slice(0, 30)}" is wider than its place`);
  }
  for (const el of document.querySelectorAll("button, a.link, a.btn, .dock a, .bar a, summary")) {
    const r = el.getBoundingClientRect();
    if (!r.width || el.closest("[hidden], dialog")) continue;
    if (!(el.textContent.trim() || el.getAttribute("aria-label") || el.querySelector("img[alt]:not([alt=''])"))) wrong.add(`a button has no name: ${el.outerHTML.slice(0, 80)}`);
    if (phone && r.height < 43.5) wrong.add(`too small for a finger: ${el.textContent.trim().slice(0, 30)}, ${Math.round(r.height)}px`);
  }
  for (const el of document.querySelectorAll("[data-t]")) if (!el.textContent.trim() || /undefined|null/.test(el.textContent)) wrong.add(`empty text ${el.dataset.t}`);
  scrollTo({ top: 0, behavior: "instant" });
  return [...wrong];
}
/** Text against the plain colour behind it: 4.5 to 1, large text 3 to 1. */
function contrast() {
  const wrong = [];
  const ink = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const rgb = c => {
    ink.clearRect(0, 0, 1, 1);
    ink.fillStyle = c;
    ink.fillRect(0, 0, 1, 1);
    return ink.getImageData(0, 0, 1, 1).data;
  };
  const light = c => [0, 1, 2].reduce((s, i) => s + [0.2126, 0.7152, 0.0722][i] * ((c[i] / 255 + 0.055) / 1.055 > 0.0885 ? ((c[i] / 255 + 0.055) / 1.055) ** 2.4 : c[i] / 255 / 12.92), 0);
  const list = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (list.nextNode()) {
    const el = list.currentNode.parentElement;
    if (!list.currentNode.data.trim() || el.closest("script, style, noscript, svg, dialog, .veil, .hidden, .skip, [hidden]") || (el.closest(".bar") && scrollY < 10)) continue;
    let back = el;
    while (back && rgb(getComputedStyle(back).backgroundColor)[3] < 250) back = back.parentElement;
    if (!back) continue;
    const s = getComputedStyle(el);
    const [a, b] = [light(rgb(s.color)), light(rgb(getComputedStyle(back).backgroundColor))];
    const k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (k < (parseFloat(s.fontSize) >= 24 ? 3 : 4.5)) wrong.push(`"${el.textContent.trim().slice(0, 24)}" ${k.toFixed(1)}:1`);
  }
  return [...new Set(wrong)];
}
/** Presses what can be pressed: language, day and evening, the sun, questions, photos, menu links. */
async function press() {
  const wrong = [];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const one = s => document.querySelector(s);
  const name = one(".end-name").textContent;
  one('[data-lang-pick="en"]').click();
  if (one(".end-name").textContent === name || document.documentElement.lang !== "en") wrong.push("the language does not change");
  one('[data-lang-pick="ru"]').click();
  if (one(".end-name").textContent !== name) wrong.push("Russian does not come back");
  const theme = document.documentElement.dataset.theme;
  const was = one("[data-still]").src;
  one(".bar [data-time]").click();
  await wait(1800);
  if (document.documentElement.dataset.theme === theme || one("[data-still]").src === was) wrong.push("day and evening do not change");
  one(".bar [data-time]").click();
  await wait(1500);
  // the sun: the picture, the clock and the colours of the page follow it
  one("[data-sky]").scrollIntoView({ block: "center", behavior: "instant" });
  await wait(300);
  const range = one("[data-range]");
  const lead = async (value, clock, colours) => {
    range.value = value;
    range.dispatchEvent(new Event("input", { bubbles: true }));
    range.dispatchEvent(new Event("change", { bubbles: true }));
    await wait(1500);
    const seen = [...document.querySelectorAll("[data-sky] img")].filter(i => getComputedStyle(i).visibility === "visible" && +i.style.opacity > 0);
    if (!seen.length || seen.some(i => !i.naturalWidth)) wrong.push(`no picture of the school at ${clock}`);
    if (one("[data-clock]").textContent !== clock) wrong.push(`the clock says ${one("[data-clock]").textContent}, not ${clock}`);
    if (document.documentElement.dataset.theme !== colours) wrong.push(`the page is ${document.documentElement.dataset.theme} at ${clock}`);
    if (!one("[data-line]").textContent.trim()) wrong.push(`no line of text at ${clock}`);
  };
  await lead(720, "12:00", "light");
  await lead(1140, "19:00", "dark");
  await lead(405, "06:45", "light");
  if (document.documentElement.dataset.theme !== theme) one(".bar [data-time]").click();
  await wait(1200);
  one(".faq summary").scrollIntoView({ block: "center", behavior: "instant" });
  one(".faq summary").click();
  await wait(600);
  if (one(".faq details p").getBoundingClientRect().height < 20) wrong.push("a question does not open");
  one(".strip button").scrollIntoView({ block: "center", behavior: "instant" });
  await wait(300);
  one(".strip button").click();
  await wait(400);
  if (!one(".zoom").open || one(".zoom img")?.getBoundingClientRect().width < 200) wrong.push("a photo does not open");
  one(".zoom button").click();
  await wait(200);
  if (one(".zoom").open || !one(".strip button img")) wrong.push("a photo does not go back");
  for (const a of document.querySelectorAll('.bar-nav a, .dock a, .skip')) {
    a.click();
    const to = one(a.hash);
    for (let i = 0; i < 30 && Math.abs(to.getBoundingClientRect().top) > 90; i++) await wait(80);
    if (Math.abs(to.getBoundingClientRect().top) > 90) wrong.push(`${a.hash} is not reached`);
  }
  return wrong;
}
/** When the first picture and the biggest thing of the first screen appear, and how much the page jumps. */
async function pace() {
  const list = type => new Promise(r => {
    new PerformanceObserver(l => r(l.getEntries())).observe({ type, buffered: true });
    setTimeout(() => r([]), 400);
  });
  const [paint, big, jumps] = [await list("paint"), await list("largest-contentful-paint"), await list("layout-shift")];
  return { first: paint.at(-1)?.startTime ?? 1e5, biggest: big.at(-1)?.startTime ?? 1e5, jump: jumps.reduce((s, e) => s + (e.hadRecentInput ? 0 : e.value), 0), open: document.documentElement.classList.contains("is-open") };
}
/** The live school: starts, stays free of the page's words, lets one in and out. */
async function school() {
  const wrong = [];
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const until = async (f, ms) => {
    for (const end = performance.now() + ms; performance.now() < end; await wait(60)) if (f()) return true;
    return false;
  };
  const root = document.documentElement;
  const one = s => document.querySelector(s);
  if (!(await until(() => root.classList.contains("is-live"), 40000))) return ["the 3D school did not start"];
  const { THREE, camera } = page.live().debug;
  // the building in metres: 20.5 high, from x -52 to 14 and z -34 to 44
  const r = one("canvas").getBoundingClientRect();
  let top = 1e9;
  for (const [x, y, z] of [[9, 20.5, 4.7], [13, 17.5, -30], [13, 17.5, 39], [-20, 17, -30], [-20, 17, 39]]) {
    const v = new THREE.Vector3(x, y, z).project(camera);
    top = Math.min(top, r.top + ((1 - v.y) / 2) * r.height);
  }
  for (const s of [".bar-name", ".bar-tools"]) if (one(s).getBoundingClientRect().bottom > top) wrong.push(`${s} touches the school (${Math.round(top)}px)`);
  one(".enter").click();
  if (!(await until(() => root.classList.contains("is-tour") && !one(".veil").classList.contains("is-on"), 40000))) return [...wrong, "the doors did not open"];
  await wait(500);
  const p = one(".picture").getBoundingClientRect();
  const t = one(".tour").getBoundingClientRect();
  if (t.top < p.bottom - 1 && t.left < p.right - 1) wrong.push("the controls of the walk lie on the picture");
  if (t.bottom > innerHeight + 1 || t.right > innerWidth + 1) wrong.push("the controls of the walk are cut");
  for (const place of ["upper", "wing", "yard", "top", "hall"]) {
    one(`[data-go="${place}"]`).click();
    if (!(await until(() => one(`[data-go="${place}"]`).getAttribute("aria-current") === "true" && !one(".veil").classList.contains("is-on"), 15000))) wrong.push(`${place} is not reached`);
    await wait(place === "top" ? 200 : 900);
  }
  one("[data-leave]").click();
  if (!(await until(() => !root.classList.contains("is-tour") && !one(".veil").classList.contains("is-on"), 8000))) wrong.push("one cannot leave the walk");
  return wrong;
}
/** Is one photograph a part, a mirror or a recoloured copy of another? 1 means the same picture. */
async function photos(list) {
  const N = 20;
  const load = async src => {
    const i = new Image();
    i.src = src;
    await i.decode();
    return i;
  };
  const all = await Promise.all(list.map(load));
  const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
  const grey = (w, h) => {
    const d = c.getImageData(0, 0, w, h).data;
    const g = new Float32Array(w * h);
    for (let i = 0; i < g.length; i++) g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11;
    return g;
  };
  const big = 64;
  const field = all.map(i => {
    const [w, h] = i.width > i.height ? [big, Math.round((big * i.height) / i.width)] : [Math.round((big * i.width) / i.height), big];
    c.canvas.width = w;
    c.canvas.height = h;
    c.drawImage(i, 0, 0, w, h);
    return { w, h, g: grey(w, h) };
  });
  // a piece from the middle of A, at several sizes and mirrored, is laid on every spot of B
  const pieces = all.map(i => {
    const out = [];
    for (const share of [0.55, 0.8]) for (const flip of [1, -1]) for (const size of [16, 22, 30, 40]) {
      const s = Math.min(i.width, i.height) * share;
      c.canvas.width = c.canvas.height = size;
      c.setTransform(flip, 0, 0, 1, flip < 0 ? size : 0, 0);
      c.drawImage(i, (i.width - s) / 2, (i.height - s) / 2, s, s, 0, 0, size, size);
      c.setTransform(1, 0, 0, 1, 0, 0);
      const g = grey(size, size);
      const m = g.reduce((a, v) => a + v, 0) / g.length;
      const e = Math.sqrt(g.reduce((a, v) => a + (v - m) ** 2, 0));
      out.push({ size, g: g.map(v => (v - m) / e) });
    }
    return out;
  });
  const alike = (a, b) => {
    let best = 0;
    for (const { size, g } of pieces[a]) {
      const f = field[b];
      for (let y = 0; y + size <= f.h; y += 1) for (let x = 0; x + size <= f.w; x += 1) {
        let s = 0, q = 0, d = 0;
        for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
          const v = f.g[(y + j) * f.w + x + i];
          s += v;
          q += v * v;
          d += v * g[j * size + i];
        }
        const e = Math.sqrt(Math.max(1e-6, q - (s * s) / (size * size)));
        best = Math.max(best, d / e);
      }
    }
    return best;
  };
  const near = list.map(() => [0, -1]);
  for (let a = 0; a < list.length; a++) for (let b = 0; b < list.length; b++) if (a !== b) {
    const k = alike(a, b);
    if (k > near[a][0]) near[a] = [k, b];
  }
  return near;
}

// --- the run ----------------------------------------------------------------------------------
(async () => {
  const began = Date.now();
  const spent = () => `${Math.round((Date.now() - began) / 1000)} s`;
  if (wants("files")) {
    console.log("Files and texts");
    await checkFiles();
  }
  const server = await serve();
  const b = await browser();
  const at = `http://127.0.0.1:${server.address().port}/`;
  const jobs = [];
  const problem = (what, list) => check(!list.length, what, list.slice(0, 6).join(" | "));

  if (wants("pages")) {
    console.log(`The page in ${SIZES.length} sizes, 2 times of day, ${LANGS.length} languages`);
    const speak = (p, lang) => p.run(async l => {
      document.querySelector(`[data-lang-pick="${l}"]`).click();
      await new Promise(r => setTimeout(r, 60));
      await document.fonts.ready;
      await new Promise(r => setTimeout(r, 60));
    }, lang);
    for (const [w, h] of SIZES) for (const theme of ["dark", "light"]) jobs.push(async () => {
      const p = await visit(b, `${at}index.html?render`, { w, h, theme });
      const where = lang => `${w}x${h}, ${theme === "dark" ? "evening" : "day"}, ${lang}`;
      await wait(2700); // the doors have opened
      for (const lang of LANGS) {
        await speak(p, lang);
        problem(`first screen ${where(lang)}`, await p.run(firstScreen));
      }
      for (const lang of LANGS) {
        await speak(p, lang);
        problem(`page ${where(lang)}`, await p.run(wholePage));
      }
      if (w === 390 || w === 1440) {
        await p.run(() => scrollTo({ top: innerHeight * 3, behavior: "instant" }));
        await wait(1300);
        problem(`contrast ${w}, ${theme}`, await p.run(contrast));
      }
      problem(`no errors at ${w}x${h}, ${theme}`, p.errors);
      await p.close();
    });
    for (const [w, h] of [[390, 844], [1440, 900]]) jobs.push(async () => {
      const p = await visit(b, `${at}index.html?render`, { w, h });
      await wait(1800);
      problem(`buttons and links ${w}x${h}`, await p.run(press));
      problem(`no errors after pressing ${w}x${h}`, p.errors);
      await p.close();
    });
    jobs.push(async () => {
      const p = await visit(b, `${at}index.html?render`, { w: 390, h: 844, calm: true });
      await wait(600);
      problem("reduced motion: first screen", await p.run(firstScreen));
      problem("reduced motion: page", await p.run(wholePage));
      await p.close();
    });
  }
  if (wants("photos")) jobs.push(async () => {
    const p = await visit(b, `${at}index.html?render`, { w: 1200, h: 800 });
    const list = await p.run(() => [...document.querySelectorAll("main img")].map(i => i.getAttribute("src")).filter(s => s && !/hero|seal|walk|light/.test(s)));
    const near = await p.run(photos, list);
    console.log(`Photographs on the page: ${list.length}. The nearest neighbour of each (1.00 would be the same picture):`);
    list.forEach((s, i) => console.log(`  ${path.basename(s).padEnd(28)} ${near[i][0].toFixed(2)}  ${path.basename(list[near[i][1]])}`));
    check(new Set(list).size === list.length, "every photo stands on the page once");
    list.forEach((s, i) => check(near[i][0] < 0.9, `${s} is not a copy`, `${near[i][0].toFixed(2)} like ${list[near[i][1]]}`));
    await p.close();
  });
  const failed = e => check(false, "the check itself", e.message.split("\n")[0]);
  await Promise.all([0, 1, 2, 3, 4].map(async () => {
    while (jobs.length) await jobs.shift()().catch(failed);
  }));

  // time is measured alone, and the 3D needs the whole graphics card: these go one after another
  if (wants("speed")) {
    console.log("Speed: 390x844, processor four times slower, 10 Mbit/s");
    const p = await visit(b, `${at}index.html?render`, { w: 390, h: 844, weak: true });
    await wait(2500);
    const first = p.bytes();
    const s = await p.run(pace);
    console.log(`  first picture ${(s.first / 1000).toFixed(1)} s, the school ${(s.biggest / 1000).toFixed(1)} s, ${Math.round(first / 1024)} KB`);
    check(s.first < 1800, "the first picture comes in 1.8 s", `${Math.round(s.first)} ms`);
    check(s.biggest < 2500, "the first screen is complete in 2.5 s", `${Math.round(s.biggest)} ms`);
    check(s.jump < 0.05, "nothing jumps while the page loads", s.jump.toFixed(3));
    await p.close();
  }
  if (wants("3d")) for (const [w, h, theme] of [[1440, 900, "dark"], [390, 844, "light"]]) {
    const p = await visit(b, `${at}index.html?3d&debug`, { w, h, theme });
    problem(`3D ${w}x${h}`, await p.run(school).catch(e => [e.message]));
    problem(`no errors in 3D ${w}x${h}`, p.errors);
    console.log(`The 3D school at ${w}x${h}: ${(p.bytes() / 1048576).toFixed(1)} MB with the walk`);
    await p.close();
  }
  await b.close();
  server.close();
  console.log(faults.length ? `\n${faults.length} faults, ${good} checks are fine, ${spent()}.` : `\nAll ${good} checks are fine, ${spent()}.`);
  process.exit(faults.length ? 1 : 0);
})().catch(e => {
  console.error(e);
  process.exit(1);
});
