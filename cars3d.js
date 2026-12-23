// Cars and a city bus on the streets around the school. The shapes are our own (models/build/cars.py)
// and carry no makes. Some stand along the kerbs, some drive past; in the evening those have their lights on.

import * as THREE from "three";
import { loadModel } from "./facade3d.js";
import { dice, sheet, tex } from "./tex3d.js";
import { glowPoints, underLamps } from "./lights3d.js";

export const loadCars = () => loadModel("models/cars.glb");

const KINDS = ["sedan", "hatch", "cross", "van", "bus"];
const SIZE = { sedan: [4.8, 1.83], hatch: [4.24, 1.77], cross: [4.62, 1.87], van: [4.75, 1.85], bus: [11.9, 2.52] };
// what is driven in Dushanbe: mostly white and silver
const PAINT = ["#f1f1ee", "#f1f1ee", "#f1f1ee", "#f1f1ee", "#e9e8e2", "#e9e8e2", "#b9bcbf", "#b9bcbf", "#b9bcbf", "#9a9ea3", "#6c7075", "#3b3e43", "#17181b", "#17181b", "#17181b", "#1f2b46", "#5c1418", "#a39b8a"];
const LIT = { lens: 1, tail: 2 };

/** All finishes of a car in one piece: the colour, metal and roughness of each go along with its points. */
function onePiece(node) {
  const parts = [];
  node.traverse(o => o.isMesh && parts.push(o));
  const count = parts.reduce((n, p) => n + p.geometry.attributes.position.count, 0);
  const [pos, nor, col, fin] = [new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 3), new Float32Array(count * 4)];
  const index = [];
  let at = 0;
  for (const { geometry: g, material: m, matrixWorld } of parts) {
    const paint = m.name === "paint";
    const c = paint ? [1, 1, 1] : m.color.toArray();
    const [p, n] = [g.attributes.position, g.attributes.normal];
    const v = new THREE.Vector3();
    const turn = new THREE.Matrix3().getNormalMatrix(matrixWorld);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(matrixWorld).toArray(pos, (at + i) * 3);
      v.fromBufferAttribute(n, i).applyMatrix3(turn).normalize().toArray(nor, (at + i) * 3);
      col.set(c, (at + i) * 3);
      fin.set([paint ? 1 : 0, m.metalness, m.roughness, LIT[m.name] ?? 0], (at + i) * 4);
    }
    for (let i = 0; i < g.index.count; i++) index.push(at + g.index.getX(i));
    at += p.count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("aFin", new THREE.BufferAttribute(fin, 4));
  g.setIndex(index);
  return g;
}

