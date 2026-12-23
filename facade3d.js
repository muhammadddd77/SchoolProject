// The gymnasium from outside, with its forecourt.
//
// Shape: models/school.mjs (Sculta) and models/build/school.py (Blender) make models/school-web.glb.
// Light: models/school-day.webp and models/school-dusk.webp. By day the sheet holds the sky and the
// light bounced off the ground, while the sun and its shadows are drawn live. At dusk the sheet holds
// everything: the sky, the floor lights at the pilasters, the porch, the lit rooms.
//
// Every window is one flat pane. Its frame, curtains and the room behind it are worked out per pixel.

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import { dice, sheet, tex, bricks, plain, lawn, ribs, mottle } from "./tex3d.js";

const DRACO = new URL("vendor/three/draco/", document.baseURI).href;
const here = path => new URL(path, document.baseURI).href;

// scale: brightest value of the sheet, printed by "build.sh post school"; gain: the sheet against the live sun
/** Fetches the light of one time of day early, while the town is still being built. */
const early = {};
export function fetchLight(kind) {
  early[kind] ??= fetch(here(SHEET[kind].url)).then(r => (r.ok ? r.blob() : Promise.reject(new Error(`${r.status} ${r.url}`))));
  early[kind].catch(() => delete early[kind]);
  return early[kind];
}
const SHEET = {
  day: { url: "models/school-day.webp", scale: 1.5505, gain: 0.45 },
  dusk: { url: "models/school-dusk.webp", scale: 1.4675, gain: 1.1 }
};

/** A model of ours, packed with Draco. */
export function loadModel(file) {
  const draco = new DRACOLoader().setDecoderPath(DRACO).preload();
  return new GLTFLoader()
    .setDRACOLoader(draco)
    .loadAsync(here(file))
    .finally(() => draco.dispose());
}
/** Starts the download early; the rest of the city is built meanwhile. */
export const loadFacade = () => loadModel("models/school-web.glb");

