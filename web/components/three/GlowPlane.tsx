"use client";

import { forwardRef, useMemo } from "react";
import * as THREE from "three";

type Props = {
  size: number;
  color?: string;
  position?: [number, number, number];
  renderOrder?: number;
};

/** 방사형 빛 (가산 혼합). 문틈 빛, 패널 글로우 등에 사용 */
const GlowPlane = forwardRef<THREE.Mesh, Props>(function GlowPlane(
  { size, color = "#ffe6b0", position = [0, 0, 0], renderOrder = 9999 },
  ref,
) {
  const texture = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, "rgba(255,255,255,1)");
    grad.addColorStop(0.35, "rgba(255,255,255,0.45)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);

  return (
    <mesh ref={ref} position={position} renderOrder={renderOrder}>
      <planeGeometry args={[size, size]} />
      <meshBasicMaterial
        map={texture}
        color={color}
        transparent
        opacity={0}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
        depthTest={false}
        toneMapped={false}
      />
    </mesh>
  );
});

export default GlowPlane;
