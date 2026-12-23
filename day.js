// «С утра до вечера»: the school in the light of one day. The visitor moves the sun along the path it has
// over Dushanbe on 22 September; the pictures are renders of the model (tools/renders.mjs light).

import { underlay } from "./previews.js";

/** The hours of the pictures images/light/<shape>-<n>.webp. */
export const TIMES = [6.75, 8.25, 10, 12, 15, 17.25, 18.2, 19];
/** From here on the lamps burn and the page wears its evening colours. */
const EVENING = 17.75;
/** Where the next line of text begins. */
const PARTS = [9, 12.25, 16.5, EVENING];

/** Where the sun stands at that hour: x to the east, y up, z to the south. */
export function sunAt(hour) {
  const rad = Math.PI / 180;
  const [lat, lon, zone] = [38.57 * rad, 68.79, 5];
  const lean = 0.2 * rad; // declination on that day
  const early = 7.3 / 60; // the sundial runs ahead of the clock by 7.3 minutes
  const turn = (hour - zone + lon / 15 + early - 12) * 15 * rad;
  return [
    -Math.cos(lean) * Math.sin(turn),
    Math.sin(lat) * Math.sin(lean) + Math.cos(lat) * Math.cos(lean) * Math.cos(turn),
    Math.sin(lat) * Math.cos(lean) * Math.cos(turn) - Math.cos(lat) * Math.sin(lean)
  ];
}

/**
 * box: the section; kind(): "day" or "dusk"; turn(kind, x, y): gives the page the other colours;
 * lines(): the five lines of text; calm: the visitor wants no motion.
 */
