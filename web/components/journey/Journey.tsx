"use client";

import { useLenis } from "lenis/react";
import { useRouter } from "next/navigation";
import { use, useEffect, useRef } from "react";
import Stage from "@/components/stage/Stage";
import StageText from "@/components/stage/StageText";
import { gsap, ScrollTrigger, SplitText } from "@/lib/gsap";
import { journey, JOURNEY, stageFromValues } from "@/lib/journey";
import { loadLayout, type LayoutText } from "@/lib/scene-layout";
import { PANEL_TO_TALE } from "@/lib/scenes";
import { FRAME_COLL } from "@/lib/stage";
import { useExperience } from "@/lib/store";

const find = (texts: LayoutText[], s: string) => texts.find((t) => t.text.replace(/\s+/g, " ").includes(s));
const emit = (name: string, detail?: string) => window.dispatchEvent(new CustomEvent(name, { detail }));

/**
 * 여정 (SPEC 5장 / 6-1~6-3) — 히어로_01·02 만 스크롤 진행 (2026-11-30 사용자 요청)
 *   스크롤 트랙(JOURNEY.trackVh) 위에서 화면은 고정(캔버스·문구 fixed), 스크롤 진행률이 타임라인을 scrub 한다.
 *   위로 스크롤하면 되감긴다. 성문 클릭은 게이트까지 자동 스크롤 → 스크롤과 같은 결과.
 *   스크롤 타임라인 (단위 = 화면 1장 분량의 스크롤):
 *     0.0 ─ 3.2  성문 쪽으로 확대 + 성문 열림 + 옅은 빛 → 히어로_02 와 겹쳐 전환, 문구·"전시관 입장" 등장
 *     3.2 ─ 4.4  게이트에 머묾 (문구 읽는 구간)            ← label "gate", 스크롤 끝
 *   "전시관 입장" 클릭 타임라인 (단위 = 초, 스크롤 잠금):
 *     0.0 ─ 2.4  아치로 통과 + 화이트 플래시
 *     2.4 ─ 4.0  컬렉션 도착, 문구 3개 (컬렉션에선 스크롤 없음)
 * 3D(JourneyWorld)는 journey.castle/gateIn/pass/coll 값을 매 프레임 읽어 그린다.
 */
