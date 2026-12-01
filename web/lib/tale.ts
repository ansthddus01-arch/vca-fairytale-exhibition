// 동화 씬(/[tale]) 공유 상태 — 3D(…World.tsx useFrame)와 DOM(TaleScene.tsx)이 함께 읽는다 (journey 와 같은 방식)

export const tale = {
  /** 호버 중인 제품 오브젝트 id (예: "lantern-center") */
  hovered: null as string | null,
  /** 클릭한 제품 오브젝트 id (확대 연출 중) */
  entering: null as string | null,
  /** 제품 확대 연출 0~1 */
  enter: 0,
  /** 등장 연출을 이미 본 동화 (상세에서 돌아오면 건너뜀) */
  introDone: null as string | null,
  /** 알라딘: 램프를 눌러 향수가 나타난 상태 (상세에서 돌아와도 유지) */
  lampOpened: false,
  /** 알라딘: 램프 클릭됨 → AladdinWorld 가 연출 시작 시각을 잡는다 */
  lampClicked: false,
};

/**
 * 알라딘 씬 DOM 글씨 자리 (3D → DOM). AladdinWorld 가 매 프레임 화면 좌표를 계산해 넣고,
 * AladdinLabels(DOM)가 그 자리에 그린다 (지금은 "lamp-hint" 램프 안내만 — 향수 정보 글씨는 2026-11-30 삭제)
 */
export const aladdinLabels: Record<string, { x: number; y: number; s: number; o: number }> = {};

if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
  (window as unknown as { __tale: typeof tale }).__tale = tale;
}

/** 상세(/[tale]/detail) 공유 상태: DetailClient(DOM) ↔ DetailWorld(3D) */
export const detail = {
  /** 들어올 때 테마 프레임 등장 0~1 (DetailClient 가 tween) */
  intro: 0,
  /** 테마 프레임 부유 y (월드 = PSD px, 위가 +). DOM 제품이 같이 움직이도록 공유 */
  float: 0,
};

/** 클릭 → 확대 연출 → 상세. detail = 제품 인덱스 (data/products/<동화>.json 순서) */
export const ENTER_PRODUCT = "vca:enter-product";
export type EnterProductDetail = { id: string; index: number };