/** A line of points as a path one can ride along: at(s) gives place and direction. */
function path(points) {
  const far = [0];
  for (let i = 1; i < points.length; i++) far.push(far[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]));
  const length = far.at(-1);
  const way = i => {
    const [a, b] = [points[Math.max(0, i)], points[Math.min(points.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    return [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
  };
  return {
    length,
    /** side: metres to the right of the way */
    at(s, side) {
      let i = 0;
      while (i < far.length - 2 && far[i + 1] < s) i++;
      const t = (s - far[i]) / (far[i + 1] - far[i] || 1);
      // the turn at a corner is taken over a few metres, not at once
      const here = way(i);
      const k = t < 0.5 ? 0.5 - t : t - 0.5;
      const next = t < 0.5 ? way(i - 1) : way(i + 1);
      const [dx, dz] = i === 0 && t < 0.5 ? here : [here[0] * (1 - k) + next[0] * k, here[1] * (1 - k) + next[1] * k];
      const l = Math.hypot(dx, dz) || 1;
      const [ux, uz] = [dx / l, dz / l];
      const [a, b] = [points[i], points[i + 1]];
      const off = typeof side === "function" ? side(a, b, t) : side;
      return [a[0] + (b[0] - a[0]) * t - uz * off, a[1] + (b[1] - a[1]) * t + ux * off, Math.atan2(-uz, ux)];
    }
  };
}

export function buildCars(gltf, { renderer, city, small, calm }) {
  const { rand, range, pick } = dice(2024);
  const group = new THREE.Group();
  gltf.scene.updateMatrixWorld(true);

  const lights = { value: 0 };
  const material = underLamps(new THREE.MeshStandardMaterial({ vertexColors: true, envMapIntensity: 1.15 }), s => {
    s.uniforms.uLights = lights;
    s.vertexShader = `attribute vec4 aFin;\nattribute vec4 aPaint;\nvarying vec4 vFin;\nvarying float vOn;\n${s.vertexShader}`.replace(
      "#include <color_vertex>",
      `#include <color_vertex>
      vColor.rgb *= mix( vec3( 1.0 ), aPaint.rgb, aFin.x );
      vFin = aFin;
      vOn = aPaint.a;`
    ).replace(
      "#include <project_vertex>",
      // the first screen cuts away what stands before the street; a car that drives up to that line stays whole
      `#include <project_vertex>
      float near = projectionMatrix[ 3 ][ 2 ] / ( projectionMatrix[ 2 ][ 2 ] - 1.0 );
      gl_Position.z = max( gl_Position.z, gl_Position.w * ( 0.01 * gl_Position.w / near - 1.0 ) );`
    );
    s.fragmentShader = `uniform float uLights;\nvarying vec4 vFin;\nvarying float vOn;\n${s.fragmentShader}`
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vFin.z;")
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vFin.y;")
      .replace(
        "#include <emissivemap_fragment>",
        `float lens = step( 0.5, vFin.w ) * step( vFin.w, 1.5 );
        float tail = step( 1.5, vFin.w );
        totalEmissiveRadiance += ( lens * vec3( 7.0, 6.4, 5.4 ) + tail * vec3( 1.5, 0.03, 0.02 ) ) * uLights * vOn;`
      );
  }, "car");

  const colour = new THREE.Color();
  const paints = PAINT.map(c => colour.set(c).toArray());
  const white = colour.set("#eeefec").toArray();

  // --- cars that stand -----------------------------------------------------------------------
  const roads = city.roads.filter(r => !r.foot);
  const parked = [];
  const taken = (x, z, far) => parked.some(s => Math.hypot(s.x - x, s.z - z) < far) || city.spots.some(([a, b]) => Math.hypot(a - x, b - z) < 1.9);
  const stand = (x, z, turn, far = 2.45) => {
    if (Math.hypot(x, z) > 230 || (x > -60 && x < 33.5 && z > -43 && z < 51)) return;
    if (taken(x, z, far) || city.inHouse(x, z, 1.4)) return;
    parked.push({ x: x + range(-0.12, 0.12), z: z + range(-0.12, 0.12), turn: turn + range(-0.03, 0.03) + (rand() < 0.25 ? Math.PI : 0), kind: pick(["sedan", "sedan", "sedan", "hatch", "hatch", "hatch", "cross", "cross", "van"]), c: pick(paints), on: 0 });
  };
  // the parking strip across the street, noses to the stadium
  for (let z = -52; z < -9; z += 2.8) if (rand() < 0.68) stand(51.5, z, Math.PI, 2.4);
  for (const r of roads) {
    if (r.major) continue;
    const p = path(r.p);
    const inside = r.w > 6;
    for (const s of [-1, 1]) for (let d = 9; d < p.length - 9; d += 6.1) {
      if (rand() > (inside ? 0.34 : 0.3)) continue;
      const [x, z, turn] = p.at(d, s * (inside ? r.w / 2 - 1.05 : r.w / 2 + 1.15));
      if (city.onRoad(x, z, 1.2, r)) continue;
      stand(x, z, turn + (s < 0 ? Math.PI : 0), 5.4);
    }
  }
  parked.sort((a, b) => Math.hypot(a.x - 30, a.z) - Math.hypot(b.x - 30, b.z));
  parked.length = Math.min(parked.length, 62);

  // --- cars that drive: four lanes of the street in front of the school -----------------------
  const street = [];
  for (const r of city.roads.filter(r => /турсун/i.test(r.n || "")).map(r => ({ ...r, top: Math.max(...r.p.map(q => q[1])) })).sort((a, b) => b.top - a.top)) {
    const pts = r.p[0][1] > r.p.at(-1)[1] ? r.p : r.p.slice().reverse();
    for (const q of pts) if (q[1] < 430 && q[1] > -430 && (!street.length || Math.hypot(q[0] - street.at(-1)[0], q[1] - street.at(-1)[1]) > 0.5)) street.push([q[0], q[1], r.w]);
  }
  const driving = [];
  if (street.length > 1) {
    const north = path(street);
    const south = path(street.slice().reverse());
    [[north, 0.125, 11.2], [north, 0.375, 8.6], [south, 0.125, 10.4], [south, 0.375, 8.1]].forEach(([p, share, speed], i) => {
      const side = (a, b, t) => share * (a[2] + (b[2] - a[2]) * t);
      let bus = share > 0.3;
      for (let s = range(4, 30); s < p.length - 14; s += range(17, 52)) {
        const kind = bus && s > p.length * (i === 1 ? 0.42 : 0.3) ? "bus" : pick(["sedan", "sedan", "hatch", "hatch", "cross", "van"]);
        if (kind === "bus") {
          bus = false;
          s += 7;
        }
        driving.push({ p, side, speed, s, kind, c: kind === "bus" ? white : pick(paints), on: 1 });
        if (kind === "bus") s += 9;
      }
    });
  }

  // --- the picture: each shape is drawn in one go for all its cars ------------------------------
  const box = new THREE.Object3D();
  const fleets = {};
  for (const node of gltf.scene.children) {
    const n = [...parked, ...driving].filter(c => c.kind === node.name.replace("_far", "")).length;
    if (!n) continue;
    const g = onePiece(node);
    const paint = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4);
    g.setAttribute("aPaint", paint);
    const m = new THREE.InstancedMesh(g, material, n);
    m.castShadow = m.receiveShadow = true;
    m.frustumCulled = false;
    // the shadows are drawn once and stay: only the cars that stand may cast them
    let all = 0;
    m.onBeforeShadow = () => ([all, m.count] = [m.count, f.still]);
    m.onAfterShadow = () => (m.count = all);
    const f = (fleets[node.name] = {
      mesh: m, paint, still: 0,
      put(x, z, turn, c, on) {
        box.position.set(x, 0, z);
        box.rotation.y = turn;
        box.scale.setScalar(1);
        box.updateMatrix();
        m.setMatrixAt(m.count, box.matrix);
        paint.setXYZW(m.count++, c[0], c[1], c[2], on);
      }
    });
    group.add(m);
  }

  // --- soft shadows on the asphalt, light in front of the lamps ----------------------------------
  const blot = soft => tex(sheet(128, 64, g => {
    g.fillStyle = "#000";
    g.fillRect(0, 0, 128, 64);
    g.filter = `blur(${soft}px)`;
    g.fillStyle = "#fff";
    g.fillRect(soft * 2, soft * 2, 128 - soft * 4, 64 - soft * 4);
  }), { srgb: false, repeat: false });
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const most = parked.length + driving.length;
  function carpets(map, opacity, more = {}) {
    const m = new THREE.InstancedMesh(flat, new THREE.MeshBasicMaterial({ color: "#000", alphaMap: map, transparent: true, opacity, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -7, polygonOffsetUnits: -28, ...more }), most);
    m.frustumCulled = false;
    m.renderOrder = 4;
    group.add(m);
    return m;
  }
  function lay(m, x, z, turn, l, w, y = 0.012) {
    box.position.set(x, y, z);
    box.rotation.y = turn;
    box.scale.set(l, 1, w);
    box.updateMatrix();
    m.setMatrixAt(m.count++, box.matrix);
  }
  const dark = carpets(blot(8), 0.6);
  const shade = carpets(blot(4), 0.5); // the shadow of the sun
  const beam = carpets(tex(sheet(128, 64, g => {
    const f = g.createRadialGradient(26, 32, 2, 40, 32, 64);
    [[0, 0.9], [0.3, 0.5], [0.65, 0.14], [1, 0]].forEach(([t, a]) => f.addColorStop(t, `rgba(255,255,255,${a})`));
    g.fillStyle = "#000";
    g.fillRect(0, 0, 128, 64);
    g.setTransform(1, 0, 0, 0.7, 0, 9.6);
    g.fillStyle = f;
    g.fillRect(0, -20, 128, 110);
  }), { srgb: false, repeat: false }), 0.34, { color: "#ffe9c6", blending: THREE.AdditiveBlending });
  const nothing = () => driving.flatMap(() => [[0, 0, 0, 0], [0, 0, 0, 0]]);
  const lamps = glowPoints(nothing(), { color: "#ffeccd", core: "#fffaf0", size: 1.15, min: 2.4, heart: 0.09, strength: 0.75, lift: 0.5 });
  const tails = glowPoints(nothing(), { color: "#ff2a16", core: "#ff5a40", size: 0.62, min: 1.7, heart: 0.16, strength: 0.7, lift: 0.5 });
  group.add(lamps, tails);

  let night = false;
  const eye = new THREE.Vector3(60, 10, 0);
  const sight = new THREE.Frustum();
  const both = new THREE.Matrix4();
  const ball = new THREE.Sphere(new THREE.Vector3(), 9);
  const NEAR = small ? 55 : 92;
  /** Everything that drives, moved on by dt seconds; only what the camera sees is drawn. */
  function step(dt, camera) {
    if (camera) {
      camera.updateMatrixWorld();
      eye.copy(camera.position);
      sight.setFromProjectionMatrix(both.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    }
    const seen = (x, z) => !camera || (ball.center.set(x, 1, z), sight.intersectsSphere(ball));
    const whole = renderer.shadowMap.needsUpdate; // the shadows are drawn anew: every car that stands must be there
    for (const k in fleets) fleets[k].mesh.count = 0;
    dark.count = shade.count = beam.count = 0;
    const near = (x, z) => Math.hypot(x - eye.x, z - eye.z, eye.y);
    const shape = (k, far) => fleets[far < NEAR ? k : `${k}_far`];
    for (const { x, z, turn, kind, c } of parked) {
      if (!whole && !seen(x, z)) continue;
      const [l, w] = SIZE[kind];
      shape(kind, near(x, z)).put(x, z, turn, c, 0);
      lay(dark, x, z, turn, l + 0.3, w + 0.35);
    }
    for (const k in fleets) fleets[k].still = fleets[k].mesh.count;
    const [front, back] = [lamps.geometry.attributes.aAt, tails.geometry.attributes.aAt];
    let n = 0;
    for (const c of driving) {
      if (!calm) c.s = (c.s + c.speed * dt) % c.p.length;
      const [x, z, turn] = c.p.at(c.s, c.side);
      if (!seen(x, z)) continue;
      const [ux, uz] = [Math.cos(turn), -Math.sin(turn)];
      const far = near(x, z);
      const [l, w] = SIZE[c.kind];
      shape(c.kind, far).put(x, z, turn, c.c, 1);
      lay(dark, x, z, turn, l + 0.3, w + 0.35);
      if (!night) {
        lay(shade, x - 0.5, z - 0.46, turn, l + 0.5, w + 0.55, 0.01);
        continue;
      }
      lay(beam, x + ux * (l / 2 + 4.6), z + uz * (l / 2 + 4.6), turn, 10.5, 5.2, 0.014);
      // a lamp is bright only for those in front of it
      const look = ((eye.x - x) * ux + (eye.z - z) * uz) / Math.max(1, far);
      const [y, half] = c.kind === "bus" ? [0.76, 0.92] : [0.72, w * 0.37];
      for (const o of [-half, half]) {
        front.setXYZW(n, x + ux * (l / 2 - 0.1) - uz * o, y, z + uz * (l / 2 - 0.1) + ux * o, Math.max(0, look) ** 0.6);
        back.setXYZW(n++, x - ux * (l / 2 - 0.05) - uz * o * 1.1, y + 0.16, z - uz * (l / 2 - 0.05) + ux * o * 1.1, Math.max(0, -look) ** 0.6);
      }
    }
    lamps.geometry.instanceCount = tails.geometry.instanceCount = n;
    lamps.visible = tails.visible = night && n > 0;
    front.needsUpdate = back.needsUpdate = true;
    for (const k in fleets) {
      const { mesh, paint } = fleets[k];
      mesh.visible = mesh.count > 0;
      mesh.instanceMatrix.needsUpdate = paint.needsUpdate = true;
    }
    for (const m of [dark, shade, beam]) {
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
    }
  }
  function setTime(kind) {
    night = kind === "dusk";
    lights.value = night ? 1 : 0;
    step(0);
  }
  return { group, setTime, step, count: { parked: parked.length, driving: driving.length } };
}
