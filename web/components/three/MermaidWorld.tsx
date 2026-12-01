"use client";

import { useFrame } from "@react-three/fiber";
import { use, useMemo, useRef } from "react";
import * as THREE from "three";
import { easeIn, easeInOut, hash, lerp, seg } from "@/lib/math";
import { loadLayout, type LayoutPart } from "@/lib/scene-layout";
import { CAMERA_Z, type StageFrame } from "@/lib/stage";
import { useExperience } from "@/lib/store";
import { tale } from "@/lib/tale";
import { ScenePlanes } from "./Fill";
import { placeWorld, setGroupOpacity, setGroupTint } from "./LayerPlane";
import { baseOf, HitMaterial, partsOf, productHit } from "./shared";

/**
 * 인어공주 씬 (SPEC 6-7) — 잔잔하게
 *  ① 제품 호버: 호버한 조개 뒤에 연기(fog, 평소 숨김)가 스멀스멀 올라오며 나타남 + 호버한 제품이 살짝 떠오르며 밝아짐
 *  ② 제품 클릭: 그 조개 자리 그대로 확대 → 상세 (TaleScene 이 tale.enter 를 tween)
 *  ③ 루프: 스포트라이트 흔들림, 위쪽·바닥 물결 일렁임(water 셰이더), 비눗방울 상승
 *  (조개 뚜껑 열림·비눗방울 터뜨리기는 삭제 — 2026-11-26)
 */

/** [조개, 안의 제품, data/products/mermaid.json 순서] */
const SHELLS: [string, string, number][] = [
  ["shell-center", "jewel-center", 0],
  ["shell-l1", "jewel-l1", 1],
  ["shell-l2", "jewel-l2", 2],
  ["shell-r2", "jewel-r2", 3],
  ["shell-r1", "jewel-r1", 4],
];
/** 스포트라이트 [id, 흔들림 위상] */
const SPOTS: [string, number][] = [
  ["spot-l", 0],
  ["spot-c", 2.1],
  ["spot-r", 4.2],
];
/** 물결 셰이더를 입힐 부품 (추출 config 대신 여기서 지정 — Python 재추출 없이) */
const WATER = new Set(["surface", "floor"]);

/**
 * 옆 조개 4개 = 가운데 조개+받침대 그림으로 교체 (2026-11-27 사용자 요청: 확대 시 깨짐 방지 — 옆 조개 그림은
 * 가로 330~360px, 가운데는 699px). 크기는 각 자리의 PSD 폭에 맞추고 바닥 위치는 그대로 (세로는 가운데 조개 비율).
 */
const SIDE_SHELLS = ["shell-l1", "shell-l2", "shell-r2", "shell-r1"];
/**
 * 옆 이어링: 공식 사진에서 한 짝만 잘라 만든 고해상도 이미지 (예전 web/scripts/prepare-mermaid-jewels.mjs 출력값 — 스크립트는 폴더 이동 때 빠짐, 값은 그대로 유효).
 * w·h = 표시 크기(PSD px, 클로버 폭이 PSD 이어링과 같게), clover = 이미지 안 클로버 범위 [x0,y0,x1,y1] 비율.
 * r2 = 매직 알함브라 이어링 화이트 골드·다이아몬드 파베 (VCARN9ZR00, 2026-11-27 공식 사이트에서 다시 받음)
 */
type Box4 = [number, number, number, number];
/** 가운데 이어링: PSD 이어링 자리 그대로, 클로버가 PSD 클로버에 겹치게 (psd = PSD 이미지 안 클로버 범위) */
const CENTER_JEWEL = {
  file: "products/mermaid/jewel-center.webp",
  w: 168.1,
  h: 176.6,
  clover: [0.0093, 0.0089, 0.9907, 0.9418] as Box4,
  psd: [0.0532, 0.0054, 0.9309, 0.8871] as Box4,
};
const SCENE_JEWELS: Record<string, { file: string; w: number; h: number; clover: Box4 }> = {
  "jewel-l1": { file: "products/mermaid/jewel-l1.webp", w: 112.3, h: 117.9, clover: [0.0095, 0.009, 0.9886, 0.9422] },
  "jewel-l2": { file: "products/mermaid/jewel-l2.webp", w: 102.8, h: 108, clover: [0.0085, 0.0081, 0.9915, 0.9411] },
  "jewel-r1": { file: "products/mermaid/jewel-r1.webp", w: 111.2, h: 116.8, clover: [0.0101, 0.0096, 0.9899, 0.9405] },
  "jewel-r2": { file: "products/mermaid/jewel-r2.webp", w: 104.5, h: 108.2, clover: [0.0063, 0.006, 0.9917, 0.9577] },
};

