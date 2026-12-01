// 1920×1080 스테이지 ↔ 2.5D 월드 좌표 변환
//
// 월드 단위 = PSD 픽셀. 카메라는 z = CAMERA_Z 에서 원점을 바라본다.
// z = 0 평면에서 1080px 높이가 정확히 화면 높이가 되도록 CAMERA_Z 를 정한다.
// 깊이가 다른 평면은 scale = (CAMERA_Z - z) / CAMERA_Z 로 보정해서
// 카메라가 기본 위치일 때 PSD와 똑같이 보이게 한다 (움직이면 패럴랙스 발생).

export const STAGE_W = 1920;
export const STAGE_H = 1080;
export const FOV = 35;
export const CAMERA_Z = STAGE_H / 2 / Math.tan(((FOV / 2) * Math.PI) / 180);

/**
 * 장면 프레임 크기. 씬마다 자기 PSD 비율을 유지한다.
 *   히어로_01·02 = 1920×980, 그 외(컬렉션·동화·상세) = 1920×1080
 */
export type StageFrame = {
  w: number;
  h: number;
  /**
   * "cover" = 화면을 빈틈없이 채움(넘치는 쪽은 잘림). 없으면 디자인 전체가 보이게(contain) — 아래 coverScale
   * "coverTall" = 화면이 디자인보다 세로로 길 때만 cover (신데렐라 — 시계가 방 그림의 원에 붙어 있어 배경만 키울 수 없음)
   */
  fit?: "cover" | "coverTall" | "coverWide";
  /**
   * coverWide: 넓은 화면은 가로를 디자인에 맞춤(위아래만 잘림), 세로로 긴 화면은 가운데 keepW(PSD px) 폭이 다 보이는 데까지 높이에 맞춤.
   * → 디자인 바깥(거울·키운 배경)이 거의 안 보이고 디자인 그대로 (2026-12-02 사용자 "디자인과 반드시 똑같이, 배경요소를 꼭 똑같이")
   */
  keepW?: number;
  /** cover / coverWide: 마우스 패럴랙스에 필요한 가장자리 여유 (PSD px, 세로는 × PARALLAX_Y). */
  pad?: number;
  /** 가로 화면에서 위쪽 디자인을 살릴 때 남길 패럴랙스 여유 (PSD px). */
  topInset?: number;
  /** 가로 화면에서 바닥을 살릴 때 남길 패럴랙스 여유 (PSD px). */
  bottomInset?: number;
};
/**
 * 상세 장면 프레임 (3D DetailWorld·DOM DetailClient·Stage 공통).
 * 인어공주02 (2026-12-02 사용자 "좌우 요소들을 복사 붙여넣기해서 좌우반전한 걸로 되어 있어 … 반응형 위가 빈공간"):
 *   넓은 화면 = 디자인 전체(아래 버튼까지) + 배경 그림만 키워 양옆 채움 (FILL "mermaid-detail") — coverWide 는 아래 버튼이 잘려서 안 씀
 *   세로로 긴 화면 = 화살표 두 개(384~1518)가 보이는 폭(keepW 1300)까지 높이에 맞춤 → 위 빈 곳이 거의 없음 (배경 그림이 캔버스 위로 120px 더 있음)
 */
export const detailFrame = (slug: string, w: number, h: number): StageFrame =>
  slug === "mermaid-detail" ? { w, h, fit: "coverTall", keepW: 1300 } : { w, h };
export const FRAME_1080: StageFrame = { w: 1920, h: 1080 };
/** 히어로_01·02: 제품·받침대가 없는 장면이라 통째로 cover (2026-12-01 사용자 "요소를 꽉 채워줘") */
export const FRAME_HERO: StageFrame = { w: 1920, h: 980, fit: "cover" };
/**
 * 컬렉션: 화면이 디자인보다 가로로 넓으면 가로를 디자인에 맞춤(위아래만 조금 잘림) — 2026-12-02 사용자 "양옆을 디자인처럼 할 수 없어?
 * 배경 요소를 디자인 파일이랑 똑같이 만들어야지. 왜 재창조해?" (전체를 줄여 넣고 남는 양옆을 거울 사본으로 채웠더니 같은 기둥이 뒤집혀 붙어 보였음.
 * PSD 레이어도 캔버스 밖 그림이 없음). 1920 폭이면 제품·보드도 디자인과 같은 1배. 세로로 긴 화면은 예전처럼 contain + 위 채우기
 */
