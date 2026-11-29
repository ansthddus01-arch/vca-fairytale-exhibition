"use client";

import { ReactLenis, useLenis } from "lenis/react";
import { useEffect } from "react";
import { gsap, ScrollTrigger } from "@/lib/gsap";

/**
 * Lenis 인스턴스가 생긴 뒤(useLenis 가 값을 줄 때) GSAP ticker 와 ScrollTrigger 에 연결한다.
 * autoRaf 를 끄고 GSAP ticker 가 lenis.raf 를 돌리므로, 연결되지 않으면 휠 스크롤이 전혀 움직이지 않는다.
 */
function LenisGsapSync() {
  const lenis = useLenis();

  useEffect(() => {
    if (!lenis) return;
    const onScroll = () => ScrollTrigger.update();
    lenis.on("scroll", onScroll);

    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      lenis.off("scroll", onScroll);
      gsap.ticker.remove(tick);
    };
  }, [lenis]);

  return null;
}

/** Lenis 전역 인스턴스 + GSAP ticker 동기화 */
export default function SmoothScroll({ children }: { children: React.ReactNode }) {
  // 동작 줄이기 설정이면 관성 없이 바로 스크롤
  const reduceMotion = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  return (
    <ReactLenis root options={{ autoRaf: false, lerp: reduceMotion ? 1 : 0.08, smoothWheel: true, anchors: true }}>
      <LenisGsapSync />
      {children}
    </ReactLenis>
  );
}
