// Lighting shared by everything in the scene.
// Lamps, searchlights, muzzle flashes, fires and flares are all painted into one top-down light map that every
// material reads by world position, so hundreds of lights cost the same as one texture lookup.
import * as THREE from 'three';

export const U = {
  uTime: { value: 0 }, uDyn: { value: null }, uArea: { value: new THREE.Vector4(0, 0, 1, 1) }, // light map, and world xz -> uv: offset, scale
  uFogC: { value: new THREE.Color(0x0a1118) }, uFogD: { value: 0.0022 }, uFogH: { value: new THREE.Vector2(6, 0.0) }, uBank: { value: new THREE.Vector4(400, 0, 9, 0.16) }, // where the sea fog ends, how much of it there is, how high it stands, how dense
  uWet: { value: 0 }, uThin: { value: 0 }, // leaves nearer to the eye than this many metres make way, so that a tree never hides the men behind it
  uSkyC: { value: new THREE.Color(0x26384a) }, uGust: { value: 0.4 },
};

export const BANK = /* glsl */`uniform vec4 uBank;
/** The bank of fog off the sea: how thick it lies over a place, and how much of it the eye looks through on the way there. */
float bk(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1., 0.), vec2(127.1, 311.7)), dot(i + vec2(0., 1.), vec2(127.1, 311.7)), dot(i + 1., vec2(127.1, 311.7)))) * 43758.5453); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
float bankAt(vec2 p) { if (uBank.y <= 0.) return 0.; float w = bk(p * .045 + vec2(uTime * .05, uTime * .02)), q = bk(p * .13 - vec2(uTime * .09, 0.)); return uBank.y * smoothstep(-7., 9., p.x - uBank.x + (w - .5) * 22.) * (.62 + .5 * w + .26 * q); }
/** Billows, so that it reads as fog and not as a grey sheet. */
float bankTint(vec2 p) { float a = bk(p * .055 + vec2(uTime * .06, uTime * .015)), b = bk(p * .16 - vec2(uTime * .08, uTime * .03)), c = bk(p * .42 + vec2(uTime * .12, 0.)); return .52 + .62 * a + .3 * b + .14 * c; }
float bankThick(vec3 p, float d) { float c = bankAt(p.xz); if (c <= 0.) return 0.; vec3 v = p - cameraPosition; float H = uBank.z, a = max(.02, abs(v.y)), in_ = clamp((H - min(p.y, cameraPosition.y)) / a, 0., 1.), side = cameraPosition.x < uBank.x - 18. ? clamp((p.x - uBank.x + 18.) / max(1., p.x - cameraPosition.x), 0., 1.) : 1.; return c * uBank.w * d * in_ * side; }`;
export const HEAD = /* glsl */`
uniform sampler2D uDyn; uniform vec4 uArea; uniform vec3 uFogC; uniform float uFogD; uniform vec2 uFogH; uniform float uWet; uniform float uTime; uniform vec3 uSkyC;
varying vec3 vW; ${BANK}
/** Overlapping lamps add up, but softly, the way an eye would see it. */
vec3 dynAt(vec2 p) { vec3 c = texture2D(uDyn, (p - uArea.xy) * uArea.zw).rgb; return c * (1.12 / (1. + .42 * max(c.r, max(c.g, c.b)))); }
/** Light reaching a surface with normal n. The slope of the light map tells roughly where the light stands. */
vec3 dynLight(vec3 p, vec3 n) {
  vec3 c = dynAt(p.xz); float e = 1.6;
  vec3 k = vec3(0.4, 0.4, 0.2); float gx = dot(dynAt(p.xz + vec2(e, 0.)) - dynAt(p.xz - vec2(e, 0.)), k), gz = dot(dynAt(p.xz + vec2(0., e)) - dynAt(p.xz - vec2(0., e)), k), l = dot(c, k);
  vec3 d = normalize(vec3(gx, l * 0.55 + 0.004, gz)); return c * (0.3 + 0.7 * clamp(dot(n, d) * 0.75 + 0.25, 0., 1.));
}
vec3 fogged(vec3 col, vec3 p) {
  vec3 v = p - cameraPosition; float d = length(v), h = uFogH.x, a = max(0.02, abs(v.y)), low = exp(-max(0., min(p.y, cameraPosition.y)) / h);
  float thick = uFogD * d + uFogH.y * d * low * min(1., h / a) ; 
  vec2 o = max(vec2(-640. - p.x, abs(p.z) - 470.), 0.); thick += (o.x + o.y) * .005; // haze closes what lies behind the hills
  float f = 1. - exp(-thick), b = 1. - exp(-bankThick(p, d)); vec3 lit = dynAt(p.xz);
  return mix(mix(col, uFogC + lit * 0.16, clamp(f, 0., 1.)), (uFogC * 1.5 + uSkyC * .5) * bankTint(p.xz) + lit * .15, b);
}`;

/** Teaches a standard material about the light map, the fog and the rain. */
export function dress(mat, { vertex = null, fragment = null, uniforms = {}, dyn = 1, key = '' } = {}) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, uniforms);
    if (vertex) vertex(s);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 wp = vec4(transformed, 1.); 
      #ifdef USE_INSTANCING
        wp = instanceMatrix * wp;
      #endif
      vW = (modelMatrix * wp).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 nW = inverseTransformDirection(normal, viewMatrix); reflectedLight.indirectDiffuse += dynLight(vW, nW) * diffuseColor.rgb * float(${dyn.toFixed(2)}); }`)
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = fogged(gl_FragColor.rgb, vW);');
    // fog goes in before tone mapping, which happens in the final pass
    if (fragment) fragment(s);
  };
  mat.customProgramCacheKey = () => `d${key}${dyn}`;
  return mat;
}
