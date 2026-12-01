"use client";

import { useFrame } from "@react-three/fiber";
import { use, useRef } from "react";
import * as THREE from "three";
import { easeIn, easeOut, lerp, seg } from "@/lib/math";
import { loadLayout, type LayoutPart } from "@/lib/scene-layout";
import { CAMERA_Z, coverScale, stageDrop } from "@/lib/stage";
import { useExperience } from "@/lib/store";
import { tale } from "@/lib/tale";
import { ScenePlanes } from "./Fill";
import { placeWorld, setGroupOpacity, setGroupTint } from "./LayerPlane";
import { baseOf, HitMaterial, partsOf, productHit } from "./shared";

/**
 * 라푼젤 씬 (SPEC 6-8) — 잔잔하게
 *  ① 빛기둥(lantern-center-beam) + 연기 조각 3개(wisp-*): 평소엔 숨김. **호버한 풍등 주변**에 그 풍등 크기로 나타나
 *     연기는 스르르 크게 휘감으며 자리 잡고, 떼면 천천히 사라짐. 넓은 연기(smoke)는 디자인 그대로 항상 제자리
 *     (2026-11-27 사용자 결정)
 *  ② 풍등 5개: 강 위에 둥실 (강하지 않게, 풍등마다 다른 리듬)
 *  ③ 호버: 해당 풍등의 해(sun)가 밝아짐
 *  ④ 클릭: 그 풍등으로 확대 → 상세 (TaleScene 이 tale.enter 를 tween 하고 이동)
 */

/** [풍등, 안의 제품, data/products/rapunzel.json 순서] */
const LANTERNS: [string, string, number][] = [
  ["lantern-center", "jewel-center", 0],
  ["lantern-l2", "jewel-l2", 1],
  ["lantern-r2", "jewel-r2", 2],
  ["lantern-l1", "jewel-l1", 3],
  ["lantern-r1", "jewel-r1", 4],
];
/** 곡선 연기 조각 (뒤 숫자는 예전 휘감기 연출용 값 — 지금은 미사용, 피어오르기로 바뀜) */
const WISPS: [string, number, number][] = [
  ["wisp-top", -1.2, 380],
  ["wisp-l", 2.4, 420],
  ["wisp-r", 0.6, 400],
];
const INTRO = 1.2; // 들어올 때 풍등이 살짝 밝아지는 시간(초)

const hit = productHit();

