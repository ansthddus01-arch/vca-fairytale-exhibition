import type { Tale } from "@/lib/scenes";
import aladdin from "./products/aladdin.json";
import cinderella from "./products/cinderella.json";
import mermaid from "./products/mermaid.json";
import rapunzel from "./products/rapunzel.json";

/**
 * 제품 정보 — 내용은 동화별 JSON 파일에 있다 (코드 없이 고칠 수 있게, 2026-11-29 정리):
 *   data/products/cinderella.json · aladdin.json · mermaid.json · rapunzel.json
 * 각 파일 맨 위 "note" 에 순서 규칙·문구 규칙이 적혀 있음. 이 파일은 읽어서 타입만 붙인다.
 * 화면 설정(버튼 색·사진 상자)은 data/detail.ts
 */
export type Product = {
  id: string;
  name: string;
  /** 제품명 아래 얇은 첫 줄 */
  material: string;
  /** 설명 (줄마다 한 항목, 동화별 PSD 줄 수에 맞춤) */
  description: string[];
  /** public/assets 기준 이미지 경로 (정면) */
  image: string;
  /** 호버·자동 전환 때 바뀌는 다른 각도 이미지 */
  angle?: string;
  /** 같은 제품의 사진 여러 장 (상세에서 제품 아래 작은 점으로 넘김 — 알라딘). 첫 장 = image */
  gallery?: string[];
  /** 상세 사진 자리 보정 [x, y] (PSD px) — 사진마다 구도가 달라 디자인 자리에 맞출 때 (라푼젤: 사슬 끝이 전등 둥근 선에 닿게) */
  nudge?: number[];
  /** 공식 레퍼런스 (기록용) */
  ref?: string;
  /** 제품 색 (기록용, 지금 화면에서는 안 씀) */
  tone?: string;
};

type ProductFile = { note?: string[]; products: Product[] };

const files: Record<Tale, ProductFile> = { cinderella, aladdin, mermaid, rapunzel };

export const products: Record<Tale, Product[]> = {
  cinderella: files.cinderella.products,
  aladdin: files.aladdin.products,
  mermaid: files.mermaid.products,
  rapunzel: files.rapunzel.products,
};
