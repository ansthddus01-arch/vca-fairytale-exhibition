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

// (2026-11-30 인어공주 점을 버튼 아래로 옮기던 DOTS_BELOW_CTA 는 2026-12-01 삭제 — 사용자 "디자인 확인 후 위치 수정": 점은 PSD 자리)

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
  // 인어공주 (2026-11-30 사용자 "디자인에 있는 크기와 동일하게, 너무 작아"): 사진(1989×675)은 예전 두 짝용 넓은 캔버스
  // 가운데(x 765~1362, y 0~597)에 한 짝만 있어, PSD 제품 상자(283×273)에 통째로 넣으면 이어링이 85px 로 작아졌음.
  // → 이어링이 PSD 이어링 자리(837,315 ~ 1081,559 = 244px)에 같은 크기로 오도록: 배율 244/597, 상자 = 사진 전체
  mermaid: { x: 524.3, y: 315, w: 812.9, h: 275.9 },
  // 라푼젤 (2026-12-01 사용자 "제품 정면 이미지 위치 전등 가운데와 둥근 선에 맞춰서"): PSD 제품 자리(485,270,330×432)에서
  // 클로버 가운데(사진 x 294)를 전등 가운데(x 637.5 — 안쪽 둥근 선 좌우 대칭점)로 +5.
  // 제품마다 사슬 끝 높이가 달라 세로는 제품 데이터 nudge 로 더 맞춤 (data/products/rapunzel.json)
  // 전등을 내린 만큼(DETAIL_FRAME_SHIFT) +15
  rapunzel: { x: 490, y: 285, w: 330, h: 432 },
};

/**
 * 상세 테마 프레임(3D)을 세로로 옮김 (PSD px, + = 아래).
 * 2026-12-01 사용자 "라푼젤02 전등만 10~20px 내려줘" → 15. (전등은 처음 추출 때 뒷배경에 합쳐져 있었음 — "그룹 1"(별)을 가리키던 규칙을
 * "그룹 6"으로 고쳐 2026-12-01 재추출, tools/extract_config.py). 전등 안 제품 자리·둥근 선 자르기도 같은 만큼
 */
export const DETAIL_FRAME_SHIFT: Partial<Record<Tale, number>> = { rapunzel: 15 };

/**
 * 제품 사진을 이 모양 안쪽만 보이게 자름 (PSD px 꼭짓점, 캔버스 기준).
 * 라푼젤: 전등 안쪽 둥근 선 아래만 — 사슬이 둥근 선에서 내려오는 것처럼 (사진마다 사슬 끝 높이가 달라 선 밖으로 삐져나오거나 선 아래에서 끊겼었음).
 * 둥근 선 = 상세 PSD 에서 잰 금빛 선 위끝 + 2 (선 가운데)
 */
const ARCH: [number, number][] = [
  [360, 425], [375, 380], [390, 352], [405, 331], [420, 316], [435, 303], [450, 291], [465, 282], [480, 274], [495, 267],
  [510, 261], [525, 255], [540, 251], [555, 247], [570, 244], [585, 241], [615, 238], [637, 237], [660, 238], [690, 241],
  [705, 243], [720, 246], [735, 250], [750, 254], [765, 259], [780, 265], [795, 272], [810, 280], [825, 288], [840, 298],
  [855, 313], [870, 327], [885, 347], [900, 374], [915, 421],
];
export const DETAIL_IMAGE_CLIP: Partial<Record<Tale, [number, number][]>> = {
  rapunzel: [[340, 1080], ...ARCH.map(([x, y]): [number, number] => [x, y + 2 + 15]), [935, 1080]],
};
