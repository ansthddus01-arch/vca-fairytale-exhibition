"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { usePathname } from "next/navigation";
import { Suspense, use, useEffect } from "react";
import { WORLD_READY } from "@/lib/veil";
import { loadLayout } from "@/lib/scene-layout";
import { sceneFromPath, type SceneSlug } from "@/lib/scenes";
import { CAMERA_Z, FOV } from "@/lib/stage";
import CameraRig from "./CameraRig";
import JourneyWorld from "./JourneyWorld";
import LayerPlane from "./LayerPlane";
import AladdinWorld from "./AladdinWorld";
import CinderellaWorld from "./CinderellaWorld";
import MermaidWorld from "./MermaidWorld";
import RapunzelWorld from "./RapunzelWorld";
import DetailWorld from "./DetailWorld";

/** 단일 씬 (동화 씬, 상세). 씬별 연출은 마일스톤 4~5 에서 추가 */
function SceneLayers({ slug }: { slug: SceneSlug }) {
  const layout = use(loadLayout(slug));
  const frame = { w: layout.width, h: layout.height };
  // 화면 프레임 = 이 씬 PSD 크기 (1920×1080). 카메라 cover 가 맞춘다
  useFrame((state) => {
    state.camera.userData.frame = frame;
  });
  return (
    <group name={layout.scene}>
      {layout.parts.map((p) => (
        <LayerPlane key={p.id} part={p} canvasW={layout.width} canvasH={layout.height} />
      ))}
    </group>
  );
}

/** 장면 준비 완료 신호 (한 프레임 그린 뒤) */
function WorldReady({ slug }: { slug: SceneSlug }) {
  useEffect(() => {
    const id = requestAnimationFrame(() => requestAnimationFrame(() => window.dispatchEvent(new CustomEvent(WORLD_READY, { detail: slug }))));
    return () => cancelAnimationFrame(id);
  }, [slug]);
  return null;
}

/**
 * 레이아웃(app/layout.tsx)에 상시 마운트되는 2.5D 월드.
 * 페이지가 바뀌어도 캔버스는 유지되고, 현재 경로의 씬만 교체된다.
 *  - "/"        → 여정 (인트로 + 게이트 + 컬렉션을 한 공간에서 스크롤로 전환)
 *  - "/[tale]"  → 동화 씬, "/[tale]/detail" → 상세
 */
export default function World() {
  const pathname = usePathname();
  const slug = sceneFromPath(pathname);

  return (
    <div className="pointer-events-none fixed inset-0 -z-10" aria-hidden>
      <Canvas
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: false, stencil: true }} // stencil: 컬렉션 패널 마스크(part.mask/clip)
        camera={{ fov: FOV, near: 10, far: CAMERA_Z * 4, position: [0, 0, CAMERA_Z] }}
        onCreated={({ gl }) => gl.setClearColor("#02163a")}
        eventSource={typeof document !== "undefined" ? document.body : undefined}
        eventPrefix="client"
      >
        <CameraRig />
        <Suspense fallback={null}>
          {slug === "intro" || slug === "collection" ? (
            <JourneyWorld />
          ) : slug === "rapunzel" ? (
            <RapunzelWorld key={slug} />
          ) : slug === "mermaid" ? (
            <MermaidWorld key={slug} />
          ) : slug === "aladdin" ? (
            <AladdinWorld key={slug} />
          ) : slug === "cinderella" ? (
            <CinderellaWorld key={slug} />
          ) : slug.endsWith("-detail") ? (
            <DetailWorld key={slug} slug={slug} />
          ) : (
            <SceneLayers key={slug} slug={slug} />
          )}
          {/* 같은 Suspense 안 → 위 장면 그림이 다 준비된 뒤에 마운트됨 → 전환 베일을 걷는 신호 (lib/veil.ts) */}
          <WorldReady key={`ready-${slug}`} slug={slug} />
        </Suspense>
      </Canvas>
    </div>
  );
}
