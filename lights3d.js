// Things that glow in the evening: lines of light along the roof and round lamps.
// Each is a small picture turned to the camera with a sharp white core and a soft halo,
// so the whole frame does not have to be blurred to get a glow.

import * as THREE from "three";

const view = { value: new THREE.Vector2(1, 1) };
/** Size of the picture in real pixels; call it whenever the canvas changes. */
export const setGlowView = (w, h) => view.value.set(w, h);

const material = (uniforms, vertexShader, fragmentShader) =>
  new THREE.ShaderMaterial({
    uniforms: { uView: view, ...uniforms },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false
  });

/** segments: [ax, ay, az, bx, by, bz]; core and halo are half widths in metres. */
export function glowLines(segments, { color = "#ffffff", halo = "#cfe0ff", core = 0.05, wide = 0.75, minCore = 0.8, minWide = 7, strength = 0.42 } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("aFrom", new THREE.InstancedBufferAttribute(new Float32Array(segments.flatMap(s => s.slice(0, 3))), 3));
  g.setAttribute("aTo", new THREE.InstancedBufferAttribute(new Float32Array(segments.flatMap(s => s.slice(3, 6))), 3));
  g.instanceCount = segments.length;
  const m = material(
    {
      uColor: { value: new THREE.Color(color) }, uHalo: { value: new THREE.Color(halo) },
      uSize: { value: new THREE.Vector4(core, wide, minCore, minWide) }, uStrength: { value: strength }
    },
    `
    attribute vec3 aFrom;
    attribute vec3 aTo;
    uniform vec2 uView;
    uniform vec4 uSize;
    varying vec2 vAt;
    varying float vLong;
    varying vec2 vPx;
    void main() {
      vec4 a = viewMatrix * vec4( aFrom, 1.0 );
      vec4 b = viewMatrix * vec4( aTo, 1.0 );
      // a line that runs behind the camera is cut in front of it
      float near = - 0.3;
      if ( a.z > near && b.z < near ) a = mix( b, a, ( near - b.z ) / ( a.z - b.z ) );
      if ( b.z > near && a.z < near ) b = mix( a, b, ( near - a.z ) / ( b.z - a.z ) );
      if ( a.z > near && b.z > near ) { gl_Position = vec4( 2.0, 2.0, 2.0, 1.0 ); return; }
      vec4 ca = projectionMatrix * a;
      vec4 cb = projectionMatrix * b;
      vec2 half_ = uView * 0.5;
      vec2 sa = ca.xy / ca.w * half_;
      vec2 sb = cb.xy / cb.w * half_;
      vec2 dir = sb - sa;
      float len = max( length( dir ), 0.001 );
      dir /= len;
      bool end = position.x > 0.5;
      vec4 c = end ? cb : ca;
      vec4 v = end ? b : a;
      float scale = projectionMatrix[ 1 ][ 1 ] * half_.y / c.w;
      vPx = max( uSize.xy * scale, uSize.zw );
      vec2 off = vec2( - dir.y, dir.x ) * position.y * vPx.y + dir * ( end ? vPx.y : - vPx.y );
      vAt = vec2( end ? len + vPx.y : - vPx.y, position.y * vPx.y );
      vLong = len;
      c.xy += off / half_ * c.w;
      // the halo is drawn a little nearer than the wall it lies on
      vec4 lifted = projectionMatrix * vec4( v.xy, min( v.z + 0.9, near ), 1.0 );
      c.z = lifted.z / lifted.w * c.w;
      gl_Position = c;
    }`,
    `
    uniform vec3 uColor;
    uniform vec3 uHalo;
    uniform float uStrength;
    varying vec2 vAt;
    varying float vLong;
    varying vec2 vPx;
    void main() {
      float d = length( vec2( vAt.x - clamp( vAt.x, 0.0, vLong ), vAt.y ) );
      float core = 1.0 - smoothstep( vPx.x - 0.6, vPx.x + 0.6, d );
      float soft = max( 0.0, 1.0 - d / vPx.y );
      gl_FragColor = vec4( uColor * core + uHalo * soft * soft * soft * uStrength, 1.0 );
    }`
  );
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 80;
  return mesh;
}

