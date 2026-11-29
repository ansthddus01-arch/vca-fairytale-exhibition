import * as THREE from "three";
import { PLANE_VERT } from "./glsl";

/**
 * 코드로 만든 자욱한 연기 (PSD 에 연기 그림이 없어 생성 — 2026-11-27 사용자 결정, 알라딘 씬·상세).
 * 흐르는 노이즈(fbm), 리본 연기와 같은 파랑 + 크림 빛, 가장자리는 타원으로 옅게.
 * 일반 평면과 같은 투명도·밝기 규약(uOpacity, uTint) — setGroupOpacity/setGroupTint 로 조절 가능
 */
const frag = /* glsl */ `
  uniform float uTime; uniform float uOpacity; uniform float uTint; uniform vec2 uAspect;
  varying vec2 vUv;
  float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p){
    vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0-2.0*f);
    return mix(mix(hash(i), hash(i+vec2(1,0)), u.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), u.x), u.y);
  }
  float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int k = 0; k < 5; k++){ v += a*noise(p); p = p*2.03 + 7.1; a *= 0.5; } return v; }
  void main() {
    vec2 p = vUv * uAspect;
    float t = uTime * 0.07;
    float n = fbm(p + vec2(t, -t * 0.6) + fbm(p * 1.3 - t) * 0.9);
    vec2 q = (vUv - 0.5) * 2.0;
    float fall = 1.0 - smoothstep(0.45, 1.0, length(q));
    float dens = smoothstep(0.28, 0.78, n) * fall;
    vec3 blue = vec3(0.42, 0.55, 0.88), deep = vec3(0.22, 0.31, 0.66), cream = vec3(0.98, 0.91, 0.76);
    vec3 col = mix(deep, blue, smoothstep(0.3, 0.7, n));
    col = mix(col, cream, smoothstep(0.62, 0.9, n) * 0.55);
    gl_FragColor = vec4(col * uTint, dens * uOpacity * 0.95);
    #include <colorspace_fragment>
  }
`;

/** w·h = 평면 PSD 크기 (노이즈 비율을 맞추려고) */
export function createSmokeMaterial(w: number, h: number) {
  const k = 3.2 / Math.max(w, h) * 1000;
  return new THREE.ShaderMaterial({
    vertexShader: PLANE_VERT,
    fragmentShader: frag,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uTint: { value: 1 },
      uAspect: { value: new THREE.Vector2((w / 1000) * k, (h / 1000) * k) },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
}
