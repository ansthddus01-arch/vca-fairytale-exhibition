"use client";

import { useTexture } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { assetUrl, FILL, isFillBg, type LayoutPart } from "@/lib/scene-layout";
import { fillScale, PARALLAX, toWorld, type StageFrame } from "@/lib/stage";
import LayerPlane, { CUT_INSET, placeWorld } from "./LayerPlane";

/**
 * 화면 채우기 (2026-12-01 사용자 "배경 요소들만 확대해서 채워"): 안의 배경을 anchor 기준으로 fillScale 배율만큼 키운다.
 * 제품·받침대는 이 밖에 두어 디자인 배율 그대로. 배경 목록·기준점은 lib/scene-layout.ts FILL.
 * - object3D(그룹이 아님)라 바깥 그룹의 renderOrder(쌓임 순서)를 끊지 않는다
 * - userData.fill: shared.tsx partsOf 가 이 안의 부품도 찾도록 표시
 * - depth: 안에 든 평면의 깊이. 기준점을 이 깊이 평면 위의 점으로 잡아야 화면에서 같은 자리가 된다
 *   (깊이 0 기준 하나로 하면 먼 하늘(-600)이 키울 때 아래로 밀려 세로로 긴 화면 맨 위에 빈 띠가 생겼음)
 * - 배경에 붙어 있는 연출(신데렐라 계단 반짝임 등)도 children 으로 넣으면 같이 커진다
 */
export default function Fill({
  slug,
  canvasW,
  canvasH,
  depth = 0,
  children,
}: {
  slug: string;
  canvasW: number;
  canvasH: number;
  depth?: number;
  children: React.ReactNode;
}) {
  const ref = useRef<THREE.Object3D>(null);
  const cfg = FILL[slug];

  useFrame((state) => {
    const o = ref.current;
    if (!o || !cfg) return;
    // 장면 프레임의 맞춤 방식(fit)까지 카메라와 같게 (신데렐라 coverTall). 다른 장면 프레임이 걸려 있으면(여정의 히어로) 크기만
    const cf = state.camera.userData.frame as StageFrame | undefined;
    // (keepW·pad 까지 — 컬렉션·인어공주 coverWide)
    const frame: StageFrame = cf && cf.w === canvasW && cf.h === canvasH ? cf : { w: canvasW, h: canvasH };
    const f = fillScale(state.size.width, state.size.height, frame, cfg.anchor, cfg.margin ? PARALLAX : 0);
    const a = toWorld({ x: cfg.anchor[0], y: cfg.anchor[1], w: 0, h: 0 }, depth, canvasW, canvasH);
    o.scale.set(f, f, 1);
    o.position.set(a.x * (1 - f), a.y * (1 - f), 0);
  });

  return (
    <object3D ref={ref} userData={{ fill: true }}>
      {children}
    </object3D>
  );
}

/**
 * 씬 부품 평면 전체: 배경(FILL 목록)은 깊이별 <Fill> 안에, 나머지는 그대로.
 * bgExtra = 배경과 같이 커져야 하는 연출 (배경 위에 겹쳐 그리는 것), extraDepth = 그 연출이 붙은 배경의 깊이
 */
