"use client";

import { useLenis } from "lenis/react";
import { useRouter } from "next/navigation";
import { use, useEffect, useRef } from "react";
import Stage from "@/components/stage/Stage";
import StageText from "@/components/stage/StageText";
import { gsap, SplitText } from "@/lib/gsap";
import { journey, JOURNEY, stageFromValues } from "@/lib/journey";
import { loadLayout, type LayoutText } from "@/lib/scene-layout";
import { PANEL_TO_TALE } from "@/lib/scenes";
import { useExperience } from "@/lib/store";

const find = (texts: LayoutText[], s: string) => texts.find((t) => t.text.replace(/\s+/g, " ").includes(s));
const emit = (name: string, detail?: string) => window.dispatchEvent(new CustomEvent(name, { detail }));

/**
 * 여정 (SPEC 5장 / 6-1~6-3) — tigris 식 스크롤 진행 (2026-11-27)
 *   긴 스크롤 트랙(JOURNEY.trackVh) 위에서 화면은 고정(캔버스·문구 fixed), 스크롤 진행률이 타임라인을 scrub 한다.
 *   위로 스크롤하면 되감긴다. 성문 클릭 / "전시관 입장" 클릭은 해당 지점까지 자동 스크롤 → 스크롤과 같은 결과.
 *   타임라인 (단위 = 화면 1장 분량의 스크롤):
 *     0.0 ─ 3.2  성문 쪽으로 확대 + 성문 열림 + 옅은 빛 → 히어로_02 와 겹쳐 전환, 문구·"전시관 입장" 등장
 *     3.2 ─ 4.4  게이트에 머묾 (문구 읽는 구간)            ← label "gate"
 *     4.4 ─ 6.8  아치로 통과 + 화이트 플래시
 *     6.8 ─ 8.4  컬렉션 도착, 문구 3개                       ← label "collection" (끝)
 * 3D(JourneyWorld)는 journey.castle/gateIn/pass/coll 값을 매 프레임 읽어 그린다.
 */
