"use client";

import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { use, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { easeIn, easeInOut, lerp, seg } from "@/lib/math";
import { assetUrl, loadLayout, type LayoutPart } from "@/lib/scene-layout";
import { CAMERA_Z, type StageFrame } from "@/lib/stage";
import { useExperience } from "@/lib/store";
import { tale } from "@/lib/tale";
import { ScenePlanes } from "./Fill";
import { placeWorld, setGroupTint } from "./LayerPlane";
import { baseOf, HitMaterial, PLANE_VERT, partsOf, productHit } from "./shared";

/**
 * 신데렐라 씬 (SPEC 6-5, 사용자 메모 `세부 인터렉션 구성 내용.txt`)
 *  ① 계단 불빛: 강·바다 윤슬처럼 잔잔하게 일렁임 — 불빛이 방 그림(room)과 한 장이라, 같은 그림 위에 **금빛 픽셀만** 골라
 *     반짝이는 층을 더해(가산) 표현 (재추출 없이)
 *  ② 클릭 유도: 시계 아래 계단에 넓게 퍼진 은은한 빛 + 시계 주변 반짝이가 펄스. 시계 호버 시 더 밝게
 *  ③ 시계 클릭: 시계로 확대 + 바늘이 11:55 → 12:00 정각 → 상세 (TaleScene)
 *  ④ 루프: 배너의 호박마차 살짝 부유
 */

const INTRO = 1.2;
/* 계단 영역은 glintFrag 의 사다리꼴 (난간 안쪽만 — 난간 기둥이 들어가면 크림색 기둥이 얼룩처럼 반짝였음) */
/**
 * 시계 부품은 방 그림(room, 깊이 -50)과 같은 깊이로 (추출 설정은 -200). 깊이가 다르면 시계로 확대할 때
 * 시계 뒤에 가려져 있던 방 그림 조각이 시계 아래로 비쳐 보였음. 벽에 걸린 시계라 같은 깊이가 자연스러움
 */
const CLOCK_DEPTH: Record<string, number> = {
  "clock-face": -50,
  "clock-hand-hour": -49,
  "clock-hand-minute": -49,
  "clock-sparkles": -48,
};
/** 클릭 유도 빛 (시계 아래 계단 위쪽에 넓게) */
const GLOW = { cx: 960, cy: 760, w: 1100, h: 520 };

/** 시계 하나: 호버 표시 "clock", 클릭하면 상세 첫 제품(피에르 아펠)으로 */
const productHits = productHit();
const hit = {
  over: productHits.over("clock"),
  out: productHits.out("clock"),
  click: productHits.click("clock-face", 0),
};

/* ── 계단 윤슬: room 그림에서 금빛 픽셀만, 가로로 흐르는 잔물결 반짝임 + 펄스 ── */
const glintFrag = /* glsl */ `
  uniform sampler2D map; uniform float uTime; uniform float uPulse; uniform vec2 uOrigin; uniform vec2 uSize;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(map, vUv);
    vec2 px = vec2(vUv.x * uSize.x, (1.0 - vUv.y) * uSize.y); // 평면 기준 PSD px (위가 0)
    // 계단 사다리꼴 (난간 안쪽 경계를 따라, 가장자리 18px 부드럽게). PSD px: 위 y=670 x 700~1225 / 아래 y=1015 x 340~1585
    vec2 P = px + uOrigin; // 평면 기준 → PSD 캔버스 기준
    float tt = clamp((P.y - 670.0) / 345.0, 0.0, 1.0);
    float xl = mix(700.0, 340.0, tt), xr = mix(1225.0, 1585.0, tt);
    float inRect = smoothstep(0.0, 18.0, P.x - xl) * smoothstep(0.0, 18.0, xr - P.x)
                 * smoothstep(660.0, 690.0, P.y) * smoothstep(0.0, 18.0, 1040.0 - P.y);
    // 계단 위 빛줄기 = 밝은 크림색 (밝기 높고 살짝 따뜻함). 투명한 자리(c.a)는 제외.
    // 예전 규칙(진한 금색만)은 정작 빛줄기(크림색)는 놓치고 그 위 옅은 가장자리만 골라 들쭉날쭉한 흰 얼룩을 만들었다
    // (2026-11-29 사용자 "계단 불빛이 부자연스럽다" — 비교 tools/_inspect/계단_빛_선택_미리보기.png)
    float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
    float warm = smoothstep(0.50, 0.85, lum) * smoothstep(0.02, 0.18, c.r - c.b) * c.a;
    // 윤슬: 세로로 이어지는 위상(예전 22px 단위 줄 나눔은 한 빛줄기가 중간에서 끊겼다), 끝이 뾰족한 반짝임
    float w = sin(px.x * 0.045 - uTime * 1.3 + px.y * 0.07) * 0.5 + 0.5;
    float w2 = sin(px.x * 0.11 + uTime * 0.9 - px.y * 0.035) * 0.5 + 0.5;
    float glint = pow(w * w2, 3.0);
    float k = inRect * warm * (glint * 0.35 + 0.08 * uPulse); // 잔잔하게 (처음 0.75 / 0.18 은 너무 셌음)
    gl_FragColor = vec4(vec3(1.0, 0.8, 0.45) * k, 1.0); // 크림색에 더해도 하얗게 뜨지 않게 금빛으로
    #include <colorspace_fragment>
  }
`;

/* ── 클릭 유도 빛: 타원 방사형, 가산 ── */
const glowFrag = /* glsl */ `
  uniform float uOpacity; varying vec2 vUv;
  void main() {
    vec2 q = (vUv - 0.5) * 2.0;
    float a = 1.0 - smoothstep(0.0, 1.0, length(q));
    a = a * a;
    gl_FragColor = vec4(vec3(1.0, 0.8, 0.45) * a * uOpacity, 1.0); // 계단 불빛과 같은 따뜻한 금빛
    #include <colorspace_fragment>
  }
`;

function StairGlint({ room, canvasW, canvasH, pulse }: { room: LayoutPart; canvasW: number; canvasH: number; pulse: { current: number } }) {
  const tex = useTexture(assetUrl(room.file), (t) => {
    (t as THREE.Texture).colorSpace = THREE.SRGBColorSpace;
    (t as THREE.Texture).generateMipmaps = false;
    (t as THREE.Texture).minFilter = THREE.LinearFilter;
  });
  const w = placeWorld(room, room.depth, canvasW, canvasH);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: PLANE_VERT,
        fragmentShader: glintFrag,
        uniforms: {
          map: { value: tex },
          uTime: { value: 0 },
          uPulse: { value: 0 },
          // room 평면의 PSD 캔버스 위치 (계단 사다리꼴은 셰이더에 PSD px 로)
          uOrigin: { value: new THREE.Vector2(room.x, room.y) },
          uSize: { value: new THREE.Vector2(room.w, room.h) },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
      }),
    [tex, room],
  );
  const ref = useRef<THREE.ShaderMaterial>(null);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((s) => {
    if (!ref.current) return;
    ref.current.uniforms.uTime.value = s.clock.elapsedTime;
    ref.current.uniforms.uPulse.value = pulse.current;
  });
  return (
    <group name="stair-glint" position={[w.x, w.y, w.z]}>
      <mesh renderOrder={room.order + 0.5}>
        <planeGeometry args={[w.w, w.h]} />
        <primitive ref={ref} object={mat} attach="material" />
      </mesh>
    </group>
  );
}

