// The walls of the district. One material draws every house: the shader knows the size of the wall,
// the storey and the bay in metres, so windows, loggias, curtains and shop fronts are sharp at any
// distance, and no two windows are alike. Balconies near the school are real boxes in front of it.

import * as THREE from "three";
import { underLamps } from "./lights3d.js";
import { dice, mottle } from "./tex3d.js";

export const STYLE = { panel: 0, modern: 1, low: 2, public: 3, office: 4, balcony: 5, plain: 6, cooler: 7 };

const VERTEX = `
attribute vec4 aSize;
attribute vec4 aLook;
attribute vec3 aPaint;
attribute vec3 aTrim;
varying vec2 vWall;
flat varying vec4 vSize;
flat varying vec4 vLook;
flat varying vec3 vPaint;
flat varying vec3 vTrim;
flat varying vec3 vFace;
`;

const FRAGMENT = `
uniform sampler2D uGrain;
uniform float uNight;
uniform vec3 uSunAt;
varying vec2 vWall;
flat varying vec4 vSize;   // length of the wall, height, storey, ground floor
flat varying vec4 vLook;   // style, bay, seed, pattern of the loggias (period * 10 + first)
flat varying vec3 vPaint;
flat varying vec3 vTrim;
flat varying vec3 vFace;

struct Look { vec3 c; float rough; float glass; vec3 glow; float sun; float ao; };

float h1( float n ) { return fract( sin( n * 12.9898 + 4.1 ) * 43758.5453 ); }
float h2( vec2 p ) { return fract( sin( dot( p, vec2( 12.9898, 78.233 ) ) ) * 43758.5453 ); }
// how much of the pixel lies inside a rectangle of half size h
float inside( vec2 p, vec2 h, vec2 aa ) {
  vec2 d = clamp( ( h - abs( p ) ) / aa + 0.5, 0.0, 1.0 );
  return d.x * d.y;
}
float bar( float x, float h, float aa ) { return clamp( ( h - abs( x ) ) / aa + 0.5, 0.0, 1.0 ); }
Look blend( Look a, Look b, float k ) {
  return Look( mix( a.c, b.c, k ), mix( a.rough, b.rough, k ), mix( a.glass, b.glass, k ), mix( a.glow, b.glow, k ), mix( a.sun, b.sun, k ), mix( a.ao, b.ao, k ) );
}
// looking through an opening into a box: xy where the eye lands, z how deep, w: 0 back, 1 side, 2 floor, 3 ceiling
vec4 into( vec2 q, vec2 h, float deep, vec2 slide ) {
  float tx = slide.x > 0.0 ? ( q.x + h.x ) / slide.x : slide.x < 0.0 ? ( q.x - h.x ) / slide.x : 1e4;
  float ty = slide.y > 0.0 ? ( q.y + h.y ) / slide.y : slide.y < 0.0 ? ( q.y - h.y ) / slide.y : 1e4;
  float t = min( deep, min( tx, ty ) );
  float w = t >= deep ? 0.0 : tx < ty ? 1.0 : slide.y > 0.0 ? 2.0 : 3.0;
  return vec4( q - slide * t, t, w );
}

vec2 slide;    // sideways shift of what lies one metre behind the wall
vec2 sunSlide; // the same for the light of the sun
vec2 aa;

// a window: frame, leaves, glass, curtains and, in some flats, a light
void pane( vec2 q, vec2 h, float leaves, vec2 id, float share, vec3 frame, inout Look o ) {
  float a = h2( id );
  float b = h2( id + 3.17 );
  float c = h2( id + 7.31 );
  float w = 2.0 * h.x / leaves;
  float g = inside( vec2( mod( q.x + h.x, w ) - 0.5 * w, q.y ), vec2( 0.5 * w - 0.05, h.y - 0.07 ), aa );
  vec2 r = q - slide * 0.13;
  vec3 cloth = b < 0.55 ? vec3( 0.80, 0.77, 0.70 ) : c < 0.35 ? vec3( 0.66, 0.50, 0.40 ) : c < 0.7 ? vec3( 0.60, 0.64, 0.66 ) : vec3( 0.72, 0.62, 0.45 );
  float fold = 0.5 + 0.5 * sin( r.x * 38.0 + a * 40.0 );
  float open = a < 0.34 ? 3.0 : a < 0.76 ? h.x * ( 0.2 + 0.55 * b ) : - 1.0;
  float cover = smoothstep( open - 0.03, open + 0.03, abs( r.x ) ) * 0.9;
  vec3 day = mix( vec3( 0.020, 0.024, 0.028 ), cloth * ( 0.2 + 0.12 * fold ), cover );
  float on = step( 1.0 - share, h2( id + 1.73 ) ) * uNight;
  float k = h2( id + 9.41 );
  vec3 lamp = k < 0.5 ? vec3( 1.0, 0.60, 0.27 ) : k < 0.8 ? vec3( 1.0, 0.77, 0.50 ) : vec3( 0.80, 0.92, 1.0 );
  float power = 0.5 + 1.5 * b * b;
  vec3 room = lamp * power * mix( 0.3 + 0.5 * smoothstep( - h.y, h.y, q.y ), ( 0.42 + 0.16 * fold ), cover ) * mix( vec3( 1.0 ), cloth * 1.2, cover );
  o.c = mix( frame, day * ( 1.0 - 0.7 * uNight ), g );
  o.rough = mix( 0.42, 0.09, g );
  o.glass = g;
  o.glow = room * on * g;
}
// a window set back in the wall
void hole( vec2 q, vec2 h, float leaves, vec2 id, float share, vec3 frame, inout Look o ) {
  float k = inside( q, h, aa );
  if ( k <= 0.0 ) return;
  float deep = 0.18 * clamp( 1.6 - max( aa.x, aa.y ) * 14.0, 0.0, 1.0 );
  vec4 hit = into( q, h, deep, slide );
  Look w = o;
  if ( hit.w < 0.5 ) pane( hit.xy, h, leaves, id, share, frame, w );
  else {
    w.c = o.c * ( hit.w > 2.5 ? 0.6 : hit.w > 1.5 ? 1.05 : 0.82 );
    w.ao = 0.8;
  }
  w.sun = inside( hit.xy + sunSlide * hit.z, h, vec2( 0.03 ) + aa );
  o = blend( o, w, k );
}
// a loggia: parapet, and behind it either glass or an open recess with a door
void loggia( vec2 p, float hw, float top, vec2 id, float glazed, float deep, inout Look o ) {
  float foot = 0.06;
  float rail = 1.04;
  vec2 h = vec2( hw, ( top - foot ) * 0.5 );
  vec2 q = vec2( p.x, p.y - foot - h.y );
  float k = inside( q, h, aa );
  if ( k <= 0.0 ) return;
  Look w = o;
  vec3 white = vec3( 0.80, 0.80, 0.78 );
  if ( glazed > 0.5 ) {
    vec2 g = vec2( hw, ( top - foot - rail ) * 0.5 );
    pane( vec2( p.x, p.y - foot - rail - g.y ), g, max( 2.0, floor( hw * 2.0 / 0.72 + 0.5 ) ), id, 0.05, white, w );
  } else {
    vec4 hit = into( q, h, deep, slide );
    vec3 inner = mix( vPaint, vec3( 0.75, 0.72, 0.66 ), 0.5 );
    if ( hit.w < 0.5 ) {
      w.c = inner * 0.86;
      vec2 m = vec2( hit.x + hw * 0.16, hit.y + h.y - 1.25 );
      float d = inside( m, vec2( hw * 0.62, 1.02 ), aa );
      if ( d > 0.0 ) {
        Look v = w;
        pane( m, vec2( hw * 0.62, 1.02 ), 3.0, id, 0.16, white, v );
        w = blend( w, v, d );
      }
    } else w.c = hit.w > 2.5 ? vec3( 0.7 ) : hit.w > 1.5 ? vec3( 0.36, 0.33, 0.30 ) : inner * 0.9;
    vec2 e = hit.xy + sunSlide * hit.z;
    w.sun = inside( e, h, vec2( 0.06 ) + aa ) * step( - h.y + rail - 0.05, e.y ) * ( hit.w < 0.5 ? 1.0 : 0.5 );
    w.ao = mix( 0.86, 0.4, clamp( hit.z / deep, 0.0, 1.0 ) ) * ( hit.w > 2.5 ? 0.8 : 1.0 );
  }
  float front = inside( vec2( p.x, p.y - foot - rail * 0.5 ), vec2( hw, rail * 0.5 ), aa );
  if ( front > 0.0 ) {
    Look v = o;
    v.c = vTrim * ( 1.0 - 0.10 * bar( mod( p.x + hw, hw * 0.5 ) - hw * 0.25, 0.02, aa.x ) );
    v.c *= 0.9 + 0.1 * smoothstep( 0.0, 0.5, p.y );
    v.rough = 0.62;
    v.glass = 0.0;
    v.glow = vec3( 0.0 );
    v.sun = 1.0;
    v.ao = 1.0;
    w = blend( w, v, front );
  }
  o = blend( o, w, k );
}
// shops on the ground floor: glass between posts and a coloured board above
void shop( vec2 p, float bw, float floorHeight, vec2 id, inout Look o ) {
  float kind = h2( vec2( floor( id.x / 3.0 ), id.y + 2.0 ) );
  vec3 board = kind < 0.22 ? vec3( 0.05, 0.16, 0.10 ) : kind < 0.42 ? vec3( 0.34, 0.05, 0.05 ) : kind < 0.62 ? vec3( 0.05, 0.09, 0.22 ) : kind < 0.8 ? vec3( 0.62, 0.60, 0.55 ) : vec3( 0.42, 0.24, 0.05 );
  float top = floorHeight - 1.02;
  float sign_ = inside( vec2( p.x, p.y - top - 0.36 ), vec2( bw * 0.5 + 0.1, 0.33 ), aa );
  Look w = o;
  vec2 h = vec2( bw * 0.5 - 0.16, ( top - 0.18 ) * 0.5 );
  vec2 q = vec2( p.x, p.y - 0.18 - h.y );
  float k = inside( q, h, aa );
  if ( k > 0.0 ) {
    pane( q, h, 3.0, id + 0.5, 0.0, vec3( 0.12, 0.12, 0.13 ), w );
    vec2 in_ = q - slide * 1.6;
    float shelf = step( 0.45, fract( in_.y * 1.7 ) ) * step( 0.2, h2( floor( vec2( in_.x * 3.1, in_.y * 1.7 ) ) + id ) );
    float open = step( 0.42, h2( id + 5.5 ) ) * uNight;
    w.glow = vec3( 1.0, 0.80, 0.56 ) * open * w.glass * ( 0.55 + 0.5 * shelf ) * ( 0.75 + 0.4 * kind );
    o = blend( o, w, k );
  }
  if ( sign_ > 0.0 ) {
    w = o;
    w.c = board;
    w.rough = 0.45;
    w.glass = 0.0;
    w.glow = board * uNight * step( 0.35, h2( id + 8.8 ) ) * 1.6;
    o = blend( o, w, sign_ );
  }
}

Look facade() {
  float L = vSize.x;
  float H = vSize.y;
  float fh = vSize.z;
  float ground = vSize.w;
  int style = int( vLook.x + 0.5 );
  float seed = vLook.z;
  vec2 P = vWall;
  vec3 N = vFace;
  vec3 T = vec3( - N.z, 0.0, N.x );
  vec3 V = normalize( cameraPosition - vTown );
  slide = vec2( dot( V, T ), V.y ) / max( dot( V, N ), 0.12 );
  float ns = dot( uSunAt, N );
  sunSlide = vec2( dot( uSunAt, T ), uSunAt.y ) / max( ns, 0.06 );
  aa = max( fwidth( P ) * 0.8, vec2( 1e-4 ) );
  float px = max( aa.x, aa.y );

  float soft = texture2D( uGrain, P * vec2( 0.041, 0.037 ) + seed * 0.17 ).r - 0.5;
  float fine = texture2D( uGrain, P * 0.31 + seed * 0.31 ).r - 0.5;
  // rain leaves long dark streaks
  float rain = texture2D( uGrain, vec2( P.x * 0.55 + seed * 0.7, P.y * 0.018 ) ).r;
  Look o = Look( vPaint * ( 1.0 + soft * 0.13 + fine * 0.09 ), 0.86, 0.0, vec3( 0.0 ), 1.0, 1.0 );
  if ( style == 6 || ! gl_FrontFacing ) return o;
  vec3 white = vec3( 0.80, 0.80, 0.78 );

  if ( style == 7 ) { // the outer part of an air conditioner
    vec2 q = P - vec2( L * 0.42, H * 0.5 );
    float d = length( q );
    float ring = bar( d - H * 0.36, 0.014, aa.x ) + ( 1.0 - smoothstep( H * 0.36 - aa.x, H * 0.36 + aa.x, d ) ) * ( 0.45 + 0.3 * bar( mod( d, 0.05 ) - 0.025, 0.012, aa.x ) );
    o.c = vPaint * ( 1.0 - 0.75 * clamp( ring, 0.0, 1.0 ) * step( 0.5, L ) );
    o.rough = 0.5;
    return o;
  }

  float n = max( 1.0, floor( L / vLook.y + 0.35 ) );
  float bw = L / n;
  if ( style == 5 ) n = 1.0, bw = L;
  float ix = clamp( floor( P.x / bw ), 0.0, n - 1.0 );
  float x = P.x - ( ix + 0.5 ) * bw;
  float up = P.y - ground;
  float floors = floor( ( H - ground ) / fh + 0.02 );
  float iy = floor( up / fh );
  float y = up - iy * fh;
  vec2 id = vec2( ix + seed * 3.0, iy + seed * 7.0 + N.x * 2.0 + N.z * 5.0 );

  if ( style == 5 ) {
    loggia( vec2( x, P.y ), L * 0.5 - 0.02, H - 0.06, vec2( seed, seed * 1.7 ), vLook.w, 1.0, o );
    return o;
  }

  float period = floor( vLook.w / 10.0 );
  bool recess = period > 0.5 && mod( ix + mod( vLook.w, 10.0 ), period ) < 0.5 && bw > 2.4;
  bool living = mod( ix + floor( seed ), 3.0 ) < 0.5;
  bool open = up > 0.0 && iy < floors;

  if ( style == 0 ) {
    // panels: each has its own tone, the joints between them are filled with mastic
    o.c *= 1.0 + ( h2( vec2( ix, iy + 3.0 ) + seed ) - 0.5 ) * 0.07;
    float jx = bar( abs( x ) - bw * 0.5, 0.022, aa.x );
    float jy = bar( y, 0.022, aa.y ) + bar( y - fh, 0.022, aa.y );
    o.c *= 1.0 - 0.3 * clamp( jx + jy, 0.0, 1.0 ) * step( - 0.05, up );
  } else if ( style == 1 ) {
    // light bands at the floors and darker fields between the windows
    float field = bar( abs( x ) - bw * 0.5, bw * 0.13, aa.x );
    if ( open ) o.c = mix( o.c, vTrim * ( 1.0 + soft * 0.1 ), field );
    float band = bar( y - 0.12, 0.13, aa.y );
    o.c = mix( o.c, vec3( 0.78, 0.76, 0.71 ) * ( 1.0 + soft * 0.1 ), band * step( - 0.3, up ) );
    o.ao *= 1.0 - 0.3 * bar( y - fh + 0.09, 0.09, aa.y );
  } else if ( style == 3 ) {
    float post = bar( abs( x ) - bw * 0.5, 0.26, aa.x );
    if ( open ) o.c = mix( o.c, vTrim, post );
    o.ao *= 1.0 - 0.25 * bar( abs( x ) - bw * 0.5 + 0.31, 0.05, aa.x );
  }

  if ( up <= 0.0 ) {
    if ( ground > 3.0 && vLook.w < 0.0 ) shop( vec2( x, P.y ), bw, ground, vec2( ix, seed ), o );
    else o.c = mix( o.c, vec3( 0.30, 0.28, 0.26 ), bar( P.y, min( ground, 0.75 ), aa.y ) );
  } else if ( open ) {
    if ( style == 4 ) { // glass walls with thin posts
      float step_ = bw * 0.5;
      float mx = mod( x + bw, step_ ) - step_ * 0.5;
      Look w = o;
      vec2 h = vec2( step_ * 0.5 - 0.035, ( fh - 0.95 ) * 0.5 );
      vec2 cell = vec2( ix * 2.0 + step( 0.0, x ), id.y );
      pane( vec2( mx, y - 0.9 - h.y ), h + vec2( 0.05, 0.0 ), 1.0, vec2( floor( cell.x / 3.0 ), cell.y ), 0.10, vec3( 0.16, 0.17, 0.18 ), w );
      float k = inside( vec2( mx, y - 0.9 - h.y ), h, aa );
      Look s = w;
      s.c = vec3( 0.05, 0.08, 0.10 );
      s.rough = 0.12;
      s.glass = 0.8;
      s.glow = vec3( 0.0 );
      float skirt = inside( vec2( mx, y - 0.46 ), vec2( h.x, 0.41 ), aa );
      o.c = vec3( 0.42, 0.44, 0.45 );
      o.rough = 0.4;
      o = blend( o, s, skirt );
      o = blend( o, w, k );
    } else if ( recess ) {
      float glazed = style == 1 ? step( 0.12, h2( id + 2.2 ) ) : step( 0.5, h2( id + 2.2 ) );
      loggia( vec2( x, y ), bw * 0.5 - 0.16, fh - 0.24, id, glazed, 1.15, o );
    } else {
      vec2 h = style == 1 ? vec2( min( living ? 1.05 : 0.78, bw * 0.33 ), 0.86 )
        : style == 2 ? vec2( 0.62, 0.7 )
        : style == 3 ? vec2( min( 0.95, bw * 0.31 ), 0.98 )
        : vec2( min( living ? 1.0 : 0.74, bw * 0.34 ), 0.76 );
      float sill = style == 2 ? 0.9 : style == 0 ? 0.88 : 0.82;
      vec2 q = vec2( x, y - sill - h.y );
      float share = style == 3 ? 0.05 : style == 2 ? 0.2 : 0.15;
      vec3 frame = h2( id + 6.6 ) < ( style == 0 ? 0.16 : 0.0 ) ? vec3( 0.27, 0.17, 0.10 ) : white;
      // stains run down from the ends of the sill
      float drip = bar( abs( q.x ) - h.x, 0.09, aa.x + 0.05 ) * smoothstep( - h.y - 1.0, - h.y, q.y ) * step( q.y, - h.y );
      o.c *= 1.0 - 0.13 * drip * rain;
      if ( style == 2 ) o.c = mix( o.c, vec3( 0.80, 0.78, 0.73 ), inside( q, h + 0.13, aa ) );
      // the metal sill and its shadow
      float ledge = inside( vec2( q.x, q.y + h.y + 0.03 ), vec2( h.x + 0.07, 0.03 ), aa );
      o.ao *= 1.0 - 0.35 * inside( vec2( q.x, q.y + h.y + 0.12 ), vec2( h.x + 0.06, 0.06 ), aa ) * uDay();
      hole( q, h, h.x > 0.9 ? 3.0 : 2.0, id, share, frame, o );
      o.c = mix( o.c, vec3( 0.68, 0.69, 0.68 ), ledge );
      o.glow *= 1.0 - ledge;
    }
  }
  // dirt: streaks under the roof, dust near the ground
  float wall = 1.0 - o.glass;
  o.c *= 1.0 - wall * ( 0.24 * smoothstep( 0.5, 0.85, rain ) * smoothstep( 7.0, 0.0, H - P.y ) + 0.2 * exp( - P.y * 0.9 ) );
  // far away everything melts into one tone
  float far = smoothstep( 0.55, 1.7, px );
  if ( far > 0.0 ) {
    Look m = Look( vPaint * 0.66 + vec3( 0.02 ), 0.7, 0.12, vec3( 1.0, 0.7, 0.42 ) * 0.035 * uNight, 0.92, 0.9 );
    o = blend( o, m, far );
  }
  return o;
}
`.replace(/uDay\(\)/g, "( 1.0 - uNight )");

