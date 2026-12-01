"use client";

import { useTexture } from "@react-three/drei";
import { useRouter } from "next/navigation";
import { use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Stage from "@/components/stage/Stage";
import StageText from "@/components/stage/StageText";
import CloseButton from "@/components/ui/CloseButton";
import { CTA, DETAIL_IMAGE_BOX, DETAIL_IMAGE_CLIP } from "@/data/detail";
import { products } from "@/data/products";
import { gsap } from "@/lib/gsap";
import { detailFrame } from "@/lib/stage";
import { assetUrl, loadLayout, type LayoutText } from "@/lib/scene-layout";
import type { Tale } from "@/lib/scenes";
import { useCart, useExperience } from "@/lib/store";
import { detail } from "@/lib/tale";
import { navigateWithVeil } from "@/lib/veil";
import type { Swiper as SwiperType } from "swiper";
import { EffectCreative, Keyboard, Mousewheel, Navigation, Pagination } from "swiper/modules";
import { Swiper, SwiperSlide } from "swiper/react";
import "swiper/css";
import "swiper/css/effect-creative";
import "./detail.css"; // 점(.vca-dot)·겹침 없는 넘김(.vca-swiper) — swiper css 뒤에 불러와야 덮어씀
import DetailCta from "./DetailCta";
import PhoneOrderDialog from "./PhoneOrderDialog";

/** 제품 넘김 시간(ms) — 끌기·화살표·점 모두 같은 Swiper 전환.
 *  0.9초는 느려서 이전·다음 제품이 겹쳐 보였음 (2026-11-27 사용자 피드백) → 0.6초 */
const SLIDE_MS = 600;
/** 사진 자동 다각도 간격(ms). 3200 → 1800 (2026-11-27 사용자 "3초 너무 느려") */
const PHOTO_MS = 1800;
/** 설명 최대 줄 수 (상세 PSD 디자인 = 2줄) */
const MAX_DESC_LINES = 2;

/**
 * 제품 상세 (SPEC 7장) — **한 화면 고정, 세로 스크롤 없음** (2026-11-27 사용자 요청: "왜 세로 스크롤이야? 스크롤 안 보이게")
 *  - 제품 넘기기는 **Swiper 하나로 통일** (모든 동화 상세 공통, 사용자 요청):
 *    ① 마우스로 옆으로 끌기 / 터치 스와이프 / 터치패드 가로 밀기(Mousewheel forceToAxis — 세로 휠은 넘기지 않음)
 *    ② 페이지네이션 클릭: 좌우 화살표 = Swiper Navigation, 아래 점 = Swiper Pagination (clickable)
 *    (키보드 ←→ 도 Swiper Keyboard 로 됨)
 *  - 들어올 때: 테마 프레임(3D) → 제품이 크게에서 제자리로(고정 확대) → 문구·버튼이 은은하게 나타남
 *  - 제품 전환: Swiper 가 제품을 넘기고(onSlideChange) → 문구는 제자리에서 투명도만 바뀜
 *  - 글씨는 움직이지 않는다 — 투명도만 (2026-11-27 사용자 요청 "텍스트에 인터렉션 넣지 말 것")
 *  - 제품 호버: 공식 사진의 다른 각도로 부드럽게 바뀌고 살짝 떠오름 (seedjewelry)
 *  - CTA: [장바구니 추가] 카운트(localStorage, 화면 표시 없음), [전화 주문] 번호·운영시간 안내 (더미)
 * 위치·글꼴은 상세 PSD 그대로 (layout JSON 의 텍스트·부품 좌표).
 */
export default function DetailClient({ tale, initial }: { tale: Tale; initial: number }) {
  const layout = use(loadLayout(`${tale}-detail`));
  const list = products[tale];
  const N = list.length;
  const router = useRouter();
  useEffect(() => {
    if (tale !== "aladdin") return;
    router.prefetch("/aladdin");
    void loadLayout("aladdin").then(({ parts }) => {
      for (const part of parts) useTexture.preload(assetUrl(part.file));
      useTexture.preload(assetUrl("mermaid/fog.webp"));
    }).catch(() => {
      // 장면을 미리 불러오지 못해도 닫기 이동은 가능하다.
    });
  }, [router, tale]);
  const ready = useExperience((s) => s.ready);
  const addToCart = useCart((s) => s.add);

  const start = Math.min(Math.max(initial, 0), N - 1);
  const [index, setIndex] = useState(start);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [photo, setPhoto] = useState(0); // 지금 제품의 사진 번호 (photosOf). 제품이 바뀌면 0 으로
  const [hovering, setHovering] = useState(false); // 제품 위에 마우스 → 자동 넘김 멈춤
  const shown = useRef(start); // 지금 화면에 보이는 제품 (전환 애니메이션 기준)
  const busy = useRef<gsap.core.Timeline | null>(null);
  const swiperRef = useRef<SwiperType | null>(null);

  // PSD 위치
  const part = (id: string) => layout.parts.find((p) => p.id === id);
  // 제품 사진 상자: 동화별 지정(data/detail.ts — 알라딘·신데렐라)이 있으면 그것, 없으면 PSD 제품 자리
  const productBox = DETAIL_IMAGE_BOX[tale] ?? part("product");
  const galleryDots = part("dots-product"); // 같은 제품 사진 넘기기 점 (알라딘)
  const findText = (s: string) => layout.texts.find((t) => t.text.includes(s));
  // PSD 순서로 구분: 제품명(마루 부리) 아래 글씨 중 첫 줄 = 소재, 나머지 = 설명
  // (내용으로 찾으면 설명 문장에도 "18K … 골드" 가 있어 소재와 뒤바뀌었음. 굵기로 거르면 알라딘 설명(Regular)이 빠졌음)
  const nameRaw = layout.texts.find((t) => t.font?.startsWith("MaruBuri"));
  const below = layout.texts
    .filter((t) => t !== nameRaw && !/장바구니|전화 주문/.test(t.text))
    .sort((a, b) => a.bbox[1] - b.bbox[1]);
  // PSD 가 "왼쪽 정렬"이어도 문구가 한 세로축에 모여 있으면(알라딘) 가운데 정렬로 — 내용이 바뀌어도 가운데 유지
  const cxOf = (t?: LayoutText) => (t ? (t.bbox[0] + t.bbox[2]) / 2 : 0);
  const centered = (t?: LayoutText) =>
    t && t.align !== "center" && nameRaw && Math.abs(cxOf(t) - cxOf(nameRaw)) < 12 ? { ...t, align: "center" as const } : t;
  const nameT = centered(nameRaw) ?? nameRaw;
  const materialT = centered(below[0]);
  const descT = below.slice(1).map((t) => centered(t)!);
  const maxDesc = Math.max(MAX_DESC_LINES, descT.length); // PSD 설명 줄 수까지 (알라딘 PSD = 3줄)
  const cartT = findText("장바구니 추가");
  const phoneT = findText("전화 주문");
  const theme = CTA.theme[tale];
  const p = list[index];

  // 설명은 PSD 첫 줄 위치·줄 간격으로 배치, **PSD 줄 수까지(최소 2줄)** (2026-11-27 사용자 요청: 상세 PSD 레이아웃 길이에 맞춤)
  const descLines: LayoutText[] = (() => {
    if (!descT.length) return [];
    const first = descT[0];
    const gap = descT.length > 1 ? descT[1].bbox[1] - descT[0].bbox[1] : 26;
    const cx = (first.bbox[0] + first.bbox[2]) / 2;
    if (process.env.NODE_ENV !== "production" && p.description.length > maxDesc) {
      console.warn(`[detail] ${p.id} 설명이 ${p.description.length}줄 — ${maxDesc}줄까지만 표시`);
    }
    return p.description.slice(0, maxDesc).map((line, i) => ({
      ...first,
      id: `desc-${i}`,
      text: line,
      bbox: [cx - 260, first.bbox[1] + gap * i, cx + 260, first.bbox[3] + gap * i] as [number, number, number, number],
    }));
  })();

  /** 제품의 사진들: 사진 묶음(gallery, 알라딘) 또는 [정면, 다른 각도] */
  const photosOf = (q: (typeof list)[number]) => q.gallery ?? (q.angle ? [q.image, q.angle] : [q.image]);
  const nPhotos = photosOf(p).length;

  /** 마우스를 올리면 바로 다음 각도로 (점도 함께 바뀜), 올려 둔 동안 자동 넘김 멈춤 */
  const onPhotoHover = (on: boolean) => {
    setHovering(on);
    if (on && nPhotos > 1 && !swiperRef.current?.el.classList.contains("is-dragging")) setPhoto((k) => (k + 1) % nPhotos);
  };

  // 자동으로 다른 각도 (1.8초마다 — 3.2초는 "너무 느려" 사용자 피드백). 제품이 바뀌거나 마우스를 올리면 타이머 다시 시작
  useEffect(() => {
    if (nPhotos < 2 || hovering || phoneOpen) return;
    const id = window.setInterval(() => {
      if (swiperRef.current?.el.classList.contains("is-dragging")) return; // 끄는 중엔 바꾸지 않음
      setPhoto((k) => (k + 1) % nPhotos);
    }, PHOTO_MS);
    return () => window.clearInterval(id);
  }, [index, nPhotos, hovering, phoneOpen]);

  /** 제품 전환 (Swiper onSlideChange 에서): 문구는 사라짐 → index 교체 → (useLayoutEffect 에서) 새 문구 나타남 */
  const switchTo = useCallback((i: number) => {
    if (i === shown.current) return;
    shown.current = i;
    busy.current?.kill();
    busy.current = gsap
      .timeline({
        onComplete: () => {
          setIndex(i);
          setPhoto(0); // 다음 제품은 첫 사진(정면)부터
        },
      })
      .to("[data-dtext]", { opacity: 0, duration: 0.35, ease: "power1.in" }, 0); // 글씨는 움직이지 않고 투명도만 (사용자 요청)
  }, []);

  // 새 제품이 렌더되면 나타남 (첫 등장은 아래 intro 가 담당).
  // "이미 나타낸 제품"과 같으면 건너뛴다 — 개발 모드(StrictMode)는 effect 를 두 번 실행해서, 처음 들어올 때도
  // 이 효과가 돌아 글씨가 나타났다 → intro 가 숨기고 → 다시 나타나던 문제가 있었음 (2026-11-27)
  const revealed = useRef(start);
  useLayoutEffect(() => {
    if (index === revealed.current) return;
    revealed.current = index;
    busy.current = gsap.timeline().fromTo("[data-dtext]", { opacity: 0 }, { opacity: 1, duration: 0.7, ease: "power1.out" }, 0.15);
  }, [index]);

  // ── 들어올 때: 프레임 → 제품(고정 확대) → 문구·버튼 ──
  useEffect(() => {
    if (!ready) return;
    detail.intro = 0;
    busy.current?.kill(); // 혹시 돌고 있는 전환 효과와 겹치지 않게
    gsap.killTweensOf(["[data-dprod]", "[data-dtext]", "[data-dui]"]);
    gsap.set("[data-dprod]", { opacity: 0 });
    gsap.set(["[data-dtext]", "[data-dui]"], { opacity: 0 });
    // 알라딘: 연기·양탄자 실루엣이 먼저 (DetailWorld 등장 시간표) → 0.5초 늦게 (연기를 줄이며 1.1 → 0.5)
    const lead = tale === "aladdin" ? 0.5 : 0;
    const tl = gsap
      .timeline({ delay: 0.15 })
      .to(detail, { intro: 1, duration: 1.2, ease: "power2.out" }, 0)
      .fromTo("[data-dprod]", { opacity: 0, scale: 1.25, y: 30 }, { opacity: 1, scale: 1, y: 0, duration: 1.6, ease: "power3.out" }, 0.35 + lead)
      .fromTo("[data-dtext]", { opacity: 0 }, { opacity: 1, duration: 1.0, ease: "power1.out" }, 1.0 + lead) // 움직임 없이 은은하게
      .fromTo("[data-dui]", { opacity: 0 }, { opacity: 1, duration: 0.8, stagger: 0.06 }, 1.4 + lead);
    return () => void tl.kill();
  }, [ready, tale]);

  // 세로 스크롤 없음: 씬에서 클릭한 제품(?p=)부터 시작은 Swiper initialSlide 가 맡는다.
  // 이전 페이지(여정)의 스크롤 위치가 남아 있으면 화면이 밀릴 수 있어 맨 위로 고정
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // 테마 프레임 부유를 DOM 제품도 따라감 (3D 와 같은 값)
  useEffect(() => {
    const tick = () => {
      for (const el of document.querySelectorAll<HTMLElement>("[data-dfloat]")) el.style.translate = `0 ${-detail.float}px`;
    };
    gsap.ticker.add(tick);
    return () => gsap.ticker.remove(tick);
  }, []);

  // 점·문구·버튼 = 상세 PSD 자리 그대로 (2026-12-01 사용자 "인어공주02 점 페이지네이션과 텍스트 디자인 확인 후 위치 수정").
  // 화면 맞춤이 "디자인 전체 보이기"라 화면 밖으로 잘리지 않으므로, 예전의 가장자리 여백 때문에 올리던 이동(edgeShift)과
  // 인어공주 점을 버튼 아래로 옮기던 것(2026-11-30)은 없앰 — 인어공주 점은 디자인대로 조개 받침 아래(757)
  const dotsTop = layout.parts.find((q) => q.id === "dots")?.y;
  // 3D DetailWorld 와 같은 화면 맞춤 (인어공주02 coverWide — lib/stage.ts detailFrame)
  const frame = useMemo(() => detailFrame(`${tale}-detail`, layout.width, layout.height), [tale, layout.width, layout.height]);

  // ESC 로 전화 모달 닫기
  useEffect(() => {
    if (!phoneOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setPhoneOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phoneOpen]);

  // 장바구니 담기 (카운트만 저장 — 토스트 "장바구니에 담았습니다"는 2026-11-29 사용자 요청으로 삭제)
  const onCart = () => addToCart(p.id);

  const hit = (id: string, pad = 22) => {
    const b = part(id);
    return b ? { left: b.x - pad, top: b.y - pad, width: b.w + pad * 2, height: b.h + pad * 2 } : { display: "none" };
  };
  const dotsBox = part("dots");
  // 점 크기·간격은 PSD 점 그림(점 3개)에서: 크기 = 높이, 간격 = (폭 − 3×크기) / 2 (라푼젤 5px·20, 인어공주 5px·15, 신데렐라 9px·10)
  const dotSize = dotsBox ? dotsBox.h : 5;
  const dotGap = dotsBox ? Math.max(6, (dotsBox.w - 3 * dotSize) / 2) : 20;
  const dotsW = N * dotSize + (N - 1) * dotGap;

  return (
    // 한 화면 고정 (세로 스크롤·스크롤바 없음)
    <div className="relative h-svh overflow-hidden">
      <Stage frame={frame}>
        {/* 제품: Swiper (2026-11-27 사용자 요청). 제품 위치·크기는 PSD 제품 자리 그대로.
            Swiper 상자는 **화면 전체**(PSD 캔버스) — 제품 주변만이면 바깥에서 끌 때 안 넘어갔음 (사용자 지적).
            버튼·화살표·점은 뒤에 그려져 위에 있으므로 클릭은 그대로 됨 */}
        {productBox && (
          <div className="pointer-events-auto absolute inset-0">
              <Swiper
                modules={[EffectCreative, Mousewheel, Keyboard, Navigation, Pagination]}
                className="vca-swiper h-full w-full !overflow-visible !z-0" // Swiper 기본 z-index:1 이 버튼·화살표를 덮어 클릭이 막혔음 → 0. vca-swiper = 겹침 없는 넘김 타이밍 (detail.css)
                initialSlide={start}
                speed={SLIDE_MS}
                effect="creative"
                // 넘길 때 제품이 손을 따라오며 흐려짐: 화면 폭(1920)의 11% ≈ 210px 이동.
                // progressMultiplier 2 = **끄는 동안** 절반에서 이전 제품은 완전히 사라지고 다음 제품은 그 뒤에 나타남
                // (화살표·점·놓은 뒤 넘김은 CSS 전환이라 이 값이 안 먹음 → globals.css .vca-swiper 타이밍이 담당)
                // → 두 제품이 겹쳐 보이지 않음 (사용자 피드백 "이전·다음 제품이 겹치는 게 보기 어렵다")
                creativeEffect={{
                  limitProgress: 1,
                  progressMultiplier: 2,
                  prev: { translate: ["-11%", 0, 0], opacity: 0 },
                  next: { translate: ["11%", 0, 0], opacity: 0 },
                }}
                threshold={8}
                longSwipesRatio={0.05} // 천천히 끌 때 화면 폭의 5%(약 95px)만 끌어도 넘어감 (기본 50% 는 너무 멀었음)
                resistanceRatio={0.35} // 첫/마지막 제품에서는 조금만 끌림
                mousewheel={{ forceToAxis: true, thresholdDelta: 30, eventsTarget: "body" }} // 가로 휠·터치패드 가로 밀기만 (세로 휠은 넘기지 않음)
                keyboard={{ enabled: true }}
                // 페이지네이션 = Swiper Navigation(좌우 화살표) + Pagination(아래 점). 요소는 아래 DOM 을 **선택자**로 지정.
                // (el 을 비워 두면 swiper/react 가 자기 화살표·점을 따로 만들어 우리 요소를 덮어써 클릭이 안 됐음.
                //  선택자는 동화별로 달리 — 숨겨진 다른 상세 페이지(Activity)의 요소를 잡지 않게)
                navigation={{ prevEl: `[data-swiper-prev="${tale}"]`, nextEl: `[data-swiper-next="${tale}"]` }}
                pagination={{
                  el: `[data-swiper-dots="${tale}"]`,
                  clickable: true,
                  bulletClass: "vca-dot",
                  bulletActiveClass: "vca-dot-active",
                  renderBullet: (i, cls) => `<button type="button" class="${cls}" aria-label="${i + 1}번째 제품"></button>`,
                }}
                onSwiper={(sw) => void (swiperRef.current = sw)}
                onSlideChange={(sw) => switchTo(sw.activeIndex)}
                onSliderMove={(sw) => {
                  sw.el.classList.add("is-dragging");
                  document.body.style.cursor = "grabbing";
                }}
                onTouchEnd={(sw) => {
                  sw.el.classList.remove("is-dragging");
                  document.body.style.cursor = "";
                }}
              >
                {list.map((q, qi) => {
                  // 제품별 자리 보정(nudge) + 둥근 선 자르기(clip, 캔버스 좌표 → 이 상자 기준)
                  const bx = productBox.x + (q.nudge?.[0] ?? 0), by = productBox.y + (q.nudge?.[1] ?? 0);
                  const clip = DETAIL_IMAGE_CLIP[tale];
                  return (
                  <SwiperSlide key={q.id}>
                    <div
                      data-dfloat=""
                      className="absolute"
                      style={{
                        left: bx,
                        top: by,
                        width: productBox.w,
                        height: productBox.h,
                        clipPath: clip ? `polygon(${clip.map(([x, y]) => `${x - bx}px ${y - by}px`).join(",")})` : undefined,
                      }}
                    >
                    <div
                      data-dprod=""
                      className="group relative h-full w-full cursor-grab opacity-0"
                      aria-label={`${q.name} ${q.material}`}
                      role="img"
                      onMouseEnter={() => qi === index && onPhotoHover(true)}
                      onMouseLeave={() => qi === index && onPhotoHover(false)}
                    >
                      {/* 사진 여러 각도 (2026-11-27 사용자 요청): PHOTO_MS(1.8초)마다 **자동으로** 다음 각도, 마우스를 올리면 바로 다음 각도로 바뀌고
                          올려 둔 동안은 자동 넘김 멈춤. 0.7초 교차 + 호버 시 살짝 떠오름. 다른(넘어가는 중인) 제품은 정면 */}
                      {photosOf(q).map((src, k) => (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          key={src}
                          src={assetUrl(src)}
                          alt=""
                          draggable={false}
                          className="absolute inset-0 h-full w-full object-contain transition-[opacity,transform] duration-700 ease-out group-hover:-translate-y-1.5"
                          style={{ opacity: k === (qi === index ? photo : 0) ? 1 : 0 }}
                        />
                      ))}
                    </div>
                    </div>
                  </SwiperSlide>
                  );
                })}
              </Swiper>
          </div>
        )}

        {/* 문구·버튼 묶음: 위치는 PSD 그대로 (묶음 상자 = PSD 캔버스 전체) */}
        <div className="pointer-events-none absolute inset-0">
        {/* 문구 (PSD 위치·글꼴, 내용은 제품 데이터) */}
        {nameT && <StageText t={{ ...nameT, text: p.name }} as="h1" data-dtext="" className="opacity-0" />}
        {materialT && <StageText t={{ ...materialT, text: p.material }} data-dtext="" className="opacity-0" />}
        {descLines.map((t) => (
          <StageText key={t.id} t={t} data-dtext="" className="opacity-0" />
        ))}

        {/* CTA [장바구니 추가] [전화 주문] (PSD 181×57) */}
        <DetailCta tale={tale} cartT={cartT} phoneT={phoneT} onCart={onCart} onPhone={() => setPhoneOpen(true)} />
        </div>

        {/* 좌우 화살표(Swiper Navigation): 이미지는 3D, 클릭 영역만 DOM */}
        <button type="button" aria-label="이전 제품" data-dui="" data-swiper-prev={tale} className="pointer-events-auto absolute cursor-pointer opacity-0" style={hit("nav-prev")} />
        <button type="button" aria-label="다음 제품" data-dui="" data-swiper-next={tale} className="pointer-events-auto absolute cursor-pointer opacity-0" style={hit("nav-next")} />

        {/* 같은 제품 사진 점 (알라딘 PSD 향수 아래 점, 2026-11-27 사용자 답변 "제품 사진 넘기기"). 제품 넘기기와 별개.
            사진 수만큼(알라딘 2장 = 정면·꽃 장식). 자동 넘김·호버로 사진이 바뀌면 점도 함께 바뀜. PSD 점 5px·간격 10px */}
        {galleryDots && nPhotos > 1 && (
          <div
            data-dui=""
            className="absolute flex opacity-0"
            style={{
              left: galleryDots.x + galleryDots.w / 2 - (nPhotos * 5 + (nPhotos - 1) * 10) / 2,
              top: galleryDots.y,
              gap: 10,
              ["--dot" as string]: theme.line,
            }}
          >
            {photosOf(p).map((src, k) => (
              <button
                key={src}
                type="button"
                aria-label={`${k + 1}번째 사진`}
                onClick={() => setPhoto(k)}
                className={`vca-dot ${k === photo ? "vca-dot-active" : ""}`}
              />
            ))}
          </div>
        )}

        {/* 점(Swiper Pagination): 제품 수만큼 Swiper 가 그림 (PSD 점 위치·크기 5px·간격 20px, 색은 동화별 --dot) */}
        {dotsBox && (
          <div
            data-dui=""
            data-swiper-dots={tale}
            className="absolute flex opacity-0"
            style={{
              left: dotsBox.x + dotsBox.w / 2 - dotsW / 2,
              top: dotsTop ?? dotsBox.y,
              gap: dotGap,
              ["--dot" as string]: ("dots" in theme ? theme.dots : undefined) ?? theme.line,
              ["--dot-size" as string]: `${dotSize}px`,
            }}
          />
        )}
      </Stage>

      {/* 닫기(X): 화면 오른쪽 위 70px, 뒤로가기 버튼과 같은 높이 (2026-12-01) → 동화 씬으로 */}
      <CloseButton onClick={() => {
        if (tale === "aladdin") router.push("/aladdin");
        else navigateWithVeil(() => router.push(`/${tale}`));
      }} />

      {/* 전화 주문 안내 (번호·운영시간 더미) */}
      {phoneOpen && <PhoneOrderDialog product={p} onClose={() => setPhoneOpen(false)} />}
    </div>
  );
}
