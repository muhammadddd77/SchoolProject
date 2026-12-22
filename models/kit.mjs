// Helpers for writing Sculta files from Node: solids as text, grouped into parts by finish.
// Metres, z up. Sculta cannot nest comprehensions, so every list is written out flat.
import fs from "node:fs";

export const n = v => String(Math.round(v * 1e5) / 1e5);
export const pt = (...p) => `(${p.map(n).join(",")})`;
export const box = (sx, sy, sz, x, y, z) => `box(${n(sx)},${n(sy)},${n(sz)}, at=${pt(x, y, z)})`;
export const span = (x0, x1, y0, y1, z0, z1) => box(x1 - x0, y1 - y0, z1 - z0, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
export const cyl = (r, h, x, y, z0, segs = 32) => `cyl(${n(r)},${n(h)}, segs=${segs}, at=${pt(x, y, z0 + h / 2)})`;
export const move = (p, x, y, z) => `(${p} | move(${n(x)},${n(y)},${n(z)}))`;
export const lathe = (pts, segs = 32) => `revolve([${pts.map(p => pt(...p)).join(",")}], segs=${segs})`;
export const rod = (a, b, r = 0.028) => `tube([${pt(...a)},${pt(...b)}], r=${n(r)})`;
const ring = pts => `[${pts.map(p => pt(...p)).join(",")}]`;
export const poly = (pts, z0, z1, holes) => `extrude2d(${ring(pts)}, ${n(z0)}, ${n(z1)}${holes ? `, holes=[${holes.map(ring).join(",")}]` : ""})`;
/** Outlines with the same number of points, one above another. */
export const loft = levels => `loft([${levels.map(([z, pts]) => `(${n(z)},${ring(pts)})`).join(",")}], exact=true)`;
export const cut = (solid, holes) => `(${[solid, ...holes.map(h => `cut(${h})`)].join(" | ")})`;
export const both = f => [-1, 1].map(f);
export const seq = (count, f) => Array.from({ length: count }, (_, i) => f(i));

export function model(MAT) {
  const parts = new Map();
  return {
    add(name, mat, ...prims) {
      if (!MAT[mat]) throw new Error(`no finish "${mat}"`);
      const k = `${name}_${mat}`;
      if (!parts.has(k)) parts.set(k, { mat, prims: [] });
      parts.get(k).prims.push(...prims.flat(9));
    },
    write(url, head) {
      let out = `# ${head}\nunits("m")\n`;
      for (const [name, { mat, prims }] of parts) {
        // parts are kept small, so one union never gets too large
        for (let i = 0, k = 0; i < prims.length; i += 60, k++)
          out += `${name}${k ? `_${k}` : ""} = [\n  ${prims.slice(i, i + 60).join(",\n  ")}\n] | mat("${mat}", ${MAT[mat]})\n`;
      }
      fs.writeFileSync(url, out);
      console.log(`${parts.size} parts, ${[...parts.values()].reduce((a, p) => a + p.prims.length, 0)} solids`);
    }
  };
}
