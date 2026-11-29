"use client";

import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { assetUrl, type LayoutPart } from "@/lib/scene-layout";
import { toWorld } from "@/lib/stage";
import StarField from "./fx/StarField";
import { createWaterMaterial } from "./fx/waterMaterial";

/** 로드 직후 1회: PSD 색 그대로, 2의 거듭제곱이 아닌 크기라 밉맵 없이 */
function configureTexture(t: THREE.Texture | THREE.Texture[]) {
  for (const tex of Array.isArray(t) ? t : [t]) {
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.generateMipmaps = false;
    tex.minFilter = THREE.LinearFilter;
    tex.anisotropy = 4;
  }
}

type Props = {
  part: LayoutPart;
  canvasW: number;
  canvasH: number;
  /** PSD 높이를 1080 으로 맞추는 배율 (히어로 980 → 1.102). x·y·크기에만 적용, 깊이는 그대로 */
  fit?: number;
};

/** PSD 박스 → 월드 (fit 배율 포함) */
export function placeWorld(
  box: { x: number; y: number; w: number; h: number },
  depth: number,
  canvasW: number,
  canvasH: number,
  fit = 1,
) {
  const w = toWorld(box, depth, canvasW, canvasH);
  return { ...w, x: w.x * fit, y: w.y * fit, w: w.w * fit, h: w.h * fit };
}

/** 물결 셰이더 재질 (part.effect === "water") */
function WaterSurface({ texture, part, size }: { texture: THREE.Texture; part: LayoutPart; size: [number, number] }) {
  const material = useMemo(
    () => createWaterMaterial(texture, { w: part.w, h: part.h }, part.glint),
    [texture, part.w, part.h, part.glint],
  );
  const ref = useRef<THREE.ShaderMaterial>(null);
  useEffect(() => () => material.dispose(), [material]);
  useFrame((state) => {
    if (ref.current) ref.current.uniforms.uTime.value = state.clock.elapsedTime;
  });
  return (
    <>
      <planeGeometry args={size} />
      <primitive ref={ref} object={material} attach="material" />
    </>
  );
}

/**
 * PSD 부품 1장 = 텍스처 평면.
 * - 바깥 <group name={part.id}> 은 피벗(없으면 중심)에 놓인다 → 회전/이동 애니메이션은 이 그룹에 건다.
 * - 렌더 순서는 PSD 쌓임 순서(part.order), 깊이(z)는 패럴랙스용.
 * - part.effect 가 "water" 면 물결 셰이더, part.stars 가 있으면 별 반짝임을 함께 그린다.
 */
