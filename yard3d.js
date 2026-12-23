// The school yard: iron fence with gates, flags, tall lamps, palms, bushes and the evening lights.
// Places come from models/school-parts.json, written by models/school.mjs together with the building.

import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { sheet, tex } from "./tex3d.js";
import { CUT, glowLines, glowPoints, underLamps } from "./lights3d.js";

const GATE = [-0.6, 10.05]; // opening in the fence, opposite the entrance (z)
const FENCE_X = 31;
const box = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// Wrought iron as a picture with holes: white lines on nothing, one panel wide.
function ironwork(w, h, draw) {
  const c = sheet(w, h, g => {
    g.strokeStyle = g.fillStyle = "#fff";
    g.lineCap = "round";
    g.lineJoin = "round";
    draw(g, w, h);
  });
  const d = c.getContext("2d").getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const o = ((h - 1 - y) * w + x) * 4;
      out[o] = out[o + 1] = out[o + 2] = 255;
      out[o + 3] = d[i + 3];
    }
  const t = new THREE.DataTexture(out, w, h);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
function scroll(g, x, y, r, turn, way) {
  g.beginPath();
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const a = turn + way * t * 7.4;
    const q = r * (1 - 0.84 * t);
    g[i ? "lineTo" : "moveTo"](x + Math.cos(a) * q, y + Math.sin(a) * q);
  }
  g.stroke();
}
function ring(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, r, 0, 7);
  g.stroke();
}
// the band with crosses, a round medal with scrolls and a row of scrolls under the arched top
function ornament(g, w, h, m) {
  const px = v => v * m; // metres to pixels
  const [y0, y1] = [h - px(1.86), h - px(1.56)];
  g.lineWidth = px(0.022);
  g.beginPath();
  g.moveTo(0, y0);
  g.lineTo(w, y0);
  g.moveTo(0, y1);
  g.lineTo(w, y1);
  const n = Math.round(w / (y1 - y0) / 1.02);
  const s = w / n;
  for (let i = 0; i < n; i++) {
    g.moveTo(i * s, y0);
    g.lineTo(i * s, y1);
    const [a, b, c, d] = [i * s + s * 0.2, i * s + s * 0.8, y0 + s * 0.2, y1 - s * 0.2];
    g.moveTo(a, c);
    g.lineTo(b, d);
    g.moveTo(b, c);
    g.lineTo(a, d);
    g.rect(a, c, b - a, d - c);
  }
  g.stroke();
  const [cx, cy] = [w / 2, h - px(0.92)];
  g.lineWidth = px(0.024);
  ring(g, cx, cy, px(0.36));
  g.lineWidth = px(0.018);
  ring(g, cx, cy, px(0.3));
  for (let i = 0; i < 6; i++) scroll(g, cx + Math.cos((i * Math.PI) / 3) * px(0.17), cy + Math.sin((i * Math.PI) / 3) * px(0.17), px(0.1), (i * Math.PI) / 3, 1);
  ring(g, cx, cy, px(0.05));
}
const TOP = t => 2.05 + 0.34 * Math.sin(Math.PI * t); // height of the arched top along a panel

function fencePicture(wide) {
  const m = 200;
  return ironwork(Math.round(wide * m), Math.round(2.5 * m), (g, w, h) => {
    ornament(g, w, h, m);
    g.lineWidth = 6.5;
    g.beginPath();
    for (let i = 0; i <= 50; i++) g[i ? "lineTo" : "moveTo"]((i / 50) * w, h - TOP(i / 50) * m);
    g.stroke();
    g.lineWidth = 3.6;
    for (let i = 0; i < 6; i++) {
      const t = (i + 0.5) / 6;
      const r = (TOP(t) - 1.9) * m * 0.42;
      if (r > 5) scroll(g, t * w, h - ((TOP(t) + 1.88) / 2) * m, r, i < 3 ? 3.14 : 0, i < 3 ? 1 : -1);
    }
  });
}

// ---------------------------------------------------------------------------- flags
const flagMap = () =>
  tex(
    sheet(512, 256, (g, w, h) => {
      const s = h / 7;
      g.fillStyle = "#c4161c";
      g.fillRect(0, 0, w, s * 2);
      g.fillStyle = "#f7f6f2";
      g.fillRect(0, s * 2, w, s * 3);
      g.fillStyle = "#0c7a35";
      g.fillRect(0, s * 5, w, s * 2);
      g.fillStyle = "#e2a91b";
      const [cx, cy] = [w / 2, h / 2 + 14];
      // the crown and seven stars over it
      g.fillRect(cx - 24, cy + 8, 48, 5);
      [-1, 0, 1].forEach(k => {
        g.beginPath();
        g.ellipse(cx + k * 15, cy - 2, 6.5, 10, k * 0.35, 0, 7);
        g.fill();
      });
      for (let i = 0; i < 7; i++) {
        const a = Math.PI * (1.08 + (i / 6) * 0.84);
        const [x, y] = [cx + Math.cos(a) * 40, cy + 8 + Math.sin(a) * 42];
        g.beginPath();
        for (let k = 0; k < 10; k++) {
          const r = k % 2 ? 2.4 : 5.8;
          const b = (k / 10) * 6.283 - Math.PI / 2;
          g[k ? "lineTo" : "moveTo"](x + Math.cos(b) * r, y + Math.sin(b) * r);
        }
        g.fill();
      }
    }),
    { repeat: false }
  );

