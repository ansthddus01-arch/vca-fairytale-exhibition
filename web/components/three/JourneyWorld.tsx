"use client";

import { useTexture } from "@react-three/drei";
import { useFrame, type ThreeEvent } from "@react-three/fiber";
import { forwardRef, use, useMemo, useRef } from "react";
import * as THREE from "three";
import { CASTLE_DOOR, CASTLE_DOOR_BOX, CASTLE_SWING, castleClickable, GATE_ARCH, journey, panelsClickable } from "@/lib/journey";
import { easeIn, easeOut, lerp, seg } from "@/lib/math";
import { assetUrl, loadLayout, type LayoutPart, type SceneLayout } from "@/lib/scene-layout";
import { PANEL_TO_TALE } from "@/lib/scenes";
import { CAMERA_Z, FRAME_COLL, FRAME_HERO } from "@/lib/stage";
import GlowPlane from "./GlowPlane";
import { ScenePlanes } from "./Fill";
import { placeWorld, setGroupOpacity, setGroupTint } from "./LayerPlane";
import { HitMaterial, partsWithChildren as partsOf } from "./shared";

const PANELS = Object.keys(PANEL_TO_TALE);
// PSD 마스크의 네 모서리 (마스크 이미지 내부 좌표).
const PANEL_CORNERS: Record<string, readonly (readonly [number, number])[]> = {
  "panel-watches": [[6, 0], [263, 136], [260, 430], [0, 341]],
  "panel-fragrance": [[1, 136], [268, 0], [275, 341], [4, 430]],
  "panel-highjewelry": [[14, 0], [433, 202], [429, 520], [0, 474]],
  "panel-jewelry": [[1, 202], [431, 0], [446, 474], [5, 520]],
};
/** 컬렉션 가운데 받침대 연출 부품 (extract_config collection) */
const BUTTERFLIES = ["center-butterfly-l", "center-butterfly-tr", "center-butterfly-br"];
const SWIRLS = ["center-swirl-top", "center-swirl-bottom"];


/** 씬 하나 = 그룹. PSD 픽셀 = 월드 단위 그대로 (프레임 비율은 카메라 cover 가 맞춘다) */
function SceneGroup({
  layout,
  groupRef,
  order,
  children,
}: {
  layout: SceneLayout;
  groupRef: React.RefObject<THREE.Group | null>;
  order: number;
  children?: React.ReactNode;
}) {
  return (
    <group ref={groupRef} name={layout.scene} renderOrder={order}>
      {/* 컬렉션은 홀 배경만 화면 채우기 (FILL), 히어로는 FRAME_HERO cover 라 목록 없음 → 그대로 */}
      <ScenePlanes slug={layout.scene} parts={layout.parts} canvasW={layout.width} canvasH={layout.height} />
      {children}
    </group>
  );
}

const pointOf = (l: SceneLayout, p: { x: number; y: number }, depth = 0) =>
  placeWorld({ x: p.x, y: p.y, w: 0, h: 0 }, depth, l.width, l.height);

/**
 * 성문 호버 핸들러. onPointerMove 로도 호버를 잡아, 클릭 가능해지기 전부터 위에 있던 마우스도 인식.
 * (공유 상태 journey 를 바꾸므로 컴포넌트 밖 모듈 함수로 둔다)
 */
const castleHoverHandlers = {
  over: (e: ThreeEvent<PointerEvent>) => {
    if (!castleClickable() || journey.castleHover) return;
    e.stopPropagation();
    journey.castleHover = true;
    document.body.style.cursor = "pointer";
  },
  out: () => {
    // 성문 위에 있었을 때만 커서를 되돌린다 (숨겨진 인트로의 클릭 영역도 레이캐스트에 걸려, 컬렉션 패널 커서를 지웠었음)
    if (!journey.castleHover) return;
    journey.castleHover = false;
    document.body.style.cursor = "";
  },
};

// partsOf = shared 의 partsWithChildren (`<id>-title` 같은 컬렉션 패널 하위 부품까지 모음)

/** 문 펄스·호버 밝기 */
function tintDoors(group: THREE.Object3D, ids: string[], k: number) {
  for (const id of ids) for (const o of partsOf(group, id)) setGroupTint(o, k);
}

