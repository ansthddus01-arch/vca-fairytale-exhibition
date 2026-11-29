import type { Tale } from "@/lib/scenes";

// 상세 화면 설정 (버튼·점 색, 제품 사진 상자). 제품 정보(이름·설명·사진)는 data/products/<동화>.json

/**
 * 상세 CTA: 모든 동화에서 [장바구니 추가](외곽선) + [전화 주문](채움) 으로 통일.
 * 버튼은 DOM 으로 그린다 (PSD 181×57, Pretendard Medium 20px, 자간 -25).
 * 색은 각 상세 PSD의 버튼 텍스트/도형 색. 신데렐라는 원래 옵션 버튼(18K 로즈 골드) 자리를 전화 주문으로 대체.
 *   line = 외곽선 버튼 선·글씨 / fill = 채움 버튼 바탕 / fillText = 채움 버튼 글씨
 *   dots = 맨 아래 제품 넘기기 점 색 (없으면 line)
 */
export const CTA = {
  labels: { cart: "장바구니 추가", phone: "전화 주문" },
  theme: {
    cinderella: { line: "#fdf1ca", fill: "#fdf1ca", fillText: "#02224a", dots: "#031e56" }, // 점은 금색 받침대 위라 PSD 남색
    aladdin: { line: "#113b8f", fill: "#113b8f", fillText: "#fff6c8", dots: "#ecd186" }, // 어두운 배경 위라 점은 PSD 금색 (사진 넘기기 점은 line 남색)
    mermaid: { line: "#fdf1ca", fill: "#fdf1ca", fillText: "#02224a" },
    rapunzel: { line: "#fdf1ca", fill: "#fdf1ca", fillText: "#02224a" },
  } satisfies Record<Tale, { line: string; fill: string; fillText: string; dots?: string }>,
} as const;

/**
 * 상세 제품 사진 상자 (PSD px). 없으면 상세 PSD 의 product 부품 자리.
 * 사진 파일의 가로세로 비율과 같아야 한다 (사진은 상자 안에 꽉 차게 그려짐).
 */
export const DETAIL_IMAGE_BOX: Partial<Record<Tale, { x: number; y: number; w: number; h: number }>> = {
  // 알라딘: 사진 2장(정면·꽃 클로즈업)을 같은 상자에 — 향수 자리(623,389,176×390)를 감싸고 오른쪽 문구 앞까지
  aladdin: { x: 531, y: 374, w: 360, h: 420 },
  // 신데렐라: PSD 제품 자리(844,237,233×368)를 좌우 50px 넓힘 — 시계 사진(999×1104)이 비스듬한 컷의 스트랩까지 담도록
  // (tools/prepare_products.py WATCH_PAD 150 = 50px×3 와 같아야 함). 모든 사진의 다이얼 중심이 같은 자리
  cinderella: { x: 794, y: 237, w: 333, h: 368 },
};
