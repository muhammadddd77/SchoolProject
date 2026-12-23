// The page: languages, day and evening, the first screen, the walk, photos, the map.
import { TEXTS } from "./texts.js";
import { openDay } from "./day.js";
import { underlay } from "./previews.js";

document.querySelectorAll('img[src^="images/photo/"]').forEach(img => underlay(img, `photo/${img.getAttribute("src").match(/([^/]+)-\d+\.webp$/)[1]}`));

const root = document.documentElement;
const one = (sel, el = document) => el.querySelector(sel);
const all = (sel, el = document) => [...el.querySelectorAll(sel)];
const wait = ms => new Promise(r => setTimeout(r, ms));
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const query = new URLSearchParams(location.search);
const store = {
  get(key) { try { return localStorage.getItem(key); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(key, value); } catch { /* private window */ } }
};

const hero = one(".hero");
const stage = one("[data-stage]");
const picture = one("[data-picture]");
const canvas = one("[data-canvas]");
const still = one("[data-still]");
const veil = one("[data-veil]");
const tour = one("[data-tour]");
const kind = () => (root.dataset.theme === "light" ? "day" : "dusk");

// --- languages ------------------------------------------------------------------------------
// Russian stands in the page; it is kept here so that one can come back to it
const RU = { title: document.title };
const marked = all("[data-t], [data-t-alt], [data-t-label]");
for (const el of marked) {
  if (el.dataset.t) RU[el.dataset.t] ??= el.innerHTML;
  if (el.dataset.tAlt) RU[el.dataset.tAlt] ??= el.alt;
  if (el.dataset.tLabel) RU[el.dataset.tLabel] ??= el.getAttribute("aria-label");
}
Object.assign(RU, TEXTS.ru);
let lang = "ru";
let sunny = null; // «С утра до вечера»
const t = key => (lang === "ru" ? RU : TEXTS[lang])[key] ?? RU[key] ?? "";

function setLang(next) {
  lang = next === "tj" || next === "en" ? next : "ru";
  root.dataset.lang = lang;
  root.lang = lang === "tj" ? "tg" : lang;
  document.title = t("title");
  for (const el of marked) {
    if (el.dataset.t) el.innerHTML = t(el.dataset.t);
    if (el.dataset.tAlt) el.alt = t(el.dataset.tAlt);
    if (el.dataset.tLabel) el.setAttribute("aria-label", t(el.dataset.tLabel));
  }
  for (const b of all("[data-lang-pick]")) b.setAttribute("aria-pressed", String(b.dataset.langPick === lang));
  for (const a of all("[data-mb]")) a.textContent = `${a.dataset.file}, ${a.dataset.mb.replace(".", lang === "en" ? "." : ",")} ${t("size")}`;
  number(one("[data-say]"));
  nameTime();
  tellPlace();
  sunny?.tell();
  labelMap();
}
/** The facts in the statement light up one after another. */
function number(el) {
  all("b", el).forEach((b, i) => b.style.setProperty("--i", i));
}
for (const b of all("[data-lang-pick]")) b.addEventListener("click", () => {
  store.set("gymnasium-language", b.dataset.langPick);
  setLang(b.dataset.langPick);
});

// --- day and evening ------------------------------------------------------------------------
const timeButtons = all("[data-time]");
const view = (place, size) => `images/walk/${place}-${kind()}-${size}.webp`;
function nameTime() {
  for (const b of timeButtons) b.setAttribute("aria-label", t(kind() === "day" ? "dusk_on" : "day_on"));
}
/** The render behind the live picture: the first screen, or the place of the walk on a weak device. */
function setStill() {
  const file = root.classList.contains("is-tour") && !live ? view(place, innerWidth < innerHeight ? "tall" : 1600) : window.heroFile();
  still.classList.toggle("is-tall", file.includes("tall"));
  if (!still.src.endsWith(file)) still.src = file;
  return Promise.race([still.decode().catch(() => {}), wait(1500)]);
}
function dress() {
  one('meta[name="theme-color"]').content = kind() === "day" ? "#eef1f5" : "#0a1426";
  nameTime();
  return setStill();
}
addEventListener("resize", () => !live && setStill());
/** The whole page turns to "day" or "dusk"; the light spreads from the point (x, y). */
function turn(next, x, y) {
  const theme = next === "day" ? "light" : "dark";
  store.set("gymnasium-theme", theme);
  root.style.setProperty("--from-x", `${x}px`);
  root.style.setProperty("--from-y", `${y}px`);
  const change = async () => {
    root.dataset.theme = theme;
    await Promise.race([Promise.all([dress(), live?.setTime(kind())]), wait(900)]);
  };
  if (document.startViewTransition && !calm.matches) document.startViewTransition(change);
  else change();
}
for (const b of timeButtons) b.addEventListener("click", () => {
  const r = b.getBoundingClientRect();
  const next = kind() === "day" ? "dusk" : "day";
  turn(next, r.x + r.width / 2, r.y + r.height / 2);
  sunny.follow(next);
});
sunny = openDay({ box: one("[data-day]"), kind, turn, lines: () => t("hours"), calm });