/** The one material of all houses. */
export function wallMaterial() {
  const { rand } = dice(5150);
  const grain = new THREE.DataTexture(Uint8Array.from(mottle(256, 6, 5, rand), v => v * 255), 256, 256, THREE.RedFormat);
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  grain.magFilter = THREE.LinearFilter;
  grain.minFilter = THREE.LinearMipmapLinearFilter;
  grain.generateMipmaps = true;
  grain.anisotropy = 4;
  grain.needsUpdate = true;
  const uniforms = { uGrain: { value: grain }, uNight: { value: 0 }, uSunAt: { value: new THREE.Vector3(0.5, 0.75, 0.45) } };
  const m = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide, envMapIntensity: 1 });
  underLamps(m, s => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = (VERTEX + s.vertexShader).replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vWall = uv;
      vSize = aSize;
      vLook = aLook;
      vPaint = aPaint;
      vTrim = aTrim;
      vFace = normal;`
    );
    // the functions need vTown, so they come right after its declaration
    s.fragmentShader = s.fragmentShader
      .replace("varying vec3 vTown;", `varying vec3 vTown;\n${FRAGMENT}`)
      .replace("#include <map_fragment>", "Look look = facade();\n  diffuseColor.rgb = look.c;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = look.rough;")
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance = look.glow;")
      .replace(
        "#include <lights_physical_fragment>",
        `#include <lights_physical_fragment>
        material.specularColor = mix( material.specularColor, vec3( 0.13, 0.145, 0.16 ), look.glass );`
      )
      .replace(
        "#include <lights_fragment_end>",
        `#ifdef RE_IndirectSpecular
          // low windows mirror the houses opposite, high ones the sky
          vec3 up_ = inverseTransformDirection( reflect( - geometryViewDir, normal ), viewMatrix );
          radiance *= mix( 1.0, mix( 0.3, 1.0, smoothstep( 0.02, 0.3, up_.y + vTown.y * 0.006 ) ), look.glass );
        #endif
        #include <lights_fragment_end>
        reflectedLight.directDiffuse *= look.sun;
        reflectedLight.directSpecular *= look.sun * ( 1.0 - 0.6 * look.glass );
        reflectedLight.indirectDiffuse *= look.ao;`
      );
  }, "walls");
  m.uniforms_ = uniforms;
  return m;
}

/** Collects walls of all houses into one mesh. */
export function wallBuilder() {
  const B = { pos: [], nor: [], uv: [], size: [], look: [], paint: [], trim: [], idx: [] };
  /** A wall from a to b ([x, z], the outside is on the right hand), y0..y1 with metres on it. */
  function wall(a, b, y0, y1, { size, look, paint, trim, v0 = y0, out = 0 }) {
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const len = Math.hypot(dx, dz);
    if (len < 0.05) return;
    const nx = dz / len;
    const nz = -dx / len;
    const at = B.pos.length / 3;
    const [ox, oz] = [nx * out, nz * out];
    B.pos.push(a[0] + ox, y0, a[1] + oz, b[0] + ox, y0, b[1] + oz, b[0] + ox, y1, b[1] + oz, a[0] + ox, y1, a[1] + oz);
    B.uv.push(0, v0, len, v0, len, v0 + y1 - y0, 0, v0 + y1 - y0);
    for (let i = 0; i < 4; i++) {
      B.nor.push(nx, 0, nz);
      B.size.push(size?.[0] ?? len, ...(size ? size.slice(1) : [y1, 3.2, 0.6]));
      B.look.push(...look);
      B.paint.push(...paint);
      B.trim.push(...trim);
    }
    B.idx.push(at, at + 2, at + 1, at, at + 3, at + 2);
  }
  /** A flat piece looking up or down. */
  function flat(points, y, paint, up = 1) {
    const at = B.pos.length / 3;
    points.forEach(([x, z]) => {
      B.pos.push(x, y, z);
      B.nor.push(0, up, 0);
      B.uv.push(x, z);
      B.size.push(1, 1, 1, 1);
      B.look.push(STYLE.plain, 1, 1, 0);
      B.paint.push(...paint);
      B.trim.push(...paint);
    });
    if (up > 0) B.idx.push(at, at + 2, at + 1, at, at + 3, at + 2);
    else B.idx.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  /** A box with its long side along (dx, dz); style and paint for the sides. */
  function box(x, z, y0, w, h, d, [dx, dz], { look, paint, trim = paint, top = paint, under = false }) {
    const [nx, nz] = [dz, -dx];
    const p = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, t]) => [x + (dx * s * w) / 2 + (nx * t * d) / 2, z + (dz * s * w) / 2 + (nz * t * d) / 2]);
    // p[3] -> p[2] is the front (its outside looks along n)
    const o = { look, paint, trim, v0: 0 };
    wall(p[3], p[2], y0, y0 + h, { ...o, size: [w, h, h, 0] });
    wall(p[2], p[1], y0, y0 + h, { ...o, size: [d, h, h, 0] });
    wall(p[0], p[3], y0, y0 + h, { ...o, size: [d, h, h, 0] });
    if (look[0] === STYLE.plain) wall(p[1], p[0], y0, y0 + h, { ...o, size: [w, h, h, 0] });
    flat([p[3], p[2], p[1], p[0]], y0 + h, top);
    if (under) flat([p[3], p[2], p[1], p[0]], y0, paint, -1);
  }
  function mesh(material) {
    const g = new THREE.BufferGeometry();
    const set = (name, list, n) => g.setAttribute(name, new THREE.Float32BufferAttribute(list, n));
    set("position", B.pos, 3);
    set("normal", B.nor, 3);
    set("uv", B.uv, 2);
    set("aSize", B.size, 4);
    set("aLook", B.look, 4);
    set("aPaint", B.paint, 3);
    set("aTrim", B.trim, 3);
    g.setIndex(B.idx);
    const m = new THREE.Mesh(g, material);
    m.castShadow = m.receiveShadow = true;
    return m;
  }
  return { wall, flat, box, mesh, count: () => B.pos.length / 3 };
}
