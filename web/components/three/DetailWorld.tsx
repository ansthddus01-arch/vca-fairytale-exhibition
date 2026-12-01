"use client";

import { useTexture } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { use, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { easeInOut, easeOut, seg } from "@/lib/math";
import { assetUrl, loadLayout, type LayoutPart } from "@/lib/scene-layout";
import { detailFrame } from "@/lib/stage";
import { DETAIL_FRAME_SHIFT } from "@/data/detail";
import type { SceneSlug, Tale } from "@/lib/scenes";
import { detail } from "@/lib/tale";
import { createSmokeMaterial } from "./fx/smokeMaterial";
import { ScenePlanes } from "./Fill";
import { placeWorld, setGroupOpacity, setGroupTint } from "./LayerPlane";
import { PLANE_VERT } from "./shared";

/** DOM(DetailClient)이 직접 그리는 부품: 제품(정면/다른 각도 전환), 점(제품 수만큼 생성), 닫기 X(화면 모서리 기준 — components/ui/CloseButton) */
const DOM_PARTS = new Set(["product", "dots", "dots-product", "close"]);
/** 테마 프레임 (풍등·조개·양탄자·케이스) — 은은하게 부유. case-shine = 신데렐라 유리 반사빛 층 (케이스와 함께 움직임) */
const FRAMES = new Set(["lantern", "shell", "carpet", "case", "case-shine"]);
/** 신데렐라: 유리 케이스의 유리 부분 (PSD px) — 반사빛은 이 안의 밝고 흰 픽셀에만 */
const GLASS = { x0: 622, y0: 112, x1: 1298, y1: 645 };
/** 양탄자 술 — 양탄자와 함께 부유 + 흔들림 (피벗 = 위쪽 매듭) */
const TASSELS: [string, number][] = [
  ["tassel-lt", 0],
  ["tassel-lb", 1.7],
  ["tassel-rt", 0.9],
  ["tassel-rb", 2.5],
];

/**
 * 알라딘 상세 등장 시간표 (초, 등장 시작부터) — 사용자 메모 "카페트가 첫 등장할 때 연기가 먼저 등장 후
 * 바람에 휘날리는 것처럼 왼쪽 → 오른쪽으로 움직이는 모션" (SPEC 7장)
 */
// 2026-11-27 사용자 피드백 "카페트 등장 전 연기가 너무 과해, 연기 나오자마자 카페트 실루엣 같이 등장하고 바로 나오기"
//  → 연기 진하기 최대 50%·짧게, 양탄자는 연기와 **동시에** 어두운 실루엣으로 나타나 0.8초 안에 원래 색
const AL = {
  smokeIn: [0, 0.35],
  smokeOut: [0.45, 1.4],
  smokeMax: 0.5,
  carpet: [0, 0.45], // 연기와 동시에 나타남
  silhouette: [0.1, 0.8], // 어두운 실루엣 → 원래 색
  wave: [0.35, 2.2], // 물결이 왼쪽 → 오른쪽으로 지나감
  calm: [1.6, 2.8], // 물결 잦아듦
};

/* ── 양탄자: 잘게 나눈 평면 + 물결 (왼쪽 → 오른쪽으로 지나가는 물결 묶음 + 잔잔한 일렁임) ── */
const carpetVert = /* glsl */ `
  uniform float uFront; uniform float uAmp; uniform float uIdle; uniform float uTime;
  varying vec2 vUv;
  void main() {
    vUv = uv;
    vec3 p = position;
    float u = uv.x;
    float pin = smoothstep(0.0, 0.07, u) * smoothstep(1.0, 0.93, u); // 좌우 끝(술 달린 곳)은 고정
    float packet = exp(-pow((u - uFront) / 0.2, 2.0));
    float gust = sin((u - uFront) * 17.0) * packet * uAmp;
    float idle = sin(u * 6.5 - uTime * 1.1 + uv.y * 1.8) * uIdle;
    p.y += (gust + idle) * pin * (0.7 + 0.6 * abs(uv.y - 0.5));
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const carpetFrag = /* glsl */ `
  uniform sampler2D map; uniform float uOpacity; uniform float uTint;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(map, vUv);
    gl_FragColor = vec4(c.rgb * uTint, c.a * uOpacity);
    #include <colorspace_fragment>
  }