export function ScenePlanes({
  slug,
  parts,
  canvasW,
  canvasH,
  bgExtra,
  extraDepth = 0,
}: {
  slug: string;
  parts: LayoutPart[];
  canvasW: number;
  canvasH: number;
  bgExtra?: React.ReactNode;
  extraDepth?: number;
}) {
  // keep: 원래 크기 배경을 키운 배경 위에 겹침 (디자인 영역 안은 디자인 그대로, 가장자리에서 부드럽게) — lib/scene-layout.ts FILL
  const cfg = FILL[slug];
  // 넓은 화면 = 양옆이 빔, 세로로 긴 화면 = 위가 빔 (디자인을 아래에 붙임)
  const size = useThree((s) => s.size);
  const edges = size.width / size.height >= canvasW / canvasH ? "lr" : "t";
  const fills = (p: LayoutPart) => !(cfg?.fillTallOnly && edges === "lr") && isFillBg(slug, p.id);
  const bg = parts.filter(fills);
  const fg = parts.filter((p) => !fills(p));
  // keepTall: 세로로 긴 화면에서만 원래 크기 사본 (넓은 화면은 키운 배경만 — 겹친 사본의 산호가 두 번 보이지 않게, 인어공주02)
  const keepIds = cfg?.keepTall && edges !== "t" ? [] : (cfg?.keep ?? []);
  const keep = bg.filter((p) => keepIds.includes(p.id));
  // mirror (넓은 화면): 양옆 빈 곳을 키운 그림 대신 디자인 가장자리를 거울처럼 뒤집어 이어 붙임 — 경계에서 그림이 정확히 이어지고
  // 깃발·기둥이 겹쳐 보이지 않음 (2026-12-01 "상단 장식 요소들 안 맞고"). 세로로 긴 화면은 아래 기존 방식
  // (신데렐라는 세로로 긴 화면에서 장면 전체 cover 라 빈 곳이 없음 → 늘 거울 방식: 키우면 방이 5% 커져 시계·아치가 어긋났음)
  const mirrorWide = !!cfg?.mirror && (edges === "lr" || !!cfg.mirrorAlways);
  const scaled = mirrorWide ? [] : bg;
  const depths = [...new Set([...scaled.map((p) => p.depth), ...(bgExtra ? [extraDepth] : [])])];
  return (
    <>
      {mirrorWide &&
        bg.map((p) => (
          <MirrorSet
            key={`${p.id}-mirror`}
            part={p}
            canvasW={canvasW}
            canvasH={canvasH}
            // 위 거울 사본 속 로고는 덮음 (세로로 긴 화면에서 위 빈 곳이 넓으면 뒤집힌 로고가 하나 더 보였음 — 컬렉션 1000×900)
            patches={p.id === bg[0]?.id ? cfg?.holes?.flatMap((h, i) => (cfg.patchFrom?.[i] ? [{ at: h, from: cfg.patchFrom[i] }] : [])) : undefined}
            topShade={!!cfg?.topShade && p.id === bg[0]?.id}
          />
        ))}
      {/* 거울 방식이면 배경을 키우지 않으므로 배경에 붙은 연출(신데렐라 계단 반짝임)도 그대로 */}
      {mirrorWide && bgExtra}
      {!mirrorWide && depths.map((d) => (
        <Fill key={d} slug={slug} canvasW={canvasW} canvasH={canvasH} depth={d}>
          {scaled
            .filter((p) => p.depth === d)
            // 세로로 긴 화면은 tallBg 만 키워 위 빈 곳을 채움 (알라딘: 달이 든 하늘 조각을 키우면 달이 둘)
            // (id 정확히 — "sky" 만, 언덕과 달이 든 sky__2 는 제외)
            .filter((p) => !(edges === "t" && cfg?.tallBg && !cfg.tallBg.includes(p.id)))
            .map((p) => (
              // 원래 크기 사본이 있는 배경은 맨 아래로 (높은 쌓임 순서의 키운 별·덤불이 원래 크기 그림 위에 겹쳐 보이지 않게)
              <LayerPlane
                key={p.id}
                part={p}
                canvasW={canvasW}
                canvasH={canvasH}
                orderBias={keepIds.includes(p.id) ? -10000 : 0}
                holes={p.id === bg[0]?.id ? cfg?.holes : undefined}
              />
            ))}
          {/* 지운 로고 자리를 같은 그림의 무늬 없는 곳으로 덮음 (키운 배경과 같이 커짐) */}
          {!mirrorWide && bg[0]?.depth === d &&
            cfg?.holes?.map((h, i) =>
              cfg.patchFrom?.[i] ? (
                <HolePatch key={`patch-${i}`} part={bg[0]} at={h} from={cfg.patchFrom[i]} canvasW={canvasW} canvasH={canvasH} order={bg[0].order - 10000 + 0.5} />
              ) : null,
            )}
          {d === extraDepth && bgExtra}
        </Fill>
      ))}
      {!mirrorWide && keep.map((p) => {
        // 세로로 긴 화면 + tallBg 지정 씬: 위 빈 곳은 무늬 없는 하늘이라 섞을 필요 없음 → 위끝이 잘린 그림(fadeTall)만 부드럽게
        const tallOwn = edges === "t" && cfg?.tallBg;
        const feather = tallOwn ? (cfg?.fadeTall?.includes(p.id.replace(/__\d+$/, "")) ? FADE_TOP : undefined) : KEEP_FEATHER;
        return <LayerPlane key={`${p.id}-keep`} part={p} canvasW={canvasW} canvasH={canvasH} feather={feather} featherEdges={edges} />;
      })}
      {fg.map((p) => {
        const base = p.id.replace(/__\d+$/, "");
        const fade = cfg?.fadeTop?.includes(base) || (edges === "t" && (
          cfg?.fadeTall?.includes(base) || (size.width < 1440 && cfg?.fadeNarrow?.includes(base))
        ));
        return (
          <LayerPlane
            key={p.id}
            part={p}
            canvasW={canvasW}
            canvasH={canvasH}
            feather={fade ? FADE_TOP : undefined}
            featherEdges="t"
          />
        );
      })}
    </>
  );
}

