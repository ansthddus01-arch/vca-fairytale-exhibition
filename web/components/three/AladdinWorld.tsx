"use client";

import { useTexture } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { use, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { easeIn, easeInOut, easeOut, lerp, seg } from "@/lib/math";
import { assetUrl, loadLayout, type LayoutPart } from "@/lib/scene-layout";
import { CAMERA_Z, PARALLAX, PARALLAX_Y, STAGE_H } from "@/lib/stage";
import { useExperience } from "@/lib/store";
import { aladdinLabels, tale } from "@/lib/tale";
import { createSmokeMaterial } from "./fx/smokeMaterial";
import { ScenePlanes } from "./Fill";
import LayerPlane, { placeWorld, setGroupOpacity, setGroupTint } from "./LayerPlane";
import { baseOf, HitMaterial, PLANE_VERT, partsOf, productHit } from "./shared";

/**
 * 알라딘 씬 (SPEC 6-6, 사용자 메모 `세부 인터렉션 구성 내용.txt`)
 *  ① 처음: 향수 4개 숨김. 램프가 위아래로 살랑 흔들리며 클릭 유도 (호버 시 살짝 밝게)
 *  ② 램프 클릭: 뚜껑 들썩 → 주둥이에서 파란 리본 연기(smoke)가 뻗어 나감 → 오른쪽 제품 자리에 자욱한 연기(코드로 만든 연기,
 *     2026-11-27 사용자 결정 — PSD 에 자욱한 연기 그림 없음) → 연기가 걷히며 향수 등장
 *  ③ 향수 호버 (2026-11-30 사용자 "인어공주01 호버 연기처럼"): 호버한 향수 뒤에서 금빛 연기(인어공주 fog 그림)가
 *     스멀스멀 올라오며 나타나고, 향수는 살짝 떠오르며 밝아짐. 마우스를 떼면 연기가 위로 흩어짐. (예전: 향수가 사라지고 이름 글씨 — 삭제)
 *  ④ 향수 클릭: 그 향수로 확대 → 상세 (TaleScene)
 *  ⑤ 루프: 전등 2개 진자 + 불빛 깜빡임, 별·금빛 가루 반짝임, 왼쪽 위 구름 흐름
 * 상세에서 돌아오면 향수가 나타난 상태 그대로 (tale.lampOpened)
 */

/** [향수, data/products/aladdin.json 순서] */
const PERFUMES: [string, number][] = [
  ["perfume-gardenia", 0],
  ["perfume-fleur", 1],
  ["perfume-california", 2],
  ["perfume-rose", 3],
];
const LAMP = ["lamp", "lamp-lid"]; // 흔들리는 램프 몸통 (partsOf 가 lamp__2 조각도 함께 모음. 받침대 lamp-base 는 고정)
/** 램프 클릭 연출 시간표 (초) */
const T = {
  lid: [0, 0.6], // 뚜껑 들썩
  ribbon: [0.25, 2.0], // 리본 연기 뻗어 나감
  fogIn: [1.3, 2.6], // 자욱한 연기 퍼짐
  fogOut: [3.3, 4.9], // 연기 걷힘
  reveal: [3.4, 4.6], // 향수 나타남
  end: 5.0,
};
/**
 * "램프를 클릭하세요!" 안내: 글씨 중심 (PSD px). 램프 주둥이 끝(536,782 — 연기가 나오는 입구) 바로 오른쪽 위
 * (2026-11-29 사용자 "연기 나오는 입구 쪽으로"). 들어온 뒤 delay 초에 나타남
 */
const HINT = { x: 600, y: 735, delay: 1.0 };
/** 전시대 바위 윗면 불빛 (extract_config "light-display-N", 바위 윗면 모양으로 스텐실) — 연기와 함께 등장 */
const LIGHTS = ["light-display-1", "light-display-2", "light-display-3", "light-display-6"];
/**
 * 향수 호버 연기: 인어공주 조개 뒤 연기 그림(mermaid/fog.webp, 1075×802)을 향수 뒤에.
 * 폭 = 향수병 높이 × w, 가운데 = 병 가운데에서 아래로 병 높이 × dy. order = 모든 향수보다 뒤 (향수끼리 겹쳐도 연기가 병을 덮지 않게),
 * 그리는 순서는 아래 PERFUME_DISPLAY (그 향수 전시대 전체 뒤).
 * 2026-11-30 사용자 "받침대랑 떨어지게 말고 최대한 그 아래에서 위로 올라오는 것처럼 겹쳐서 빈 공간 없게":
 *   예전(dy 0.1, w 1.35)은 연기가 병 가운데쯤에 떠 받침대와 사이가 비었음 → 가운데를 병 바닥 가까이(0.4), 조금 넓게(1.6)
 */
const HOVER_FOG = { file: "mermaid/fog.webp", ratio: 802 / 1075, w: 1.6, dy: 0.4 };
const MOUSE_SWAY = 0.5;
const SKY_ANCHORS = new Set(["lantern-big", "lantern-small", "moon", "stars", "cloud-tl"]);
/**
 * 향수가 놓인 전시대 번호 — 연기는 그 전시대(바위 display-N·불빛·원판 전부)의 **가장 뒤 부품보다 뒤**에 그림.
 * 2026-11-30 사용자: "받침대 가리지 않게 뒤로" → 원판 뒤로 했더니 바위 받침대 위로는 보였음 ("받침대 있는 부분은 연기가 안 보이도록")
 */
const PERFUME_DISPLAY: Record<string, number> = {
  "perfume-gardenia": 1,
  "perfume-fleur": 2,
  "perfume-california": 6,
  "perfume-rose": 3,
};
/** 원래 PSD 상자 (공식 사진 교체로 넓힌 pad 를 뺌) */
const inner = (p: LayoutPart): LayoutPart => (p.pad ? { ...p, x: p.x + p.pad, y: p.y + p.pad, w: p.w - 2 * p.pad, h: p.h - 2 * p.pad } : p);
/** 자욱한 연기 자리 (PSD px): 오른쪽 향수·전시대 영역 */
const FOG = { cx: 1430, cy: 560, w: 1250, h: 900, depth: -10, order: 460 };

const hit = {
  ...productHit({
    // 램프는 열기 전에만, 향수는 나타난 뒤에만 호버 / 향수 클릭도 나타난 뒤에만
    canHover: (id) => (id === "lamp" ? !(tale.lampOpened || tale.lampClicked) : tale.lampOpened),
    canClick: () => tale.lampOpened,
  }),
  lamp: (e: ThreeEvent<MouseEvent>) => {
    if (tale.entering || tale.lampOpened || tale.lampClicked) return;
    e.stopPropagation();
    tale.lampClicked = true;
    tale.hovered = null;
    document.body.style.cursor = "";
  },
};

/* ── 리본 연기: 램프 주둥이(왼쪽 아래)에서 오른쪽 위로 뻗어 나가게 드러남 ── */
const revealFrag = /* glsl */ `
  uniform sampler2D map; uniform float uReveal; uniform float uOpacity; uniform float uTint; uniform float uTime;
  uniform float uTopUv; uniform float uFade; // 세로로 긴 화면: 디자인 맨 위(uTopUv)에서 아래 uFade 만큼 부드럽게 사라짐 (0 = 끔)
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(map, vUv);
    // 진행 방향: 주로 가로(x), 아래→위 살짝. 끝은 부드럽게 (0.18 폭)
    float d = vUv.x * 0.85 + vUv.y * 0.15;
    float edge = uReveal * 1.2;
    float a = 1.0 - smoothstep(edge - 0.18, edge, d);
    if (uFade > 0.0) a *= 1.0 - smoothstep(uTopUv - uFade, uTopUv, vUv.y);
    gl_FragColor = vec4(c.rgb * uTint, c.a * a * uOpacity);
    #include <colorspace_fragment>
  }
`;


function RevealSmoke({ part, canvasW, canvasH, reveal }: { part: LayoutPart; canvasW: number; canvasH: number; reveal: { current: number } }) {
  const tex = useTexture(assetUrl(part.file), (t) => {
    (t as THREE.Texture).colorSpace = THREE.SRGBColorSpace;
    (t as THREE.Texture).generateMipmaps = false;
    (t as THREE.Texture).minFilter = THREE.LinearFilter;
  });
  const w = placeWorld(part, part.depth, canvasW, canvasH);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: PLANE_VERT,
        fragmentShader: revealFrag,
        uniforms: {
          map: { value: tex },
          uReveal: { value: 0 },
          uOpacity: { value: 1 },
          uTint: { value: 1 },
          uTime: { value: 0 },
          uTopUv: { value: 1 + part.y / part.h }, // 디자인 맨 위(y=0)의 텍스처 v (그림 위끝이 y −8 이라 1 보다 조금 작음)
          uFade: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
        depthTest: false,
      }),
    [tex, part.y, part.h],
  );
  const ref = useRef<THREE.ShaderMaterial>(null);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((state) => {
    if (!ref.current) return;
    ref.current.uniforms.uReveal.value = reveal.current;
    // 세로로 긴 화면은 디자인 위로도 하늘이 보여 리본 연기 위끝이 가로로 잘려 보였음 (2026-12-01 사용자 캡처) → 위 160px 부드럽게
    const tall = state.size.width / state.size.height < canvasW / canvasH;
    ref.current.uniforms.uFade.value = tall ? 160 / part.h : 0;
  });
  return (
    <group name={part.id} position={[w.x, w.y, w.z]}>
      <mesh renderOrder={part.order}>
        <planeGeometry args={[w.w, w.h]} />
        <primitive ref={ref} object={mat} attach="material" />
      </mesh>
    </group>
  );
}