export default function RapunzelWorld() {
  const layout = use(loadLayout("rapunzel"));
  const groupRef = useRef<THREE.Group>(null);
  const startT = useRef<number | null>(null);
  const hover = useRef<Record<string, number>>({});
  const smokeH = useRef(0); // 연기 나타남 0~1 (호버)
  const anchor = useRef("lantern-center"); // 빛기둥·연기 조각이 나타날 풍등 (마지막으로 호버한 풍등)
  const motion = useRef<Record<string, { x: number; y: number }>>({}); // 풍등별 현재 둥실 이동(월드)
  const frame = { w: layout.width, h: layout.height };

  const partById: Record<string, LayoutPart> = Object.fromEntries(layout.parts.map((p) => [p.id, p]));
  /** 풍등 PSD 중심·폭·렌더 순서 */
  const lanterns: Record<string, { cx: number; cy: number; w: number; order: number }> = {};
  for (const [lid] of LANTERNS) {
    const p = partById[lid];
    if (p) lanterns[lid] = { cx: p.x + p.w / 2, cy: p.y + p.h / 2, w: p.w, order: p.order };
  }

  const box = (id: string) => {
    const p = layout.parts.find((q) => q.id === id);
    return p ? placeWorld(p, p.depth, layout.width, layout.height) : null;
  };

  useFrame((state, delta) => {
    const g = groupRef.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    // 프리로더가 사라진 뒤에 등장 연출 시작 (주소로 바로 들어온 경우)
    const ready = useExperience.getState().ready;
    if (startT.current === null && ready) {
      // 상세에서 돌아오면 등장 연출은 건너뛰고 완료 상태로 (SPEC 7장 "씬은 연출 완료 상태로 복원")
      startT.current = tale.introDone === "rapunzel" ? t - INTRO : t;
      tale.introDone = "rapunzel";
      tale.entering = null;
      tale.enter = 0;
      tale.hovered = null;
    }
    const since = startT.current === null ? 0 : t - startT.current;
    const k = 1 - Math.exp(-delta * 6);
    state.camera.userData.frame = frame;
    state.camera.userData.parallax = tale.entering ? 0 : 1;

    // ② 풍등 둥실 + ③ 호버 (연기·빛기둥보다 먼저 계산: 연기가 호버한 풍등의 둥실 움직임을 따라감)
    LANTERNS.forEach(([lid, jid], i) => {
      const target = !tale.entering && tale.hovered === lid ? 1 : 0;
      const h = (hover.current[lid] = lerp(hover.current[lid] ?? 0, target, k));
      const bob = Math.sin(t * 0.55 + i * 1.9) * 5 + Math.sin(t * 0.23 + i) * 2; // 강하지 않게
      const drift = Math.sin(t * 0.31 + i * 2.7) * 1.5;
      motion.current[lid] = { x: drift, y: bob + h * 4 };
      const lit = lerp(0.85, 1, seg(since, 0, 1.2)); // 들어올 때 살짝 밝아짐
      for (const id of [lid, `${lid}-sun`, jid]) {
        for (const o of partsOf(g, id)) {
          const b = baseOf(o);
          o.position.set(b.x + drift, b.y + bob + h * 4, b.z);
          const sun = id.endsWith("-sun");
          setGroupTint(o, lit * (1 + h * (sun ? 0.35 : 0.06)));
        }
      }
    });
    // ① 빛기둥 + 연기 조각 3개: 평소엔 숨김, **호버한 풍등 주변**에 나타남 (2026-11-27 사용자 결정)
    //    PSD 에선 가운데 풍등 주변에 그려져 있어, 가운데 풍등 기준 상대 위치 × (호버한 풍등 크기 / 가운데 풍등 크기) 로 옮긴다.
    //    넓은 연기(smoke: 전등 아래·양 끝 전등 쪽 연기)는 디자인 그대로 제자리에 항상 보임.
    if (tale.hovered && tale.hovered !== anchor.current && !tale.entering) {
      anchor.current = tale.hovered;
      smokeH.current = 0; // 다른 풍등으로 옮기면 그 자리에서 다시 휘감기
    }
    const anyHover = !tale.entering && tale.hovered ? 1 : 0;
    // 곡선 연기 (2026-11-27 사용자 요청): 나올 때는 천천히(약 5~6초), 마우스를 떼면 빠르게(약 0.6초) 사라짐
    smokeH.current = lerp(smokeH.current, anyHover, 1 - Math.exp(-delta * (anyHover ? 0.6 : 6)));
    const w = easeOut(smokeH.current);
    const L = lanterns[anchor.current] ?? lanterns["lantern-center"];
    const C = lanterns["lantern-center"];
    const s = L.w / C.w;
    const m = motion.current[anchor.current] ?? { x: 0, y: 0 };
    const place = (part: LayoutPart) => {
      // 가운데 풍등 기준 상대 위치를 호버한 풍등으로 (PSD 좌표에서 계산 → 부품 깊이로 월드 변환)
      const px = L.cx + (part.x + part.w / 2 - C.cx) * s;
      const py = L.cy + (part.y + part.h / 2 - C.cy) * s;
      return placeWorld({ x: px, y: py, w: 0, h: 0 }, part.depth, layout.width, layout.height);
    };
    // 곡선 연기: 돌리지 않고 그 자리에서 스멀스멀 피어오름 (2026-11-27 사용자 요청)
    //   나타날 땐 아래(약 45px)에서 흐릿하게 올라오며 선명해지고, 사라질 땐 계속 위로 올라가며 흩어짐
    const rising = anyHover === 1;
    WISPS.forEach(([id], i) => {
      const part = partById[id];
      if (!part) return;
      const p = place(part);
      for (const o of partsOf(g, id)) {
        const lift = (rising ? -1 : 1) * (1 - w) * 45 * s; // 월드 y: 음수 = 아래
        const sway = Math.sin(t * 0.7 + i * 2.1) * 3 * s * w; // 아주 작은 흔들림
        const drift = Math.sin(t * 0.5 + i * 1.3) * 2 * s * w;
        o.position.set(p.x + sway + m.x, p.y + lift + drift + m.y, p.z);
        o.scale.set(s, s * (0.88 + 0.12 * w), 1); // 피어오르며 세로로 살짝 늘어남
        o.rotation.z = 0;
        setGroupOpacity(o, w);
      }
    });
    const beam = partById["lantern-center-beam"];
    if (beam) {
      // 빛기둥: 폭은 풍등 크기에 맞추고, 위쪽 끝은 디자인처럼 화면 위까지 닿게 (아래 끝만 풍등 기준으로 옮김).
      // 세로로 긴 화면은 디자인 위로도 화면이 이어지므로(stageDrop) 실제 화면 맨 위까지 (2026-12-01 "디자인처럼 위 비어있지 않도록")
      const sc = coverScale(state.size.width, state.size.height, frame);
      const viewTop = layout.height / 2 - stageDrop(state.size.width, state.size.height, frame) / sc - state.size.height / sc / 2;
      const top = Math.min(beam.y, viewTop - 40);
      const bottom = L.cy + (beam.y + beam.h - C.cy) * s;
      const hs = (bottom - top) / beam.h;
      const cx = L.cx + (beam.x + beam.w / 2 - C.cx) * s;
      const p = placeWorld({ x: cx, y: (top + bottom) / 2, w: 0, h: 0 }, beam.depth, layout.width, layout.height);
      for (const o of partsOf(g, "lantern-center-beam")) {
        o.position.set(p.x + m.x, p.y + m.y, p.z); // m 은 월드 좌표 이동 (풍등 둥실과 같이)
        o.scale.set(s, hs, 1);
        setGroupOpacity(o, (hover.current[anchor.current] ?? 0) * 0.95);
        // 빛기둥은 호버한 풍등 바로 뒤에 그린다 (옆 풍등 위에 덮이지 않게)
        o.traverse((c) => void ((c as THREE.Mesh).isMesh && (c.renderOrder = Math.min(beam.order, L.order - 0.5))));
      }
    }

    // ④ 클릭한 풍등으로 확대 (화면 중앙으로 끌어오며 다가감)
    const e = easeIn(tale.enter);
    const sel = tale.entering ? box(tale.entering) : null;
    if (sel) g.position.set(-sel.x * e, -sel.y * e, e * (CAMERA_Z - sel.z - 260));
    else g.position.set(0, 0, 0);
  });

  return (
    <group ref={groupRef} name="rapunzel">
      <ScenePlanes slug="rapunzel" parts={layout.parts} canvasW={layout.width} canvasH={layout.height} />
      {/* 풍등 클릭·호버 영역 */}
      {LANTERNS.map(([lid, , index]) => {
        const b = box(lid);
        if (!b) return null;
        return (
          <mesh
            key={lid}
            position={[b.x, b.y, b.z + 1]}
            onPointerOver={hit.over(lid)}
            onPointerMove={hit.over(lid)}
            onPointerOut={hit.out(lid)}
            onClick={hit.click(lid, index)}
          >
            <planeGeometry args={[b.w * 0.85, b.h * 0.9]} />
            <HitMaterial />
          </mesh>
        );
      })}
    </group>
  );
}
