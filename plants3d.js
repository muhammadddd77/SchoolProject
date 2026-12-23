// Plants: broad street trees, spruces, fan palms, clipped thuja and round shrubs.
// Every crown is made of hundreds of small cards with drawn leaves, gathered in clumps on real
// branches, darker inside than outside. Near trees have more cards than far ones.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { dice, sheet, tex, plain } from "./tex3d.js";
import { CUT, town, underLamps } from "./lights3d.js";

const { rand, range } = dice(4711);
const V = (x, y, z) => new THREE.Vector3(x, y, z);

// A picture with holes. The colour under the holes is filled in, or the edges would turn dark.
function cutout(canvas, fill) {
  const w = canvas.width;
  const h = canvas.height;
  const src = canvas.getContext("2d").getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const o = ((h - 1 - y) * w + x) * 4; // bottom row first
      const a = src[i + 3] / 255;
      for (let k = 0; k < 3; k++) out[o + k] = a > 0.02 ? src[i + k] : fill[k];
      out[o + 3] = src[i + 3];
    }
  }
  const t = new THREE.DataTexture(out, w, h);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

// ---------------------------------------------------------------------------- drawn leaves

function blade(g, x, y, len, wide, turn, h, s, l) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  [-1, 1].forEach(side => {
    g.fillStyle = `hsl(${h} ${s}% ${l + side * 3.4}%)`;
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(len * 0.22, side * wide * 0.95, len * 0.62, side * wide * 0.8, len, 0);
    g.closePath();
    g.fill();
  });
  g.strokeStyle = `hsl(${h - 6} ${s * 0.8}% ${l + 11}%)`;
  g.lineWidth = Math.max(0.8, len * 0.03);
  g.beginPath();
  g.moveTo(0, 0);
  g.lineTo(len * 0.92, 0);
  g.stroke();
  g.restore();
}

const broadLeaves = () =>
  cutout(
    sheet(512, 512, (g, w, h) => {
      // twigs from the middle outwards, the deeper leaves first and darker
      for (let layer = 0; layer < 3; layer++) {
        for (let t = 0; t < 9; t++) {
          let a = (t / 9) * 6.283 + rand() * 0.6 + layer;
          let x = w / 2 + (rand() - 0.5) * 50;
          let y = h / 2 + (rand() - 0.5) * 50;
          const reach = 150 + rand() * 66 - layer * 14;
          g.strokeStyle = "#4b3f2a";
          for (let d = 0; d < reach; d += 19) {
            const nx = x + Math.cos(a) * 19;
            const ny = y + Math.sin(a) * 19;
            g.lineWidth = 3.2 - (d / reach) * 2;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(nx, ny);
            g.stroke();
            [x, y] = [nx, ny];
            a += (rand() - 0.5) * 0.34;
            [-1, 1].forEach(s => {
              if (rand() < 0.12) return;
              const l = 15 + layer * 5.2 + rand() * 10;
              blade(g, x, y, 25 + rand() * 17, 9.5 + rand() * 4, a + s * (0.55 + rand() * 0.75), 80 + rand() * 24, 29 + rand() * 13, l);
            });
          }
          blade(g, x, y, 34, 11, a, 84 + rand() * 12, 34, 30 + rand() * 6);
        }
      }
    }),
    [58, 78, 36]
  );

const fanLeaf = () =>
  cutout(
    sheet(512, 512, g => {
      const [cx, cy] = [256, 330];
      const N = 38;
      for (let i = 0; i < N; i++) {
        const t = i / (N - 1);
        const a = -Math.PI / 2 + (t - 0.5) * 5.1;
        const len = 232 - Math.abs(t - 0.5) * 120 + rand() * 16;
        const da = 0.068;
        const joined = 0.5;
        const p = (r, b) => [cx + Math.cos(b) * r, cy + Math.sin(b) * r];
        const l = 21 + rand() * 7;
        [-1, 1].forEach(s => {
          g.fillStyle = `hsl(${98 + rand() * 10} ${30 + rand() * 8}% ${l + s * 4}%)`;
          g.beginPath();
          g.moveTo(cx, cy);
          g.lineTo(...p(len * joined, a + s * da * 1.08));
          g.lineTo(...p(len * 0.86, a + s * da * 0.42));
          g.lineTo(...p(len, a + (rand() - 0.5) * 0.03));
          g.closePath();
          g.fill();
        });
        g.strokeStyle = `hsl(78 34% ${l + 15}%)`;
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(...p(len * 0.93, a));
        g.stroke();
      }
      g.fillStyle = "#7d8a48";
      g.beginPath();
      g.arc(cx, cy, 9, 0, 7);
      g.fill();
      g.strokeStyle = "#76803f";
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(cx, cy);
      g.lineTo(cx, 512);
      g.stroke();
    }),
    [52, 72, 36]
  );