export function openDay({ box, kind, turn, lines, calm }) {
  const one = sel => box.querySelector(sel);
  const [sky, path, range, clock, line] = ["[data-sky]", "[data-path]", "[data-range]", "[data-clock]", "[data-line]"].map(one);
  const [first, last] = [TIMES[0], TIMES.at(-1)];
  const home = (time = kind()) => (time === "day" ? 10 : last);
  const keep = (v, a, b) => Math.min(b, Math.max(a, v));
  let now = calm.matches ? home() : first;

  // the path: hours across, the height of the sun up; 1 is noon, 0 the horizon
  const across = hour => (hour - first) / (last - first);
  const height = hour => {
    const h = Math.asin(sunAt(hour)[1]) / 0.9;
    return h > 0 ? h : h * 2.2; // the night begins a little deeper, so the sun really goes down
  };
  const curve = Array.from({ length: 61 }, (_, i) => {
    const hour = first + ((last - first) * i) / 60;
    return `${i ? "L" : "M"}${(across(hour) * 100).toFixed(2)} ${((1 - height(hour)) * 100).toFixed(2)}`;
  }).join("");
  box.querySelectorAll("[data-curve]").forEach(p => p.setAttribute("d", curve));
  one("[data-hours]").setAttribute("d", Array.from({ length: 13 }, (_, i) => `M${(across(7 + i) * 100).toFixed(2)} 100v${i === 5 ? 14 : 7}`).join(""));

  // the pictures lie on one another; two neighbours are mixed like two lights
  const pictures = TIMES.map(() => {
    const img = new Image();
    img.alt = "";
    img.decoding = "async";
    sky.append(img);
    return img;
  });
  // they are fetched one screen ahead, the two that are seen first: the 3D school above needs the line before them
  let shape = "";
  let near = false;
  function choose() {
    if (!near) return;
    const next = sky.clientWidth < sky.clientHeight * 1.25 ? "tall" : "wide";
    if (next === shape) return;
    shape = next;
    // the hour it opens with and the hour it ends at come first
    const [k, end] = [now, home()].map(hour => TIMES.findLastIndex(t => t <= hour));
    pictures.forEach((img, i) => {
      img.fetchPriority = i === k || i === end ? "high" : "low";
      underlay(img, `light/${shape}-${i}`, "50% 74%");
    });
    pictures.forEach((img, i) => (img.src = `images/light/${shape}-${i}.webp`));
  }

  let shown = "";
  function set(hour) {
    now = keep(hour, first, last);
    const k = Math.max(0, TIMES.findLastIndex(t => t <= now));
    const share = k + 1 < TIMES.length ? (now - TIMES[k]) / (TIMES[k + 1] - TIMES[k]) : 0;
    pictures.forEach((img, i) => {
      const seen = i === k ? 1 : i === k + 1 ? share : 0;
      img.style.opacity = seen;
      img.style.visibility = seen ? "visible" : "hidden";
    });
    path.style.setProperty("--x", `${across(now) * 100}%`);
    path.style.setProperty("--y", `${(1 - height(now)) * 100}%`);
    const minutes = Math.round((now * 60) / 5) * 5;
    const time = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
    if (time === shown) return;
    shown = time;
    clock.innerHTML = [...time].map(c => `<i>${c}</i>`).join("");
    range.value = Math.round(now * 60);
    tell();
  }
  function tell() {
    const text = lines()[PARTS.filter(p => now >= p).length];
    if (line.textContent !== text) line.textContent = text;
    range.setAttribute("aria-valuetext", `${shown}. ${text}`);
  }

  let frame = 0;
  function glide(to, ms) {
    cancelAnimationFrame(frame);
    if (calm.matches) return set(to);
    const [from, start] = [now, performance.now()];
    const step = t => {
      const k = keep((t - start) / ms, 0, 1);
      set(from + (to - from) * (k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2));
      if (k < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  }
  /** The sun has been let go: the page follows it into the day or into the evening. */
  function settle() {
    const next = now < EVENING ? "day" : "dusk";
    if (next === kind()) return;
    const r = path.getBoundingClientRect();
    turn(next, r.left + r.width * across(now), r.top + r.height * (1 - height(now)));
  }

  // a finger on the path leads the sun, a finger on the picture turns the day; up and down the page scrolls
  let held = null;
  const pull = e => {
    const r = held.area.getBoundingClientRect();
    set(held.area === path ? first + ((e.clientX - r.left) / r.width) * (last - first) : held.at + ((e.clientX - held.x) / r.width) * (last - first));
  };
  for (const area of [path, sky]) {
    area.addEventListener("pointerdown", e => {
      if (e.button) return;
      cancelAnimationFrame(frame);
      started = true;
      held = { area, x: e.clientX, at: now, moved: false };
      area.setPointerCapture(e.pointerId);
    });
    area.addEventListener("pointermove", e => {
      if (!held || (!held.moved && Math.abs(e.clientX - held.x) < 4)) return;
      held.moved = true;
      pull(e);
    });
    area.addEventListener("pointerup", e => {
      if (!held) return;
      const tapped = !held.moved && area === path;
      if (tapped) {
        const r = path.getBoundingClientRect();
        const to = keep(first + ((e.clientX - r.left) / r.width) * (last - first), first, last);
        glide(to, 700);
        setTimeout(settle, calm.matches ? 0 : 720);
      } else if (held.moved) settle();
      held = null;
    });
    area.addEventListener("pointercancel", () => {
      if (held?.moved) settle();
      held = null;
    });
  }
  range.addEventListener("input", () => {
    cancelAnimationFrame(frame);
    started = true;
    set(range.value / 60);
  });
  range.addEventListener("change", settle);

  // the first time it is seen, one day passes by itself
  let started = calm.matches;
  new IntersectionObserver(async (list, self) => {
    if (!list.some(e => e.isIntersecting)) return;
    self.disconnect();
    near = true; // a link can lead here at once
    choose();
    await Promise.race([Promise.all(pictures.map(img => img.decode().catch(() => {}))), new Promise(r => setTimeout(r, 4000))]);
    if (started) return;
    started = true;
    glide(home(), kind() === "day" ? 3000 : 6000);
  }, { rootMargin: "0px 0px -8% 0px" }).observe(path);

  new ResizeObserver(choose).observe(sky);
  new IntersectionObserver((list, self) => {
    if (!list.at(-1).isIntersecting) return;
    self.disconnect();
    near = true;
    choose();
  }, { rootMargin: "100% 0px" }).observe(sky);
  set(now);
  return {
    tell,
    /** The page turns to "day" or "dusk" by its button: the sun goes to that hour. */
    follow(next) {
      if (started && (now < EVENING ? "day" : "dusk") !== next) glide(home(next), 1600);
    }
  };
}
