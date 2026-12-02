"use client";

import { useSyncExternalStore } from "react";
import { assetUrl } from "@/lib/scene-layout";
import { coverScale, FRAME_1080 } from "@/lib/stage";

/**
 * 상세 닫기(X) 버튼 (2026-12-01 사용자 "x자와 뒤로가기 버튼을 동일선상으로. x자 위치는 우·상단 각 70px씩 비우기").
 * 예전엔 각 상세 PSD 의 닫기 자리에 3D 그림으로 그려 상세마다 위치가 달랐음 → 이제 뒤로가기(BackButton)처럼 화면 모서리 기준 DOM.
 *  - 그림 = 신데렐라02 클로버 X (41×43, 여백 없음), 크기는 PSD px × 화면 배율(뒤로가기와 같은 배율)
 *  - 2026-12-02 사용자가 PSD 에서 X 를 옮기고 키움 (신데렐라02·알라딘02: 1809~1850, 70~113) → 오른쪽 70px, 위 70px
 */
const ICON = { w: 41, h: 43 };
const RIGHT = 70;
const TOP = 70;

const subscribe = (cb: () => void) => {
  addEventListener("resize", cb);
  return () => removeEventListener("resize", cb);
};
const getSize = () => `${innerWidth}x${innerHeight}`;
const getServerSize = () => "1920x1080";

export default function CloseButton({ onClick, label = "닫기" }: { onClick: () => void; label?: string }) {
  const [vw, vh] = useSyncExternalStore(subscribe, getSize, getServerSize).split("x").map(Number);
  const s = coverScale(vw, vh, FRAME_1080);
  return (
    <button
      type="button"
      aria-label={label}
      data-dui=""
      onClick={onClick}
      className="fixed z-40 cursor-pointer opacity-0 drop-shadow-[0_0_6px_rgba(243,225,147,.3)] transition-[filter] duration-300 hover:drop-shadow-[0_0_10px_rgba(243,225,147,.7)] hover:brightness-110"
      style={{ right: RIGHT * s, top: TOP * s, width: ICON.w * s, height: ICON.h * s }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={assetUrl("cinderella-detail/close.webp")} alt="" draggable={false} className="h-full w-full" />
    </button>
  );
}
