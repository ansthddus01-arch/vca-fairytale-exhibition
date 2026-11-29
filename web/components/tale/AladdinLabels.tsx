"use client";

import { useEffect, useRef } from "react";
import { products } from "@/data/products";
import { gsap } from "@/lib/gsap";
import { aladdinLabels } from "@/lib/tale";

/** [향수 부품 id, data/products/aladdin.json 순서] — AladdinWorld PERFUMES 와 같은 순서 */
const IDS = ["perfume-gardenia", "perfume-fleur", "perfume-california", "perfume-rose"];

/**
 * 알라딘 향수 호버 정보 (SPEC 6-6, 2026-11-27 사용자 결정 "이름 + 오 드 퍼퓸"):
 * 향수가 사라진 자리의 하이라이트 위에 이름(마루 부리) + 소재(Pretendard). 색은 상세 PSD 글씨색(남색).
 * 위치·크기는 AladdinWorld 가 매 프레임 넣는 화면 좌표(aladdinLabels)를 따라감 — 카메라 패럴랙스까지 정확히.
 * **글씨는 움직이지 않는다**: 투명도만 (사용자 원칙). 글씨 크기는 PSD px 기준 → 화면 배율(s) 적용
 */
export default function AladdinLabels() {
  const refs = useRef<(HTMLDivElement | null)[]>([]);
  const hintRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    const place = (el: HTMLElement | null, l: (typeof aladdinLabels)[string] | undefined) => {
      if (!el || !l) return;
      el.style.opacity = String(l.o);
      el.style.visibility = l.o > 0.01 ? "visible" : "hidden";
      el.style.transform = `translate(${l.x}px, ${l.y}px) translate(-50%, -50%) scale(${l.s})`;
    };
    const tick = () => {
      IDS.forEach((id, i) => place(refs.current[i], aladdinLabels[id]));
      place(hintRef.current, aladdinLabels["lamp-hint"]);
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  return (
    <div className="pointer-events-none fixed inset-0 z-20" aria-hidden>
      {/* 램프 클릭 안내 (2026-11-29 사용자 요청) — 램프 위, 크림색 마루 부리. 투명도만 숨쉬듯 (AladdinWorld HINT) */}
      <p
        ref={hintRef}
        className="absolute top-0 left-0 origin-center font-serif whitespace-nowrap"
        style={{ opacity: 0, visibility: "hidden", color: "#fdf1ca", fontSize: 26, letterSpacing: "-0.02em", textShadow: "0 0 14px rgba(9,30,90,.65)" }}
      >
        램프를 클릭하세요!
      </p>
      {IDS.map((id, i) => {
        const p = products.aladdin[i];
        return (
          <div
            key={id}
            ref={(el) => void (refs.current[i] = el)}
            className="absolute top-0 left-0 origin-center text-center whitespace-nowrap"
            style={{ opacity: 0, visibility: "hidden", color: "#133d8e", letterSpacing: "-0.025em" }}
          >
            <p className="font-serif" style={{ fontSize: 28, fontWeight: 700, lineHeight: 1.25 }}>
              {p.name}
            </p>
            <p className="font-sans" style={{ fontSize: 15, fontWeight: 300, marginTop: 6 }}>
              {p.material}
            </p>
          </div>
        );
      })}
    </div>
  );
}
