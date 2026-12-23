// The sky over Dushanbe: colours, clouds, the sun's glow and the mountains, worked out per pixel.
// Nothing is downloaded and the clouds stay sharp at any size of the window.
// The same sky lights the scene: it is turned once into an environment picture for reflections.

import * as THREE from "three";
import { dice } from "./tex3d.js";

const FRAGMENT = `
uniform sampler2D uNoise;
uniform vec3 uSun;
uniform vec3 uZenith;
uniform vec3 uMiddle;
uniform vec3 uHorizon;
uniform vec3 uGlow;
uniform vec3 uGround;
uniform vec3 uLit;
uniform vec3 uShade;
uniform vec3 uHills;
uniform float uCover;
uniform float uNight;
uniform float uTown;
varying vec3 vDir;

float noise( vec2 p ) {
  vec2 i = floor( p );
  vec2 f = p - i;
  f = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
  return texture2D( uNoise, ( i + f + 0.5 ) / 256.0 ).r;
}
float fbm( vec2 p ) {
  float a = 0.5;
  float s = 0.0;
  for ( int i = 0; i < OCTAVES; i ++ ) {
    s += a * noise( p );
    p = mat2( 1.62, 1.21, - 1.21, 1.62 ) * p + 19.7;
    a *= 0.5;
  }
  return s;
}
// height of a mountain ridge over the horizon, by compass direction
float ridge( float a, float k, float seed ) {
  float x = a * k;
  float s = 0.0;
  float w = 0.5;
  for ( int i = 0; i < 6; i ++ ) {
    float n = noise( vec2( x, seed ) );
    s += w * ( i < 2 ? n : 1.0 - abs( n * 2.0 - 1.0 ) );
    x = x * 2.03 + 7.1;
    w *= 0.5;
  }
  return s;
}
float heap( vec2 p ) {
  vec2 q = vec2( noise( p * 0.9 ), noise( p * 0.9 + 31.0 ) );
  return fbm( p + 0.9 * q );
}

void main() {
  vec3 d = normalize( vDir );
  float up = max( d.y, 0.0 );
  float sun = max( dot( d, uSun ), 0.0 );
  vec2 flatSun = normalize( uSun.xz );
  // 1 towards the sun; never below 0: the power of a negative number would blacken the whole light
  float side = clamp( dot( normalize( d.xz + 1e-5 ), flatSun ) * 0.5 + 0.5, 0.0, 1.0 );
  vec3 c = mix( uHorizon, uMiddle, smoothstep( 0.0, 0.26, up ) );
  c = mix( c, uZenith, smoothstep( 0.12, 0.95, up ) );
  // the bright band on the side of the sun
  float band = exp( - up * mix( 5.0, 9.5, uNight ) ) * pow( side, mix( 2.0, 3.0, uNight ) );
  c += uGlow * band;
  c += uGlow * ( pow( sun, 7.0 ) * 0.16 + pow( sun, 60.0 ) * 0.5 ) * ( 1.0 - uNight * 0.6 );

  if ( d.y > 0.012 ) {
    vec2 p = d.xz / ( d.y + 0.11 );
    float far = smoothstep( 0.012, 0.22, d.y );
    // the top of a tall screen stays clear: overhead a cloud would be one large blur
    float open = 1.0 - smoothstep( 0.26, 0.46, d.y );
    // thin feathery clouds high up
    vec2 w = mat2( 0.83, 0.56, - 0.56, 0.83 ) * p;
    float veil = fbm( vec2( w.x * 0.42, w.y * 1.9 ) + 0.7 * noise( w * 0.8 ) + 3.0 );
    float thin = smoothstep( 0.46, 0.86, veil ) * 0.42;
    c = mix( c, mix( uLit, uMiddle, 0.18 ) , thin * far * mix( 0.45, 1.0, open ) * mix( 1.0, 0.55, uNight ) );
    // heaps below them, lit from the side of the sun
    vec2 q = p * 1.02 + 11.3;
    float h = heap( q );
    float body = smoothstep( uCover, uCover + 0.17, h ) * open;
    if ( body > 0.0 ) {
      float to = heap( q + flatSun * 0.16 );
      float light = clamp( 0.62 + ( h - to ) * 4.2, 0.0, 1.0 );
      float core = smoothstep( uCover + 0.08, uCover + 0.34, h );
      vec3 cloud = mix( uShade, uLit, light * ( 1.0 - 0.45 * core ) + 0.22 * ( 1.0 - core ) );
      cloud += uGlow * pow( sun, 5.0 ) * 0.4 * ( 1.0 - core );
      c = mix( c, cloud, body * far * 0.94 );
    }
    if ( uNight > 0.5 ) {
      vec2 s = d.xz / ( 1.0 + d.y ) * 210.0;
      vec2 cell = floor( s );
      float r = fract( sin( dot( cell, vec2( 127.1, 311.7 ) ) ) * 43758.5453 );
      vec2 at = cell + 0.5 + 0.35 * vec2( cos( r * 40.0 ), sin( r * 40.0 ) );
      float px = max( length( fwidth( s ) ), 0.0001 );
      c += vec3( 0.75, 0.85, 1.0 ) * step( 0.968, r ) * smoothstep( px * 1.1, 0.0, length( s - at ) ) * ( r - 0.96 ) * 9.0 * smoothstep( 0.25, 0.7, d.y ) * ( 1.0 - body );
    }
  }

  // two chains of mountains: the far one with snow, higher to the north (-z)
  float a = atan( d.z, d.x );
  float north = smoothstep( - 0.35, 0.9, - d.z );
  float e = d.y / max( length( d.xz ), 1e-4 );
  float px = fwidth( e ) + 1e-5;
  float h1 = ( 0.018 + 0.086 * ridge( a, 5.2, 3.5 ) ) * ( 0.35 + 0.9 * north );
  float h2 = ( 0.008 + 0.05 * ridge( a, 8.4, 9.5 ) ) * ( 0.45 + 0.7 * north );
  vec3 haze = mix( uHorizon + uGlow * band * 0.8, uHills, 0.42 );
  float rock = fbm( vec2( a * 46.0, e * 210.0 - a * 9.0 ) );
  float snow = smoothstep( 0.052, 0.082, e + 0.03 * ( rock - 0.5 ) ) * smoothstep( 0.38, 0.62, rock + 0.12 );
  vec3 m1 = mix( haze * ( 0.86 + 0.24 * rock ), uLit * 0.86, snow * 0.62 * ( 1.0 - 0.75 * uNight ) );
  c = mix( c, m1, smoothstep( px, - px, e - h1 ) );
  vec3 m2 = mix( uHorizon + uGlow * band * 0.5, uHills, 0.68 ) * ( 0.84 + 0.3 * fbm( vec2( a * 70.0, e * 260.0 ) ) );
  c = mix( c, m2, smoothstep( px, - px, e - h2 ) );
  // a veil of haze lies on the city; at night the lamps colour it
  float mist = exp( - max( e, 0.0 ) * 46.0 );
  c = mix( c, uHorizon + uGlow * band * 0.6 + vec3( 1.0, 0.62, 0.3 ) * uTown * uNight, mist * 0.72 );
  if ( d.y < 0.0 ) c = mix( c, uGround, smoothstep( 0.0, - 0.05, d.y ) );
  gl_FragColor = vec4( c, 1.0 );
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const LOOKS = {
  day: {
    zenith: [0.085, 0.225, 0.52], middle: [0.13, 0.32, 0.7], horizon: [0.42, 0.57, 0.81], glow: [0.95, 0.85, 0.66],
    ground: [0.3, 0.27, 0.23], lit: [1.32, 1.3, 1.26], shade: [0.5, 0.57, 0.68], hills: [0.24, 0.32, 0.42], cover: 0.535, town: 0
  },
  // the blue hour: the sun is down behind the city, the west still glows
  dusk: {
    zenith: [0.012, 0.031, 0.094], middle: [0.024, 0.076, 0.24], horizon: [0.08, 0.16, 0.34], glow: [0.52, 0.25, 0.11],
    ground: [0.018, 0.02, 0.028], lit: [0.125, 0.135, 0.205], shade: [0.020, 0.038, 0.090], hills: [0.022, 0.032, 0.062], cover: 0.56, town: 0.035
  }
};

export function buildSky({ renderer, small, sun }) {
  const { rand } = dice(77);
  const grain = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < grain.length; i++) grain[i] = rand() * 256;
  const noise = new THREE.DataTexture(grain, 256, 256);
  noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
  noise.magFilter = THREE.LinearFilter;
  noise.minFilter = THREE.LinearMipmapLinearFilter;
  noise.generateMipmaps = true;
  noise.needsUpdate = true;

  const uniforms = {
    uNoise: { value: noise }, uSun: { value: new THREE.Vector3(0, 1, 0) },
    uZenith: { value: new THREE.Vector3() }, uMiddle: { value: new THREE.Vector3() }, uHorizon: { value: new THREE.Vector3() },
    uGlow: { value: new THREE.Vector3() }, uGround: { value: new THREE.Vector3() }, uLit: { value: new THREE.Vector3() },
    uShade: { value: new THREE.Vector3() }, uHills: { value: new THREE.Vector3() }, uCover: { value: 0.5 }, uNight: { value: 0 }, uTown: { value: 0 }
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    defines: { OCTAVES: small ? 5 : 6 },
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * vec4( mat3( viewMatrix ) * position, 1.0 );
        gl_Position.z = gl_Position.w; // always behind everything
      }`,
    fragmentShader: FRAGMENT
  });
  const dome = new THREE.Mesh(new THREE.IcosahedronGeometry(100, 3), material);
  dome.frustumCulled = false;
  dome.renderOrder = 50; // after the solid things, so only the visible part is worked out

  const room = new THREE.Scene();
  const twin = new THREE.Mesh(dome.geometry, material);
  twin.frustumCulled = false;
  room.add(twin);
  const light = {};

  function look(kind) {
    const L = LOOKS[kind];
    ["zenith", "middle", "horizon", "glow", "ground", "lit", "shade", "hills"].forEach(k => uniforms[`u${k[0].toUpperCase()}${k.slice(1)}`].value.set(...L[k]));
    uniforms.uCover.value = L.cover;
    uniforms.uTown.value = L.town;
    uniforms.uNight.value = kind === "dusk" ? 1 : 0;
    uniforms.uSun.value.set(...sun[kind]).normalize();
  }

  /** Paints the sky of that hour and returns its light for scene.environment. */
  function setTime(kind) {
    look(kind);
    if (!light[kind]) {
      const mapper = new THREE.PMREMGenerator(renderer);
      light[kind] = mapper.fromScene(room, 0, 1, 1000).texture;
      mapper.dispose();
    }
    return light[kind];
  }
  const horizon = kind => new THREE.Color(...LOOKS[kind].horizon);
  return { dome, setTime, horizon, looks: LOOKS, uniforms, forget: () => Object.keys(light).forEach(k => delete light[k]) };
}