const scaleLeaves = () =>
  cutout(
    sheet(256, 256, g => {
      const grow = (x, y, a, len, w, depth, l) => {
        const steps = Math.ceil(len / 5);
        for (let i = 0; i < steps; i++) {
          const nx = x + Math.cos(a) * 5;
          const ny = y + Math.sin(a) * 5;
          const k = i / steps;
          g.strokeStyle = `hsl(${112 - (l + k * 8) * 0.7} ${30 + rand() * 12}% ${l + k * 8 + rand() * 4}%)`;
          g.lineWidth = w * (1 - k * 0.45);
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(nx, ny);
          g.stroke();
          [x, y] = [nx, ny];
          a += (rand() - 0.5) * 0.12;
          if (depth && i % 2 === 0) [-1, 1].forEach(s => grow(x, y, a + s * (0.6 + rand() * 0.25), (len - i * 5) * (0.42 + rand() * 0.16), w * 0.74, depth - 1, l + 2));
        }
      };
      g.lineCap = "round";
      // many small sprays standing up, the deeper ones darker
      for (let i = 0; i < 26; i++) {
        const a = rand() * 6.283;
        const r = 74 * Math.sqrt(rand());
        grow(128 + Math.cos(a) * r, 150 + Math.sin(a) * r, -Math.PI / 2 + (rand() - 0.5) * 1.1, 46 + rand() * 34, 4.6, 2, 10 + (i / 26) * 12);
      }
    }),
    [34, 52, 28]
  );

const needles = () =>
  cutout(
    sheet(256, 256, g => {
      for (let i = 0; i < 3; i++) {
        const y = 128 + (i - 1) * 46;
        for (let x = 8; x < 236; x += 2.2) {
          [-1, 1].forEach(s => {
            const len = (30 + rand() * 12) * (1 - Math.pow(x / 250, 3));
            g.strokeStyle = `hsl(${104 + rand() * 30} ${14 + rand() * 12}% ${17 + rand() * 16}%)`;
            g.lineWidth = 2;
            g.beginPath();
            g.moveTo(x, y);
            g.lineTo(x + 13, y + s * len);
            g.stroke();
          });
        }
      }
    }),
    [32, 48, 38]
  );

// ---------------------------------------------------------------------------- materials

/** Leaves: light goes a little through them, and far away they do not melt into thin air. */
function leafy(map, { rough = 0.72, wrap = 0.32, sway = 0 } = {}, time) {
  const m = new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.42, ...CUT, side: THREE.DoubleSide, roughness: rough });
  underLamps(m, s => {
    s.uniforms.uTime = time;
    s.uniforms.uLeaf = town.leaf;
    s.fragmentShader = `uniform vec3 uLeaf;\n${s.fragmentShader}`.replace("irradiance += ( uWarm", "irradiance += ( uLeaf + uWarm");
    if (sway) {
      s.vertexShader = `uniform float uTime;\n${s.vertexShader}`.replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
        #ifdef USE_INSTANCING
          float push = uTime * 0.9 + instanceMatrix[ 3 ].x * 0.21 + instanceMatrix[ 3 ].z * 0.17;
          transformed.xz += ${sway.toFixed(3)} * transformed.y * vec2( sin( push + transformed.y * 0.5 ), cos( push * 0.8 + transformed.x ) );
        #endif`
      );
    }
    s.fragmentShader = s.fragmentShader
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        vec2 grain = fwidth( vMapUv * ${map.image.width.toFixed(1)} );
        diffuseColor.a *= 1.0 + 0.28 * max( 0.0, log2( max( grain.x, grain.y ) ) );`
      )
      .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
        // the light of a leaf comes from its place in the crown; it never looks away from the eye
        normal = normalize( vNormal );
        normal = normalize( normal + normalize( vViewPosition ) * max( 0.0, 0.3 - dot( normal, normalize( vViewPosition ) ) ) );`)
      .replace(
        "#include <lights_physical_pars_fragment>",
        THREE.ShaderChunk.lights_physical_pars_fragment.replace(
          "float dotNL = saturate( dot( geometryNormal, directLight.direction ) );",
          `float dotNL = saturate( dot( geometryNormal, directLight.direction ) * ${(1 - wrap).toFixed(2)} + ${wrap.toFixed(2)} );`
        )
      );
  }, `leaf${sway}${wrap}`);
  return m;
}

