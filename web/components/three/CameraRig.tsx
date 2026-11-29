"use client";

import { useFrame } from "@react-three/fiber";
import { useRef } from "react";
import * as THREE from "three";
import { CAMERA_Z, coverZoom, FRAME_1080, type StageFrame } from "@/lib/stage";

const PARALLAX = 28; // 마우스 패럴랙스 최대 이동(px)
const ZERO = new THREE.Vector3();

/**
 * 기본 카메라: cover 맞춤 + 마우스 패럴랙스.
 * - camera.userData.frame (StageFrame): 지금 보이는 장면의 프레임. 히어로 1920×980, 그 외 1920×1080.
 *   프레임이 바뀌면 zoom 을 부드럽게 맞춘다 (장면 전환 중에 바뀌므로 눈에 띄지 않음)
 * - 씬별 카메라 연출은 camera.userData.offset (Vector3) 을 GSAP으로 움직여서 얹는다.
 */
export default function CameraRig() {
  const reduceMotion = useRef<boolean | null>(null);
  const sway = useRef(1);

  useFrame((state, delta) => {
    const cam = state.camera as THREE.PerspectiveCamera;

    const frame = (cam.userData.frame as StageFrame | undefined) ?? FRAME_1080;
    const targetZoom = coverZoom(state.size.width, state.size.height, frame);
    if (Math.abs(cam.zoom - targetZoom) > 1e-4) {
      // 처음 한 번은 바로, 이후 프레임 전환은 부드럽게
      cam.zoom = cam.userData.zoomReady ? cam.zoom + (targetZoom - cam.zoom) * (1 - Math.exp(-delta * 6)) : targetZoom;
      cam.userData.zoomReady = true;
      cam.updateProjectionMatrix();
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
    const ty = state.pointer.y * PARALLAX * 0.6 * sway_ + offset.y;
    const tz = CAMERA_Z + offset.z;
    const k = 1 - Math.exp(-delta * 4);
    cam.position.x += (tx - cam.position.x) * k;
    cam.position.y += (ty - cam.position.y) * k;
    cam.position.z += (tz - cam.position.z) * k;
  });

  return null;
}