export default function Journey({ directCollection }: { directCollection: boolean }) {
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
    if (ready && !directCollection) lenis.start();
    else lenis.stop();
  }, [directCollection, lenis, ready]);

  // ── 스크롤 타임라인 ─────────────────────────────────────────
  useEffect(() => {
    const track = trackRef.current;
    if (!track || !lenis) return;
    const split = new SplitText("[data-invite]", { type: "chars" });
    const S = JOURNEY.seg;

    let passTl: gsap.core.Timeline | undefined = undefined; // ③④ 클릭 타임라인 (아래에서 만듦)
    const tl = gsap.timeline({
      defaults: { ease: "none" },
      scrollTrigger: { trigger: track, start: "top top", end: "bottom bottom", scrub: JOURNEY.scrub },
      onUpdate: () => {
        // "전시관 입장" 이후 스크롤 타임라인이 scrub 로 늦게 따라오며 게이트 문구·버튼을 다시 켤 수 있음
        // (컬렉션으로 바로 도착할 때 문구가 컬렉션 위에 남았음) → 클릭 타임라인 값을 다시 덮어씀
        if (passTl && passTl.totalTime() > 0) passTl.render(passTl.totalTime(), true, true);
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
      // 보이기 시작할 때부터 눌림 (2026-12-01 사용자 "전시관 입장은 왜 안 눌려?" — 예전엔 +0.5 부터라, 스크롤을 끝까지 안 내리면
      // 버튼이 보이는데도 안 눌렸음)
      .set("[data-enter]", { pointerEvents: "auto" }, S.castle + 0.1)
      // ② 게이트에 머묾 (스크롤은 여기서 끝 — 2026-11-30 사용자 요청 "히어로_01·02 에서만 스크롤")
      .addLabel("gate", S.castle + 0.6)
      .to({}, { duration: S.gateHold }, S.castle);

    // ③④ "전시관 입장" 클릭 → 문 통과 + 화이트 플래시 → 컬렉션 도착 (시간 연출, 스크롤 없음. 단위 = 초)
    const pass = (passTl = gsap
      .timeline({
        paused: true,
        defaults: { ease: "none" },
        onUpdate: () => {
          journey.stage = stageFromValues();
          if (journey.coll >= 0.999) journey.arrived = true;
        },
      })
      .set("[data-enter]", { pointerEvents: "none" }, 0)
      .to(["[data-invite]", "[data-enter]"], { opacity: 0, duration: 0.5 }, 0)
      // 리사이즈 중 스크롤 타임라인이 투명도를 다시 써도 지난 장면 문구는 숨긴다.
      .set(["[data-invite]", "[data-enter]"], { visibility: "hidden" }, 0.5)
      .to(journey, { pass: 1, duration: S.pass, ease: "power2.in" }, 0)
      .to("[data-flash]", { opacity: 1, duration: 0.7, ease: "power1.in" }, S.pass - 0.7)
      .to("[data-flash]", { opacity: 0, duration: 1, ease: "power1.out" }, S.pass)
      .to(journey, { coll: 1, duration: S.coll, ease: "power2.out" }, S.pass)
      .fromTo("[data-coll]", { opacity: 0 }, { opacity: 1, stagger: 0.25, duration: 0.6, ease: "power2.out" }, S.pass + 0.5));
    // (컬렉션 뒤로가기 → 게이트 되감기는 2026-11-30 사용자 "컬렉션엔 없어도 될 것 같아"로 삭제)

    const st = tl.scrollTrigger!;
    const toLabel = (label: string) =>
      lenis.scrollTo(st.labelToScroll(label), { duration: JOURNEY.autoScroll, easing: (t) => 1 - Math.pow(1 - t, 3) });

    // 컬렉션 상태로 바로 (동화에서 돌아옴 / 개발용 바로가기): 스크롤 끝 + 두 타임라인 끝, 스크롤 잠금
    // 함정: "/" 를 처음 여는 경우(주소로 동화에 들어왔다가 뒤로가기) 페이지 높이가 잡히기 전이라 scrollTo 가 0 으로 잘려
    // 스크롤 타임라인이 처음(성)으로 되감기며 성 장면이 컬렉션 위에 겹쳤음 → 다음 프레임들에서 높이를 다시 잡고 한 번 더
    const arriveNow = () => {
      const settle = () => {
        lenis.resize();
        ScrollTrigger.refresh();
        lenis.scrollTo(st.end, { immediate: true, force: true });
        tl.progress(1);
        pass.progress(1, true);
        pass.render(pass.totalDuration(), true, true); // 이미 끝 상태여도 다시 그려서 게이트 문구·버튼을 끔
        journey.stage = "collection";
      };
      journey.arrived = true;
      settle();
      lenis.stop();
      requestAnimationFrame(() => requestAnimationFrame(settle));
    };

    // 성문 클릭 = 게이트까지 자동 스크롤 (스크롤과 같은 결과)
    const enterCastle = () => journey.stage === "intro" && toLabel("gate");
    // "전시관 입장" = 스크롤을 잠그고 시간 연출. 버튼은 보일 때만 눌리므로(pointer-events) 게이트 도착 직전에도 받는다
    const passGate = (e: Event) => {
      if ((e as CustomEvent<string>).detail === "instant") return arriveNow();
      // 버튼이 보이는(눌리는) 동안이면 게이트에 다 도착하기 전이어도 받음 — 남은 스크롤은 아래 scrollTo 로 끝까지
      if (!(journey.stage === "opened" || journey.stage === "entering")) return;
      if (pass.progress() > 0) return;
      lenis.scrollTo(st.end, { immediate: true, force: true }); // 스크롤 타임라인은 scrub 로 끝까지 부드럽게 따라옴
      lenis.stop();
      pass.eventCallback("onComplete", () => router.push("/collection", { scroll: false }));
      pass.play(0);
    };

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
    if (directCollection || journey.arrived) arriveNow();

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
      pass.kill();
      gsap.set(["[data-invite]", "[data-enter]"], { clearProps: "visibility" });
      split.revert();
    };
  }, [directCollection, lenis, router, setTransitioning]);

  // 개발용 바로가기: /?at=gate | collection (해당 지점으로 바로 이동)
  useEffect(() => {
    if (process.env.NODE_ENV === "production" || !ready || !lenis) return;
    const at = new URLSearchParams(window.location.search).get("at");
    if (at === "gate") emit("vca:enter-castle");
    if (at === "collection") emit("vca:pass-gate", "instant");
  }, [ready, lenis]);

  return (
    <div ref={trackRef} className="relative" style={{ height: `${JOURNEY.trackVh}vh` }}>
      {/* 게이트 문구 + 입장 버튼 (PSD 좌표, 화면 고정) */}
      <Stage canvasW={gate.width} canvasH={gate.height} fit="cover">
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
      <Stage frame={FRAME_COLL}>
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
