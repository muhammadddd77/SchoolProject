// Drawing textures on the spot: nothing to download, sharp at any screen density.

import * as THREE from "three";

/** A repeatable random source: the same page always gets the same leaves, tiles and windows. */
export function dice(seed) {
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const range = (a, b) => a + rand() * (b - a);
  const pick = list => list[Math.floor(rand() * list.length)];
  return { rand, range, pick };
}

export function sheet(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d", { willReadFrequently: true }), w, h);
  return c;
}

export function tex(canvas, { srgb = true, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso;
  return t;
}

export function speckle(g, w, h, amount, rand) {
  const img = g.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * amount;
    d[i] += n;
    d[i + 1] += n;
    d[i + 2] += n;
  }
  g.putImageData(img, 0, 0);
}

/** Bump picture (white is high) to a normal map. */
export function normals(src, strength = 2) {
  const w = src.width;
  const h = src.height;
  const s = src.getContext("2d").getImageData(0, 0, w, h).data;
  return sheet(w, h, g => {
    const out = g.createImageData(w, h);
    const H = (x, y) => s[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (H(x - 1, y) - H(x + 1, y)) * strength;
        const dy = (H(x, y + 1) - H(x, y - 1)) * strength;
        const len = Math.hypot(dx, dy, 1);
        const i = (y * w + x) * 4;
        out.data[i] = ((dx / len) * 0.5 + 0.5) * 255;
        out.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255;
        out.data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
        out.data[i + 3] = 255;
      }
    }
    g.putImageData(out, 0, 0);
  });
}

/** Soft tileable clouds, 0..1: tone patches for paving, grass and plaster. */
export function mottle(size, cells, octaves, rand) {
  const out = new Float32Array(size * size);
  let amp = 1;
  let sum = 0;
  for (let o = 0; o < octaves; o++) {
    const n = cells << o;
    const g = Float32Array.from({ length: n * n }, rand);
    const k = n / size;
    for (let y = 0; y < size; y++) {
      const v = y * k;
      const y0 = Math.floor(v);
      const fy = (v - y0) * (v - y0) * (3 - 2 * (v - y0));
      for (let x = 0; x < size; x++) {
        const u = x * k;
        const x0 = Math.floor(u);
        const fx = (u - x0) * (u - x0) * (3 - 2 * (u - x0));
        const at = (i, j) => g[((y0 + j) % n) * n + ((x0 + i) % n)];
        out[y * size + x] += amp * ((at(0, 0) * (1 - fx) + at(1, 0) * fx) * (1 - fy) + (at(0, 1) * (1 - fx) + at(1, 1) * fx) * fy);
      }
    }
    sum += amp;
    amp *= 0.5;
  }
  for (let i = 0; i < out.length; i++) out[i] /= sum;
  return out;
}

/** Multiplies a picture by soft tone patches. */
export function patch(g, w, h, field, amount) {
  const img = g.getImageData(0, 0, w, h);
  const n = Math.sqrt(field.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const k = 1 + (field[Math.floor((y / h) * n) * n + Math.floor((x / w) * n)] - 0.5) * amount;
      const i = (y * w + x) * 4;
      img.data[i] *= k;
      img.data[i + 1] *= k;
      img.data[i + 2] *= k;
    }
  }
  g.putImageData(img, 0, 0);
}

const grey = v => {
  const n = Math.round(v);
  return `rgb(${n},${n},${n})`;
};

/**
 * Rectangles laid in rows: facing tiles, paving, slabs.
 * cols x rows on one sheet; shift: how far every second row moves (0.5 is running bond)
 */
