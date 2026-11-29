// 여정(/) 공유 상태 — tigris 식 스크롤 진행 (2026-11-27). 스크롤 진행률이 값을 scrub 하고, 위로 올리면 되감긴다.
//
//   intro      히어로_01 성 전경. 성문 펄스. 아래로 스크롤(또는 성문 클릭 = 자동 스크롤) →
//   entering   성문 쪽으로 확대 + 성문이 바깥으로 열림(은은한 빛) → 히어로_02 로 겹쳐 전환, 문구·"전시관 입장" 등장
//   opened     게이트에 머묾. 계속 스크롤(또는 "전시관 입장" 클릭) →
//   passing    문 통과 → 화이트 플래시
//   collection 컬렉션. 패널 클릭 → 동화 페이지
//
// 값(castle/gateIn/pass/coll)은 Journey.tsx 의 ScrollTrigger 타임라인이 정하고, enter 는 패널 클릭 시 시간 기반.
// DOM(Journey.tsx)과 3D(JourneyWorld.tsx useFrame)가 함께 읽는다. 리렌더 없이 공유하려고 mutable 객체로 둔다.

/**
 * 스크롤 길이·템포 (단위: 화면 1장 분량의 스크롤). tigris 처럼 느리고 묵직하게 — 사용자와 조정하는 값
 *   castle 성문 확대·열림·게이트 전환 / gateHold 게이트에 머묾 / pass 문 통과 / coll 컬렉션 도착
 *   scrub: 스크롤을 따라가는 지연(초) — 클수록 묵직 / autoScroll: 클릭 시 자동 스크롤 시간(초)
 */
const SEG = { castle: 3.2, gateHold: 1.2, pass: 2.4, coll: 1.6 };
export const JOURNEY = {
  seg: SEG,
  trackVh: 100 + (SEG.castle + SEG.gateHold + SEG.pass + SEG.coll) * 100,
  scrub: 1.4,
  autoScroll: 3.2,
};

export type JourneyStage = "intro" | "entering" | "opened" | "passing" | "collection";

export const journey = {
  stage: "intro" as JourneyStage,
  /** 성문 진입 0~1 (확대 + 성문 열림) */
  castle: 0,
  /** 게이트 등장 0~1 */
  gateIn: 0,
  /** 문 통과 0~1 */
  pass: 0,
  /** 컬렉션 도착 0~1 */
  coll: 0,
  /** 성문 위에 마우스가 있음 */
  castleHover: false,
  /** 호버 중인 컬렉션 패널 id */
  hovered: null as string | null,
  /** 클릭한 패널 id (진입 연출 중) */
  entering: null as string | null,
  /** 패널 진입 연출 0~1 */
  enter: 0,
  /** 컬렉션까지 한 번 도착함 → 동화에서 돌아오면 컬렉션 위치로 복원 */
  arrived: false,
};

/** 스크롤 값으로 단계 계산 (Journey 타임라인 onUpdate) */
export function stageFromValues(): JourneyStage {
  const j = journey;
  if (j.pass >= 0.999 || j.coll > 0.001) return "collection";
  if (j.pass > 0.001) return "passing";
  if (j.gateIn >= 0.999) return "opened";
  if (j.castle > 0.001) return "entering";
  return "intro";
}

// 개발 중 브라우저 콘솔/검사 스크립트에서 상태 확인용
if (typeof window !== "undefined" && process.env.NODE_ENV !== "production") {
  (window as unknown as { __journey: typeof journey }).__journey = journey;
}

/** 히어로_01(1920×980) 성 정문 중심·클릭 영역, 문짝이 바깥으로 열리는 각도(rad) */
export const CASTLE_DOOR = { x: 963, y: 698 };
export const CASTLE_DOOR_BOX = { x: 884, y: 600, w: 156, h: 160 };
export const CASTLE_SWING = 1.15;

/** 히어로_02 게이트 아치 중심 (은은한 빛·문 통과 방향) */
export const GATE_ARCH = { x: 960, y: 560 };

// (계산 함수 clamp01·seg·lerp·ease* 는 lib/math.ts 로 옮김 — 2026-11-29)

export const castleClickable = () => journey.stage === "intro";
export const panelsClickable = () => journey.stage === "collection" && journey.coll > 0.9 && !journey.entering;