const paint = (g, f) => {
  const p = g.attributes.position;
  const c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const v = f(p.getX(i), p.getY(i), p.getZ(i), i);
    c[i * 3] = v[0];
    c[i * 3 + 1] = v[1];
    c[i * 3 + 2] = v[2];
  }
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
};

// one card with leaves: placed at `at`, its light taken from the direction `n`
function card(w, h, at, n, turn, dark) {
  const g = new THREE.PlaneGeometry(w, h);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(turn));
  g.translate(at.x, at.y, at.z);
  const nor = g.attributes.normal;
  for (let k = 0; k < 4; k++) nor.setXYZ(k, n.x, n.y, n.z);
  return paint(g, () => dark);
}

// a bent branch from a to b
function limb(a, b, r0, r1, sag = 0, sides = 5, steps = 3) {
  const mid = a.clone().lerp(b, 0.5).add(V(0, sag, 0));
  const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
  const g = new THREE.TubeGeometry(curve, steps, 1, sides, false);
  const p = g.attributes.position;
  const n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / (sides + 1)) / steps;
    const c = curve.getPoint(t);
    const r = r0 + (r1 - r0) * t;
    p.setXYZ(i, c.x + n.getX(i) * r, c.y + n.getY(i) * r, c.z + n.getZ(i) * r);
  }
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i) * 1.5, uv.getX(i) * a.distanceTo(b) * 0.8);
  return g;
}

// ---------------------------------------------------------------------------- shapes

/** A street tree about 9 m high. detail: cards in every clump for near, middle and far trees. */
function broadTree(details) {
  const top = V(range(-0.3, 0.3), 3.1, range(-0.3, 0.3));
  const wood = [limb(V(0, -0.2, 0), top, 0.27, 0.19, 0, 7, 4)];
  const plainWood = [limb(V(0, -0.2, 0), top, 0.27, 0.19, 0, 5, 1)]; // from afar the leaves hide the twigs
  const clumps = [];
  const arms = 6;
  for (let i = 0; i < arms; i++) {
    const a = (i / arms) * 6.283 + range(-0.35, 0.35);
    const out = range(1.7, 2.7);
    const up = range(5, 6.9);
    const end = V(Math.cos(a) * out, up, Math.sin(a) * out);
    const from = top.clone().lerp(V(0, 2.2, 0), rand() * 0.5);
    wood.push(limb(from, end, 0.12, 0.05, 0.5));
    plainWood.push(limb(from, end, 0.12, 0.05, 0.5, 3, 2));
    clumps.push([end, range(1.15, 1.5)]);
    for (let k = 0; k < 2; k++) {
      const b = a + range(-0.75, 0.75);
      const tip = V(Math.cos(b) * (out + range(0.3, 1.1)), up + range(-1.5, 1.1), Math.sin(b) * (out + range(0.3, 1.1)));
      wood.push(limb(from.clone().lerp(end, 0.55), tip, 0.06, 0.025, 0.25, 4, 2));
      clumps.push([tip, range(0.9, 1.3)]);
    }
  }
  const crown = V(range(-0.3, 0.3), 8.1, range(-0.3, 0.3));
  wood.push(limb(top, crown, 0.13, 0.04, 0.2));
  clumps.push([crown, 1.35], [V(range(-1, 1), 7.4, range(-1, 1)), 1.4], [V(range(-0.8, 0.8), 6.2, range(-0.8, 0.8)), 1.5]);
  const heart = V(0, 5.6, 0);
  const seeds = clumps.map(() => Array.from({ length: details[0] }, () => [rand(), rand(), rand(), rand(), rand(), rand(), rand()]));
  const crowns = details.map((n, level) => {
    const size = [1.02, 1.5, 2.15][level];
    const cards = [];
    clumps.forEach(([c, r], j) => {
      for (let i = 0; i < n; i++) {
        const q = seeds[j][i];
        const y = q[0] * 1.8 - 0.8;
        const w = Math.sqrt(Math.max(0, 1 - y * y));
        const a = q[1] * 6.283;
        const d = V(Math.cos(a) * w, y, Math.sin(a) * w);
        const rad = r * (0.5 + 0.5 * Math.sqrt(q[2]));
        const at = c.clone().addScaledVector(d, rad).add(V(0, -Math.abs(d.y) * r * 0.1, 0));
        const outward = at.clone().sub(heart);
        const n_ = d.multiplyScalar(0.75).addScaledVector(outward.clone().normalize(), 0.65).add(V(0, 0.25, 0)).normalize();
        // leaves deep inside and under the crown get less light
        const deep = THREE.MathUtils.clamp((outward.length() - 0.9) / 2.6, 0, 1);
        const shade = (0.42 + 0.58 * deep) * (0.72 + 0.28 * THREE.MathUtils.clamp(d.y * 1.4 + 0.6, 0, 1));
        cards.push(card(size, size, at, n_, new THREE.Euler(q[3] * 6.28, q[4] * 6.28, q[5] * 6.28), [shade * (0.94 + 0.12 * q[6]), shade, shade * 0.95]));
      }
    });
    return mergeGeometries(cards);
  });
  return { wood: mergeGeometries(wood), plainWood: mergeGeometries(plainWood), crowns };
}