// takes the place of three's lights_fragment_maps: soft light comes from the sheet, not from the sky picture
const BAKED = THREE.ShaderChunk.lights_fragment_maps.replace(/iblIrradiance \+= getIBLIrradiance\([^;]*;/, "") + `
#ifdef USE_LIGHTMAP
  radiance *= smoothstep( 0.0, uOpen, dot( lightMapTexel.rgb, vec3( 0.333 ) ) );
#endif
`;

// Large soft patches over a repeating pattern, so that a wide yard or wall does not look tiled.
const PATCHES = `#include <map_fragment>
#ifdef USE_MAP
  {
    vec2 q = vMapUv * uPatch.x;
    float k = texture2D( uMottle, q ).r * 0.6 + texture2D( uMottle, q * 3.7 + 0.31 ).r * 0.4;
    diffuseColor.rgb *= 1.0 + ( k - 0.5 ) * uPatch.y;
  }
#endif
`;

const WINDOW_VERTEX = `
attribute vec2 uv2;
attribute vec2 uv3;
varying vec2 vPane;
varying vec2 vSize;
varying vec2 vRoom;
varying vec3 vRay;
varying vec3 vAt;
varying vec3 vOut;
`;

const WINDOW_FRAGMENT = `
uniform float uNight;
uniform float uLamps;
uniform samplerCube uStreet;
uniform vec3 uStreetAt;
uniform float uStreetOn;
uniform float uOpen;
varying vec2 vPane;
varying vec2 vSize;
varying vec2 vRoom;
varying vec3 vRay;
varying vec3 vAt;
varying vec3 vOut;

float hash1( float n ) { return fract( sin( n * 78.233 ) * 43758.5453 ); }
float box2( vec2 p, vec2 c, vec2 h, float soft ) {
  vec2 d = smoothstep( h + soft, h - soft, abs( p - c ) );
  return d.x * d.y;
}
// distance inside the glass of a pane with a frame and a middle bar; negative on the frame
float glassAt( vec2 p, vec2 s ) {
  vec2 e = s * 0.5 - 0.055 - abs( p );
  return min( min( e.x, e.y ), abs( p.x ) - 0.045 );
}
struct Win { vec3 paint; vec3 glow; float glass; float rough; vec2 bend; };

vec3 classroom( vec2 g, vec3 d, vec2 s, float r, float lit, out float deep ) {
  float wide = 2.2 + 2.4 * hash1( r * 7.1 );
  float side = ( hash1( r * 3.7 ) - 0.5 ) * wide;
  float low = - s.y * 0.5 - 0.85;
  vec3 lo = vec3( side - wide, low, - 6.2 );
  vec3 hi = vec3( side + wide, low + 3.05, 0.0 );
  vec3 o = vec3( g, 0.0 );
  vec3 t3 = max( ( lo - o ) / d, ( hi - o ) / d );
  float t = min( min( t3.x, t3.y ), t3.z );
  vec3 h = o + d * t;
  deep = - h.z;
  float tone = hash1( r * 11.3 );
  vec3 wall = tone < 0.4 ? vec3( 0.78, 0.72, 0.60 ) : tone < 0.7 ? vec3( 0.68, 0.74, 0.70 ) : vec3( 0.80, 0.77, 0.72 );
  vec3 c;
  vec3 lamp = vec3( 0.0 );
  if ( t == t3.z ) {
    c = wall;
    // blackboard, a shelf or pictures on the far wall
    if ( hash1( r * 5.3 ) < 0.55 ) c = mix( c, vec3( 0.07, 0.17, 0.12 ), box2( h.xy, vec2( side, low + 1.55 ), vec2( 1.5, 0.6 ), 0.015 ) );
    else c = mix( c, vec3( 0.33, 0.22, 0.13 ), box2( h.xy, vec2( side + 0.7, low + 1.0 ), vec2( 0.9, 1.0 ), 0.015 ) );
    c *= 0.86;
  } else if ( t == t3.x ) {
    c = wall * 0.92;
    c = mix( c, vec3( 0.52, 0.42, 0.33 ), box2( h.zy, vec2( - 3.1, low + 1.6 ), vec2( 0.5, 0.36 ), 0.015 ) );
  } else if ( d.y > 0.0 ) {
    c = vec3( 0.84, 0.83, 0.80 );
    vec2 q = vec2( abs( fract( ( h.x - side ) / 1.9 ) - 0.5 ) * 1.9, abs( fract( h.z / 2.0 ) - 0.5 ) * 2.0 );
    lamp = vec3( 7.0 ) * box2( q, vec2( 0.0 ), vec2( 0.1, 0.62 ), 0.02 );
  } else c = vec3( 0.36, 0.26, 0.17 );
  // desks: everything low and away from the walls is darker
  float desk = smoothstep( low + 0.82, low + 0.74, h.y ) * step( 0.9, deep );
  c *= 1.0 - 0.45 * desk;
  float k = smoothstep( 0.0, 0.5, min( min( h.x - lo.x, hi.x - h.x ), min( h.y - lo.y, hi.y - h.y ) ) + 0.12 );
  vec3 tint = hash1( r * 17.9 ) < 0.24 ? vec3( 0.86, 0.94, 1.0 ) : vec3( 1.0, 0.80, 0.55 );
  vec3 evening = ( c * ( 0.62 + 0.38 * k ) * 0.62 + lamp ) * tint * lit;
  vec3 dayLight = c * 0.34 * exp( - deep * 0.42 ) * ( 0.5 + 0.5 * k );
  return mix( dayLight, evening + c * 0.006, uNight );
}

// the hall behind the great window and the doors
vec3 hall( vec2 g, vec3 d, vec2 s ) {
  float low = s.y > 5.0 ? - s.y * 0.5 - 1.4 : - s.y * 0.5;
  float up = s.y > 5.0 ? 11.2 : 4.4;
  vec3 at = vAt; // metres from the axis of the building
  vec3 o = vec3( 4.725 - at.z, g.y, 0.0 );
  vec3 lo = vec3( - 7.6, low, - 15.0 );
  vec3 hi = vec3( 7.6, low + up, 0.0 );
  vec3 t3 = max( ( lo - o ) / d, ( hi - o ) / d );
  float t = min( min( t3.x, t3.y ), t3.z );
  vec3 h = o + d * t;
  vec3 c = vec3( 0.86, 0.80, 0.70 );
  float shine = 0.0;
  if ( t == t3.z ) {
    c = mix( c, vec3( 0.30, 0.15, 0.07 ), step( abs( h.x ), 2.7 ) );
    shine = 0.7 * exp( - abs( abs( h.x ) - 2.7 ) * 5.0 );
  } else if ( t == t3.y && d.y > 0.0 ) {
    vec2 q = abs( fract( h.xz / 2.6 ) - 0.5 );
    c *= 0.75 + 0.35 * smoothstep( 0.40, 0.46, max( q.x, q.y ) );
    shine = 1.6 * smoothstep( 0.35, 0.0, abs( abs( h.x ) - 4.4 ) );
  } else if ( t == t3.y ) c = vec3( 0.62, 0.57, 0.50 );
  // columns
  for ( int i = 0; i < 3; i ++ ) {
    float z = - 3.4 - 4.1 * float( i );
    float a = ( z - o.z ) / d.z;
    vec3 q = o + d * a;
    if ( a < t && abs( abs( q.x ) - 4.9 ) < 0.42 ) { c = vec3( 0.90, 0.86, 0.80 ) * ( 0.65 + 0.5 * ( 0.42 - abs( abs( q.x ) - 4.9 ) ) ); shine = 0.0; t = a; }
  }
  // rings of the chandelier
  for ( int i = 0; i < 3; i ++ ) {
    float z = - 6.6;
    vec3 q = o + d * ( z / d.z );
    vec2 e = ( q.xy - vec2( 0.0, low + up - 2.6 - 0.62 * float( i ) ) ) / vec2( 2.1 - 0.5 * float( i ), 0.24 - 0.03 * float( i ) );
    shine += 5.0 * smoothstep( 0.24, 0.0, abs( length( e ) - 1.0 ) ) * step( z / d.z, t );
  }
  return mix( c * 0.13 * exp( h.z * 0.07 ), ( c * 0.78 + shine ) * vec3( 1.0, 0.80, 0.54 ), uNight );
}

Win window() {
  Win w;
  vec3 n = normalize( vOut );
  vec3 side = cross( vec3( 0.0, 1.0, 0.0 ), n );
  vec3 ray = normalize( vRay );
  vec3 d = vec3( dot( ray, side ), ray.y, dot( ray, n ) );
  d.z = min( d.z, - 0.02 );
  vec2 p = ( vPane - 0.5 ) * vSize;
  float r = vRoom.x;
  float aa = max( fwidth( p.x ), fwidth( p.y ) ) * 0.8 + 0.0004;
  w.bend = vec2( hash1( r * 23.0 ) - 0.5, hash1( r * 29.0 ) - 0.5 ) * 0.02 + vec2( sin( p.y * 2.3 + r * 40.0 ), sin( p.x * 3.1 + r * 90.0 ) ) * 0.0035;
#ifdef HALL
  w.glass = 1.0;
  w.rough = 0.03;
  w.paint = vec3( 0.0 );
  w.glow = hall( p, d, vSize ) * 0.8;
#else
  float front = smoothstep( - aa, aa, glassAt( p, vSize ) );
  vec2 g = p + d.xy * ( 0.05 / - d.z );
  float in2 = glassAt( g, vSize );
  float behind = smoothstep( - aa, aa, in2 );
  w.glass = front * behind;
  w.rough = mix( 0.42, 0.035, w.glass );
  vec3 white = vec3( 0.86, 0.86, 0.84 );
  w.paint = mix( white, white * 0.62, front );
  // rubber seal around the glass
  float seal = smoothstep( 0.012 + aa, 0.012 - aa, in2 );
  float deep;
  vec3 inside = classroom( g, d, vSize, r, vRoom.y, deep );
  // curtains hang 14 cm behind the glass
  vec2 c = g + d.xy * ( 0.14 / - d.z );
  float kind = hash1( r * 13.7 );
  float near = clamp( 0.012 / aa, 0.0, 1.0 ); // far away the thin stripes melt into one tone
  float x = c.x / vSize.x;
  float fold = sin( c.x * 46.0 + 5.0 * sin( c.x * 7.0 + r * 60.0 ) + sin( c.y * 1.3 ) * 0.7 );
  float cover = 0.0;
  vec3 cloth = vec3( 0.90, 0.88, 0.83 );
  float through = 0.20; // how much light the cloth lets out in the evening
  if ( kind < 0.70 ) { // "zebra" blinds: stripes of thick and thin cloth, as in every classroom
    float down = hash1( r * 47.0 );
    float edge = vSize.y * ( down < 0.62 ? - 0.6 : 0.5 - 0.3 - 0.45 * hash1( r * 53.0 ) );
    float stripe = abs( fract( ( c.y + 0.03 * r ) / 0.155 ) - 0.5 ) * 2.0;
    float thick = mix( 0.5, smoothstep( 0.42, 0.58, stripe ), near );
    cover = smoothstep( edge - 0.01, edge + 0.01, c.y ) * mix( 0.62, 0.96, thick );
    cloth = mix( vec3( 0.74, 0.70, 0.62 ), vec3( 0.88, 0.84, 0.75 ), thick );
    through = mix( 0.52, 0.24, thick );
  } else if ( kind < 0.82 ) { cover = 0.66 + 0.2 * fold; through = 0.46; } // a sheer curtain
  float sash = smoothstep( 0.0, 0.3, vSize.y - 0.7 ); // the small windows of the cellar are frosted
  cover = mix( 0.94, cover, sash );
  cloth = mix( vec3( 0.42, 0.44, 0.46 ), cloth, sash );
  float in3 = 1.0 - seal;
  w.paint = mix( w.paint, cloth * cover * 0.5 * in3 + 0.012, w.glass );
  vec3 back = cloth * through * vec3( 1.0, 0.84, 0.61 ) * vRoom.y * uNight;
  w.glow = w.glass * in3 * mix( inside, back, cover );
#endif
  w.glow *= mix( 1.0, uLamps, uNight );
  return w;
}

vec3 street( vec3 n ) {
  vec3 r = reflect( normalize( vRay ), n );
  // the picture was taken from one point: aim at the place where the reflected ray meets the far side of the street
  vec3 lo = vec3( - 60.0, - 1.0, - 140.0 );
  vec3 hi = vec3( 78.0, 170.0, 150.0 );
  vec3 t = max( ( lo - vAt ) / r, ( hi - vAt ) / r );
  vec3 to = vAt + r * min( min( t.x, t.y ), t.z ) - uStreetAt;
  return textureLod( uStreet, to, 0.0 ).rgb;
}
`;

// Pictures of the finishes, all drawn here.
function finishes() {
  const { rand } = dice(2021);
  const soft = mottle(256, 4, 5, rand);
  const facing = bricks({ // clinker tiles 25 x 7 cm in running bond; the sheet is 2 x 2 m
    cols: 8, rows: 26, joint: 4.6, base: "#bfa598", bump: 2, rough: [0.36, 0.62], grain: 12, rand, tone: { field: soft, amount: 0.16 },
    colour: (a, b, c) => `hsl(${8 + a * 9} ${20 + b * 9}% ${39 + c * c * 13}%)`
  });
  const paving = bricks({ // rose-red squares half a metre wide; the sheet is 4 x 4 m
    cols: 8, rows: 8, shift: 0, joint: 5.4, base: "#5d3a33", bump: 1.7, rough: [0.62, 0.86], grain: 20, rand, tone: { field: soft, amount: 0.3 }, lip: 2,
    colour: (a, b, c) => `hsl(${9 + a * 9} ${23 + b * 8}% ${51 + c * 10}%)`
  });
  const slabs = bricks({
    cols: 4, rows: 8, joint: 3.5, base: "#8d877e", bump: 1.2, rough: [0.7, 0.9], grain: 14, rand, tone: { field: soft, amount: 0.2 },
    colour: (a, b, c) => `hsl(${32 + a * 10} ${6 + b * 5}% ${64 + c * 8}%)`
  });
  return {
    soft: (() => {
      const t = new THREE.DataTexture(Uint8Array.from(mottle(256, 5, 4, rand), v => v * 255), 256, 256, THREE.RedFormat);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.needsUpdate = true;
      return t;
    })(),
    facing, paving, slabs,
    white: plain({ base: "#f2eee6", tone: 0.07, grain: 5, rand }),
    clay: plain({ base: "#8a4a40", tone: 0.14, grain: 7, rand }),
    dark: plain({ base: "#3b3433", tone: 0.3, grain: 18, specks: 5000, rand }),
    steps: plain({ base: "#a09790", tone: 0.14, grain: 20, specks: 9000, rand }),
    concrete: plain({ base: "#c4beb3", tone: 0.18, grain: 10, specks: 1500, rand }),
    asphalt: plain({ base: "#4c4d50", tone: 0.3, grain: 26, specks: 6000, rand }),
    terra: plain({ base: "#9a5644", tone: 0.2, grain: 9, rand }),
    grass: lawn({ rand }),
    turf: lawn({ rand, dark: -4 }),
    roof: ribs({ count: 8, base: "#6b8076", rand }),
    pebbles: tex(sheet(256, 256, g => {
      g.fillStyle = "#4e4a45";
      g.fillRect(0, 0, 256, 256);
      for (let i = 0; i < 900; i++) {
        const v = 52 + rand() * 38;
        g.fillStyle = `hsl(${28 + rand() * 20} ${5 + rand() * 8}% ${v}%)`;
        const [x, y, r] = [rand() * 256, rand() * 256, 4 + rand() * 6];
        [-256, 0, 256].forEach(o => [-256, 0, 256].forEach(q => { g.beginPath(); g.ellipse(x + o, y + q, r, r * 0.72, i, 0, 7); g.fill(); }));
      }
    })),
    teeth: tex(sheet(64, 64, g => {
      g.fillStyle = "#f2eee6";
      g.fillRect(0, 0, 64, 64);
      const f = g.createLinearGradient(0, 0, 0, 64);
      f.addColorStop(0, "#8d857c");
      f.addColorStop(1, "#b4aca2");
      g.fillStyle = f;
      g.fillRect(38, 0, 26, 64);
    }))
  };
}

/** Turns the downloaded model into the school. */
export function buildFacade(gltf, { renderer, small, changed }) {
  const maps = finishes();
  const group = gltf.scene;
  const lit = []; // [material, gain]
  const glow = [];
  const night = { value: 0 };
  const lamps = { value: 1.5 };
  const open = { value: 0.3 };
  const street = { value: null };
  const streetOn = { value: 0 };
  const streetAt = { value: new THREE.Vector3(21, 7.5, 4.7) };
  const uniforms = { uNight: night, uLamps: lamps, uOpen: open, uStreet: street, uStreetOn: streetOn, uStreetAt: streetAt };

  const LOOK = {
    // size: metres on one picture; patch: [how often the soft patches repeat, how strong]
    tile: () => ({ ...maps.facing, roughness: 1, normalScale: new THREE.Vector2(0.7, 0.7), size: 2, patch: [0.23, 0.12] }),
    stone: () => ({ map: maps.white, roughness: 0.58, size: 3, patch: [0.31, 0.05] }),
    clay: () => ({ map: maps.clay, roughness: 0.6, size: 3, patch: [0.3, 0.1] }),
    granite: () => ({ map: maps.dark, roughness: 0.26, size: 1.6, patch: [0.2, 0.1] }),
    step: () => ({ map: maps.steps, roughness: 0.5, size: 1.6, patch: [0.2, 0.14] }),
    frame: () => ({ color: "#f3f2ee", roughness: 0.34, size: 1 }),
    pipe: () => ({ color: "#5b2a28", roughness: 0.4, metalness: 0.2, size: 1 }),
    dentil: () => ({ map: maps.teeth, roughness: 0.6, size: 0 }),
    pave: () => ({ ...maps.paving, roughness: 1, normalScale: new THREE.Vector2(0.8, 0.8), size: 4, patch: [0.21, 0.42] }),
    campus: () => ({ ...maps.slabs, roughness: 1, size: 4, patch: [0.2, 0.26] }),
    concrete: () => ({ map: maps.concrete, roughness: 0.86, size: 2.4, patch: [0.2, 0.2] }),
    asphalt: () => ({ map: maps.asphalt, roughness: 0.93, size: 4, patch: [0.23, 0.3] }),
    terra: () => ({ map: maps.terra, roughness: 0.78, size: 3, patch: [0.27, 0.16] }),
    pebble: () => ({ map: maps.pebbles, roughness: 0.8, size: 0.9 }),
    lawn: () => ({ map: maps.grass, color: "#cfd3bd", roughness: 1, size: 3.2, patch: [0.19, 0.5] }),
    turf: () => ({ map: maps.turf, color: "#a8dcae", roughness: 0.95, size: 3.2, patch: [0.19, 0.16] }),
    roof: () => ({ ...maps.roof, roughness: 0.52, metalness: 0.15, normalScale: new THREE.Vector2(0.55, 0.55), size: 2.2, patch: [0.11, 0.18] }),
    rail: () => ({ color: "#2c5548", metalness: 0.3, roughness: 0.42 }),
    gold: () => ({ color: "#e0ad55", metalness: 1, roughness: 0.3, envMapIntensity: 1.35 }),
    bronze: () => ({ color: "#33261d", metalness: 0.7, roughness: 0.38 }),
    lamp: () => ({ color: "#fff3df", emissive: "#ffd9a0", emissiveIntensity: 0, roughness: 0.4 })
  };

  // texture coordinates in metres: along the wall and up, or flat on the ground
  function metres(g, size, seams) {
    const p = g.attributes.position;
    const n = g.attributes.normal;
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const [a, b, c] = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
      if (seams) [uv[i * 2], uv[i * 2 + 1]] = a > c ? [z, x] : [x, z];
      else [uv[i * 2], uv[i * 2 + 1]] = b > 0.7 ? [x, z] : a > c ? [z, y] : [x, y];
      uv[i * 2] /= size;
      uv[i * 2 + 1] /= size;
    }
    g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  }

  const mottled = { value: maps.soft };
  function bake(m, patch = [0, 0]) {
    lit.push(m);
    const p = { value: new THREE.Vector2(...patch) };
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, { uOpen: open, uMottle: mottled, uPatch: p });
      s.fragmentShader = "uniform float uOpen;\nuniform sampler2D uMottle;\nuniform vec2 uPatch;\n" +
        s.fragmentShader.replace("#include <lights_fragment_maps>", BAKED).replace("#include <map_fragment>", PATCHES);
    };
    m.customProgramCacheKey = () => "facade";
    return m;
  }

  function glazing(hall) {
    const m = new THREE.MeshPhysicalMaterial({ color: "#ffffff", roughness: 0.04, ior: hall ? 2.1 : 1.72, emissive: "#000000" });
    if (hall) m.defines = { ...m.defines, HALL: "" };
    lit.push(m);
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, uniforms);
      s.vertexShader = WINDOW_VERTEX + s.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vPane = vec2( uv.x, 1.0 - uv.y );
        vSize = vec2( uv2.x, 1.0 - uv2.y );
        vRoom = vec2( uv3.x, 1.0 - uv3.y );
        vAt = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
        vRay = vAt - cameraPosition;
        vOut = mat3( modelMatrix ) * objectNormal;`
      );
      s.fragmentShader = s.fragmentShader
        .replace("void main() {", WINDOW_FRAGMENT + "\nvoid main() {\n  Win win = window();")
        .replace("#include <map_fragment>", "diffuseColor.rgb = win.paint;")
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = win.rough;")
        .replace("#include <normal_fragment_maps>", "vec3 wave = normalize( vOut ) + vec3( win.bend.x * vOut.z, win.bend.y, - win.bend.x * vOut.x );\n  normal = normalize( mix( normal, ( viewMatrix * vec4( wave, 0.0 ) ).xyz, win.glass ) );")
        .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += win.glow;")
        .replace("#include <lights_fragment_maps>", BAKED + `
  if ( uStreetOn > 0.0 ) radiance = mix( radiance, street( normalize( wave ) ), win.glass * uStreetOn );
  #ifdef HALL
    if ( vSize.y > 5.0 ) radiance *= mix( vec3( 0.75, 1.35, 1.75 ), vec3( 0.7, 0.8, 1.0 ), uNight );
  #endif`);
    };
    m.customProgramCacheKey = () => (hall ? "facade-hall" : "facade-window");
    return m;
  }

  const glass = [];
  group.traverse(o => {
    if (!o.isMesh) return;
    const kind = o.material.name;
    const g = o.geometry;
    const ground = o.name.startsWith("g__");
    o.receiveShadow = true;
    if (kind === "window" || kind === "pane") {
      o.material = glazing(kind === "pane");
      glass.push(o);
      return;
    }
    const { size, patch, ...look } = (LOOK[kind] ?? LOOK.stone)();
    const m = (o.material = new THREE.MeshStandardMaterial(look));
    m.name = `school ${kind}`;
    o.castShadow = kind !== "lamp" && !(ground && kind !== "bronze");
    if (kind === "lamp") glow.push([m, 7]);
    if (kind === "gold") {
      m.emissive.set("#d18a2a"); // the floodlights at the foot of the wall
      glow.push([m, 0.42]);
    }
    if (!g.attributes.uv || kind === "gold") return; // metal takes its light from the sky picture
    if (size) {
      g.setAttribute("uv1", g.attributes.uv);
      metres(g, size, kind === "roof");
    }
    bake(m, patch);
  });

  // --- the two sheets of light -------------------------------------------------
  const sheets = {};
  const loader = new THREE.TextureLoader();
  function sheet(kind) {
    sheets[kind] ??= fetchLight(kind).then(async blob => {
      const url = URL.createObjectURL(blob);
      const t = await loader.loadAsync(url).finally(() => URL.revokeObjectURL(url));
      t.flipY = false;
      t.colorSpace = THREE.SRGBColorSpace;
      t.channel = 1;
      t.anisotropy = 4;
      return t;
    });
    return sheets[kind];
  }
  let now = null;
  async function setTime(kind) {
    now = kind;
    const t = await sheet(kind);
    if (now !== kind) return;
    const { scale, gain } = SHEET[kind];
    lit.forEach(m => {
      m.lightMap = t;
      // nothing but the sky lights the roof in the evening: raised, or it is a black hole seen from above
      m.lightMapIntensity = scale * gain * Math.PI * (kind === "dusk" && m.name === "school roof" ? 2.6 : 1);
    });
    night.value = kind === "dusk" ? 1 : 0;
    open.value = kind === "dusk" ? 0.12 : 0.3;
    glow.forEach(([m, v]) => (m.emissiveIntensity = kind === "dusk" ? v : 0));
    group.visible = true;
    changed?.();
  }
  group.visible = false; // until its light is there

  // --- what the windows reflect: the real street in front of the school -----------
  let cube = null;
  let eye = null;
  function mirror() {
    if (cube) return;
    cube = new THREE.WebGLCubeRenderTarget(small ? 384 : 768, { type: THREE.HalfFloatType });
    eye = new THREE.CubeCamera(1, 3000, cube);
    eye.position.copy(streetAt.value);
  }
  /** Orders the programs the reflection needs. Drawing it before they are ready would stop the page for seconds. */
  function rehearse(scene) {
    mirror();
    renderer.setRenderTarget(cube);
    renderer.compile(scene, eye.children[0]);
    renderer.setRenderTarget(null);
  }
  function reflect(scene, hide = []) {
    mirror();
    const seen = hide.map(o => o.visible);
    hide.forEach(o => (o.visible = false));
    glass.forEach(o => (o.visible = false));
    const fresh = renderer.shadowMap.needsUpdate;
    eye.update(renderer, scene);
    renderer.shadowMap.needsUpdate = fresh;
    glass.forEach(o => (o.visible = true));
    hide.forEach((o, i) => (o.visible = seen[i]));
    street.value = cube.texture;
    if (streetOn.value) return;
    const start = performance.now(); // the first time the street comes up in the glass softly
    const rise = () => {
      streetOn.value = Math.min(1, (performance.now() - start) / 900);
      if (streetOn.value < 1) requestAnimationFrame(rise);
    };
    rise();
    streetOn.value ||= 0.001;
  }

  return { group, setTime, rehearse, reflect, ready: kind => sheet(kind) };
}
