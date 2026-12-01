"use client";

import { useRouter } from "next/navigation";
import { useSyncExternalStore } from "react";
import { assetUrl } from "@/lib/scene-layout";
import { coverScale, FRAME_1080 } from "@/lib/stage";
import { navigateWithVeil } from "@/lib/veil";

/**
 * 뒤로가기 버튼 (2026-11-30 사용자 "뒤로가기 버튼 생성해서 왼쪽 상단에, 디자인은 클로버 X 참고" → "히어로 제외 모두").
 * 크기는 PSD px × 화면 배율(coverScale) — 다른 장면 요소와 같은 비율로 커지고 작아짐.
 * (예전: 장면 좌표 66,56 에 두었더니 가로로 넓은 화면(1906×925)에서 위로 잘려 안 보였음 → 이제 화면 가장자리 안쪽으로 막음)
 * 컬렉션 → 게이트(onBack), 동화 씬 → 컬렉션("/"), 상세 → 동화 씬. 움직임 없이 밝기만 (호버 시 밝아지고 은은한 빛)
 *
 * 2026-11-30 사용자가 PSD(라푼젤02)에서 직접 편집한 뒤로가기("뒤로가기" 그룹: 선 3 + 스페이드 잎 3)를 모든 PSD 에 복사 →
 * 웹 아이콘도 그 그룹을 포토샵에서 1배로 뽑은 그림 (51×43, PSD 자리 56,111 — 상세 X 와 같은 높이).
 * 자리 (2026-11-30 사용자 "좌·상단 간격 100px 정도, 섹션마다 색감이 겹치면 피해서"):
 *   → 최종 (2026-11-30 사용자가 라푼젤02 PSD 에서 "좌·상단 70px" 로 직접 옮기고 "모두 통일"):
 *   모든 섹션 화면 왼쪽 위 모서리에서 70px (× 화면 배율). 그림(51×43)은 선 바깥 여백 2px 포함이라 그림 자리는 (67, 68).
 *   (중간에 섹션별로 색 겹침을 피해 옮겼던 자리 — 신데렐라01 (140,135) 등 — 는 통일 요청으로 없앰)
 */
const ICON = { w: 51, h: 43 };
const OFFSET: Record<string, [number, number]> = {};
const DEFAULT_OFFSET: [number, number] = [67, 68];

const subscribe = (cb: () => void) => {
  addEventListener("resize", cb);
  return () => removeEventListener("resize", cb);
};
const getSize = () => `${innerWidth}x${innerHeight}`;
const getServerSize = () => "1920x1080";

/** scene = 자리 고르기용 장면 이름 ("aladdin" = 알라딘01, "aladdin-detail" = 알라딘02 …) */
type Props = { label?: string; scene?: string } & ({ href: string; onBack?: never } | { onBack: () => void; href?: never });

export default function BackButton({ href, onBack, scene = "", label = "뒤로 가기" }: Props) {
  const router = useRouter();
  const [vw, vh] = useSyncExternalStore(subscribe, getSize, getServerSize).split("x").map(Number);
  const s = coverScale(vw, vh, FRAME_1080);
  const [ox, oy] = OFFSET[scene] ?? DEFAULT_OFFSET;
  // 화면이 은은하게 어두워진 뒤 이동, 새 장면이 준비되면 밝아짐 (lib/veil.ts — 2026-12-01 "뒤로가기 후 컬렉션으로 돌아갈 때 어색해")
  const go = () =>
    navigateWithVeil(() => {
      if (onBack) return onBack();
      router.push(href!);
    });
  return (
    <button
      type="button"
      aria-label={label}
      onClick={go}
      className="fixed z-40 cursor-pointer drop-shadow-[0_0_6px_rgba(243,225,147,.3)] transition-[filter] duration-300 hover:drop-shadow-[0_0_10px_rgba(243,225,147,.7)] hover:brightness-110"
      style={{ left: ox * s, top: oy * s, width: ICON.w * s, height: ICON.h * s }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={assetUrl("ui/back.webp")} alt="" draggable={false} className="h-full w-full" />
    </button>
  );
}