/** A blue-green spruce about 8 m high. */
function spruce(details) {
  const wood = limb(V(0, -0.2, 0), V(0, 7.6, 0), 0.15, 0.03, 0, 6, 2);
  const crowns = details.map((n, level) => {
    const cards = [];
    const rows = 15;
    for (let r = 0; r < rows; r++) {
      const t = r / (rows - 1);
      const y = 0.75 + t * 6.7;
      const reach = 1.95 * Math.pow(1 - t, 0.82) + 0.16;
      const m = Math.max(4, Math.round(n * (1 - t * 0.6)));
      for (let i = 0; i < m; i++) {
        const a = (i / m) * 6.283 + r * 1.1 + range(-0.15, 0.15);
        const g = new THREE.PlaneGeometry(reach * 1.1, (0.6 + 0.5 * (1 - t)) * (level ? 1.5 : 1));
        g.rotateX(-Math.PI / 2 + range(-0.5, 0.5));
        g.translate(reach * 0.52, 0, 0);
        g.rotateZ(-0.24 - 0.22 * (1 - t));
        g.rotateY(-a);
        g.translate(0, y, 0);
        const nor = V(Math.cos(a), 0.75, Math.sin(a)).normalize();
        for (let k = 0; k < 4; k++) g.attributes.normal.setXYZ(k, nor.x, nor.y, nor.z);
        paint(g, (x, yy, z) => {
          const d = Math.min(1, Math.hypot(x, z) / reach);
          const s = 0.36 + 0.64 * d;
          return [s, s, s];
        });
        cards.push(g);
      }
    }
    return mergeGeometries(cards);
  });
  return { wood, crowns };
}

/** Windmill palm: a hairy trunk and a ball of round fans, the old ones hanging down. */
function fanPalm() {
  const leaves = [];
  const wood = [];
  const H = 2.35;
  const trunk = new THREE.CylinderGeometry(0.12, 0.17, H, 10, 12);
  const p = trunk.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const k = 1 + 0.16 * Math.sin(p.getY(i) * 26) + range(-0.06, 0.06);
    p.setX(i, p.getX(i) * k);
    p.setZ(i, p.getZ(i) * k);
  }
  trunk.translate(0, H / 2, 0);
  trunk.computeVertexNormals();
  wood.push(trunk);
  const N = 40;
  for (let i = 0; i < N; i++) {
    const t = i / (N - 1); // 0: the youngest, standing up; 1: the oldest, hanging
    const a = i * 2.39996;
    const lift = THREE.MathUtils.lerp(1.42, -0.85, Math.pow(t, 0.85));
    const stem = THREE.MathUtils.lerp(0.55, 0.88, Math.min(1, t * 1.6));
    const size = range(1.0, 1.22);
    const g = new THREE.PlaneGeometry(size, size, 6, 5);
    // hinge at the end of the stem; the fan is folded along the middle and its tips droop
    g.translate(0, size * 0.145, 0);
    const q = g.attributes.position;
    for (let k = 0; k < q.count; k++) {
      const x = q.getX(k);
      const y = q.getY(k);
      const r = Math.hypot(x, y) / size;
      q.setXYZ(k, x, y - r * r * 0.05, Math.abs(x) * 0.34 - r * r * (0.22 + 0.2 * t));
    }
    g.rotateX(-Math.PI / 2);
    g.rotateY(-Math.PI / 2); // the leaf now points to +x with its face up
    g.translate(stem, 0, 0);
    g.rotateZ(lift - 0.12);
    g.rotateY(-a);
    g.translate(0, H - 0.05 - t * 0.2, 0);
    g.computeVertexNormals();
    const shade = 0.62 + 0.38 * (1 - t) + range(-0.05, 0.05);
    const old = t > 0.86 ? 1 : 0;
    paint(g, () => [shade * (1 + old * 0.55), shade * (1 + old * 0.2), shade * (1 - old * 0.2)]);
    leaves.push(g);
    const tip = V(Math.cos(a) * Math.cos(lift) * stem, H - 0.05 - t * 0.2 + Math.sin(lift) * stem, Math.sin(a) * Math.cos(lift) * stem);
    leaves.push(stalk(V(0, H - 0.1 - t * 0.2, 0), tip));
  }
  return { wood: mergeGeometries(wood), leaves: mergeGeometries(leaves) };
}
// a leaf stem in the leaf material: it shows the green stem at the foot of the picture
function stalk(a, b) {
  const g = limb(a, b, 0.018, 0.012, 0.02, 3, 1);
  for (let i = 0; i < g.attributes.uv.count; i++) g.attributes.uv.setXY(i, 0.5, 0.05);
  return paint(g, () => [1, 1, 1]);
}