function DenseFog({ canvasW, canvasH }: { canvasW: number; canvasH: number }) {
  const w = placeWorld({ x: FOG.cx - FOG.w / 2, y: FOG.cy - FOG.h / 2, w: FOG.w, h: FOG.h }, FOG.depth, canvasW, canvasH);
  const mat = useMemo(() => createSmokeMaterial(FOG.w, FOG.h), []);
  const ref = useRef<THREE.ShaderMaterial>(null);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((s) => {
    if (ref.current) ref.current.uniforms.uTime.value = s.clock.elapsedTime;
  });
  return (
    <group name="dense-fog" position={[w.x, w.y, w.z]}>
      <mesh renderOrder={FOG.order}>
        <planeGeometry args={[w.w, w.h]} />
        <primitive ref={ref} object={mat} attach="material" />
      </mesh>
    </group>
  );
}

export default function AladdinWorld() {
  const layout = use(loadLayout("aladdin"));
  const groupRef = useRef<THREE.Group>(null);
  const startT = useRef<number | null>(null);
  const lampT = useRef<number | null>(null); // 램프 클릭 연출 시작 시각
  const ribbon = useRef(0); // 리본 연기 드러남 0~1
  const hover = useRef<Record<string, number>>({});
  const fogRise = useRef<Record<string, number>>({}); // 향수별 연기 피어오름 0~1
  const frame = { w: layout.width, h: layout.height, fit: "coverWide", keepW: 1820, pad: 16, bottomInset: 44 } as const;
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3() }), []);

  const byId: Record<string, LayoutPart> = Object.fromEntries(layout.parts.map((p) => [p.id, p]));
  // 리사이즈가 재질을 갱신해도 애니메이션 중인 위치를 기준점으로 다시 읽지 않는다.
  const skyAnchors = useMemo(() => new Map(
    layout.parts.filter((part) => SKY_ANCHORS.has(part.id)).map((part) => {
      const [x, y] = part.pivot ?? [part.x + part.w / 2, part.y + part.h / 2];
      const anchor = placeWorld({ x, y, w: 0, h: 0 }, part.depth, layout.width, layout.height);
      return [part.id, anchor] as const;
    }),
  ), [layout]);
  /** 향수마다 뒤 연기 부품 `fog-<향수>` (평소 숨김) */
  const fogs = useMemo(() => {
    const byId: Record<string, LayoutPart> = Object.fromEntries(layout.parts.map((p) => [p.id, p]));
    return PERFUMES.flatMap(([id]) => {
      if (!byId[id]) return [];
      const p = inner(byId[id]);
      const w = p.h * HOVER_FOG.w, h = w * HOVER_FOG.ratio;
      const cx = p.x + p.w / 2, cy = p.y + p.h / 2 + p.h * HOVER_FOG.dy;
      const n = PERFUME_DISPLAY[id];
      const stand = layout.parts.filter((q) => q.id.startsWith(`display-${n}`) || q.id.startsWith(`light-display-${n}`));
      const order = stand.length ? Math.min(...stand.map((q) => q.order)) - 0.5 : p.order - 0.5;
      return [{ ...p, id: `fog-${id}`, file: HOVER_FOG.file, x: cx - w / 2, y: cy - h / 2, w, h, depth: p.depth - 5, order, pad: undefined, layers: 1 }];
    });
  }, [layout]);

  const smokePart = byId.smoke;
  const parts = layout.parts.filter((p) => p.id !== "smoke");

  const box = (id: string, useInner = false) => {
    const p = byId[id];
    return p ? placeWorld(useInner ? inner(p) : p, p.depth, layout.width, layout.height) : null;
  };

  useFrame((state, delta) => {
    const g = groupRef.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const ready = useExperience.getState().ready;
    if (startT.current === null && ready) {
      startT.current = t;
      tale.introDone = "aladdin";
      tale.entering = null;
      tale.enter = 0;
      tale.hovered = null;
    }
    const k = 1 - Math.exp(-delta * 6);
    state.camera.userData.frame = frame;
    // 오른쪽 전등이 화면 밖으로 나가지 않도록 마우스 이동 폭을 줄인다.
    state.camera.userData.parallax = tale.entering ? 0 : MOUSE_SWAY;

    // ② 램프 클릭 연출 진행도
    if (tale.lampClicked && lampT.current === null) lampT.current = t;
    const since = lampT.current === null ? -1 : t - lampT.current;
    if (since >= T.end && !tale.lampOpened) tale.lampOpened = true;
    const opened = tale.lampOpened;
    const P = (r: number[]) => (opened ? 1 : since < 0 ? 0 : seg(since, r[0], r[1]));
    const fogIn = easeOut(P(T.fogIn));
    const fogOut = easeInOut(P(T.fogOut));
    const reveal = easeOut(P(T.reveal));
    ribbon.current = easeInOut(P(T.ribbon));

    // ① 램프: 열기 전엔 위아래 살랑 (클릭 유도), 호버 시 살짝 밝게. 뚜껑은 클릭 때 들썩
    const lampH = (hover.current.lamp = lerp(hover.current.lamp ?? 0, tale.hovered === "lamp" ? 1 : 0, k));
    const invite = opened ? 0 : 1 - P(T.ribbon);
    const bob = Math.sin(t * 2.2) * 5 * invite;
    const lid = P(T.lid);
    const lidPop = Math.sin(lid * Math.PI) * 14; // 위로 들썩했다 제자리
    for (const id of LAMP) {
      for (const o of partsOf(g, id)) {
        const b = baseOf(o);
        o.position.set(b.x, b.y + bob + (id === "lamp-lid" ? lidPop : 0), b.z);
        o.rotation.z = id === "lamp-lid" ? Math.sin(lid * Math.PI) * 0.12 : 0;
        setGroupTint(o, 1 + lampH * 0.1);
      }
    }

    /** 월드(그룹 기준) → 화면 px (DOM 글씨 자리) */
    const toScreen = (x: number, y: number, z: number) => {
      tmp.a.set(x, y, z).applyMatrix4(g.matrixWorld).project(state.camera);
      return { x: (tmp.a.x * 0.5 + 0.5) * state.size.width, y: (-tmp.a.y * 0.5 + 0.5) * state.size.height };
    };

    // "램프를 클릭하세요!" 안내 (2026-11-29 사용자 요청) — 램프 위, 화면 좌표만 넘김 (그리기는 AladdinLabels).
    // 글씨는 움직이지 않음: 램프 흔들림(bob)은 따라가지 않고, 투명도만 은은하게 숨쉬듯. 램프를 누르면 0.4초에 사라짐
    const lampDepth = byId.lamp?.depth;
    if (lampDepth !== undefined) {
      const at = placeWorld({ x: HINT.x, y: HINT.y, w: 0, h: 0 }, lampDepth, layout.width, layout.height); // 램프와 같은 깊이 (패럴랙스도 같이)
      const hint = toScreen(at.x, at.y, at.z);
      const s = (toScreen(at.x + 100 * at.scale, at.y, at.z).x - hint.x) / 100; // 화면 px / PSD px
      const sinceIn = startT.current === null ? 0 : t - startT.current;
      const show = seg(sinceIn, HINT.delay, HINT.delay + 1) * (opened ? 0 : since < 0 ? 1 : 1 - seg(since, 0, 0.4)) * (1 - tale.enter);
      const breathe = 0.65 + 0.35 * (0.5 + 0.5 * Math.sin(t * 1.6));
      aladdinLabels["lamp-hint"] = { x: hint.x, y: hint.y, s, o: show * breathe };
    }

    // 전시대 바위 위 불빛 웅덩이: 램프 클릭 전엔 숨김 → 자욱한 연기가 퍼질 때 함께 나타남 (2026-11-29 사용자 요청
    // "연기 뒤에 있는 불빛들은 연기 나오면서 같이 등장"). 상세에서 돌아와 이미 열린 상태면 그대로 보임
    for (const id of LIGHTS) for (const o of partsOf(g, id)) setGroupOpacity(o, fogIn);

    // 리본 연기: 클릭 전엔 숨김 (드러남은 RevealSmoke 셰이더)
    for (const o of partsOf(g, "smoke")) setGroupOpacity(o, ribbon.current > 0.001 ? 1 : 0);

    // 자욱한 연기: 퍼졌다가 걷힘
    const fog = g.getObjectByName("dense-fog");
    if (fog) {
      const mesh = fog.children[0] as THREE.Mesh;
      (mesh.material as THREE.ShaderMaterial).uniforms.uOpacity.value = fogIn * (1 - fogOut);
      fog.visible = fogIn * (1 - fogOut) > 0.001;
      const b = baseOf(fog);
      fog.position.set(b.x - (1 - fogIn) * 60 + fogOut * 40, b.y + fogOut * 30, b.z); // 왼쪽(램프 쪽)에서 밀려와 위로 걷힘
    }

    // ③ 향수: 나타남 + 호버 시 살짝 떠오르며 밝아지고, 뒤에서 금빛 연기가 피어오름 (인어공주 조개 연기와 같은 템포:
    //    나타날 땐 아래 60px(× 크기)에서 스멀스멀 약 2~2.5초, 떼면 계속 위로 올라가며 약 0.6초에 흩어짐)
    for (const o of partsOf(g, "perfume-gardenia-glow")) setGroupOpacity(o, easeOut(seg(reveal, 0, 0.64))); // 디자인의 가드니아 뒤 빛 (늘 보임)
    PERFUMES.forEach(([pid], i) => {
      const target = opened && !tale.entering && tale.hovered === pid ? 1 : 0;
      const h = (hover.current[pid] = lerp(hover.current[pid] ?? 0, target, k));
      const appear = seg(reveal, i * 0.12, 0.64 + i * 0.12); // 하나씩 차례로
      const float = Math.sin(t * 0.8 + i * 1.7) * 2 * appear; // 아주 잔잔한 부유
      for (const o of partsOf(g, pid)) {
        const b = baseOf(o);
        // 나타날 때 아래에서 올라오지 않고 제자리에서 투명도만 (2026-12-01 "제품 위치랑 받침대 위치랑 안 맞아" — 올라오는 도중엔 받침대보다 낮아 보였음)
        o.position.set(b.x, b.y + float + h * 4, b.z);
        setGroupOpacity(o, appear);
        setGroupTint(o, 1 + h * 0.08);
      }
      const rise = (fogRise.current[pid] = lerp(fogRise.current[pid] ?? 0, target, 1 - Math.exp(-delta * (target ? 1.9 : 6))));
      const f = easeInOut(rise);
      const s = (byId[pid] ? inner(byId[pid]).h : 383) / 383; // 가드니아 높이 기준 크기 비율
      for (const o of partsOf(g, `fog-${pid}`)) {
        const b = baseOf(o);
        const lift = (target ? -1 : 1) * (1 - f) * 60 * s; // 월드 y: 음수 = 아래
        o.position.set(b.x + Math.sin(t * 0.27 + i) * 3 * s * f, b.y + lift + float + Math.sin(t * 0.4 + i) * 2 * s * f, b.z);
        o.scale.set(1, 0.9 + 0.1 * f, 1); // 피어오르며 세로로 살짝 늘어남
        setGroupOpacity(o, (target ? lerp(0.2, 1, f) : f) * appear);
      }
    });

    // 넓은 화면에서도 하늘 장식의 PSD 상단 기준 위치를 유지한다.
    const camera = state.camera as THREE.PerspectiveCamera;
    const visibleHeight = STAGE_H / camera.zoom;
    const drop = (camera.userData.drop as number | undefined) ?? 0;
    const topCrop = Math.max(0, (layout.height - visibleHeight) / 2 - drop * visibleHeight / state.size.height);

    // ⑤ 루프
    for (const [id, amp, sp, ph] of [["lantern-big", 0.035, 0.9, 0], ["lantern-small", 0.045, 1.1, 1.3]] as const) {
      for (const o of partsOf(g, id)) {
        const b = skyAnchors.get(o.name);
        if (!b) continue;
        o.position.y = b.y - Math.max(0, topCrop - 9) * (CAMERA_Z - b.z) / CAMERA_Z;
        o.rotation.z = Math.sin(t * sp + ph) * amp; // 진자 (피벗 = 위쪽 고리)
        setGroupTint(o, 0.95 + 0.07 * (0.5 + 0.5 * Math.sin(t * 3.1 + ph * 2) * Math.sin(t * 1.7 + ph)));
      }
    }
    for (const id of ["moon", "stars"]) {
      for (const o of partsOf(g, id)) {
        const b = skyAnchors.get(o.name);
        if (!b) continue;
        o.position.y = b.y - topCrop * (CAMERA_Z - b.z) / CAMERA_Z;
        if (id === "stars") setGroupTint(o, 0.85 + 0.2 * (0.5 + 0.5 * Math.sin(t * 1.3)));
      }
    }
    for (const o of partsOf(g, "ribbon")) setGroupOpacity(o, 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.9 + 1)));
    for (const o of partsOf(g, "cloud-tl")) {
      const b = skyAnchors.get(o.name);
      if (!b) continue;
      const mouseTravel = PARALLAX * PARALLAX_Y * MOUSE_SWAY;
      const cropOffset = topCrop * (CAMERA_Z - b.z) / CAMERA_Z;
      o.position.set(b.x + Math.sin(t * 0.12) * 10, b.y - cropOffset + mouseTravel, b.z);
    }

    // ④ 클릭한 향수로 확대
    const e = easeIn(tale.enter);
    const sel = tale.entering ? box(tale.entering) : null;
    if (sel) g.position.set(-sel.x * e, -sel.y * e, e * (CAMERA_Z - sel.z - 420));
    else g.position.set(0, 0, 0);
  });

  const lampBox = (() => {
    const ps = ["lamp", "lamp__2", "lamp-lid"].map((id) => byId[id]).filter(Boolean);
    if (!ps.length) return null;
    const x0 = Math.min(...ps.map((p) => p.x)), y0 = Math.min(...ps.map((p) => p.y));
    const x1 = Math.max(...ps.map((p) => p.x + p.w)), y1 = Math.max(...ps.map((p) => p.y + p.h));
    return placeWorld({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, byId.lamp.depth, layout.width, layout.height);
  })();

  return (
    <group ref={groupRef} name="aladdin">
      <ScenePlanes slug="aladdin" parts={parts} canvasW={layout.width} canvasH={layout.height} />
      {fogs.map((p) => (
        <LayerPlane key={p.id} part={p} canvasW={layout.width} canvasH={layout.height} />
      ))}
      {smokePart && <RevealSmoke part={smokePart} canvasW={layout.width} canvasH={layout.height} reveal={ribbon} />}
      <DenseFog canvasW={layout.width} canvasH={layout.height} />
      {/* 램프 클릭 영역 */}
      {lampBox && (
        <mesh position={[lampBox.x, lampBox.y, lampBox.z + 1]} onPointerOver={hit.over("lamp")} onPointerMove={hit.over("lamp")} onPointerOut={hit.out("lamp")} onClick={hit.lamp}>
          <planeGeometry args={[lampBox.w, lampBox.h]} />
          <HitMaterial />
        </mesh>
      )}
      {/* 향수 클릭·호버 영역 */}
      {PERFUMES.map(([pid, index]) => {
        const b = box(pid, true);
        if (!b) return null;
        return (
          <mesh key={pid} position={[b.x, b.y, b.z + 1]} onPointerOver={hit.over(pid)} onPointerMove={hit.over(pid)} onPointerOut={hit.out(pid)} onClick={hit.click(pid, index)}>
            <planeGeometry args={[b.w * 1.1, b.h]} />
            <HitMaterial />
          </mesh>
        );
      })}
    </group>
  );
}