function InviteGlow({ depth, order, canvasW, canvasH, level }: { depth: number; order: number; canvasW: number; canvasH: number; level: { current: number } }) {
  const w = placeWorld({ x: GLOW.cx - GLOW.w / 2, y: GLOW.cy - GLOW.h / 2, w: GLOW.w, h: GLOW.h }, depth, canvasW, canvasH);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: PLANE_VERT,
        fragmentShader: glowFrag,
        uniforms: { uOpacity: { value: 0 } },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
      }),
    [],
  );
  const ref = useRef<THREE.ShaderMaterial>(null);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame(() => {
    if (ref.current) ref.current.uniforms.uOpacity.value = level.current;
  });
  return (
    <group name="invite-glow" position={[w.x, w.y, w.z]}>
      <mesh renderOrder={order}>
        <planeGeometry args={[w.w, w.h]} />
        <primitive ref={ref} object={mat} attach="material" />
      </mesh>
    </group>
  );
}

export default function CinderellaWorld() {
  const layout = use(loadLayout("cinderella"));
  const groupRef = useRef<THREE.Group>(null);
  const startT = useRef<number | null>(null);
  const hover = useRef(0);
  const pulse = useRef(0); // 0~1 펄스 (윤슬 밝기에도)
  const glow = useRef(0); // 클릭 유도 빛 세기
  // 세로로 긴 화면에서는 장면 전체를 cover (시계가 방 그림의 원에 붙어 있어 배경만 키우면 어긋남 — 2026-12-01). 넓은 화면은 contain + 배경 채우기
  const frame: StageFrame = { w: layout.width, h: layout.height, fit: "coverTall" };
  const parts = useMemo(
    () =>
      layout.parts.map((p) =>
        CLOCK_DEPTH[p.id.replace(/__\d+$/, "")] !== undefined
          ? { ...p, depth: CLOCK_DEPTH[p.id.replace(/__\d+$/, "")] }
          : // room = 계단·난간·벽 전체 그림. 3% 여유 확대를 하면 계단 아래쪽이 PSD 보다 12px 내려가
            // 난간 클로버·시계와 어긋나고 윤슬이 빛줄기 위로 떠 보였다 (2026-11-29). room 은 이미 캔버스보다 커서 여유 불필요
            p.id === "room"
            ? { ...p, bleed: false }
            : p,
      ),
    [layout.parts],
  );
  const byId: Record<string, LayoutPart> = Object.fromEntries(parts.map((p) => [p.id, p]));
  const room = byId.room;

  const box = (id: string) => {
    const p = byId[id];
    return p ? placeWorld(p, p.depth, layout.width, layout.height) : null;
  };

  useFrame((state, delta) => {
    const g = groupRef.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    const ready = useExperience.getState().ready;
    if (startT.current === null && ready) {
      startT.current = tale.introDone === "cinderella" ? t - INTRO : t;
      tale.introDone = "cinderella";
      tale.entering = null;
      tale.enter = 0;
      tale.hovered = null;
    }
    const since = startT.current === null ? 0 : t - startT.current;
    state.camera.userData.frame = frame;
    state.camera.userData.parallax = tale.entering ? 0 : 1;

    // ② 클릭 유도 펄스 (약 2.6초 주기, 은은하게). 호버 시 더 밝게, 확대 중엔 꺼짐
    const h = (hover.current = lerp(hover.current, tale.hovered === "clock" && !tale.entering ? 1 : 0, 1 - Math.exp(-delta * 5)));
    const p = 0.5 + 0.5 * Math.sin(t * 2.4);
    const lit = seg(since, 0.2, INTRO + 0.4); // 들어올 때 서서히
    pulse.current = p * lit * (1 - tale.enter);
    // 은은하게: 최대 약 0.13 (처음 0.22 는 펄스 꼭대기에서 계단이 뿌옇게 밝아졌음), 호버 시 +0.12
    glow.current = (0.04 + 0.09 * p + 0.12 * h) * lit * (1 - tale.enter);
    for (const o of partsOf(g, "clock-sparkles")) setGroupTint(o, 0.9 + 0.25 * p * lit + 0.2 * h);
    for (const id of ["clock-face"]) for (const o of partsOf(g, id)) setGroupTint(o, 1 + 0.05 * h);

    // ③ 바늘: 11:55 → 12:00 (확대하는 동안). 분침 시계방향 30°, 시침 2.5°
    const turn = easeInOut(seg(tale.enter, 0.05, 0.7));
    for (const o of partsOf(g, "clock-hand-minute")) o.rotation.z = -THREE.MathUtils.degToRad(30) * turn;
    for (const o of partsOf(g, "clock-hand-hour")) o.rotation.z = -THREE.MathUtils.degToRad(2.5) * turn;

    // ④ 호박마차 부유 (배너 위, 아주 작게)
    ["carriage-l", "carriage-r"].forEach((id, i) => {
      for (const o of partsOf(g, id)) {
        const b = baseOf(o);
        o.position.set(b.x, b.y + Math.sin(t * 1.1 + i * 2.3) * 3, b.z);
      }
    });

    // 시계로 확대 (화면 가운데로 끌어오며)
    const e = easeIn(tale.enter);
    const sel = tale.entering ? box("clock-face") : null;
    if (sel) g.position.set(-sel.x * e, -sel.y * e, e * (CAMERA_Z - sel.z - 700));
    else g.position.set(0, 0, 0);
  });

  const clock = box("clock-face");
  return (
    <group ref={groupRef} name="cinderella">
      {/* 방·계단은 화면 채우기 배경 → 계단 윤슬·계단 빛도 방과 같이 커져야 어긋나지 않는다 */}
      <ScenePlanes
        slug="cinderella"
        parts={parts}
        canvasW={layout.width}
        canvasH={layout.height}
        extraDepth={room?.depth}
        bgExtra={
          room && (
            <>
              <StairGlint room={room} canvasW={layout.width} canvasH={layout.height} pulse={pulse} />
              <InviteGlow depth={room.depth} order={room.order + 0.6} canvasW={layout.width} canvasH={layout.height} level={glow} />
            </>
          )
        }
      />
      {/* 시계 클릭 영역 (원형에 가깝게 시계판 85%) */}
      {clock && (
        <mesh position={[clock.x, clock.y, clock.z + 1]} onPointerOver={hit.over} onPointerMove={hit.over} onPointerOut={hit.out} onClick={hit.click}>
          <circleGeometry args={[(clock.w * 0.85) / 2, 48]} />
          <HitMaterial />
        </mesh>
      )}
    </group>
  );
}