export function bricks({ size = 1024, cols, rows, joint, shift = 0.5, base, colour, bump = 2, rough = [0.4, 0.6], jointRough = 0.95, grain = 10, tone, rand, lip = 1.2, aniso = 16 }) {
  const rh = size / rows;
  const cw = size / cols;
  const list = [];
  for (let r = 0; r < rows; r++) {
    const off = r % 2 ? cw * shift : 0;
    const first = [rand(), rand(), rand()];
    for (let c = -1; c <= cols; c++) {
      // the tile that is cut by the edge continues on the other side
      const same = off && (c === -1 || c === cols - 1);
      list.push([c * cw + off + joint / 2, r * rh + joint / 2, cw - joint, rh - joint, ...(same ? first : [rand(), rand(), rand()])]);
    }
  }
  const colourSheet = sheet(size, size, g => {
    g.fillStyle = base;
    g.fillRect(0, 0, size, size);
    list.forEach(([x, y, w, h, a, b, c]) => {
      g.fillStyle = colour(a, b, c);
      g.fillRect(x, y, w, h);
    });
    if (tone) patch(g, size, size, tone.field, tone.amount);
    speckle(g, size, size, grain, rand);
  });
  const height = sheet(size, size, g => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, size, size);
    list.forEach(([x, y, w, h, a]) => {
      g.fillStyle = grey(120);
      g.fillRect(x, y, w, h);
      g.fillStyle = grey(225 + a * 30);
      g.fillRect(x + lip, y + lip, w - lip * 2, h - lip * 2);
    });
  });
  const roughSheet = sheet(size, size, g => {
    g.fillStyle = grey(jointRough * 255);
    g.fillRect(0, 0, size, size);
    list.forEach(([x, y, w, h, , , c]) => {
      g.fillStyle = grey((rough[0] + c * (rough[1] - rough[0])) * 255);
      g.fillRect(x, y, w, h);
    });
  });
  return {
    map: tex(colourSheet, { aniso }),
    normalMap: tex(normals(height, bump), { srgb: false, aniso }),
    roughnessMap: tex(roughSheet, { srgb: false, aniso })
  };
}

/** Plaster, stone, concrete, asphalt: one colour with soft patches and grain. */
export function plain({ size = 512, base, tone = 0.16, grain = 8, cells = 4, specks = 0, rand, aniso = 8 }) {
  return tex(
    sheet(size, size, g => {
      g.fillStyle = base;
      g.fillRect(0, 0, size, size);
      patch(g, size, size, mottle(256, cells, 5, rand), tone);
      for (let i = 0; i < specks; i++) {
        g.fillStyle = `rgba(${rand() < 0.5 ? "20,20,20" : "235,230,220"},${0.1 + rand() * 0.35})`;
        const q = 0.6 + rand() * 1.5;
        g.fillRect(rand() * size, rand() * size, q, q);
      }
      speckle(g, size, size, grain, rand);
    }),
    { aniso }
  );
}

/** Mown grass: thousands of short blades over soft patches. */
export function lawn({ size = 1024, dark = 0, rand }) {
  return tex(
    sheet(size, size, g => {
      g.fillStyle = "#4a6a2c";
      g.fillRect(0, 0, size, size);
      g.lineWidth = 1.3;
      for (let i = 0; i < 26000; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const a = rand() * 6.28;
        const l = 4 + rand() * 7;
        g.strokeStyle = `hsl(${78 + rand() * 32} ${34 + rand() * 26}% ${20 + rand() * 24 - dark}%)`;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
        g.stroke();
      }
      patch(g, size, size, mottle(256, 3, 5, rand), 0.55);
    })
  );
}

/** Ribbed metal roofing: ribs run along v. */
export function ribs({ size = 256, count, base, rand }) {
  const p = size / count;
  const colour = sheet(size, size, g => {
    g.fillStyle = base;
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < count; i++) {
      g.fillStyle = "rgba(255,255,255,0.16)";
      g.fillRect(i * p, 0, p * 0.16, size);
      g.fillStyle = "rgba(0,0,0,0.2)";
      g.fillRect(i * p + p * 0.3, 0, p * 0.14, size);
    }
    patch(g, size, size, mottle(128, 3, 4, rand), 0.12);
  });
  const height = sheet(size, size, g => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < count; i++) {
      const f = g.createLinearGradient(i * p, 0, i * p + p * 0.34, 0);
      f.addColorStop(0, "#000");
      f.addColorStop(0.35, "#fff");
      f.addColorStop(0.65, "#fff");
      f.addColorStop(1, "#000");
      g.fillStyle = f;
      g.fillRect(i * p, 0, p * 0.34, size);
    }
  });
  return { map: tex(colour), normalMap: tex(normals(height, 1.6), { srgb: false }) };
}

/** A soft round glow, white in the middle. */
export function glowDot(size = 128) {
  return tex(
    sheet(size, size, g => {
      const r = size / 2;
      const f = g.createRadialGradient(r, r, 0, r, r, r);
      f.addColorStop(0, "rgba(255,255,255,1)");
      f.addColorStop(0.08, "rgba(255,255,255,0.72)");
      f.addColorStop(0.2, "rgba(255,255,255,0.26)");
      f.addColorStop(0.45, "rgba(255,255,255,0.07)");
      f.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = f;
      g.fillRect(0, 0, size, size);
    }),
    { repeat: false }
  );
}