/** 옆 조개·이어링 교체를 적용한 부품 목록 */
function rebuildParts(parts: LayoutPart[]): LayoutPart[] {
  const byId = Object.fromEntries(parts.map((p) => [p.id, p]));
  const center = byId["shell-center"];
  const cj = byId["jewel-center"];
  if (!center || !cj) return parts;
  // 가운데 조개 안에서 이어링(클로버)이 앉은 자리 (조개 상자 기준 비율): 클로버 가로 가운데, 클로버 아래 끝
  const P = CENTER_JEWEL.psd;
  const clX = cj.x + cj.w * ((P[0] + P[2]) / 2); // PSD 클로버 가운데 x
  const clB = cj.y + cj.h * P[3]; // PSD 클로버 아래 끝 y
  const seatX = (clX - center.x) / center.w;
  const seatY = (clB - center.y) / center.h;
  const shells: Record<string, LayoutPart> = {};
  return parts.map((p) => {
    if (p.id === "jewel-center") {
      const { file, w, h, clover: C } = CENTER_JEWEL;
      return { ...p, file, w, h, x: clX - ((C[0] + C[2]) / 2) * w, y: clB - C[3] * h };
    }
    if (SIDE_SHELLS.includes(p.id)) {
      const h = (p.w * center.h) / center.w;
      const s = { ...p, file: center.file, y: p.y + p.h - h, h };
      shells[p.id] = s;
      return s;
    }
    const j = SCENE_JEWELS[p.id];
    // 조개(order 112~250)가 이어링(357~)보다 앞에 있어 shells 에 이미 새 상자가 들어 있다
    const shell = shells[p.id.replace("jewel-", "shell-")];
    if (j && shell) {
      const { w, h } = j;
      const [cx0, , cx1, cy1] = j.clover;
      return {
        ...p,
        file: j.file,
        w,
        h,
        x: shell.x + seatX * shell.w - ((cx0 + cx1) / 2) * w,
        y: shell.y + seatY * shell.h - cy1 * h,
      };
    }
    return p;
  });
}
const INTRO = 1.2;

const hit = productHit();

