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
export type StageFrame = { w: number; h: number };
export const FRAME_1080: StageFrame = { w: 1920, h: 1080 };
export const FRAME_HERO: StageFrame = { w: 1920, h: 980 };

/**
 * 뷰포트를 장면 프레임(기본 1920×1080)으로 꽉 채우는(cover) 카메라 zoom.
 * zoom 1 이면 z=0 평면의 1080 월드 단위(=PSD px)가 화면 높이.
 * → 프레임 높이가 화면 높이를, 프레임 폭이 화면 폭을 모두 덮도록 큰 쪽을 고른다.
 */
export function coverZoom(viewW: number, viewH: number, frame: StageFrame = FRAME_1080) {
  const aspect = viewW / viewH;
  return Math.max(STAGE_H / frame.h, (STAGE_H * aspect) / frame.w);
}

/** DOM 에서 같은 cover: PSD 1px 이 화면 몇 px 인지 (= vh × zoom / 1080) */
export function coverScale(viewW: number, viewH: number, frame: StageFrame = FRAME_1080) {
  return Math.max(viewW / frame.w, viewH / frame.h);
}

/**
 * cover 로 위아래가 잘릴 때 UI 를 화면 안에 두기 위한 이동량 (PSD px).
 *  - top: 이 PSD y 가 화면 위에서 margin 보다 가까우면 → down 만큼 아래로
 *  - bottom: 이 PSD y 가 화면 아래에서 margin 보다 가까우면 → up 만큼 위로
 * (사용자 화면 1906×925 처럼 PSD 보다 가로로 넓으면 위아래가 잘림. 상세 점이 사라졌던 문제 → 닫기·하단 문구까지 확장)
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