/**
 * 거울 이어 붙이기: 원래 그림(디자인 양옆 끝에서 자름) + 왼쪽·오른쪽 끝을 축으로 뒤집은 사본 2장.
 * 원래 그림은 씬 그룹의 직접 자식으로 남아 partsOf·애니메이션이 그대로 적용됨.
 * 사본 그룹 이름 = `<id>__mL/__mR` → partsOf(id) 에 함께 잡혀 같은 이동을 받음 (거울 축 기준이라 같은 만큼 옮기면 경계가 그대로 이어짐 —
 * 알라딘 왼쪽 위 구름 흐름에서 사본만 멈춰 세로선이 보였음)
 */
function MirrorSet({
  part,
  canvasW,
  canvasH,
  patches,
  topShade,
}: {
  part: LayoutPart;
  canvasW: number;
  canvasH: number;
  patches?: { at: [number, number, number]; from: [number, number] }[];
  topShade?: boolean;
}) {
  // 거울 축 = 디자인 왼쪽 끝에서 CUT_INSET 안쪽 (자른 곳과 같은 자리 — 이 깊이 평면에서). 오른쪽은 대칭
  const left = toWorld({ x: CUT_INSET, y: 0, w: 0, h: 0 }, part.depth, canvasW, canvasH).x;
  // 위·아래도 거울 (마우스를 위아래로 움직일 때 드러나는 가장자리 — 디자인 배율 그대로 두기 위해 키우지 않음).
  // 위아래 사본은 원래 그림보다 먼저 그려 원래 그림이 디자인 밖으로 넘치는 곳은 원래 그림이 보임
  const top = toWorld({ x: 0, y: CUT_INSET, w: 0, h: 0 }, part.depth, canvasW, canvasH).y;
  const bottom = toWorld({ x: 0, y: canvasH - CUT_INSET, w: 0, h: 0 }, part.depth, canvasW, canvasH).y;
  const plane = <LayerPlane part={part} canvasW={canvasW} canvasH={canvasH} featherEdges="cut" />;
  const vplane = <LayerPlane part={part} canvasW={canvasW} canvasH={canvasH} featherEdges="cutY" orderBias={-0.001} />;
  return (
    <>
      <LayerPlane part={part} canvasW={canvasW} canvasH={canvasH} featherEdges="cut" />
      <group name={`${part.id}__mL`} position={[2 * left, 0, 0]} scale={[-1, 1, 1]}>
        {plane}
      </group>
      <group name={`${part.id}__mR`} position={[-2 * left, 0, 0]} scale={[-1, 1, 1]}>
        {plane}
      </group>
      <group name={`${part.id}__mT`} position={[0, 2 * top, 0]} scale={[1, -1, 1]}>
        {vplane}
        {patches?.map((q, i) => (
          <HolePatch key={i} part={part} at={q.at} from={q.from} canvasW={canvasW} canvasH={canvasH} order={part.order - 0.0005} />
        ))}
      </group>
      {topShade && <TopShade part={part} canvasW={canvasW} canvasH={canvasH} />}
      <group name={`${part.id}__mB`} position={[0, 2 * bottom, 0]} scale={[1, -1, 1]}>
        {vplane}
      </group>
    </>
  );
}

/** topShade: 디자인 윗끝에서 위로 몇 px 동안 어두워지는지 (PSD px) — 그 위는 완전히 어두운 천장 */
const TOP_SHADE = 90;
/** 컬렉션 디자인 맨 윗줄 평균색에 가까운 어두운 남색 */
const TOP_SHADE_COLOR = "#061a45";