/** Clipped evergreen: an egg or a cone of fine foliage over a dark heart. */
function clipped({ h, r, cards, size, egg }) {
  const list = [];
  const profile = t => (egg ? Math.pow(Math.sin(Math.PI * Math.min(1, 0.09 + t * 0.91)), 0.72) * (1 - 0.35 * t) * 1.12 : Math.sqrt(Math.max(0, 1 - Math.pow(t * 2 - 1, 2))));
  for (let i = 0; i < cards; i++) {
    const t = (i + rand()) / cards;
    const a = i * 2.39996 + range(-0.3, 0.3);
    const rad = r * profile(t) * range(0.8, 1.02);
    const at = V(Math.cos(a) * rad, h * t, Math.sin(a) * rad);
    const n = V(Math.cos(a), (t - 0.42) * 1.5, Math.sin(a)).normalize();
    const g = new THREE.PlaneGeometry(size * range(0.8, 1.25), size * range(0.8, 1.25));
    g.rotateX(range(-0.75, 0.15));
    g.rotateY(Math.PI / 2 - a + range(-0.75, 0.75));
    g.translate(at.x, at.y, at.z);
    for (let k = 0; k < 4; k++) g.attributes.normal.setXYZ(k, n.x, n.y, n.z);
    const s = (0.66 + 0.34 * Math.min(1, t * 1.6)) * range(0.82, 1.12);
    list.push(paint(g, () => [s, s, s]));
  }
  const heart = new THREE.LatheGeometry(Array.from({ length: 9 }, (_, i) => new THREE.Vector2(Math.max(0.001, r * 0.82 * profile(i / 8)), h * (i / 8) * 0.96)), 9);
  return { leaves: mergeGeometries(list), heart };
}

// ---------------------------------------------------------------------------- planting