// --- the live school ------------------------------------------------------------------------
// The page opens with a render of the model. The live model takes its place when everything has
// loaded; a device that is too weak for it keeps the render.
let live = null;
let starting = null;
function strong() {
  if (query.has("render")) return false;
  if (query.has("3d")) return true;
  const nav = navigator;
  if (nav.connection?.saveData || nav.deviceMemory <= 2 || nav.hardwareConcurrency <= 3) return false;
  try {
    if (sessionStorage.getItem("gymnasium-3d") === "slow") return false;
  } catch { /* private window */ }
  const gl = document.createElement("canvas").getContext("webgl2");
  if (!gl) return false;
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  return !/swiftshader|llvmpipe|software|basic render|mali-(4|t)|adreno \(tm\) [2-5]\d\d|powervr (sgx|rogue ge?8)/i.test(card);
}
const able = strong();
function start() {
  if (!able) return Promise.resolve(null);
  starting ??= import("./school3d.js")
    .then(({ openSchool }) => openSchool({
      canvas, stage: picture, veil, kind: kind(), small: Math.min(innerWidth, innerHeight) < 700, calm: calm.matches,
      onPlace: tellPlace, onStage: setTour, onSlow: giveUp
    }))
    .then(async api => {
      live = api;
      await live.setTime(kind());
      live.progress(travelled());
      root.classList.add("is-live");
      return live;
    })
    .catch(e => {
      console.warn("The 3D model did not start, the render stays.", e);
      return null;
    });
  return starting;
}
function giveUp() {
  live?.stop();
  live = null;
  starting = Promise.resolve(null);
  root.classList.remove("is-live");
  try {
    sessionStorage.setItem("gymnasium-3d", "slow");
  } catch { /* private window */ }
}