`;

function CarpetPlane({ part, canvasW, canvasH, wave }: { part: LayoutPart; canvasW: number; canvasH: number; wave: { current: { front: number; amp: number } } }) {
  const tex = useTexture(assetUrl(part.file), (t) => {
    (t as THREE.Texture).colorSpace = THREE.SRGBColorSpace;
    (t as THREE.Texture).generateMipmaps = false;
    (t as THREE.Texture).minFilter = THREE.LinearFilter;
  });
  const w = placeWorld(part, part.depth, canvasW, canvasH);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: carpetVert,
        fragmentShader: carpetFrag,
        uniforms: {
          map: { value: tex },
          uFront: { value: -1 },
          uAmp: { value: 0 },
          uIdle: { value: 1.5 },
          uTime: { value: 0 },
          uOpacity: { value: 1 },
          uTint: { value: 1 },
        },
        transparent: true,
        depthWrite: false,
        depthTest: false,
      }),
    [tex],
  );
  const ref = useRef<THREE.ShaderMaterial>(null);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((s) => {
    const m = ref.current;
    if (!m) return;
    m.uniforms.uTime.value = s.clock.elapsedTime;
    m.uniforms.uFront.value = wave.current.front;
    m.uniforms.uAmp.value = wave.current.amp;
  });
  return (
    <group name={part.id} position={[w.x, w.y, w.z]}>
      <mesh renderOrder={part.order}>
        <planeGeometry args={[w.w, w.h, 96, 12]} />
        <primitive ref={ref} object={mat} attach="material" />
      </mesh>
    </group>
  );
}

/* ── 신데렐라 유리 반사빛: 케이스 그림에서 밝고 흰(채도 낮은) 반사 줄만 골라, 비스듬히 지나가는 빛에 따라
      진해졌다 옅어짐 (사용자 메모 "유리 반사빛은 각도에 따라 진한부분 → 옅은 부분으로 색이 나타났다 옅어졌다") ── */
const shineFrag = /* glsl */ `
  uniform sampler2D map; uniform float uTime; uniform float uOpacity; uniform vec4 uRect; uniform vec2 uSize;
  varying vec2 vUv;
  void main() {
    vec4 c = texture2D(map, vUv);
    vec2 px = vec2(vUv.x * uSize.x, (1.0 - vUv.y) * uSize.y);
    float inRect = step(uRect.x, px.x) * step(px.x, uRect.z) * step(uRect.y, px.y) * step(px.y, uRect.w);
    float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
    float sat = max(c.r, max(c.g, c.b)) - min(c.r, min(c.g, c.b));
    float glass = smoothstep(0.5, 0.85, lum) * (1.0 - smoothstep(0.15, 0.35, sat)) * c.a;
    // 왼쪽 위 → 오른쪽 아래로 지나가는 빛 (진한 곳 → 옅은 곳)
    float d = vUv.x * 0.6 + (1.0 - vUv.y) * 0.4;
    float wave = pow(0.5 + 0.5 * sin(uTime * 1.1 - d * 6.0), 2.0);
    gl_FragColor = vec4(c.rgb * glass * inRect * wave * 0.55 * uOpacity, 1.0);
    #include <colorspace_fragment>
  }
