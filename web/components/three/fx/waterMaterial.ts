import * as THREE from "three";

const vertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const fragment = /* glsl */ `
  uniform sampler2D map;
  uniform float uTime;
  uniform float uOpacity;
  uniform float uTint;
  uniform float uGlint; // 밝은 픽셀 반짝임 세기 (0 = 끔. 넓은 크림색 면에선 가로 줄무늬처럼 보임)
  uniform vec2 uSize; // 평면 픽셀 크기 (PSD 기준)
  varying vec2 vUv;

  void main() {
    vec2 uv = vUv;
    float near = 1.0 - uv.y;           // 0 = 수평선, 1 = 화면 아래(가까운 물)
    float y = uv.y * uSize.y;

    // 가로 일렁임: 가까울수록 크고 느린 물결, 멀수록 잘고 빠른 물결
    float wave = sin(y * 0.11 - uTime * 1.5) * 0.6
               + sin(y * 0.047 + uTime * 0.8 + uv.x * 7.0) * 0.4;
    float ampPx = mix(1.5, 8.0, near);
    uv.x += wave * ampPx / uSize.x;

    vec4 c = texture2D(map, uv);

    // 불빛 반사 반짝임 (밝은 픽셀만)
    float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
    float glint = smoothstep(0.35, 0.7, lum)
                * (0.5 + 0.5 * sin(uTime * 2.6 + uv.x * 55.0 + y * 0.35));
    c.rgb += c.rgb * glint * uGlint;

    gl_FragColor = vec4(c.rgb * uTint, c.a * uOpacity);
    #include <colorspace_fragment>
  }
`;

/** 호수 물결 (SPEC 6-1 / 6-8). 일반 평면과 같은 투명도·밝기 규약(uOpacity, uTint)을 따른다 */
export function createWaterMaterial(map: THREE.Texture, size: { w: number; h: number }, glint = 0.45) {
  return new THREE.ShaderMaterial({
    vertexShader: vertex,
    fragmentShader: fragment,
    uniforms: {
      map: { value: map },
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uTint: { value: 1 },
      uGlint: { value: glint },
      uSize: { value: new THREE.Vector2(size.w, size.h) },
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
  });
}