/**
 * 위 거울 사본 위를 위로 갈수록 어둡게 덮음 (2026-12-02 사용자 "클로버 천막이 두개로 보여" — 세로로 긴 화면에서 위 빈 곳이 넓으면
 * 깃발이 뒤집혀 클로버가 위에 하나 더 보였음) → 이음매 근처만 디자인이 이어지고 위는 그늘진 천장처럼
 */
function TopShade({ part, canvasW, canvasH }: { part: LayoutPart; canvasW: number; canvasH: number }) {
  const H = 4000; // 어떤 화면에서도 위 빈 곳을 다 덮는 높이 (PSD px)
  const alpha = useMemo(() => {
    const N = 256;
    const data = new Uint8Array(N * 4);
    for (let j = 0; j < N; j++) {
      const up = (j / (N - 1)) * H; // 디자인 윗끝에서 위로 (텍스처 v 0 = 아래)
      const a = Math.round(Math.min(1, up / TOP_SHADE) ** 0.8 * 255);
      data.set([a, a, a, 255], j * 4);
    }
    const t = new THREE.DataTexture(data, 1, N, THREE.RGBAFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }, []);
  useEffect(() => () => alpha.dispose(), [alpha]);
  const w = placeWorld({ x: -canvasW, y: -H, w: canvasW * 3, h: H }, part.depth, canvasW, canvasH);
  return (
    <mesh position={[w.x, w.y, w.z]} renderOrder={part.order - 0.0002}>
      <planeGeometry args={[w.w, w.h]} />
      <meshBasicMaterial color={TOP_SHADE_COLOR} alphaMap={alpha} transparent depthWrite={false} depthTest={false} toneMapped={false} />
    </mesh>
  );
}

/** 지운 원(at)을 같은 그림의 다른 곳(from)으로 덮는 작은 평면 — 가장자리는 부드럽게 */
function HolePatch({
  part,
  at: [x, y, hr],
  from: [fx, fy],
  canvasW,
  canvasH,
  order,
}: {
  part: LayoutPart;
  at: [number, number, number];
  from: [number, number];
  canvasW: number;
  canvasH: number;
  order: number;
}) {
  // 덮개는 지운 원보다 조금 크게 (지운 원이 투명해지는 띠까지 덮개가 불투명해야 둥근 테두리가 안 보임)
  const r = hr * 1.2;
  const tex = useTexture(assetUrl(part.file));
  const map = useMemo(() => {
    const t = tex.clone();
    t.colorSpace = THREE.SRGBColorSpace;
    t.repeat.set((2 * r) / part.w, (2 * r) / part.h);
    t.offset.set((fx - r - part.x) / part.w, 1 - (fy + r - part.y) / part.h);
    t.needsUpdate = true;
    return t;
  }, [tex, r, fx, fy, part]);
  const alpha = useMemo(() => {
    const N = 64;
    const data = new Uint8Array(N * N * 4);
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const d = Math.hypot((i + 0.5) / N - 0.5, (j + 0.5) / N - 0.5) * 2; // 0 가운데 ~ 1 가장자리
        const a = Math.round(Math.min(1, Math.max(0, (1 - d) / 0.15)) * 255); // 85% 까지 불투명
        data.set([a, a, a, 255], (j * N + i) * 4);
      }
    const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  }, []);
  useEffect(() => () => void (map.dispose(), alpha.dispose()), [map, alpha]);
  const w = placeWorld({ x: x - r, y: y - r, w: 2 * r, h: 2 * r }, part.depth, canvasW, canvasH);
  return (
    <mesh position={[w.x, w.y, w.z]} renderOrder={order}>
      <planeGeometry args={[w.w, w.h]} />
      <meshBasicMaterial map={map} alphaMap={alpha} transparent depthWrite={false} depthTest={false} toneMapped={false} />
    </mesh>
  );
}

/** fadeTop·fadeTall: 디자인 맨 위에서 몇 px 까지 사라지는지 */
const FADE_TOP = 160;

/** keep: 원래 크기 배경이 디자인 가장자리 안쪽 몇 px 에서 사라지는지 (PSD px) */
const KEEP_FEATHER = 120;
