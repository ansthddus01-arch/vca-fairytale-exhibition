// 뒤로가기·닫기 페이지 전환 베일 (2026-12-01 사용자 "인어공주 섹션에서 뒤로가기 클릭 후 제품 컬렉션 페이지로 돌아갈 때 어색해").
// 예전: 누르는 순간 장면이 사라지고 빈 남색 화면 → 컬렉션이 효과 없이 갑자기 나타남 (3D 그림을 불러오는 동안 빈 화면).
// 이제: 화면이 은은하게 어두워짐(0.45초) → 이동 → 새 장면 3D 가 준비되면(World.tsx 의 "vca:world-ready") 밝아지며 나타남(0.8초).
// 베일은 페이지가 바뀌어도 남아야 해서 React 밖 document.body 에 한 번만 붙인다.
import { gsap } from "@/lib/gsap";

export const WORLD_READY = "vca:world-ready";

let el: HTMLDivElement | null = null;
const veil = () => {
  if (!el) {
    el = document.createElement("div");
    el.setAttribute("aria-hidden", "true");
    el.style.cssText = "position:fixed;inset:0;z-index:60;pointer-events:none;opacity:0;background:#02163a";
    document.body.appendChild(el);
  }
  return el;
};

export function navigateWithVeil(go: () => void) {
  const v = veil();
  gsap.killTweensOf(v);
  v.style.pointerEvents = "auto"; // 전환 중 다른 클릭 막기
  gsap.to(v, {
    opacity: 1,
    duration: 0.45,
    ease: "power1.in",
    onComplete: () => {
      let done = false;
      const reveal = () => {
        if (done) return;
        done = true;
        window.removeEventListener(WORLD_READY, reveal);
        gsap.to(v, {
          opacity: 0,
          duration: 0.8,
          delay: 0.15,
          ease: "power1.out",
          onComplete: () => void (v.style.pointerEvents = "none"),
        });
      };
      window.addEventListener(WORLD_READY, reveal);
      setTimeout(reveal, 3000); // 혹시 신호가 안 와도 3초 뒤엔 걷힘
      go();
    },
  });
}
