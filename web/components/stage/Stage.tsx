"use client";

import { useEffect, useRef } from "react";
import { STAGE_H, STAGE_W, coverScale } from "@/lib/stage";

/**
 * PSD 좌표계 DOM 레이어. 3D 월드와 같은 cover 변환을 적용해서
 * PSD 픽셀 좌표(left/top)로 텍스트·버튼을 놓으면 3D 이미지 위에 정확히 겹친다.
 * 프레임 = PSD 캔버스 크기 (히어로 1920×980, 그 외 1920×1080) — 3D 의 camera.userData.frame 과 같아야 한다.
 */
export default function Stage({
  canvasW = STAGE_W,
  canvasH = STAGE_H,
  className = "",
  children,
}: {
  canvasW?: number;
  canvasH?: number;
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      // 3D 와 같은 cover (프레임 = PSD 캔버스)
      const scale = coverScale(vw, vh, { w: canvasW, h: canvasH });
      // --zoom / --tx / --ty: 3D 장면 확대·이동(예: 게이트 문 열림)과 함께 움직이도록 바깥에서 지정.
      // 3D 와 같은 순서: (점 + 이동) × 배율  → CSS 는 오른쪽 변환부터 적용되므로 scale 뒤에 translate
      el.style.transform = `translate(-50%, -50%) scale(calc(${scale} * var(--zoom, 1))) translate(var(--tx, 0px), var(--ty, 0px))`;
    };
    fit();
    window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, [canvasW, canvasH]);

  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden">
      <div
        ref={ref}
        className={`absolute top-1/2 left-1/2 origin-center ${className}`}
        style={{ width: canvasW, height: canvasH, transform: "translate(-50%, -50%)" }}
      >
        {children}
      </div>
    </div>
  );
}
