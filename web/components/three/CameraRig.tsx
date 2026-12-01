"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { CAMERA_Z, coverZoom, FRAME_1080, PARALLAX, PARALLAX_Y, STAGE_H, stageDrop, type StageFrame } from "@/lib/stage";

const ZERO = new THREE.Vector3();

/**
 * 기본 카메라: 디자인 전체가 보이게 맞춤(lib/stage.ts coverZoom) + 마우스 패럴랙스.
 * - camera.userData.frame (StageFrame): 지금 보이는 장면의 프레임. 히어로 1920×980, 그 외 1920×1080.
 *   프레임이 바뀌면 zoom 을 부드럽게 맞춘다 (장면 전환 중에 바뀌므로 눈에 띄지 않음)
 * - 씬별 카메라 연출은 camera.userData.offset (Vector3) 을 GSAP으로 움직여서 얹는다.
 * - 패럴랙스로 드러나는 가장자리: 배경판만 키움(LayerPlane bleed) + SceneFill (2026-11-30, 예전 전체 3.5% 확대는 삭제)
 */
export default function CameraRig() {
  const reduceMotion = useRef<boolean | null>(null);
  const sway = useRef(1);
  const viewport = useRef<{ width: number; height: number } | null>(null);

  useFrame((state, delta) => {
    const cam = state.camera as THREE.PerspectiveCamera;

    const frame = (cam.userData.frame as StageFrame | undefined) ?? FRAME_1080;
    const { width: W, height: H } = state.size;
    const resized = viewport.current?.width !== W || viewport.current?.height !== H;
    if (resized) viewport.current = { width: W, height: H };

    const targetZoom = coverZoom(W, H, frame);
    const zoomDelta = targetZoom - cam.zoom;
    if (zoomDelta !== 0) {
      // 창 크기는 DOM과 같은 프레임에 맞춘다. 장면 전환 배율만 서서히 보간한다.
      cam.zoom = resized || Math.abs(zoomDelta) <= 1e-4
        ? targetZoom
        : cam.zoom + zoomDelta * (1 - Math.exp(-delta * 6));
      cam.updateProjectionMatrix();
    }
    // 세로로 긴 화면: 디자인을 화면 아래에 붙임 (lib/stage.ts stageDrop). 화면 평면 그대로 내리는 것(view offset)이라
    // 깊이가 다른 레이어끼리 어긋나지 않는다 (카메라를 움직이면 패럴랙스처럼 어긋남)
    // (프레임이 바뀌며 zoom 이 아직 따라가는 중이면 지금 zoom 기준으로)
    const sNow = (cam.zoom * H) / STAGE_H;
    const drop = Math.round(stageDrop(W, H, frame, sNow));
    if (drop !== ((cam.userData.drop as number | undefined) ?? 0) || (drop && (cam.view?.fullWidth !== W || cam.view?.fullHeight !== H))) {
      cam.userData.drop = drop;
      if (drop) cam.setViewOffset(W, H, 0, -drop, W, H);
      else cam.clearViewOffset();
    }

    if (reduceMotion.current === null) {
      reduceMotion.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    }
    // camera.userData.parallax (0~1): 씬이 패럴랙스를 끌 수 있다 (예: 게이트 문 연 뒤)
    const want = reduceMotion.current ? 0 : ((cam.userData.parallax as number | undefined) ?? 1);
    sway.current += (want - sway.current) * (1 - Math.exp(-delta * 3));
    const sway_ = sway.current;
    const offset = (cam.userData.offset as THREE.Vector3 | undefined) ?? ZERO;
    const tx = state.pointer.x * PARALLAX * sway_ + offset.x;
    const ty = state.pointer.y * PARALLAX * PARALLAX_Y * sway_ + offset.y;
    const tz = CAMERA_Z + offset.z;
    const k = 1 - Math.exp(-delta * 4);
    cam.position.x += (tx - cam.position.x) * k;
    cam.position.y += (ty - cam.position.y) * k;
    cam.position.z += (tz - cam.position.z) * k;
  });

  return null;
}