// --- scrolling ------------------------------------------------------------------------------
const bar = one("[data-bar]");
let lastY = scrollY;
/** 0 at the top, 1 when the camera stands before the stairs. */
function travelled() {
  return Math.min(1, Math.max(0, scrollY / Math.max(1, hero.offsetHeight - 2 * stage.offsetHeight)));
}
let queued = false;
function onScroll() {
  queued = false;
  if (root.classList.contains("is-tour")) return;
  live?.progress(travelled());
  root.classList.toggle("is-past", scrollY > hero.offsetHeight - stage.offsetHeight - bar.offsetHeight);
  if (Math.abs(scrollY - lastY) > 8) {
    bar.classList.toggle("is-away", scrollY > lastY);
    lastY = scrollY;
  }
}
addEventListener("scroll", () => {
  if (!queued) requestAnimationFrame(onScroll);
  queued = true;
}, { passive: true });
if (matchMedia("(hover: hover)").matches) stage.addEventListener("pointermove", e => live?.point((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1));

const seen = new IntersectionObserver(list => {
  for (const { isIntersecting, target } of list) if (isIntersecting) {
    target.classList.add("is-in");
    seen.unobserve(target);
  }
}, { rootMargin: "0px 0px -14% 0px" });
for (const el of all(".rise, [data-say], [data-rooms]")) seen.observe(el);

const links = all(".bar-nav a, .dock a");
const passing = new IntersectionObserver(list => {
  for (const { isIntersecting, target } of list) if (isIntersecting)
    for (const a of links) a.setAttribute("aria-current", String(a.hash === `#${target.id}`));
}, { rootMargin: "-45% 0px -50% 0px" });
for (const s of all("main > section")) passing.observe(s);

// --- the walk -------------------------------------------------------------------------------
let place = "";
let opener = null;
let changing = false;
const hint = one("[data-hint]");
const said = one("[data-said]");
const INSIDE = ["hall", "upper", "wing"];
function tellPlace(next = place) {
  place = next;
  if (!root.classList.contains("is-tour")) return;
  for (const b of all("[data-go]")) b.setAttribute("aria-current", String(b.dataset.go === place));
  tour.classList.toggle("is-inside", !!live && INSIDE.includes(place));
  hint.textContent = live ? t(INSIDE.includes(place) ? "hint" : "hint_out") : t("still");
  said.textContent = t("said")[place] ?? "";
}
/** Called while the doors are closed: the page gives its place to the walk, or takes it back. */
function setTour(on) {
  root.classList.toggle("is-tour", on);
  tour.hidden = !on;
  for (const el of all("main > section:not(.hero), .end, [data-dock], [data-bar]")) el.inert = on;
  if (on) tellPlace();
}
async function openTour(to, from) {
  if (changing || root.classList.contains("is-tour")) return;
  changing = true;
  opener = from;
  place = to;
  history.pushState({ walk: true }, "");
  // from the first screen the camera flies through the doors, from elsewhere they just close
  const here = scrollY < hero.offsetHeight - stage.offsetHeight * 1.5;
  if (!live && able) {
    veil.classList.add("is-on");
    await Promise.race([start(), wait(20000)]);
  }
  if (live) await live.openTour(to, here);
  else {
    veil.classList.add("is-on");
    await wait(calm.matches ? 60 : 640);
    setTour(true);
    await setStill();
    veil.classList.remove("is-on");
  }
  tellPlace(place);
  one(`[data-go="${place}"]`)?.focus({ preventScroll: true });
  changing = false;
}
async function closeTour() {
  if (!root.classList.contains("is-tour")) return;
  while (changing) await wait(80);
  changing = true;
  if (live) await live.closeTour();
  else {
    veil.classList.add("is-on");
    await wait(calm.matches ? 60 : 640);
    setTour(false);
    await setStill();
    veil.classList.remove("is-on");
  }
  place = "";
  opener?.focus({ preventScroll: true });
  changing = false;
  onScroll();
}
for (const b of all("[data-enter]")) b.addEventListener("click", () => openTour(b.dataset.enter, b));
for (const b of all("[data-go]")) b.addEventListener("click", async () => {
  if (changing || b.dataset.go === place) return;
  if (live) return live.go(b.dataset.go);
  changing = true;
  veil.classList.add("is-on");
  await wait(calm.matches ? 60 : 640);
  tellPlace(b.dataset.go);
  await setStill();
  veil.classList.remove("is-on");
  changing = false;
});
one("[data-leave]").addEventListener("click", () => history.back());
addEventListener("popstate", closeTour);
addEventListener("keydown", e => {
  if (e.key === "Escape" && root.classList.contains("is-tour") && !changing) history.back();
});
for (const b of all("[data-step]")) {
  const go = v => live?.walk(v);
  b.addEventListener("pointerdown", e => {
    b.setPointerCapture(e.pointerId);
    go(+b.dataset.step);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(type, () => go(0));
  b.addEventListener("contextmenu", e => e.preventDefault());
  // from the keyboard: one press, one step
  b.addEventListener("click", e => {
    if (e.detail) return;
    go(+b.dataset.step);
    setTimeout(() => go(0), 450);
  });
}

// --- photos ---------------------------------------------------------------------------------
const strip = one("[data-strip]");
for (const b of all("[data-scroll]")) b.addEventListener("click", () =>
  strip.scrollBy({ left: b.dataset.scroll * strip.clientWidth * 0.7, behavior: calm.matches ? "auto" : "smooth" }));
// the photo itself moves into the large view and back: there is no second copy
const zoomed = one("[data-zoomed]");
let home = null;
for (const b of all("[data-zoom]")) b.addEventListener("click", () => {
  const img = one("img", b);
  if (!img) return;
  home = { b, sizes: img.sizes, height: b.offsetHeight };
  b.style.height = `${home.height}px`;
  b.style.width = `${b.offsetWidth}px`;
  img.sizes = "96vw";
  zoomed.append(img);
  zoomed.showModal();
});
zoomed.addEventListener("close", () => {
  const img = one("img", zoomed);
  if (!img || !home) return;
  img.sizes = home.sizes;
  home.b.append(img);
  home.b.removeAttribute("style");
  home.b.focus();
  home = null;
});
zoomed.addEventListener("click", e => {
  if (e.target === zoomed || e.target.tagName === "IMG") zoomed.close();
});

// --- drawings -------------------------------------------------------------------------------
const map = one("[data-map] svg");
const NS = "http://www.w3.org/2000/svg";
const labels = [];
function draw(tag, attrs, parent = map) {
  const el = document.createElementNS(NS, tag);
  for (const k in attrs) el.setAttribute(k, attrs[k]);
  parent.append(el);
  return el;
}
/** The school in the dark: the light line of the roof and a window for every room. The lights go on one by one. */
{
  const front = one(".front");
  const [flat, arched] = all(".rooms li svg").map(s => s.innerHTML);
  // the light lines run along the eaves and the canopies, as on the building
  const lines = "M4 86 81 34l77 52v10h85V66l77-58 77 58v30h85V86l77-52 77 52M4 398h154M243 398h154M482 398h154";
  for (const part of ["front-line front-glow", "front-line"]) draw("path", { class: part, d: lines, pathLength: 1 }, front);
  for (let i = 0; i < 65; i++) {
    const row = Math.floor(i / 13);
    const at = `translate(${19 + (i % 13) * 47.67} ${116 + row * 70 + (row > 3 ? 22 : 0)})`;
    const g = draw("g", { class: i < 13 ? "win win-arch" : "win", transform: at }, front);
    g.innerHTML = i < 13 ? arched : flat;
    g.style.setProperty("--n", (i * 37) % 65);
    // the pointer passes over a window and its light goes off or on
    g.addEventListener("pointerenter", () => g.classList.toggle("is-off"));
  }
}

// the map: streets and houses from OpenStreetMap
async function drawMap() {
  const data = await fetch("data/district.json").then(r => r.json());
  const line = p => p.map(([x, z], i) => `${i ? "L" : "M"}${x} ${z}`).join("");
  draw("path", { class: "m-area", d: data.areas.map(a => `${line(a.p)}Z`).join("") });
  const roads = new Map();
  for (const r of data.roads) if (r.k !== "footway") roads.set(r.w, (roads.get(r.w) ?? "") + line(r.p));
  for (const [w, d] of roads) draw("path", { class: "m-road", d, "stroke-width": Math.max(4, w) });
  draw("path", { class: "m-house", d: data.buildings.map(b => `${line(b.p)}Z`).join("") });
  draw("path", { class: "m-school", d: `${line(data.school)}Z` });
  // the name stands beside the building, never on it
  draw("path", { class: "m-line", d: "M-36 4H-58" });
  labels.push([draw("text", { class: "m-name", x: -64, y: 12, "text-anchor": "end" }), "school"]);
  labels.push([draw("text", { class: "m-text", x: 124, y: -62, "text-anchor": "middle" }), "spartak"]);
  labels.push([draw("text", { class: "m-text", x: 12, y: -104, "text-anchor": "middle" }), "alif"]);
  labelMap();
}
function labelMap() {
  // one word under the other: a long name must not run off a narrow map
  for (const [el, key] of labels) {
    el.replaceChildren(...t(key).split(" ").map((word, i) => {
      const row = document.createElementNS(el.namespaceURI, "tspan");
      row.setAttribute("x", el.getAttribute("x"));
      if (i) row.setAttribute("dy", "1.2em");
      row.textContent = word;
      return row;
    }));
  }
}
new IntersectionObserver((list, self) => {
  if (!list.some(e => e.isIntersecting)) return;
  self.disconnect();
  drawMap().catch(e => console.warn("The map did not load.", e));
}, { rootMargin: "600px" }).observe(map);

// --- start ----------------------------------------------------------------------------------
if (root.dataset.lang !== "ru") setLang(root.dataset.lang);
else {
  number(one("[data-say]"));
  setLang("ru");
}
dress();
onScroll();
setTimeout(() => root.classList.add("is-ready"), 2600);
const idle = window.requestIdleCallback ?? (f => setTimeout(f, 200));
if (document.readyState === "complete") idle(start);
else addEventListener("load", () => idle(start));
if (query.has("debug")) window.page = { live: () => live, start, openTour, closeTour };
