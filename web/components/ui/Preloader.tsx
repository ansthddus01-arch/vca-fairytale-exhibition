"use client";

import { useProgress } from "@react-three/drei";
import { useLenis } from "lenis/react";
import { useEffect, useRef, useState } from "react";
import { gsap, useGSAP } from "@/lib/gsap";
import { useExperience } from "@/lib/store";

/**
 * 프리로더 (SPEC 6-1): 금색 라인 게이지 + 퍼센트.
 * Three.js 텍스처 로딩(useProgress)이 끝나면 사라지고 스크롤을 연다.
 */
export default function Preloader() {
  const { progress, active } = useProgress();
  const ready = useExperience((s) => s.ready);
  const setReady = useExperience((s) => s.setReady);
  const lenis = useLenis();
  const root = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(0);

  // 숫자는 부드럽게 따라 올라가게
  useGSAP(() => {
    const o = { v: shown };
    gsap.to(o, { v: progress, duration: 0.6, ease: "power2.out", onUpdate: () => setShown(Math.round(o.v)) });
  }, [progress]);

  useEffect(() => {
    if (ready) lenis?.start();
    else lenis?.stop();
  }, [ready, lenis]);

  useEffect(() => {
    if (ready || active || progress < 100 || shown < 100) return;
    const tl = gsap.timeline({ delay: 0.3, onComplete: () => setReady(true) });
    tl.to("[data-preloader-inner]", { opacity: 0, y: -12, duration: 0.6 }).to(root.current, { opacity: 0, duration: 0.9 }, "<0.2");
    return () => {
      tl.kill();
    };
  }, [active, progress, shown, ready, setReady]);

  if (ready) return null;

  return (
    <div ref={root} data-preloader="" className="fixed inset-0 z-[90] flex items-center justify-center bg-navy-deep" role="status" aria-live="polite">
      <div data-preloader-inner className="flex w-64 flex-col items-center gap-5">
        <span className="font-serif text-lg text-cream/90">Van Cleef &amp; Arpels</span>
        <div className="h-px w-full bg-cream/15">
          <div className="h-px bg-gold transition-[width] duration-300" style={{ width: `${shown}%` }} />
        </div>
        <span className="font-sans text-xs font-light tabular-nums tracking-[0.3em] text-gold/80">{shown}%</span>
      </div>
    </div>
  );
}
