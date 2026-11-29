"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { gsap } from "@/lib/gsap";
import type { Tale } from "@/lib/scenes";
import { useExperience } from "@/lib/store";
import { ENTER_PRODUCT, tale, type EnterProductDetail } from "@/lib/tale";

/**
 * 동화 씬 DOM 쪽 (SPEC 6-4): 제품 클릭 이벤트를 받아 확대 연출(tale.enter) → 베일 → 상세로 이동.
 * 3D 는 각 동화의 …World.tsx 가 tale.enter 를 읽어 그린다.
 */
export default function TaleScene({ slug }: { slug: Tale }) {
  const router = useRouter();
  const setTransitioning = useExperience((s) => s.setTransitioning);

  useEffect(() => {
    // 상세에서 돌아왔을 때 (cacheComponents: 숨겨졌던 페이지 effect 재실행)
    tale.entering = null;
    tale.enter = 0;
    gsap.set("[data-tale-veil]", { opacity: 0 });

    const onEnter = (e: Event) => {
      const { id, index } = (e as CustomEvent<EnterProductDetail>).detail;
      if (tale.entering) return;
      tale.entering = id;
      tale.hovered = null;
      setTransitioning(true);
      gsap
        .timeline({
          onComplete: () => {
            router.push(`/${slug}/detail?p=${index}`);
            setTransitioning(false);
          },
        })
        .to(tale, { enter: 1, duration: 1.6, ease: "power2.inOut" })
        .to("[data-tale-veil]", { opacity: 1, duration: 0.5, ease: "power1.in" }, "-=0.5");
    };
    window.addEventListener(ENTER_PRODUCT, onEnter);
    return () => window.removeEventListener(ENTER_PRODUCT, onEnter);
  }, [router, setTransitioning, slug]);

  return <div data-tale-veil className="pointer-events-none fixed inset-0 z-30 bg-navy-deep opacity-0" />;
}