// keepW = 늘 보여야 하는 가운데 폭 (PSD px) — 보드 4개(왼쪽 High Jewelry 301 ~ 오른쪽 Jewelry 1693) + 여유
export const FRAME_COLL: StageFrame = { w: 1920, h: 1080, fit: "coverWide", keepW: 1500 };

/** 마우스 패럴랙스 카메라 최대 이동 (월드 단위, 세로는 × PARALLAX_Y) — CameraRig */
export const PARALLAX = 28;
export const PARALLAX_Y = 0.6;

/**
 * 화면 맞춤 = **디자인 전체가 보이게 (contain)** — 2026-11-30 사용자 결정 ("신데렐라01 시계가 잘려, 모든 디자인이 브라우저보다 크게"
 * → 질문 → "디자인 전체 보이기"). 제품·받침대·글씨·버튼은 이 배율 그대로.
 * 2026-12-01 사용자 "요소를 꽉 채워줘. cover 로, 단 중요한 제품 나열되는 받침대는 확대하지 말고 배경 요소들만 확대해서 채워":
 *   화면이 디자인과 비율이 달라 남는 곳(양옆·위아래)은 **배경 레이어만** fillScale 배율로 키워 채운다
 *   (배경 목록은 lib/scene-layout.ts FILL, 그리기는 components/three/Fill.tsx). 히어로는 제품이 없어 통째로 cover (FRAME_HERO.fit)
 * zoom 1 이면 z=0 평면의 1080 월드 단위(=PSD px)가 화면 높이.
 */
export function coverZoom(viewW: number, viewH: number, frame: StageFrame = FRAME_1080) {
  return (coverScale(viewW, viewH, frame) * STAGE_H) / viewH;
}

/** DOM 에서 같은 맞춤: PSD 1px 이 화면 몇 px 인지 (디자인 전체가 들어가는 배율 = 작은 쪽, fit "cover" 면 큰 쪽) */
export function coverScale(viewW: number, viewH: number, frame: StageFrame = FRAME_1080) {
  const sx = viewW / frame.w, sy = viewH / frame.h;
  if (frame.fit === "cover" && frame.pad) {
    return Math.max(viewW / (frame.w - 2 * frame.pad), viewH / (frame.h - 2 * frame.pad * PARALLAX_Y));
  }
  if (frame.fit === "coverWide") {
    // 넓은 화면 = 가로 맞춤, 세로로 긴 화면 = keepW 폭이 보이는 데까지 높이에 맞춤 → 위 빈 곳이 거의 없음
    // (2026-12-02 컬렉션 "클로버 천막이 두개로 보여" — 위 빈 곳을 키운 홀로 채우다 깃발이 하나 더 보였음)
    const pad = frame.pad ?? 0;
    const px = viewW / (frame.w - 2 * pad), py = viewH / (frame.h - 2 * pad * PARALLAX_Y);
    if (px >= py) return px;
    return Math.max(px, Math.min(py, viewW / (frame.keepW ?? frame.w)));
  }
  // coverTall + keepW (인어공주02): 세로로 긴 화면에서 keepW 폭이 보이는 데까지만 높이에 맞춤
  if (frame.fit === "coverTall" && sx < sy && frame.keepW) return Math.max(sx, Math.min(sy, viewW / frame.keepW));
  const cover = frame.fit === "cover" || (frame.fit === "coverTall" && sx < sy);
  return cover ? Math.max(sx, sy) : Math.min(sx, sy);
}

/**
 * 화면이 디자인보다 세로로 길 때(브라우저를 좁게 줄인 경우) 디자인을 **화면 아래에 붙이기** 위해 내릴 양 (화면 px).
 * 2026-12-01 사용자 "브라우저 줄이는 반응형에도 배경이 꽉 차도록": 가운데에 두면 바위·계단·바닥 아래가 비었음 →
 * 바닥이 화면 아래 끝에 닿고, 남는 위쪽은 키운 배경(Fill)이 채운다. 3D 는 CameraRig(setViewOffset), DOM 은 Stage 가 같은 값으로 내림
 */
