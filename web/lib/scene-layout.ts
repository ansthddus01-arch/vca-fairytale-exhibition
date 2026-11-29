// tools/extract.py 가 만든 public/layout/<slug>.json 타입과 로더
import sceneProducts from "@/data/scene-products.json";

export type LayoutPart = {
  id: string;
  file: string; // "<slug>/<id>.webp" (public/assets 기준)
  x: number;
  y: number;
  w: number;
  h: number;
  depth: number; // 0 = 기준면, 음수 = 뒤
  order: number; // PSD 쌓임 순서 (렌더 순서)
  layers: number;
  pivot?: [number, number];
  /** 셰이더 효과 ("water" = 물결) */
  effect?: "water";
  /** water 반짝임 세기 (기본 0.45). 웹에서만 지정 (인어공주 물결 = 0) */
  glint?: number;
  /** (웹에서만 지정) 캔버스 전체를 덮는 판의 3% 여유 확대를 끌 때 false — 다른 부품과 맞닿는 그림(신데렐라 room)은 키우면 어긋남 */
  bleed?: boolean;
  /** 이미지에서 지운 별 [x, y, 반지름, 밝기] (PSD 픽셀) → StarField 로 반짝임 */
  stars?: [number, number, number, number][];
  /** 마스크 부품 번호: 화면에 그리지 않고 모양만 스텐실에 찍는다 (컬렉션 패널 뒷판 모양) */
  mask?: number;
  /** 같은 번호 mask 모양 안쪽에만 그린다 (PSD 클리핑 마스크 재현, 안쪽 내용이 움직여도 틀 밖으로 안 나감) */
  clip?: number;
};

export type LayoutText = {
  id: string;
  text: string;
  bbox: [number, number, number, number];
  path: string;
  font?: string;
  size?: number;
  color?: string;
  tracking?: number;
  leading?: number | null;
  align?: "left" | "right" | "center";
};

export type SceneLayout = {
  scene: string;
  source: string;
  width: number;
  height: number;
  parts: LayoutPart[];
  texts: LayoutText[];
};

const cache = new Map<string, Promise<SceneLayout>>();

/**
 * 씬 제품 그림 → 공식 사이트 사진 (사용자 원칙 "제품 이미지는 모두 공식 사이트에서", 2026-11-29).
 * 표는 tools/prepare_scene_products.py 가 만든다. 부품 자리·크기는 PSD 그대로, 이미지 파일만 바꿈
 */
const OFFICIAL_SWAP = sceneProducts as unknown as Record<string, Record<string, string>>;

export function loadLayout(slug: string): Promise<SceneLayout> {
  let p = cache.get(slug);
  if (!p) {
    p = fetch(`/layout/${slug}.json`).then(async (r) => {
      if (!r.ok) throw new Error(`layout ${slug}: ${r.status}`);
      const layout = (await r.json()) as SceneLayout;
      const swap = OFFICIAL_SWAP[slug];
      if (swap) layout.parts = layout.parts.map((q) => (swap[q.id] ? { ...q, file: swap[q.id] } : q));
      return layout;
    });
    cache.set(slug, p);
  }
  return p;
}

export const assetUrl = (file: string) => `/assets/${file}`;