export default function Journey() {
  const gate = use(loadLayout("gate"));
  const coll = use(loadLayout("collection"));
  const router = useRouter();
  const lenis = useLenis();
  const setTransitioning = useExperience((s) => s.setTransitioning);
  const ready = useExperience((s) => s.ready);
  const trackRef = useRef<HTMLDivElement>(null);

  const invite = find(gate.texts, "세계로 초대");
  const enter = find(gate.texts, "전시관 입장");
  const brand = find(coll.texts, "Van Cleef");
  const title = find(coll.texts, "COLLECTIONS");
  const guide = find(coll.texts, "컬렉션을 선택");

  // 로딩 중에는 스크롤 잠금 (프리로더 뒤에서 장면이 넘어가지 않게)
  useEffect(() => {
    if (!lenis) return;
    if (ready) lenis.start();
    else lenis.stop();
  }, [lenis, ready]);

  // ── 스크롤 타임라인 ─────────────────────────────────────────
  useEffect(() => {
    const track = trackRef.current;
    if (!track || !lenis) return;
    const split = new SplitText("[data-invite]", { type: "chars" });
    const S = JOURNEY.seg;

    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: track, start: "top top", end: "bottom bottom", scrub: JOURNEY.scrub },
      onUpdate: () => {
        journey.stage = stageFromValues();
        if (journey.coll >= 0.999) journey.arrived = true;
      },
    });
    tl
      // ① 성문: 확대 + 문 열림 → 옅은 빛 속에서 히어로_02 와 겹쳐 전환 → 문구·CTA
      .to(journey, { castle: 1, duration: S.castle }, 0)
      .to("[data-glow]", { opacity: 0.28, duration: 0.6, ease: "sine.inOut" }, S.castle * 0.62)
      .to(journey, { gateIn: 1, duration: S.castle * 0.3 }, S.castle * 0.7) // label "gate" 전에 끝나야 함
      .to("[data-glow]", { opacity: 0, duration: 0.9, ease: "sine.out" }, S.castle * 0.88)
      .set("[data-invite]", { opacity: 1 }, S.castle * 0.95)
      .fromTo(split.chars, { opacity: 0, y: 12 }, { opacity: 1, y: 0, stagger: 0.025, duration: 0.4, ease: "power2.out" }, S.castle * 0.95)
      .fromTo("[data-enter]", { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.4, ease: "power2.out" }, S.castle + 0.1)
      .set("[data-enter]", { pointerEvents: "auto" }, S.castle + 0.5)
      // ② 게이트에 머묾
      .addLabel("gate", S.castle + 0.6)
      .to({}, { duration: S.gateHold }, S.castle)
      // ③ 문 통과 + 화이트 플래시
      .addLabel("pass", S.castle + S.gateHold)
      .set("[data-enter]", { pointerEvents: "none" }, "pass")
      .to(["[data-invite]", "[data-enter]"], { opacity: 0, duration: 0.5 }, "pass")
      .to(journey, { pass: 1, duration: S.pass, ease: "power2.in" }, "pass")
      .to("[data-flash]", { opacity: 1, duration: 0.7, ease: "power1.in" }, `pass+=${S.pass - 0.7}`)
      .to("[data-flash]", { opacity: 0, duration: 1, ease: "power1.out" }, `pass+=${S.pass}`)
      // ④ 컬렉션 도착
      .to(journey, { coll: 1, duration: S.coll, ease: "power2.out" }, `pass+=${S.pass}`)
      .fromTo("[data-coll]", { opacity: 0, y: 16 }, { opacity: 1, y: 0, stagger: 0.25, duration: 0.6, ease: "power2.out" }, `pass+=${S.pass + 0.5}`)
      .addLabel("collection");

    const st = tl.scrollTrigger!;
    const toLabel = (label: string, immediate = false) =>
      lenis.scrollTo(st.labelToScroll(label), { duration: immediate ? 0 : JOURNEY.autoScroll, immediate, easing: (t) => 1 - Math.pow(1 - t, 3) });

    // 클릭 = 그 지점까지 자동 스크롤 (스크롤과 같은 결과)
    const enterCastle = () => journey.stage === "intro" && toLabel("gate");
    // 버튼은 보일 때만 눌리므로(pointer-events) 게이트 도착 직전(entering 끝)에도 받는다
    const passGate = () => (journey.stage === "opened" || (journey.stage === "entering" && journey.gateIn > 0.5)) && toLabel("collection");

    // ④ 패널 → 패널 속으로 진입 → 동화 페이지 (스크롤과 무관한 클릭 연출)
    const enterPanel = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      const tale = PANEL_TO_TALE[id];
      if (!tale || journey.entering) return;
      journey.entering = id;
      journey.hovered = null;
      setTransitioning(true);
      lenis.stop();
      gsap
        .timeline({
          onComplete: () => {
            router.push(`/${tale}`);
            setTransitioning(false);
          },
        })
        .to(journey, { enter: 1, duration: 1.1, ease: "power2.in" })
        .to("[data-veil]", { opacity: 1, duration: 0.45, ease: "power1.in" }, "-=0.45");
    };

    // 동화에서 돌아왔을 때 (cacheComponents: 숨겨졌던 페이지의 effect 가 다시 실행됨) → 컬렉션 그대로
    journey.entering = null;
    journey.enter = 0;
    gsap.set("[data-veil]", { opacity: 0 });
    if (journey.arrived) {
      toLabel("collection", true);
      tl.progress(1);
      lenis.start();
    }

    const listeners: [string, EventListener][] = [
      ["vca:enter-castle", enterCastle],
      ["vca:pass-gate", passGate],
      ["vca:enter-panel", enterPanel],
    ];
    listeners.forEach(([n, f]) => window.addEventListener(n, f));
    return () => {
      lenis.start(); // 패널 진입 중 멈췄던 스크롤을 동화 페이지에서 다시 쓰도록
      listeners.forEach(([n, f]) => window.removeEventListener(n, f));
      tl.scrollTrigger?.kill();
      tl.kill();
      split.revert();
    };
  }, [lenis, router, setTransitioning]);

  // 개발용 바로가기: /?at=gate | collection (해당 지점으로 바로 이동)
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !ready || !lenis) return;
    const at = new URLSearchParams(window.location.search).get("at");
    if (at === "gate") emit("vca:enter-castle");
    if (at === "collection") {
      journey.arrived = true;
      lenis.scrollTo(document.documentElement.scrollHeight, { immediate: true });
    }
  }, [ready, lenis]);

  return (
    <div ref={trackRef} className="relative" style={{ height: `${JOURNEY.trackVh}vh` }}>
      {/* 게이트 문구 + 입장 버튼 (PSD 좌표, 화면 고정) */}
      <Stage canvasW={gate.width} canvasH={gate.height}>
        {invite && <StageText t={invite} as="h1" data-invite="" className="opacity-0" style={{ textShadow: "0 0 18px rgba(255,220,140,.35)" }} />}
        {enter && (
          <button
            type="button"
            data-enter=""
            onClick={() => emit("vca:pass-gate")}
            className="pointer-events-none absolute flex items-center justify-center border border-gold/80 opacity-0 transition-[background,box-shadow] duration-500 hover:bg-gold/10 hover:shadow-[0_0_24px_rgba(243,225,147,.45)]"
            style={{ left: 880, top: 658, width: 171, height: 57, color: enter.color, fontSize: enter.size, fontWeight: 400 }}
          >
            {enter.text}
          </button>
        )}
      </Stage>

      {/* 컬렉션 문구 */}
      <Stage canvasW={coll.width} canvasH={coll.height}>
        {brand && <StageText t={brand} data-coll="" className="opacity-0" />}
        {title && <StageText t={title} as="h2" data-coll="" className="opacity-0" />}
        {guide && <StageText t={guide} data-coll="" className="opacity-0" />}
      </Stage>

      {/* 성문 빛 / 화이트 플래시 / 패널 진입 베일 */}
      <div
        data-glow
        className="pointer-events-none fixed inset-0 z-30 opacity-0"
        style={{ background: "radial-gradient(ellipse at 50% 60%, #fff3cf 0%, #f5d98f 35%, rgba(42,90,170,.85) 100%)" }}
      />
      <div data-flash className="pointer-events-none fixed inset-0 z-30 bg-[#fffaf0] opacity-0" />
      <div data-veil className="pointer-events-none fixed inset-0 z-30 bg-navy-deep opacity-0" />

      <div className="rotate-hint fixed inset-0 z-[100] items-center justify-center bg-navy-deep/95 text-center font-sans text-sm text-cream">
        화면을 가로로 돌려주세요
      </div>
    </div>
  );
}
