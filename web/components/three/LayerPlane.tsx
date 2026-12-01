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
  /**
   * 디자인 캔버스 가장자리 안쪽 이만큼(PSD px)에서 투명해지게 (Fill.tsx keep — 키운 배경 위에 원래 크기 배경을 겹칠 때 경계를 부드럽게)
   */
  feather?: number;
  /**
   * feather 할 가장자리: "lr" = 양옆(넓은 화면), "t" = 위(세로로 긴 화면 — 디자인을 아래에 붙이므로 위만 빔),
   * "cut" = 디자인 양옆 끝에서 칼같이 자름(바깥 2px 만 겹침) — 거울 이어 붙이기(Fill.tsx MirrorSet)와 맞물리게
   */
  featherEdges?: "lr" | "t" | "cut" | "cutY";
  /** 같은 쌓임 순서 안에서 조금 뒤에 그리기 (원래 크기 배경이 키운 배경보다 위) */
  orderBias?: number;
  /** 부드럽게 비울 원 [x, y, 반지름] (PSD px) — 키운 배경 속 로고가 빈 곳에 하나 더 보이지 않게 (Fill.tsx) */
  holes?: [number, number, number][];
};

/** 거울 이어 붙이기(featherEdges "cut")에서 버리는 디자인 끝 폭 (PSD px). Fill.tsx MirrorSet 의 거울 축도 같은 값 */
export const CUT_INSET = 3;

/** feather·holes 용 투명도 지도 (alphaMap 은 초록 채널을 씀). feather = 캔버스 가장자리에서 안쪽 px 까지 0 → 1 */
function featherMap(part: LayoutPart, canvasW: number, canvasH: number, px: number | undefined, edges: "lr" | "t" | "cut" | "cutY", holes: [number, number, number][] = []) {
  // "cut" 은 가로로, "cutY" 는 세로로 촘촘하게 (1px 단위로 칼같이), 나머지는 128×128
  const NX = edges === "cut" && !holes.length ? Math.min(4096, Math.ceil(part.w)) : edges === "cutY" ? 2 : 128;
  const NY = edges === "cut" && !holes.length ? 2 : edges === "cutY" ? Math.min(4096, Math.ceil(part.h)) : 128;
  const data = new Uint8Array(NX * NY * 4);
  for (let j = 0; j < NY; j++) {
    const y = part.y + (1 - (j + 0.5) / NY) * part.h; // 텍스처 줄 0 = 아래
    for (let i = 0; i < NX; i++) {
      const x = part.x + ((i + 0.5) / NX) * part.w;
      // 빈 곳이 생기는 쪽만 섞음 (화면 끝과 딱 맞는 쪽까지 섞으면 키운 배경 속 그림이 비쳐 보였음 — 라푼젤02 전등 윗부분)
      const d = edges === "t" ? y : edges === "cutY" ? Math.min(y, canvasH - y) : Math.min(x, canvasW - x);
      // cut: 디자인 끝에서 안쪽 CUT_INSET px 에서 자름 (그림 맨 끝 몇 px 은 잘린 테두리처럼 어두워, 거울로 붙이면 가운데에 선이 생겼음)
      // (거울 경계는 섞지 않고 칼같이 — 섞으면 경계에 1px 옅은 선이 보였음. 축 칸 하나는 양쪽이 같이 그려 틈이 없게)
      let k = edges === "cut" || edges === "cutY" ? (d >= CUT_INSET - 1 ? 1 : 0) : px ? Math.min(1, Math.max(0, d / px)) : 1;
      for (const [hx, hy, r] of holes) k *= Math.min(1, Math.max(0, (Math.hypot(x - hx, y - hy) - r * 0.6) / (r * 0.4)));
      const a = Math.round(k * 255);
      data.set([a, a, a, 255], (j * NX + i) * 4);
    }
  }
  const t = new THREE.DataTexture(data, NX, NY, THREE.RGBAFormat);
  const hard = (edges === "cut" || edges === "cutY") && !holes.length;
  t.magFilter = hard ? THREE.NearestFilter : THREE.LinearFilter;
  t.minFilter = hard ? THREE.NearestFilter : THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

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
export default function LayerPlane({ part, canvasW, canvasH, fit = 1, feather, featherEdges = "lr", orderBias = 0, holes }: Props) {
  const texture = useTexture(assetUrl(part.file), configureTexture);
  const alphaMap = useMemo(
    () =>
      feather || holes?.length || featherEdges === "cut" || featherEdges === "cutY"
        ? featherMap(part, canvasW, canvasH, feather, featherEdges, holes)
        : null,
    [feather, featherEdges, part, canvasW, canvasH, holes],
  );
  useEffect(() => () => alphaMap?.dispose(), [alphaMap]);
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

  // (예전) 캔버스 전체를 덮는 배경판만 3% 키우던 여유(bleed)는 2026-11-30 끔: 화면 가장자리 여유(lib/stage.ts EDGE)가
  // 모든 레이어의 패럴랙스 이동을 덮으므로 필요 없고, 남아 있으면 배경만 디자인보다 3% 커 보였음
  // (사용자 "라푼젤02 왜 확대된 것 같지?" — 등불·글씨 1.035배, 별·바다 1.065배)
  const bleed = 1;
  const size: [number, number] = [world.w, world.h];

  return (
    <group name={part.id} position={[pivot.x, pivot.y, pivot.z]} userData={{ part }}>
      <mesh position={[world.x - pivot.x, world.y - pivot.y, 0]} scale={bleed} renderOrder={part.order + orderBias}>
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
            <meshBasicMaterial map={texture} alphaMap={alphaMap} transparent depthWrite={false} depthTest={false} toneMapped={false} />
          </>
        )}
      </mesh>
      {stars && <StarField {...stars} renderOrder={part.order + orderBias + 0.5} />}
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