/** points: [x, y, z, k]; size: radius of the halo in metres, k scales it. */
export function glowPoints(points, { color = "#ffd9a0", core = "#fff6e4", size = 1.6, min = 3.5, heart = 0.07, strength = 0.6, lift = 0.5 } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  g.setAttribute("aAt", new THREE.InstancedBufferAttribute(new Float32Array(points.flatMap(p => [p[0], p[1], p[2], p[3] ?? 1])), 4));
  g.instanceCount = points.length;
  const m = material(
    { uColor: { value: new THREE.Color(color) }, uCore: { value: new THREE.Color(core) }, uSize: { value: new THREE.Vector4(size, min, heart, strength) }, uLift: { value: lift } },
    `
    attribute vec4 aAt;
    uniform vec2 uView;
    uniform vec4 uSize;
    uniform float uLift;
    varying vec2 vAt;
    varying float vPx;
    varying float vFade;
    void main() {
      vec4 v = viewMatrix * vec4( aAt.xyz, 1.0 );
      vec4 c = projectionMatrix * v;
      float scale = projectionMatrix[ 1 ][ 1 ] * uView.y * 0.5 / max( c.w, 0.1 );
      float real = uSize.x * aAt.w * scale;
      vPx = max( real, uSize.y );
      vFade = clamp( real / uSize.y, 0.35, 1.0 );
      vAt = position.xy;
      c.xy += position.xy * vPx / ( uView * 0.5 ) * c.w;
      vec4 lifted = projectionMatrix * vec4( v.xy, min( v.z + uLift, - 0.3 ), 1.0 );
      c.z = max( lifted.z / lifted.w, - 1.0 ) * c.w;
      gl_Position = c;
    }`,
    `
    uniform vec3 uColor;
    uniform vec3 uCore;
    uniform vec4 uSize;
    varying vec2 vAt;
    varying float vPx;
    varying float vFade;
    void main() {
      float d = length( vAt );
      if ( d > 1.0 ) discard;
      float r = max( uSize.z, 0.9 / vPx );
      float w = 0.8 / vPx;
      float core = 1.0 - smoothstep( r - w, r + w, d );
      float s = 1.0 - d;
      gl_FragColor = vec4( ( uCore * core + uColor * ( s * s * s * 0.55 + 0.03 / ( 0.05 + d * d * 6.0 ) * s ) * uSize.w ) * vFade, 1.0 );
    }`
  );
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.renderOrder = 81;
  return mesh;
}

// ---------------------------------------------------------------------------- light of the street lamps
// One small picture of the district from above says how much of the sky the ground sees (red),
// where the orange street lamps shine (green) and where the white lamps shine (blue).
// Every object standing in the town reads its place in it, so cars, trees and walls light up under a lamp.

export const town = {
  map: { value: null },
  box: { value: new THREE.Vector4(0, 0, 1, 1) }, // corner x, z and 1 / size
  warm: { value: new THREE.Color(0, 0, 0) },
  white: { value: new THREE.Color(0, 0, 0) },
  leaf: { value: new THREE.Color(0, 0, 0) } // what the lit school and the sky give to the bushes at night
};
{
  const t = new THREE.DataTexture(new Uint8Array([255, 0, 0, 255]), 1, 1);
  t.needsUpdate = true;
  town.map.value = t;
}

/** For cut-out leaves and ironwork: soft edges, while the picture itself stays opaque. */
export const CUT = {
  alphaToCoverage: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.ZeroFactor,
  blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor
};

/** Adds that light to a material. more: further changes to the shader; key: a name for them. */
export function underLamps(m, more, key = "") {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTown: town.map, uTownBox: town.box, uWarm: town.warm, uWhite: town.white });
    s.vertexShader = `varying vec3 vTown;\n${s.vertexShader}`.replace(
      "#include <project_vertex>",
      `#include <project_vertex>
      vec4 townAt = vec4( transformed, 1.0 );
      #ifdef USE_INSTANCING
        townAt = instanceMatrix * townAt;
      #endif
      vTown = ( modelMatrix * townAt ).xyz;`
    );
    s.fragmentShader = `
      uniform sampler2D uTown;
      uniform vec4 uTownBox;
      uniform vec3 uWarm;
      uniform vec3 uWhite;
      varying vec3 vTown;
      ${s.fragmentShader}`.replace(
      "#include <lights_fragment_maps>",
      `#include <lights_fragment_maps>
      vec3 lamp = texture2D( uTown, ( vTown.xz - uTownBox.xy ) * uTownBox.zw ).rgb;
      float over = max( vTown.y, 0.0 );
      #ifdef RE_IndirectDiffuse
        iblIrradiance *= mix( lamp.r, 1.0, smoothstep( 0.0, 14.0, over ) );
        irradiance += ( uWarm * lamp.g * exp( - over * 0.17 ) + uWhite * lamp.b * exp( - over * 0.11 ) ) * PI;
      #endif`
    );
    more?.(s);
  };
  m.customProgramCacheKey = () => `town ${key}`;
  return m;
}
