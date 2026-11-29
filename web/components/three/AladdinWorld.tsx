"use client";

import { useTexture } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { use, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { easeIn, easeInOut, easeOut, lerp, seg } from "@/lib/math";
import { assetUrl, loadLayout, type LayoutPart } from "@/lib/scene-layout";
import { CAMERA_Z } from "@/lib/stage";
import { useExperience } from "@/lib/store";
import { aladdinLabels, tale } from "@/lib/tale";
import { createSmokeMaterial } from "./fx/smokeMaterial";
import LayerPlane, { placeWorld, setGroupOpacity, setGroupTint } from "./LayerPlane";
import { baseOf, HitMaterial, PLANE_VERT, partsOf, productHit } from "./shared";

/**
 * 알라딘 씬 (SPEC 6-6, 사용자 메모 `세부 인터렉션 구성 내용.txt`)
 *  ① 처음: 향수 4개 숨김. 램프가 위아래로 살랑 흔들리며 클릭 유도 (호버 시 살짝 밝게)
 *  ② 램프 클릭: 뚜껑 들썩 → 주둥이에서 파란 리본 연기(smoke)가 뻗어 나감 → 오른쪽 제품 자리에 자욱한 연기(코드로 만든 연기,
 *     2026-11-27 사용자 결정 — PSD 에 자욱한 연기 그림 없음) → 연기가 걷히며 향수 등장
 *  ③ 향수 호버: 향수가 사라지고 뒤 하이라이트(가드니아 뒤 빛 그림을 다른 향수에도 같은 비율로) 위에 이름 + "오 드 퍼퓸" (AladdinLabels, 글씨는 투명도만)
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
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(map, vUv);
    // 진행 방향: 주로 가로(x), 아래→위 살짝. 끝은 부드럽게 (0.18 폭)
    float d = vUv.x * 0.85 + vUv.y * 0.15;
    float edge = uReveal * 1.2;
    float a = 1.0 - smoothstep(edge - 0.18, edge, d);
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
        uniforms: { map: { value: tex }, uReveal: { value: 0 }, uOpacity: { value: 1 }, uTint: { value: 1 }, uTime: { value: 0 } },
        transparent: true,
        depthWrite: false,
        depthTest: false,
      }),
    [tex],
  );
  const ref = useRef<THREE.ShaderMaterial>(null);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(() => {
    if (ref.current) ref.current.uniforms.uReveal.value = reveal.current;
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
  const frame = { w: layout.width, h: layout.height };
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3() }), []);

  const byId: Record<string, LayoutPart> = Object.fromEntries(layout.parts.map((p) => [p.id, p]));
  /** 하이라이트: 가드니아 뒤 빛 그림을 다른 향수에도 같은 비율·위치로 (호버 시 나타남) */
  const glows = useMemo(() => {
    const byId: Record<string, LayoutPart> = Object.fromEntries(layout.parts.map((p) => [p.id, p]));
    const glowSrc = byId["perfume-gardenia-glow"];
    const gardenia = byId["perfume-gardenia"];
    if (!glowSrc || !gardenia) return [] as LayoutPart[];
    const kx = glowSrc.w / gardenia.w, ky = glowSrc.h / gardenia.h;
    const dx = (glowSrc.x + glowSrc.w / 2 - (gardenia.x + gardenia.w / 2)) / gardenia.w;
    const dy = (glowSrc.y + glowSrc.h / 2 - (gardenia.y + gardenia.h / 2)) / gardenia.h;
    // 향수마다 [하이라이트, 하이라이트 속(core)]. core 는 호버 때만 같은 빛을 한 겹 더 (빛 그림이 옅어 향수가 사라지면
    // 글씨가 잘 안 읽혔음 — PSD 에선 밝은 향수병이 앞에 있어 환해 보였던 것). 가드니아는 하이라이트가 PSD 에 있으므로 core 만
    return PERFUMES.flatMap(([id]) => {
      const p = byId[id];
      const w = p.w * kx, h = p.h * ky;
      const cx = p.x + p.w / 2 + dx * p.w, cy = p.y + p.h / 2 + dy * p.h;
      const glow = { ...glowSrc, id: `glow-${id}`, x: cx - w / 2, y: cy - h / 2, w, h, depth: p.depth - 5, order: p.order - 0.5 };
      const core = { ...glow, id: `core-${id}`, x: cx - w * 0.4, y: cy - h * 0.4, w: w * 0.8, h: h * 0.8, order: p.order - 0.4 };
      return id === "perfume-gardenia" ? [core] : [glow, core];
    });
  }, [layout]);
  const glowOf = (pid: string) => (pid === "perfume-gardenia" ? "perfume-gardenia-glow" : `glow-${pid}`);

  const smokePart = byId.smoke;
  const parts = layout.parts.filter((p) => p.id !== "smoke");

  const box = (id: string) => {
    const p = byId[id] ?? glows.find((g) => g.id === id);
    return p ? placeWorld(p, p.depth, layout.width, layout.height) : null;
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
    state.camera.userData.parallax = tale.entering ? 0 : 1;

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

    // ③ 향수: 나타남 + 호버 시 사라지고 하이라이트·정보
    PERFUMES.forEach(([pid], i) => {
      const target = opened && !tale.entering && tale.hovered === pid ? 1 : 0;
      const h = (hover.current[pid] = lerp(hover.current[pid] ?? 0, target, 1 - Math.exp(-delta * 5)));
      const appear = seg(reveal, i * 0.12, 0.64 + i * 0.12); // 하나씩 차례로
      const float = Math.sin(t * 0.8 + i * 1.7) * 2 * appear; // 아주 잔잔한 부유
      for (const o of partsOf(g, pid)) {
        const b = baseOf(o);
        o.position.set(b.x, b.y + float + (1 - appear) * -20, b.z);
        setGroupOpacity(o, appear * (1 - h)); // 호버 시 향수가 사라짐
      }
      const gid = glowOf(pid);
      const base = pid === "perfume-gardenia" ? 1 : 0; // 가드니아 빛은 디자인대로 늘 보임
      for (const o of partsOf(g, gid)) {
        setGroupOpacity(o, appear * Math.max(base, h));
        setGroupTint(o, 1 + h * 0.15);
      }
      for (const o of partsOf(g, `core-${pid}`)) setGroupOpacity(o, appear * h); // 호버 때 하이라이트를 진하게
      // 정보 글씨 자리 = 하이라이트 중심 (화면 좌표). 크기 = PSD px 당 화면 px × (이 하이라이트 폭 / 가드니아 하이라이트 폭)
      // — 작은 향수는 하이라이트도 작아 글씨가 빛 밖(남색 하늘)으로 넘쳐 안 보였음 → 하이라이트에 맞춰 줄임
      const gb = box(gid);
      const gp = byId[gid] ?? glows.find((q) => q.id === gid);
      const gw = byId["perfume-gardenia-glow"]?.w ?? 367;
      if (gb && gp) {
        const c = toScreen(gb.x, gb.y, gb.z);
        const r = toScreen(gb.x + 100 * gb.scale, gb.y, gb.z);
        aladdinLabels[pid] = { x: c.x, y: c.y, s: ((r.x - c.x) / 100) * (gp.w / gw), o: h * appear };
      }
    });

    // ⑤ 루프
    for (const [id, amp, sp, ph] of [["lantern-big", 0.035, 0.9, 0], ["lantern-small", 0.045, 1.1, 1.3]] as const) {
      for (const o of partsOf(g, id)) {
        o.rotation.z = Math.sin(t * sp + ph) * amp; // 진자 (피벗 = 위쪽 고리)
        setGroupTint(o, 0.95 + 0.07 * (0.5 + 0.5 * Math.sin(t * 3.1 + ph * 2) * Math.sin(t * 1.7 + ph)));
      }
    }
    for (const o of partsOf(g, "stars")) setGroupTint(o, 0.85 + 0.2 * (0.5 + 0.5 * Math.sin(t * 1.3)));
    for (const o of partsOf(g, "ribbon")) setGroupOpacity(o, 0.7 + 0.3 * (0.5 + 0.5 * Math.sin(t * 0.9 + 1)));
    for (const o of partsOf(g, "cloud-tl")) {
      const b = baseOf(o);
      o.position.set(b.x + Math.sin(t * 0.12) * 10, b.y, b.z);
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
      {parts.map((p) => (
        <LayerPlane key={p.id} part={p} canvasW={layout.width} canvasH={layout.height} />
      ))}
      {glows.map((p) => (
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
        const b = box(pid);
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
