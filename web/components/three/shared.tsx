"use client";

// 3D 씬 공용 도구 — 동화 씬(신데렐라·알라딘·인어공주·라푼젤)·여정·상세가 함께 쓴다.
// (2026-11-29 코드 정리: 씬마다 복사돼 있던 것을 모음)

import type { ThreeEvent } from "@react-three/fiber";
import type * as THREE from "three";
import { ENTER_PRODUCT, tale, type EnterProductDetail } from "@/lib/tale";

/** 클릭 판정 전용 재질: 화면에 전혀 그리지 않는다 (setGroupOpacity 로 투명도가 바뀌어도 안 보임 — 투명 재질로 하면 흰 사각형이 보였었음) */
export const HitMaterial = () => <meshBasicMaterial colorWrite={false} depthWrite={false} transparent opacity={0} />;

/** 씬 그룹의 부품들 — 화면 채우기 묶음(Fill.tsx, userData.fill) 안의 배경 부품도 포함 */
const kids = (group: THREE.Object3D) => group.children.flatMap((o) => (o.userData.fill ? o.children : [o]));

/**
 * 부품 id 로 찾기. 추출 시 겹침 순서 때문에 `<id>__2` 같은 조각으로 나뉠 수 있어 함께 모은다.
 * (각 조각은 같은 피벗 위치의 그룹이므로 같은 회전·이동을 주면 하나처럼 움직인다)
 */
export function partsOf(group: THREE.Object3D, id: string): THREE.Object3D[] {
  return kids(group).filter((o) => o.name === id || o.name.startsWith(`${id}__`));
}

/** partsOf + `<id>-title` 같은 하위 부품까지 (컬렉션 패널의 제목·제품·장식) */
export function partsWithChildren(group: THREE.Object3D, id: string): THREE.Object3D[] {
  return kids(group).filter((o) => o.name === id || o.name.startsWith(`${id}__`) || o.name.startsWith(`${id}-`));
}

/** 처음 위치 기억 (흔들림·부유 연출은 이 위치 기준으로 더한다) */
export const baseOf = (o: THREE.Object3D) =>
  (o.userData.base as THREE.Vector3 | undefined) ?? (o.userData.base = o.position.clone());

export { PLANE_VERT } from "./fx/glsl";

/**
 * 동화 씬 제품 호버·클릭 핸들러. 공유 상태 tale 을 바꾸므로 컴포넌트 밖에서 만든다 (React Compiler 린트).
 *   over(id) / out(id): 호버 표시 + 커서
 *   click(id, index): 제품 상세로 (TaleScene 이 ENTER_PRODUCT 를 받아 확대 → 이동)
 * canHover / canClick: 동화별 추가 조건 (예: 알라딘은 램프를 연 뒤에만 향수 호버)
 */
export function productHit(opts: { canHover?: (id: string) => boolean; canClick?: () => boolean } = {}) {
  const { canHover = () => true, canClick = () => true } = opts;
  return {
    over: (id: string) => (e: ThreeEvent<PointerEvent>) => {
      if (tale.entering || tale.hovered === id || !canHover(id)) return;
      e.stopPropagation();
      tale.hovered = id;
      document.body.style.cursor = "pointer";
    },
    out: (id: string) => () => {
      if (tale.hovered !== id) return;
      tale.hovered = null;
      document.body.style.cursor = "";
    },
    click: (id: string, index: number) => (e: ThreeEvent<MouseEvent>) => {
      if (tale.entering || !canClick()) return;
      e.stopPropagation();
      document.body.style.cursor = "";
      window.dispatchEvent(new CustomEvent<EnterProductDetail>(ENTER_PRODUCT, { detail: { id, index } }));
    },
  };
}
