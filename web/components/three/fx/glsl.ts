// 셰이더 공용 조각

/** 평면 셰이더 공용 vertex (uv 만 넘김) — 계단 윤슬·리본 연기·유리 반사·코드 연기 등 */
export const PLANE_VERT = /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`;