export default function MermaidWorld() {
  const layout = use(loadLayout("mermaid"));
  const groupRef = useRef<THREE.Group>(null);
  const startT = useRef<number | null>(null);
  const hover = useRef<Record<string, number>>({});
  const fogRise = useRef(0); // 연기 피어오름 0~1
  const fogAnchor = useRef("shell-center"); // 연기가 나타날 조개 (마지막으로 호버한 조개)
  const spotLean = useRef(0); // 햇빛 기울기 (마우스 x, 부드럽게 따라감)
  // 화면 맞춤 = coverWide (2026-12-02 사용자 "좌우 요소들을 복사 붙여넣기해서 좌우반전한 걸로 되어 있어 … 반응형 위가 빈공간"):
  //   넓은 화면은 가로 맞춤, 세로로 긴 화면은 조개 5개(176~1744)가 보이는 폭까지 높이에 맞춤. pad = 마우스 패럴랙스 여유(앞 바위가 약 31px 움직임)
  const frame = useMemo<StageFrame>(() => ({ w: layout.width, h: layout.height, fit: "coverWide", keepW: 1600, pad: 32 }), [layout.width, layout.height]);

  const parts = useMemo(
    // 반짝임(glint)은 끔: 넓은 크림색 물결 면에 가로 줄무늬가 생겼음. 일렁임만
    () => rebuildParts(layout.parts).map((p) => (WATER.has(p.id) ? { ...p, effect: "water" as const, glint: 0 } : p)),
    [layout.parts],
  );
  const partById: Record<string, LayoutPart> = Object.fromEntries(parts.map((p) => [p.id, p]));
  const bubbles = useMemo(() => layout.parts.filter((p) => p.id.startsWith("bubble-")).map((p) => p.id), [layout.parts]);

  const box = (id: string) => {
    const p = parts.find((q) => q.id === id);
    return p ? placeWorld(p, p.depth, layout.width, layout.height) : null;
  };

  useFrame((state, delta) => {
    const g = groupRef.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const ready = useExperience.getState().ready;
    if (startT.current === null && ready) {
      startT.current = tale.introDone === "mermaid" ? t - INTRO : t;
      tale.introDone = "mermaid";
      tale.entering = null;
      tale.enter = 0;
      tale.hovered = null;
    }
    const since = startT.current === null ? 0 : t - startT.current;
    const k = 1 - Math.exp(-delta * 6);
    state.camera.userData.frame = frame;
    state.camera.userData.parallax = tale.entering ? 0 : 1;

    // ① 호버: 제품 4px 떠오름 + 밝기, 조개 살짝 밝게. 들어올 때 85% → 100%
    const lit = lerp(0.85, 1, seg(since, 0, INTRO));
    SHELLS.forEach(([sid, jid]) => {
      const target = !tale.entering && tale.hovered === sid ? 1 : 0;
      const h = (hover.current[sid] = lerp(hover.current[sid] ?? 0, target, k));
      for (const o of partsOf(g, jid)) {
        const b = baseOf(o);
        o.position.set(b.x, b.y + h * 4, b.z);
        setGroupTint(o, lit * (1 + h * 0.08));
      }
      for (const o of partsOf(g, sid)) setGroupTint(o, lit * (1 + h * 0.05));
    });

    // ① 조개 뒤 연기(fog): **평소엔 숨김, 호버한 조개 뒤에만** 나타남 (2026-11-27 사용자 요청 — 5개 조개 모두)
    //    PSD 에선 가운데 조개 뒤에 그려져 있어, 가운데 조개 기준 상대 위치 × (호버한 조개 폭 / 가운데 조개 폭) 으로 옮긴다.
    //    나타날 땐 아래(약 60px × 크기)에서 흐릿하게 스멀스멀 올라오며 선명해짐(약 2~2.5초),
    //    마우스를 떼면 계속 위로 올라가며 빠르게(약 0.6초) 흩어짐 — 라푼젤 곡선 연기와 같은 템포.
    //    다른 조개로 옮기면 그 조개 뒤에서 다시 올라옴
    if (tale.hovered && tale.hovered !== fogAnchor.current && !tale.entering) {
      fogAnchor.current = tale.hovered;
      fogRise.current = 0;
    }
    const anyHover = !tale.entering && tale.hovered ? 1 : 0;
    // 나타나는 속도 0.9 → 1.3 (약 3~4초 → 2~2.5초, 2026-11-27 사용자 "살짝만 빨라도")
    fogRise.current = lerp(fogRise.current, anyHover, 1 - Math.exp(-delta * (anyHover ? 1.3 : 6)));
    const f = easeInOut(fogRise.current);
    const fog = partById.fog;
    const S = partById[fogAnchor.current] ?? partById["shell-center"];
    const C = partById["shell-center"];
    if (fog && S && C) {
      const s = S.w / C.w;
      const fx = S.x + S.w / 2 + (fog.x + fog.w / 2 - (C.x + C.w / 2)) * s;
      const fy = S.y + S.h + (fog.y + fog.h / 2 - (C.y + C.h)) * s; // 조개 바닥 기준 (옆 조개는 바닥 위치만 PSD 그대로)
      const depth = S.depth + (fog.depth - C.depth);
      const at = placeWorld({ x: fx, y: fy, w: 0, h: 0 }, depth, layout.width, layout.height);
      const k0 = placeWorld({ x: 0, y: 0, w: 0, h: 0 }, fog.depth, layout.width, layout.height).scale;
      const k = (s * at.scale) / k0; // 깊이가 달라도 화면에서 조개 크기 비율대로 보이게
      for (const o of partsOf(g, "fog")) {
        const lift = (anyHover ? -1 : 1) * (1 - f) * 60 * s; // 월드 y: 음수 = 아래
        const drift = Math.sin(t * 0.4) * 2 * s * f; // 떠 있는 동안 아주 작은 숨쉬기
        o.position.set(at.x + Math.sin(t * 0.27) * 3 * s * f, at.y + lift + drift, at.z);
        o.scale.set(k, k * (0.9 + 0.1 * f), 1); // 피어오르며 세로로 살짝 늘어남
        setGroupOpacity(o, f);
        // 호버한 조개 바로 뒤에 그린다 (PSD 쌓임 순서상 연기는 옆 조개들보다 위라, 그대로면 옆 조개를 덮음)
        o.traverse((c) => void ((c as THREE.Mesh).isMesh && (c.renderOrder = Math.min(fog.order, S.order - 0.5))));
      }
    }

    // ③ 스포트라이트(바다에 내리쬐는 햇빛): 위쪽 끝(수면)을 축으로 ±0.7° 천천히 흔들림 + 밝기 숨쉬기
    //    + **마우스 따라 기울기** (2026-11-27 사용자 요청: 마우스 움직일 때 햇빛도 같이 움직이게).
    //    햇빛은 배경 바로 앞(깊이 -200)이라 카메라 패럴랙스로는 배경과 거의 같이 움직여 안 움직이는 것처럼 보였음 →
    //    마우스 x 에 따라 최대 ±1.6° 기울임(빛줄기 아래 끝이 약 20px), 앞쪽 요소들이 밀리는 방향과 같게 (잔잔하게)
    const px = !tale.entering ? state.pointer.x : 0;
    spotLean.current = lerp(spotLean.current, px, 1 - Math.exp(-delta * 2.5));
    for (const [id, ph] of SPOTS) {
      const w = box(id);
      if (!w) continue;
      const a = THREE.MathUtils.degToRad(0.7) * Math.sin(t * 0.35 + ph) - THREE.MathUtils.degToRad(1.6) * spotLean.current;
      for (const o of partsOf(g, id)) {
        const b = baseOf(o);
        const half = w.h / 2;
        o.position.set(b.x + Math.sin(a) * half, b.y + half - Math.cos(a) * half, b.z);
        o.rotation.z = a;
        setGroupOpacity(o, 0.88 + 0.12 * (0.5 + 0.5 * Math.sin(t * 0.5 + ph * 1.3)));
      }
    }

    // ③ 비눗방울: 천천히 약 60px 떠오르다 위에서 흐려지고, 아래에서 다시 나타남 (방울마다 속도·위상 다르게)
    bubbles.forEach((id, i) => {
      const period = 8 + hash(i) * 5;
      const p = (t / period + hash(i + 50)) % 1;
      const alpha = Math.min(1, p / 0.15) * Math.min(1, (1 - p) / 0.25);
      for (const o of partsOf(g, id)) {
        const b = baseOf(o);
        o.position.set(b.x + Math.sin(t * 0.9 + i) * 2, b.y + (p - 0.3) * 60, b.z);
        setGroupOpacity(o, alpha);
      }
    });

    // ② 클릭한 제품으로 확대 (화면 중앙으로 끌어오며 다가감)
    const e = easeIn(tale.enter);
    const jid = tale.entering ? SHELLS.find(([sid]) => sid === tale.entering)?.[1] : null;
    const sel = jid ? box(jid) : null;
    if (sel) g.position.set(-sel.x * e, -sel.y * e, e * (CAMERA_Z - sel.z - 260));
    else g.position.set(0, 0, 0);
  });

  return (
    <group ref={groupRef} name="mermaid">
      <ScenePlanes slug="mermaid" parts={parts} canvasW={layout.width} canvasH={layout.height} />
      {/* 조개 클릭·호버 영역 (조개 가운데 75%) */}
      {SHELLS.map(([sid, , index]) => {
        const b = box(sid);
        if (!b) return null;
        return (
          <mesh
            key={sid}
            position={[b.x, b.y, b.z + 1]}
            onPointerOver={hit.over(sid)}
            onPointerMove={hit.over(sid)}
            onPointerOut={hit.out(sid)}
            onClick={hit.click(sid, index)}
          >
            <planeGeometry args={[b.w * 0.75, b.h * 0.85]} />
            <HitMaterial />
          </mesh>
        );
      })}
    </group>
  );
}