export function stageDrop(viewW: number, viewH: number, frame: StageFrame = FRAME_1080, scale = coverScale(viewW, viewH, frame)) {
  const gap = (viewH - frame.h * scale) / 2;
  if (gap < 0 && frame.topInset !== undefined) return Math.max(0, -gap - frame.topInset * scale);
  if (gap < 0 && frame.bottomInset !== undefined) return Math.min(0, gap + frame.bottomInset * scale);
  return Math.max(0, gap);
}

/**
 * 배경 채우기 배율: 배경 레이어를 anchor(PSD px) 기준으로 몇 배 키우면 화면(+패럴랙스 여유)을 빈틈없이 덮는지.
 * 1 이면 키울 필요 없음. anchor = 그 장면 제품이 놓인 바닥선 (배경과 받침대가 덜 어긋나게)
 * margin = 패럴랙스로 카메라가 움직일 때 드러나는 가장자리 여유 (PSD px, 세로는 × PARALLAX_Y)
 */
export function fillScale(viewW: number, viewH: number, frame: StageFrame, anchor: [number, number], margin = 0) {
  const s = coverScale(viewW, viewH, frame);
  // 화면이 보여 주는 범위 (PSD px). 세로로 긴 화면은 디자인을 아래에 붙이므로(stageDrop) 보이는 가운데가 위로 올라감
  const hx = viewW / s / 2 + margin;
  const hy = viewH / s / 2 + margin * PARALLAX_Y;
  const [ax, ay] = anchor;
  const cx = frame.w / 2, cy = frame.h / 2 - stageDrop(viewW, viewH, frame) / s;
  // 아래 끝은 패럴랙스 여유를 두지 않는다 — 기준점이 바닥선(아래 끝 근처)이라 여유 몇 px 에도 배율이 크게 튐 (아래는 바위·바닥 같은 앞 부품이 덮음)
  const bottom = cy + hy - margin * PARALLAX_Y;
  const need = (gap: number, room: number) => (room > 1 ? gap / room : 1);
  return Math.max(
    1,
    need(ax - (cx - hx), ax),
    need(cx + hx - ax, frame.w - ax),
    need(ay - (cy - hy), ay),
    need(bottom - ay, frame.h - ay),
  );
}

/**
 * UI 를 화면 안에 두기 위한 이동량 (PSD px). 디자인 전체가 보이므로 보통 0, 디자인 끝에 너무 붙은 UI 만
 *  - top: 이 PSD y 가 화면 위에서 margin 보다 가까우면 → down 만큼 아래로
 *  - bottom: 이 PSD y 가 화면 아래에서 margin 보다 가까우면 → up 만큼 위로 (인어공주02 버튼 아래 점 등)
 */
export function edgeShift(viewW: number, viewH: number, frame: StageFrame, top: number, bottom: number, margin = 24) {
  const s = coverScale(viewW, viewH, frame);
  const screenTop = viewH / 2 + (top - frame.h / 2) * s;
  const screenBottom = viewH / 2 + (bottom - frame.h / 2) * s;
  return {
    down: Math.max(0, (margin - screenTop) / s),
    up: Math.max(0, (screenBottom - (viewH - margin)) / s),
  };
}

/** PSD 박스(좌상단 기준) → 월드 위치/크기. canvasW/H 는 원본 PSD 크기 */
export function toWorld(
  box: { x: number; y: number; w: number; h: number },
  depth: number,
  canvasW = STAGE_W,
  canvasH = STAGE_H,
) {
  const s = (CAMERA_Z - depth) / CAMERA_Z;
  const cx = box.x + box.w / 2 - canvasW / 2;
  const cy = canvasH / 2 - (box.y + box.h / 2);
  return { x: cx * s, y: cy * s, z: depth, w: box.w * s, h: box.h * s, scale: s };
}