export default function JourneyWorld() {
  const intro = use(loadLayout("intro"));
  const gate = use(loadLayout("gate"));
  const coll = use(loadLayout("collection"));

  const introRef = useRef<THREE.Group>(null);
  const gateRef = useRef<THREE.Group>(null);
  const collRef = useRef<THREE.Group>(null);
  const castleGlowRef = useRef<THREE.Mesh>(null);
  const gateGlowRef = useRef<THREE.Mesh>(null);
  const hover = useRef<Record<string, number>>({});
  const castleHover = useRef(0);
  const arriveT = useRef<number | null>(null); // 컬렉션 도착 시각 (가운데 연출 순서용)

  const castleShadeRef = useRef<THREE.Mesh>(null);
  const castleDoor = pointOf(intro, CASTLE_DOOR);
  const castleBox = placeWorld(CASTLE_DOOR_BOX, 0, intro.width, intro.height);
  const doorInner = intro.parts.find((p) => p.id === "castle-door-inner");
  const arch = pointOf(gate, GATE_ARCH, -30);
  // 패널 중심(뒷판 마스크 중심): 안쪽 내용을 이 점 기준으로 확대한다
  const panelCenter: Record<string, { x: number; y: number }> = {};
  for (const id of PANELS) {
    const m = coll.parts.find((p) => p.id === `${id}-mask`) ?? coll.parts.find((p) => p.id === id);
    if (m) panelCenter[id] = placeWorld(m, m.depth, coll.width, coll.height);
  }

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const introG = introRef.current;
    const gateG = gateRef.current;
    const collG = collRef.current;
    if (!introG || !gateG || !collG) return;
    const k = 1 - Math.exp(-delta * 8);
    // 인트로에서만 마우스 패럴랙스 (게이트부터는 DOM 문구와 어긋나지 않게 끈다)
    state.camera.userData.parallax = journey.stage === "intro" ? 1 : 0;
    // 화면 프레임: 히어로_01·02 는 1920×980, 컬렉션은 1920×1080 (화이트 플래시 중에 바뀜)
    state.camera.userData.frame = journey.coll > 0.02 ? FRAME_COLL : FRAME_HERO; // 컬렉션 = 넓은 화면은 가로 맞춤 (lib/stage.ts FRAME_COLL)

    // ── 히어로_01: 성문 펄스 → 클릭/스크롤 시 성문 쪽으로 확대 + 성문이 바깥으로 열림 → 게이트와 겹쳐 전환
    const c = journey.castle;
    // 스크롤로 진행하므로 처음부터 조금씩 다가가는 완만한 곡선 (easeIn 은 앞 1~2화면 동안 거의 안 움직여 반응이 없어 보였음)
    const zoom = Math.pow(c, 1.7);
    const approach = CAMERA_Z - 260; // 성문 앞 260 까지
    introG.position.set(-castleDoor.x * zoom, -castleDoor.y * zoom, approach * zoom);
    setGroupOpacity(introG, 1 - seg(c, 0.72, 1));

    castleHover.current = lerp(castleHover.current, journey.castleHover && castleClickable() ? 1 : 0, k);
    const castlePulse = castleClickable() ? 0.5 + 0.5 * Math.sin(t * 2.4) : 0;
    const castleOpen = easeOut(seg(c, 0.05, 0.6));
    for (const o of partsOf(introG, "castle-door-l")) o.rotation.y = -castleOpen * CASTLE_SWING;
    for (const o of partsOf(introG, "castle-door-r")) o.rotation.y = castleOpen * CASTLE_SWING;
    tintDoors(introG, ["castle-door-l", "castle-door-r"], 1 + castlePulse * 0.18 + castleHover.current * 0.15);
    for (const o of partsOf(introG, "castle-door-seam")) setGroupOpacity(o, 1 - seg(c, 0.05, 0.2));
    // 성문 안쪽: PSD 의 문 안쪽 레이어는 밝은 금색 판(닫혀 있을 때 테두리로만 보임)이라,
    // 문이 열리면 금색 테두리만 남기고 안쪽을 어두운 남색으로 덮는다
    if (castleShadeRef.current) {
      (castleShadeRef.current.material as THREE.MeshBasicMaterial).opacity = castleOpen * (1 - seg(c, 0.72, 1));
    }
    // 성문 틈 빛: 은은하게 (펄스·호버는 약하게, 열릴 때도 문틈 정도만)
    if (castleGlowRef.current) {
      const m = castleGlowRef.current.material as THREE.MeshBasicMaterial;
      m.opacity = (castlePulse * 0.12 + castleHover.current * 0.1 + castleOpen * 0.2) * (1 - seg(c, 0.72, 1));
      castleGlowRef.current.scale.setScalar(1 + castlePulse * 0.04 + castleOpen * 0.25);
    }

    // ── 히어로_02: 디자인 그대로 겹쳐 등장(문구·CTA 바로) → "전시관 입장" 시 아치로 통과
    const gIn = easeOut(journey.gateIn);
    const pass = easeIn(journey.pass);
    gateG.position.set(-arch.x * pass, -arch.y * pass, lerp(-260, 0, gIn) + pass * (CAMERA_Z - 230));
    setGroupOpacity(gateG, gIn * (1 - seg(journey.pass, 0.7, 1)));
    if (gateGlowRef.current) {
      const m = gateGlowRef.current.material as THREE.MeshBasicMaterial;
      m.opacity = gIn * (0.16 + pass * 0.5) * (1 - seg(journey.pass, 0.5, 1));
      gateGlowRef.current.scale.setScalar(1 + pass * 0.8);
    }

    // ── 컬렉션: 화이트 플래시 뒤 도착, 패널 부유
    const cIn = easeOut(journey.coll);
    collG.position.z = lerp(-600, 0, cIn);
    setGroupOpacity(collG, cIn);

    const interactive = panelsClickable();
    PANELS.forEach((id) => {
      const target = interactive && journey.hovered === id ? 1 : 0;
      hover.current[id] = lerp(hover.current[id] ?? 0, target, 1 - Math.exp(-delta * (target ? 18 : 12)));
    });
    // 패널 호버 (heirest 참고, SPEC 6-3): 틀은 그대로, 안쪽(장식·빛·제품·제목)만 움직인다. 안쪽은 뒷판 마스크로 잘림
    PANELS.forEach((id, i) => {
      const h = hover.current[id];
      const c = panelCenter[id] ?? { x: 0, y: 0 };
      const dim = interactive && journey.hovered && journey.hovered !== id ? 1 : 0;
      const enter = journey.entering === id ? easeIn(journey.enter) : 0;
      const others = journey.entering && journey.entering !== id ? journey.enter * 0.6 : 0;
      // 보드(패널 틀)는 움직이지 않는다 — 평소 부유도 없음 (2026-11-27 사용자 요청)
      const ph = i * 1.3;

      for (const o of partsOf(collG, id)) {
        const base = (o.userData.base as THREE.Vector3 | undefined) ?? (o.userData.base = o.position.clone());
        const role = o.name.slice(id.length); // "" | "__2" | "-mask" | "-deco" | "-light" | "-product" | "-title"
        let s = 1, dx = 0, dy = 0, glow = 0;
        if (role === "-deco" || role === "-light") {
          // 장식 물결·빛: 천천히 살짝 확대 + 아주 느린 일렁임 ("너무 울렁인다" 피드백으로 줄임, 2026-11-27)
          s = 1 + 0.04 * h;
          dx = Math.sin(t * 0.35 + ph) * 3 * h;
          dy = Math.sin(t * 0.45 + ph + 1) * 2 * h;
        } else if (role === "-product") {
          // 제품: 살짝 확대 + 아주 작게 떠다님 (기울어짐 없음)
          s = 1 + 0.04 * h;
          dx = Math.sin(t * 0.6 + ph + 2) * 2 * h;
          dy = Math.cos(t * 0.5 + ph) * 1.5 * h;
          glow = 0.06 * h;
        } else if (role === "-title") {
          // 제목: 최대한 잔잔하게 (2026-11-27 사용자 요청) — 오른쪽으로 6px + 아주 느린 1px 흔들림
          dx = 6 * h + Math.sin(t * 0.5 + ph) * 1 * h;
          dy = Math.sin(t * 0.6 + ph + 0.5) * 1 * h;
        }
        // 패널 중심 기준 확대: 위치 = 중심 + (원래 위치 − 중심) × s
        const x = c.x + (base.x - c.x) * s + dx;
        const y = c.y + (base.y - c.y) * s + dy;
        o.position.set(x * (1 - enter), y * (1 - enter), base.z + enter * (CAMERA_Z - base.z - 160));
        o.scale.setScalar(s);
        setGroupTint(o, 1 + h * 0.06 + glow - dim * 0.25 - others);
      }
    });

    // ── 가운데 받침대 (2026-11-27): 도착하면 ① 금빛 연기 띠가 클로버를 휘감으며 제자리로 → ② 나비가 움직이기 시작. 잔잔하게
    if (journey.coll > 0.98 && arriveT.current === null) arriveT.current = t;
    if (journey.coll < 0.6) arriveT.current = null; // 스크롤로 되감으면 다시 처음부터
    const since = arriveT.current === null ? 0 : t - arriveT.current;
    const wrap = easeOut(seg(since, 0, 2.4)); // ① 연기 휘감기 0~2.4초
    const live = seg(since, 2.0, 3.4); // ② 나비 2.0초부터 서서히
    SWIRLS.forEach((id, k) => {
      for (const o of partsOf(collG, id)) {
        const loop = Math.sin(t * 0.4 + k * Math.PI) * 0.45 * live; // 휘감은 뒤 잔잔한 루프
        // 옆으로 누운 상태(±1.35rad, 거의 안 보임)에서 클로버를 감싸듯 돌아 제자리로
        o.rotation.y = (k ? -1 : 1) * 1.35 * (1 - wrap) + loop;
        setGroupOpacity(o, cIn * seg(since, 0, 0.6));
      }
    });
    BUTTERFLIES.forEach((id, k) => {
      for (const o of partsOf(collG, id)) {
        const base = (o.userData.base as THREE.Vector3 | undefined) ?? (o.userData.base = o.position.clone());
        const tt = t * 0.45 + k * 2.1;
        // 작은 8자 궤도 (가로 14px · 세로 7px) + 위아래 살랑
        o.position.set(base.x + Math.sin(tt) * 14 * live, base.y + (Math.sin(tt * 2) * 7 + Math.sin(t * 1.3 + k) * 2) * live, base.z);
        // 날갯짓: 가로 폭이 살짝 줄었다 돌아옴 (최대 20%)
        o.scale.set(1 - (0.5 + 0.5 * Math.sin(t * 5 + k * 1.7)) * 0.2 * live, 1, 1);
        o.rotation.z = Math.sin(tt) * 0.08 * live;
      }
    });
    for (const o of partsOf(collG, "center-sparkle")) {
      setGroupOpacity(o, cIn * wrap); // 연기와 함께 드러남
      setGroupTint(o, 1 + Math.sin(t * 0.8) * 0.15 * live);
    }
  });

  const castleH = castleHoverHandlers;
  const onCastleClick = (e: ThreeEvent<MouseEvent>) => {
    if (!castleClickable()) return;
    e.stopPropagation();
    castleH.out();
    document.body.style.cursor = "";
    window.dispatchEvent(new CustomEvent("vca:enter-castle"));
  };

  const onOver = (id: string) => (e: ThreeEvent<PointerEvent>) => {
    if (!panelsClickable()) return;
    e.stopPropagation();
    if (journey.hovered === id) return;
    journey.hovered = id;
    document.body.style.cursor = "pointer";
  };
  const onOut = (id: string) => () => {
    // 다른 패널로 바로 옮겨 간 경우(그쪽 onOver 가 먼저 옴)에는 커서를 지우지 않는다
    if (journey.hovered !== id) return;
    journey.hovered = null;
    document.body.style.cursor = "";
  };
  const onClick = (id: string) => (e: ThreeEvent<MouseEvent>) => {
    if (!panelsClickable()) return;
    e.stopPropagation();
    document.body.style.cursor = "";
    window.dispatchEvent(new CustomEvent("vca:enter-panel", { detail: id }));
  };

  return (
    <>
      <SceneGroup layout={intro} groupRef={introRef} order={0}>
        {doorInner && (
          <DoorShade ref={castleShadeRef} part={doorInner} layout={intro} />
        )}
        {/* 성문 안쪽 빛: 안쪽 면 바로 위, 문짝 아래 */}
        <GlowPlane
          ref={castleGlowRef}
          size={220}
          position={[castleDoor.x, castleDoor.y, 0.5]}
          renderOrder={(doorInner?.order ?? 561) + 0.5}
        />
        <mesh
          position={[castleBox.x, castleBox.y, 2]}
          onPointerOver={castleH.over}
          onPointerMove={castleH.over}
          onPointerOut={castleH.out}
          onClick={onCastleClick}
        >
          <planeGeometry args={[castleBox.w, castleBox.h]} />
          <HitMaterial />
        </mesh>
      </SceneGroup>
      <SceneGroup layout={gate} groupRef={gateRef} order={1}>
        <GlowPlane ref={gateGlowRef} size={760} position={[arch.x, arch.y, arch.z]} renderOrder={34} />
      </SceneGroup>
      <SceneGroup layout={coll} groupRef={collRef} order={2} />
      <PanelHits layout={coll} groupRef={collRef} onOver={onOver} onOut={onOut} onClick={onClick} />
    </>
  );
}

