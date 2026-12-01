"use client";

import { useEffect, useRef } from "react";
import { gsap } from "@/lib/gsap";
import { aladdinLabels } from "@/lib/tale";

/**
 * 알라딘 씬 DOM 글씨: "램프를 클릭하세요!" 안내 (2026-11-29 사용자 요청).
 * 위치·크기는 AladdinWorld 가 매 프레임 넣는 화면 좌표(aladdinLabels["lamp-hint"])를 따라감 — 카메라 패럴랙스까지 정확히.
 * **글씨는 움직이지 않는다**: 투명도만 (사용자 원칙). 글씨 크기는 PSD px 기준 → 화면 배율(s) 적용
 * (향수 호버 정보 글씨는 2026-11-30 삭제 — 사용자 "인어공주 호버 연기처럼". 향수 뒤 연기는 AladdinWorld)
 */
export default function AladdinLabels() {
  const hintRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const tick = () => {
      const el = hintRef.current;
      const l = aladdinLabels["lamp-hint"];
      if (!el || !l) return;
      el.style.opacity = String(l.o);
      el.style.visibility = l.o > 0.01 ? "visible" : "hidden";
      el.style.transform = `translate(${l.x}px, ${l.y}px) translate(-50%, -50%) scale(${l.s})`;
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-20" aria-hidden>
      {/* 램프 클릭 안내 — 램프 위, 크림색 마루 부리. 투명도만 숨쉬듯 (AladdinWorld HINT) */}
      <p
        ref={hintRef}
        className="absolute top-0 left-0 origin-center font-serif whitespace-nowrap"
        style={{ opacity: 0, visibility: "hidden", color: "#fdf1ca", fontSize: 26, letterSpacing: "-0.02em", textShadow: "0 0 14px rgba(9,30,90,.65)" }}
      >
        램프를 클릭하세요!
      </p>
    </div>
  );
}