export function buildYard({ parts, plants, small }) {
  const group = new THREE.Group();
  const evening = new THREE.Group(); // everything that is only seen after dark
  const time = { value: 0 };
  group.add(evening);
  const add = (geo, mat, cast = true) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = cast;
    m.receiveShadow = true;
    group.add(m);
    return m;
  };
  const M = {
    iron: underLamps(new THREE.MeshStandardMaterial({ color: "#6d5a3c", metalness: 0.5, roughness: 0.46 })),
    pole: underLamps(new THREE.MeshStandardMaterial({ color: "#c9ccce", metalness: 0.55, roughness: 0.38 })),
    dark: underLamps(new THREE.MeshStandardMaterial({ color: "#2a2d30", metalness: 0.4, roughness: 0.5 })),
    glow: new THREE.MeshStandardMaterial({ color: "#f4f4f0", emissive: "#fff0d6", emissiveIntensity: 0, roughness: 0.4 })
  };

  // --- the fence: posts with balls, bars, an ornamented band
  {
    const solids = [];
    const cards = new Map();
    const lace = (wide, height, map, place) => {
      if (!cards.has(map)) cards.set(map, []);
      [-0.014, 0.014].forEach(o => cards.get(map).push(place(new THREE.PlaneGeometry(wide, height).translate(0, height / 2, o))));
    };
    const post = (z, tall = 2.36, w = 0.13, x = FENCE_X) => {
      solids.push(box(w, tall, w, x, tall / 2, z), box(w * 1.5, 0.06, w * 1.5, x, tall + 0.02, z));
      solids.push(new THREE.SphereGeometry(w * 0.62, 12, 8).translate(x, tall + 0.05 + w * 0.55, z));
    };
    const bars = (wide, step, place) => {
      const n = Math.round(wide / step);
      const list = [];
      for (let i = 1; i < n; i++) {
        const t = i / n;
        const h = TOP(t);
        list.push(box(0.022, h - 0.1, 0.022, (t - 0.5) * wide, 0.1 + (h - 0.1) / 2, 0));
      }
      [0.16, 0.42].forEach(y => list.push(box(wide, 0.035, 0.03, 0, y, 0)));
      list.forEach(g => solids.push(place(g)));
    };
    const pictures = {};
    const picture = wide => (pictures[wide.toFixed(2)] ??= fencePicture(wide));
    [[-23.7, GATE[0]], [GATE[1], 46.1]].forEach(([z0, z1]) => {
      const n = Math.round((z1 - z0) / 3);
      const wide = (z1 - z0) / n;
      for (let i = 0; i <= n; i++) if (i % n) post(z0 + i * wide);
      for (let i = 0; i < n; i++) {
        const place = g => g.rotateY(Math.PI / 2).translate(FENCE_X, 0, z0 + (i + 0.5) * wide);
        bars(wide - 0.13, 0.125, place);
        lace(wide - 0.13, 2.5, picture(wide), place);
      }
      // a low footing of concrete
      add(box(0.3, 0.12, z1 - z0, FENCE_X, 0.06, (z0 + z1) / 2), underLamps(new THREE.MeshStandardMaterial({ color: "#9c958b", roughness: 0.9 })), false);
    });
    // the gates stand open: two high leaves turned into the yard
    const W = (GATE[1] - GATE[0]) / 2 - 0.12;
    const gate = ironwork(Math.round(W * 170), 595, (g, w, h) => {
      const m = 170;
      const top = t => 2.5 + 0.72 * Math.sin((Math.PI / 2) * t);
      ornament(g, w, h, m * 1.18);
      g.lineWidth = 7;
      g.beginPath();
      for (let i = 0; i <= 50; i++) g[i ? "lineTo" : "moveTo"]((i / 50) * w, h - top(i / 50) * m);
      g.stroke();
      g.lineWidth = 4;
      for (let i = 0; i < 7; i++) {
        const t = (i + 0.6) / 7.2;
        const r = (top(t) - 2.24) * m * 0.44;
        scroll(g, t * w, h - ((top(t) + 2.22) / 2) * m, r, 3.14, 1);
      }
      for (let i = 1; i < 32; i++) {
        g.lineWidth = 4;
        g.beginPath();
        g.moveTo((i / 32) * w, h);
        g.lineTo((i / 32) * w, h - top(i / 32) * m);
        g.stroke();
      }
    });
    [[GATE[0], -1], [GATE[1], 1]].forEach(([z, s]) => {
      post(z, 3.1, 0.24);
      post(z + s * 0.9, 2.5, 0.16);
      const turn = 1.32; // how far the leaf is open
      const place = g => g.scale(s, 1, 1).rotateY(Math.PI / 2 - s * turn).translate(FENCE_X - 0.1, 0.12, z);
      lace(W, 3.5, gate, g => place(g.translate(-W / 2, 0, 0)));
      [[0.05, 2.5], [W - 0.05, 3.2]].forEach(([x, h]) => solids.push(place(box(0.07, h, 0.06, -x, h / 2, 0))));
      [0.06, 0.62, 1.84].forEach(y => solids.push(place(box(W, 0.05, 0.05, -W / 2, y, 0))));
    });
    add(mergeGeometries(solids.map(g => g.toNonIndexed())), M.iron);
    cards.forEach((list, map) => {
      const m = underLamps(new THREE.MeshStandardMaterial({ color: "#75603f", metalness: 0.5, roughness: 0.46, map, alphaTest: 0.35, ...CUT, side: THREE.DoubleSide }));
      const mesh = add(mergeGeometries(list), m);
      mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.35, side: THREE.DoubleSide });
    });
  }

  // --- flags: six in the yard, one on the roof
  {
    const poles = [];
    const spots = parts.flags.map(([x, z]) => [x, 7.9, z, 1]);
    parts.flags.forEach(([x, z]) => {
      poles.push(new THREE.CylinderGeometry(0.032, 0.05, 8, 8).translate(x, 4.2, z), new THREE.SphereGeometry(0.065, 10, 8).translate(x, 8.24, z));
    });
    const roof = [-1.2, 26.3, 4.725];
    poles.push(new THREE.CylinderGeometry(0.05, 0.08, 7.4, 10).translate(roof[0], 22.9, roof[2]), new THREE.SphereGeometry(0.11, 12, 8).translate(roof[0], 26.65, roof[2]));
    spots.push([...roof, 1.75]);
    add(mergeGeometries(poles), M.pole);
    const cloth = new THREE.PlaneGeometry(1.75, 0.88, 22, 6).translate(0.875, -0.44, 0);
    const wave = `
      float along = position.x / 1.75;
      float flow = uTime * 2.6 + instanceMatrix[ 3 ].z * 0.9 + instanceMatrix[ 3 ].x;
      transformed.z += along * ( 0.2 * sin( position.x * 3.6 - flow ) + 0.07 * sin( position.x * 7.1 + position.y * 3.0 - flow * 1.7 ) );
      transformed.y -= along * along * 0.36;
      transformed.x -= along * along * 0.16;`;
    const picture = flagMap();
    M.flag = new THREE.MeshStandardMaterial({ map: picture, emissive: "#ffe6c4", emissiveMap: picture, emissiveIntensity: 0, side: THREE.DoubleSide, roughness: 0.8 });
    const m = underLamps(M.flag, s => {
      s.uniforms.uTime = time;
      s.vertexShader = `uniform float uTime;\n${s.vertexShader}`
        .replace("#include <begin_vertex>", `#include <begin_vertex>${wave}`)
        .replace(
          "#include <beginnormal_vertex>",
          `#include <beginnormal_vertex>
          objectNormal = normalize( vec3( - ( position.x / 1.75 ) * 0.72 * cos( position.x * 3.6 - uTime * 2.6 - instanceMatrix[ 3 ].z * 0.9 - instanceMatrix[ 3 ].x ), 0.0, 1.0 ) );`
        );
    }, "flag");
    const flags = new THREE.InstancedMesh(cloth, m, spots.length);
    const o = new THREE.Object3D();
    spots.forEach(([x, y, z, k], i) => {
      o.position.set(x, y + 0.22 * k, z);
      o.rotation.set(0, -Math.PI / 2 + 0.35, 0);
      o.scale.setScalar(k);
      o.updateMatrix();
      flags.setMatrixAt(i, o.matrix);
    });
    flags.castShadow = true;
    group.add(flags);
  }

  // --- tall slender lamps with one tilted head
  {
    const metal = [];
    const heads = [];
    const shine = [];
    parts.masts.forEach(([x, z, dx, dz]) => {
      const turn = Math.atan2(-dz, dx);
      const place = g => g.rotateY(turn).translate(x, 0, z);
      metal.push(place(new THREE.CylinderGeometry(0.045, 0.075, 7.2, 10).translate(0, 3.6, 0)), place(new THREE.CylinderGeometry(0.12, 0.14, 0.5, 10).translate(0, 0.25, 0)));
      metal.push(place(box(0.62, 0.05, 0.05, 0.3, 0, 0).rotateZ(0.32).translate(0, 7.1, 0)));
      const head = g => place(g.rotateZ(0.22).translate(0.92, 7.33, 0));
      metal.push(head(box(0.78, 0.055, 0.3, 0, 0.03, 0)));
      heads.push(head(box(0.62, 0.012, 0.22, 0.02, -0.004, 0)));
      shine.push([x + dx * 0.95, 7.28, z + dz * 0.95, 1]);
    });
    add(mergeGeometries(metal), M.pole);
    add(mergeGeometries(heads), M.glow, false);
    evening.add(glowPoints(shine, { color: "#ffe2b4", size: 2.3, min: 7, heart: 0.05, strength: 0.8 }));
  }

  // --- a net four metres high round the pitch behind the school
  {
    const net = ironwork(128, 128, g => {
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(128, 128);
      g.moveTo(128, 0);
      g.lineTo(0, 128);
      g.stroke();
    });
    net.wrapS = net.wrapT = THREE.RepeatWrapping;
    const [x0, x1, z0, z1] = [-53.6, -37.4, -11.4, 20.6];
    const walls = [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]].map(([ax, az, bx, bz]) => {
      const L = Math.hypot(bx - ax, bz - az);
      const g = new THREE.PlaneGeometry(L, 4);
      for (let i = 0; i < 4; i++) g.attributes.uv.setXY(i, (g.attributes.uv.getX(i) * L) / 0.16, (g.attributes.uv.getY(i) * 4) / 0.16);
      return g.rotateY(Math.atan2(az - bz, bx - ax)).translate((ax + bx) / 2, 2, (az + bz) / 2);
    });
    const m = add(mergeGeometries(walls), underLamps(new THREE.MeshStandardMaterial({ map: net, color: "#2f7a4a", transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.6 })), false);
    m.renderOrder = 60;
    const posts = [];
    for (let x = x0; x <= x1 + 0.1; x += (x1 - x0) / 4) [z0, z1].forEach(z => posts.push(new THREE.CylinderGeometry(0.04, 0.04, 4.1, 6).translate(x, 2.05, z)));
    for (let z = z0 + 4; z < z1 - 1; z += 4) [x0, x1].forEach(x => posts.push(new THREE.CylinderGeometry(0.04, 0.04, 4.1, 6).translate(x, 2.05, z)));
    add(mergeGeometries(posts), underLamps(new THREE.MeshStandardMaterial({ color: "#2c6b45", roughness: 0.5, metalness: 0.4 })));
  }

  // --- plants
  group.add(plants.palms(parts.palms.map(([x, z, s]) => [x, z, s * 1.12, 0.15])));
  group.add(plants.shrubs(parts.shrubs.map(([x, z, s]) => [x, z, s, 0.12])));
  {
    const spots = [];
    for (let z = -22; z <= 46; z += 4.6) if (z < GATE[0] - 1.6 || z > GATE[1] + 1.6) spots.push([33.1, z + Math.sin(z * 7) * 0.4, 0.86 + 0.24 * Math.abs(Math.sin(z * 3.3)), 0.1]);
    group.add(plants.thuja(spots));
  }

  // --- evening: lines of light on the cornices, amber lights at the pilasters, lamps
  evening.add(glowLines(parts.leds.map(l => l.slice(0, 6)), { halo: "#c9dcff" }));
  evening.add(glowPoints(parts.ambers.map(p => [...p, 1]), { color: "#ff9a2e", core: "#ffd890", size: 0.95, min: 3, strength: 0.75, lift: 0.4 }));
  evening.add(glowPoints(parts.sconces.map(p => [...p, 1]), { color: "#ffe9c8", core: "#ffffff", size: 0.62, min: 2.6, strength: 0.5, lift: 0.3 }));
  evening.add(glowPoints(parts.lamps.filter(p => p[1] < 6).map(p => [...p, 1]), { color: "#ffe6c0", size: 0.8, min: 2.4, strength: 0.4, lift: 0.1 }));

  function setTime(kind) {
    evening.visible = kind === "dusk";
    M.glow.emissiveIntensity = kind === "dusk" ? 8 : 0;
    M.flag.emissiveIntensity = kind === "dusk" ? 0.24 : 0; // the lamps of the yard shine on them
  }
  return { group, setTime, step: t => (time.value = t), white: parts.masts.map(([x, z, dx, dz]) => [x + dx * 2.2, z + dz * 2.2]) };
}