/**
 * 성문 안쪽 어둠: 문 안쪽 레이어와 같은 모양(텍스처를 마스크로)을 92% 크기로 겹쳐 금색 테두리만 남긴다.
 * 색을 곱해서 금색 판 → 깊은 남색.
 */
const DoorShade = forwardRef<THREE.Mesh, { part: LayoutPart; layout: SceneLayout }>(function DoorShade({ part, layout }, ref) {
  const texture = useTexture(assetUrl(part.file));
  const w = placeWorld(part, part.depth, layout.width, layout.height);
  return (
    <mesh ref={ref} position={[w.x, w.y + w.h * 0.03, 0.3]} scale={[0.86, 0.92, 1]} renderOrder={part.order + 0.25}>
      <planeGeometry args={[w.w, w.h]} />
      <meshBasicMaterial map={texture} color="#1c2f5e" transparent opacity={0} depthWrite={false} depthTest={false} toneMapped={false} />
    </mesh>
  );
});

/** 실제 보드 윤곽을 먼저 판정하고, 그 바깥쪽 여유는 보드 뒤에서 판정한다. */
function PanelHits({
  layout,
  groupRef,
  onOver,
  onOut,
  onClick,
}: {
  layout: SceneLayout;
  groupRef: React.RefObject<THREE.Group | null>;
  onOver: (id: string) => (e: ThreeEvent<PointerEvent>) => void;
  onOut: (id: string) => () => void;
  onClick: (id: string) => (e: ThreeEvent<MouseEvent>) => void;
}) {
  const hitsRef = useRef<THREE.Group>(null);
  const hits = useMemo(() => layout.parts.flatMap((p) => {
    if (!p.id.endsWith("-mask")) return [];
    const id = p.id.slice(0, -5);
    const corners = PANEL_CORNERS[id];
    if (!corners) return [];
    return [false, true].map((padded) => {
      const depth = padded ? p.depth - 160 : p.depth;
      const center = placeWorld(p, depth, layout.width, layout.height);
      const shape = new THREE.Shape(corners.map(([x, y]) => {
        const delta = new THREE.Vector2(x - p.w / 2, p.h / 2 - y);
        if (padded) delta.set(delta.x + Math.sign(delta.x) * 18, delta.y + Math.sign(delta.y) * 18);
        return delta.multiplyScalar(center.scale);
      }));
      return { id, padded, center, shape };
    });
  }), [layout]);
  useFrame(() => {
    if (hitsRef.current && groupRef.current) {
      hitsRef.current.position.copy(groupRef.current.position);
      hitsRef.current.visible = groupRef.current.visible;
    }
  });
  return (
    <group ref={hitsRef}>
      {hits.map(({ id, padded, center, shape }) => (
            <mesh
              key={padded ? `${id}-padding` : id}
              position={[center.x, center.y, center.z]}
              onPointerOver={onOver(id)}
              onPointerMove={onOver(id)}
              onPointerOut={onOut(id)}
              onClick={onClick(id)}
            >
              <shapeGeometry args={[shape]} />
              <HitMaterial />
            </mesh>
      ))}
    </group>
  );
}