export default function LayerPlane({ part, canvasW, canvasH, fit = 1 }: Props) {
  const texture = useTexture(assetUrl(part.file), configureTexture);
  const world = useMemo(() => placeWorld(part, part.depth, canvasW, canvasH, fit), [part, canvasW, canvasH, fit]);
  const pivot = useMemo(
    () => (part.pivot ? placeWorld({ x: part.pivot[0], y: part.pivot[1], w: 0, h: 0 }, part.depth, canvasW, canvasH, fit) : world),
    [part, world, canvasW, canvasH, fit],
  );

  // 별: PSD 좌표 → 이 그룹(피벗) 기준 월드 좌표
  const stars = useMemo(() => {
    if (!part.stars?.length) return null;
    const n = part.stars.length;
    const positions = new Float32Array(n * 3);
    const sizes = new Float32Array(n);
    const brights = new Float32Array(n);
    part.stars.forEach(([x, y, r, b], i) => {
      const p = placeWorld({ x, y, w: 0, h: 0 }, part.depth, canvasW, canvasH, fit);
      positions.set([p.x - pivot.x, p.y - pivot.y, 0.1], i * 3);
      // 점 스프라이트 = 별 지름의 2배 (셰이더가 안쪽 원만 그림 → PSD 별과 같은 크기)
      sizes[i] = r * 2 * 2 * p.scale * fit;
      brights[i] = b;
    });
    return { positions, sizes, brights };
  }, [part, canvasW, canvasH, fit, pivot]);

  // 캔버스 전체를 덮는 배경판(하늘 등)만 패럴랙스로 가장자리가 드러나지 않게 3% 여유.
  // 다른 부품과 맞닿는 레이어는 키우면 어긋나므로 제외
  const coversAll = part.x <= 2 && part.y <= 2 && part.x + part.w >= canvasW - 2 && part.y + part.h >= canvasH - 2;
  const bleed = coversAll && part.bleed !== false ? 1.03 : 1;
  const size: [number, number] = [world.w, world.h];

  return (
    <group name={part.id} position={[pivot.x, pivot.y, pivot.z]} userData={{ part }}>
      <mesh position={[world.x - pivot.x, world.y - pivot.y, 0]} scale={bleed} renderOrder={part.order}>
        {part.effect === "water" ? (
          <WaterSurface texture={texture} part={part} size={size} />
        ) : part.mask ? (
          // 마스크: 색은 안 그리고 불투명한 곳에만 스텐실 값(part.mask)을 찍는다
          <>
            <planeGeometry args={size} />
            <meshBasicMaterial
              map={texture}
              colorWrite={false}
              alphaTest={0.5}
              depthWrite={false}
              depthTest={false}
              stencilWrite
              stencilRef={part.mask}
              stencilFunc={THREE.AlwaysStencilFunc}
              stencilZPass={THREE.ReplaceStencilOp}
              userData={{ isMask: true }}
            />
          </>
        ) : part.clip ? (
          // 클리핑: 같은 번호 마스크가 찍힌 곳에만 그린다
          <>
            <planeGeometry args={size} />
            <meshBasicMaterial
              map={texture}
              transparent
              depthWrite={false}
              depthTest={false}
              toneMapped={false}
              stencilWrite
              stencilRef={part.clip}
              stencilFunc={THREE.EqualStencilFunc}
              stencilFail={THREE.KeepStencilOp}
              stencilZFail={THREE.KeepStencilOp}
              stencilZPass={THREE.KeepStencilOp}
            />
          </>
        ) : (
          <>
            <planeGeometry args={size} />
            <meshBasicMaterial map={texture} transparent depthWrite={false} depthTest={false} toneMapped={false} />
          </>
        )}
      </mesh>
      {stars && <StarField {...stars} renderOrder={part.order + 0.5} />}
    </group>
  );
}

type AnyMaterial = THREE.Material & {
  opacity?: number;
  color?: THREE.Color;
  uniforms?: Record<string, THREE.IUniform>;
};

const materialsOf = (o: THREE.Object3D): AnyMaterial[] => {
  const m = (o as THREE.Mesh).material as AnyMaterial | AnyMaterial[] | undefined;
  return m ? (Array.isArray(m) ? m : [m]) : [];
};

/** 그룹 안 모든 평면·별의 투명도 일괄 설정 (0이면 숨김). 셰이더 재질은 uOpacity 유니폼 */
export function setGroupOpacity(group: THREE.Object3D, opacity: number) {
  group.visible = opacity > 0.001;
  if (!group.visible) return;
  group.traverse((o) => {
    const k = opacity * ((o.userData.baseOpacity as number | undefined) ?? 1);
    for (const m of materialsOf(o)) {
      // 마스크는 모양만 찍으므로 투명도를 바꾸지 않는다 (alphaTest 때문에 페이드 중 안쪽 내용이 사라짐)
      if (m.userData.isMask) continue;
      if (m.uniforms?.uOpacity) m.uniforms.uOpacity.value = k;
      else if (typeof m.opacity === "number") m.opacity = k;
    }
  });
}

/** 밝기 배수 (1 = 원본, <1 어둡게). 셰이더 재질은 uTint 유니폼 */
export function setGroupTint(group: THREE.Object3D, k: number) {
  group.traverse((o) => {
    for (const m of materialsOf(o)) {
      if (m.uniforms?.uTint) m.uniforms.uTint.value = k;
      else m.color?.setScalar(k);
    }
  });
}
