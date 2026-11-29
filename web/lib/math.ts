// 연출 공용 계산 함수 (여정·동화 씬·상세가 함께 씀)

/** 0~1 로 자르기 */
export const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
/** 진행값 p 가 a → b 구간에서 0 → 1 (구간 밖은 0 또는 1) */
export const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** 이징 (3차) */
export const easeIn = (t: number) => t * t * t;
export const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/** 인덱스 → 0~1 의사 난수 (렌더 중 Math.random 금지 — React Compiler 린트) */
export const hash = (i: number) => {
  const x = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
