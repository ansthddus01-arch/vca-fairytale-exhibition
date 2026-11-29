"use client";

import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";

const vertex = /* glsl */ `
  attribute float aSize;
  attribute float aPhase;
  attribute float aBright;
  uniform float uTime;
  uniform float uScale;
  uniform float uOpacity;
  varying float vAlpha;
  void main() {
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    // 디자인의 별 그대로(크기·모양 고정), 밝기만 별마다 다른 속도·위상으로 깜빡임
    float speed = 0.6 + aPhase * 1.4;
    float tw = 0.5 + 0.5 * sin(uTime * speed + aPhase * 6.2831);
    tw = pow(tw, 1.4);
    vAlpha = aBright * mix(0.3, 1.0, tw) * uOpacity;
    gl_PointSize = aSize * uScale / -mv.z;
  }
`;

const fragment = /* glsl */ `
  varying float vAlpha;
  void main() {
    // 스프라이트 = 별 지름의 2배. 안쪽 원(반지름 0.25)만 그려 PSD 의 둥근 점과 같은 크기
    float d = length(gl_PointCoord - 0.5);
    float a = (1.0 - smoothstep(0.2, 0.27, d)) * vAlpha;
    if (a < 0.003) discard;
    gl_FragColor = vec4(1.0, 1.0, 1.0, a);
  }
`;

/**
 * 별 반짝임. 추출 단계에서 하늘 이미지에서 지운 별 좌표(PSD 픽셀)를 받아 점 셰이더로 다시 그린다.
 * positions 는 이미 월드 좌표(부모 그룹 기준)로 변환된 값.
 */
export default function StarField({
  positions,
  sizes,
  brights,
  renderOrder,
}: {
  positions: Float32Array;
  sizes: Float32Array;
  brights: Float32Array;
  renderOrder: number;
}) {
  const { geometry, material } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
    g.setAttribute("aBright", new THREE.BufferAttribute(brights, 1));
    // 별마다 고정된 의사난수 위상 (렌더마다 바뀌지 않게 인덱스 해시)
    const phase = new Float32Array(sizes.length).map((_, i) => {
      const s = Math.sin(i * 12.9898 + 78.233) * 43758.5453;
      return s - Math.floor(s);
    });
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    const m = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uOpacity: { value: 1 } },
      transparent: true,
      depthWrite: false,
      depthTest: false,
    });
    return { geometry: g, material: m };
  }, [positions, sizes, brights]);

  const ref = useRef<THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>>(null);
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  useFrame((state) => {
    const m = ref.current?.material;
    if (!m) return;
    m.uniforms.uTime.value = state.clock.elapsedTime;
    // 월드 크기 → 화면 픽셀: 화면 높이 × 투영 배율 / 2 (zoom 포함)
    m.uniforms.uScale.value = (state.size.height * state.camera.projectionMatrix.elements[5]) / 2;
  });

  return <points ref={ref} geometry={geometry} material={material} renderOrder={renderOrder} frustumCulled={false} />;
}