`;

function GlassShine({ part, canvasW, canvasH }: { part: LayoutPart; canvasW: number; canvasH: number }) {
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
        fragmentShader: shineFrag,
        uniforms: {
          map: { value: tex },
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uRect: { value: new THREE.Vector4(GLASS.x0 - part.x, GLASS.y0 - part.y, GLASS.x1 - part.x, GLASS.y1 - part.y) },
          uSize: { value: new THREE.Vector2(part.w, part.h) },
        },
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        depthTest: false,
      }),
    [tex, part],
  );
  const ref = useRef<THREE.ShaderMaterial>(null);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((s) => {
    if (ref.current) ref.current.uniforms.uTime.value = s.clock.elapsedTime;
  });
  return (
    <group name="case-shine" position={[w.x, w.y, w.z]}>
      <mesh renderOrder={part.order + 0.5}>
        <planeGeometry args={[w.w, w.h]} />
        <primitive ref={ref} object={mat} attach="material" />
      </mesh>
    </group>
  );
}

function SmokePlane({ part, canvasW, canvasH }: { part: LayoutPart; canvasW: number; canvasH: number }) {
  // 양탄자 위를 덮는 연기 (양탄자보다 약간 크게, 앞쪽)
  const box = { x: part.x - 120, y: part.y - 60, w: part.w + 240, h: part.h + 120 };
  const w = placeWorld(box, 40, canvasW, canvasH);
  const mat = useMemo(() => createSmokeMaterial(box.w, box.h), [box.w, box.h]);
  const ref = useRef<THREE.ShaderMaterial>(null);
  useEffect(() => () => mat.dispose(), [mat]);
  useFrame((s) => {
    if (ref.current) ref.current.uniforms.uTime.value = s.clock.elapsedTime;
  });
  return (
    <group name="intro-smoke" position={[w.x, w.y, w.z]}>
      <mesh renderOrder={part.order + 100}>
        <planeGeometry args={[w.w, w.h]} />
        <primitive ref={ref} object={mat} attach="material" />
      </mesh>
    </group>
  );
}

/**
 * 제품 상세 3D (SPEC 7장): 배경 + 테마 프레임 + 닫기·화살표 이미지.
 *  - 들어올 때(detail.intro): 프레임이 살짝 크게에서 제자리로 나타남, 닫기·화살표도 함께
 *  - 프레임 부유: 위아래 약 5px (detail.float 로 DOM 제품도 같이 움직임)
 *  - DOM 문구·제품과 어긋나지 않게 마우스 패럴랙스는 끈다
 *  - 알라딘: 연기가 먼저 → 양탄자 등장 → 바람에 휘날리듯 왼쪽→오른쪽 물결 → 잔잔한 일렁임. 술 4개 흔들림
 */
export default function DetailWorld({ slug }: { slug: SceneSlug }) {
  const layout = use(loadLayout(slug));
  const groupRef = useRef<THREE.Group>(null);
  const introStart = useRef<number | null>(null);
  const wave = useRef({ front: -1, amp: 0 });
  const frame = detailFrame(slug, layout.width, layout.height); // 위아래 잘림 비율·배경 덮는 한도 (라푼젤02·인어공주02)
  const aladdin = slug === "aladdin-detail";
  // 테마 프레임 세로 이동 (data/detail.ts DETAIL_FRAME_SHIFT — 라푼젤 전등 15px 아래, 2026-12-01)
  const shift = DETAIL_FRAME_SHIFT[slug.replace(/-detail$/, "") as Tale] ?? 0;
  const parts = layout.parts
    .filter((p) => !DOM_PARTS.has(p.id.replace(/__\d+$/, "")) && !(aladdin && p.id === "carpet"))
    .map((p) => (shift && FRAMES.has(p.id.replace(/__\d+$/, "")) ? { ...p, y: p.y + shift } : p));
  const carpet = aladdin ? layout.parts.find((p) => p.id === "carpet") : undefined;
  const glassCase = slug === "cinderella-detail" ? layout.parts.find((p) => p.id === "case") : undefined;

  useFrame((state) => {
    const g = groupRef.current;
    if (!g) return;
    const t = state.clock.elapsedTime;
    state.camera.userData.frame = frame;
    state.camera.userData.parallax = 0;
    const f = Math.sin(t * 0.6) * 5;
    detail.float = f;
    const k = detail.intro;

    // 알라딘 등장 시간표 (detail.intro 가 0 에서 움직이기 시작한 때부터)
    if (k <= 0) introStart.current = null;
    else if (introStart.current === null) introStart.current = t;
    const e = introStart.current === null ? 0 : t - introStart.current;
    const carpetK = aladdin ? easeOut(seg(e, AL.carpet[0], AL.carpet[1])) : k;
    if (aladdin) {
      wave.current.front = -0.25 + 1.5 * easeInOut(seg(e, AL.wave[0], AL.wave[1]));
      wave.current.amp = 18 * (1 - seg(e, AL.calm[0], AL.calm[1]));
    }

    // 화면 채우기 묶음(Fill) 안의 배경 부품도 함께 (묶음 자체는 건너뜀)
    for (const o of g.children.flatMap((c) => (c.userData.fill ? c.children : [c]))) {
      const id = o.name.replace(/__(\d+|m[LRTB])$/, ""); // __mL 등 = 거울 사본 (Fill.tsx MirrorSet)
      const base = (o.userData.base as THREE.Vector3 | undefined) ?? (o.userData.base = o.position.clone());
      const tassel = TASSELS.find(([tid]) => tid === id);
      if (id === "intro-smoke") {
        // 연기: 먼저 퍼졌다가 오른쪽으로 흩어짐
        const out = easeInOut(seg(e, AL.smokeOut[0], AL.smokeOut[1]));
        o.position.set(base.x + out * 90, base.y + out * 20, base.z);
        setGroupOpacity(o, easeOut(seg(e, AL.smokeIn[0], AL.smokeIn[1])) * (1 - out) * AL.smokeMax);
      } else if (FRAMES.has(id)) {
        const kk = id === "carpet" ? carpetK : k;
        o.position.set(base.x, base.y + f, base.z);
        o.scale.setScalar(1 + (1 - kk) * 0.06);
        setGroupOpacity(o, kk);
        if (aladdin && id === "carpet") setGroupTint(o, 0.25 + 0.75 * easeOut(seg(e, AL.silhouette[0], AL.silhouette[1]))); // 실루엣 → 원래 색
      } else if (tassel) {
        // 술: 양탄자와 함께 부유 + 살랑, 물결이 지나갈 때 더 크게
        const part = layout.parts.find((p) => p.id === id);
        const u = carpet && part ? (part.x + part.w / 2 - carpet.x) / carpet.w : 0.5;
        const gust = Math.exp(-Math.pow((u - wave.current.front) / 0.25, 2)) * (wave.current.amp / 18);
        o.position.set(base.x, base.y + f, base.z);
        o.rotation.z = Math.sin(t * 1.2 + tassel[1]) * 0.05 + Math.sin(t * 6 + tassel[1]) * 0.12 * gust;
        setGroupOpacity(o, carpetK);
        setGroupTint(o, 0.25 + 0.75 * easeOut(seg(e, AL.silhouette[0], AL.silhouette[1])));
      } else if (id === "carriage-l" || id === "carriage-r") {
        // 신데렐라 호박마차: 살짝 부유 (SPEC 7장)
        o.position.set(base.x, base.y + Math.sin(t * 1.1 + (id === "carriage-l" ? 0 : 2.3)) * 3, base.z);
      } else if (id !== "backdrop") {
        setGroupOpacity(o, k); // 닫기·화살표 등
      }
    }
  });

  return (
    <group ref={groupRef} name={layout.scene}>
      <ScenePlanes slug={slug} parts={parts} canvasW={layout.width} canvasH={layout.height} />
      {carpet && <CarpetPlane part={carpet} canvasW={layout.width} canvasH={layout.height} wave={wave} />}
      {carpet && <SmokePlane part={carpet} canvasW={layout.width} canvasH={layout.height} />}
      {glassCase && <GlassShine part={glassCase} canvasW={layout.width} canvasH={layout.height} />}
    </group>
  );
}