export function buildPlants({ small }) {
  const time = { value: 0 };
  const M = {
    broad: leafy(broadLeaves(), { sway: 0.004 }, time),
    spruce: leafy(needles(), { rough: 0.8, wrap: 0.2 }, time),
    fan: leafy(fanLeaf(), { rough: 0.55, wrap: 0.25, sway: 0.006 }, time),
    scale: leafy(scaleLeaves(), { rough: 0.8, wrap: 0.22 }, time),
    bark: underLamps(new THREE.MeshStandardMaterial({ map: plain({ size: 128, base: "#6d5d4c", tone: 0.5, grain: 34, cells: 8, rand }), roughness: 1 })),
    hair: underLamps(new THREE.MeshStandardMaterial({ map: plain({ size: 128, base: "#57432f", tone: 0.6, grain: 60, cells: 12, rand }), roughness: 1 })),
    heart: underLamps(new THREE.MeshStandardMaterial({ color: "#1c2916", roughness: 1 }))
  };
  const cut = m => new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: m.map, alphaTest: 0.4, side: THREE.DoubleSide });
  const depth = { broad: cut(M.broad), spruce: cut(M.spruce), fan: cut(M.fan), scale: cut(M.scale) };
  const at = new THREE.Object3D();
  const tone = new THREE.Color();

  function plant(geo, material, spots, { shade, cast = true, colour } = {}) {
    const mesh = new THREE.InstancedMesh(geo, material, Math.max(1, spots.length));
    mesh.count = spots.length;
    spots.forEach(([x, z, s, y = 0], i) => {
      const r = Math.abs(Math.sin(x * 12.99 + z * 78.23) * 43758.5) % 1;
      at.position.set(x, y, z);
      at.rotation.set(0, r * 6.283, 0);
      at.scale.set(s, s * (0.94 + 0.14 * ((r * 7) % 1)), s);
      at.updateMatrix();
      mesh.setMatrixAt(i, at.matrix);
      if (colour) mesh.setColorAt(i, colour(tone, r, (r * 13) % 1));
    });
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    if (shade) mesh.customDepthMaterial = shade;
    mesh.computeBoundingSphere();
    return mesh;
  }

  /** Distant trees in slices around the school: a slice behind the camera is not drawn at all. */
  function sectors(list, level) {
    if (!level) return list.length ? [list] : [];
    const parts = Array.from({ length: 10 }, () => []);
    list.forEach(s => parts[Math.min(9, Math.floor(((Math.atan2(s[1] - 5, s[0] - 10) + Math.PI) / 6.2832) * 10))].push(s));
    return parts.filter(p => p.length);
  }

  /** Street trees; spots: [x, z, scale]. Near ones have more leaves. */
  function forest(spots, { near = small ? 60 : 105, mid = small ? 170 : 290 } = {}) {
    const group = new THREE.Group();
    group.renderOrder = 3; // after the houses, which hide most of the trees
    const kinds = [
      { ...broadTree(small ? [15, 5, 2] : [19, 7, 3]), m: M.broad, d: depth.broad },
      { ...broadTree(small ? [15, 5, 2] : [19, 7, 3]), m: M.broad, d: depth.broad },
      { ...spruce(small ? [9, 5, 4] : [11, 6, 4]), m: M.spruce, d: depth.spruce }
    ];
    const lists = kinds.map(() => [[], [], []]);
    spots.forEach(s => {
      const r = Math.abs(Math.sin(s[0] * 3.17 + s[1] * 9.71) * 9341.7) % 1;
      const kind = s[4] ?? (r < 0.48 ? 0 : r < 0.955 ? 1 : 2);
      const d = Math.hypot(s[0] - 10, s[1] - 5);
      lists[kind][d < near ? 0 : d < mid ? 1 : 2].push(s);
    });
    const colour = (c, a, b) => c.setHSL(0.2 + a * 0.075, 0.16 + b * 0.18, 0.62 + 0.3 * ((a * 3) % 1));
    kinds.forEach((k, i) =>
      lists[i].forEach((all, level) => sectors(all, level).forEach(list => {
        group.add(plant(k.crowns[level], k.m, list, { shade: k.d, cast: level < 2, colour: i < 2 ? colour : undefined }));
        if (level < 2) group.add(plant((level && k.plainWood) || k.wood, M.bark, list, { cast: level < 1 }));
      }))
    );
    return group;
  }
  function palms(spots) {
    const p = fanPalm();
    const group = new THREE.Group();
    group.add(plant(p.leaves, M.fan, spots, { shade: depth.fan }), plant(p.wood, M.hair, spots));
    return group;
  }
  function thuja(spots) {
    const p = clipped({ h: 3.9, r: 1.32, cards: small ? 300 : 460, size: 0.62, egg: true });
    const group = new THREE.Group();
    const colour = (c, a, b) => c.setHSL(0.27 + a * 0.06, 0.12 + b * 0.12, 0.6 + 0.22 * ((a * 3) % 1));
    group.add(plant(p.leaves, M.scale, spots, { shade: depth.scale, colour }), plant(p.heart, M.heart, spots));
    return group;
  }
  function shrubs(spots) {
    const p = clipped({ h: 1.5, r: 0.92, cards: small ? 90 : 130, size: 0.55 });
    const group = new THREE.Group();
    const colour = (c, a, b) => c.setHSL(0.22 + a * 0.08, 0.2 + b * 0.2, 0.75 + 0.22 * ((a * 3) % 1));
    group.add(plant(p.leaves, M.scale, spots, { shade: depth.scale, colour }), plant(p.heart, M.heart, spots, { cast: false }));
    return group;
  }
  return { forest, palms, thuja, shrubs, step: t => (time.value = t), materials: M };
}
