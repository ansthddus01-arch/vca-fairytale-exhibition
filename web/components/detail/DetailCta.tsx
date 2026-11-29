"use client";

import { CTA } from "@/data/detail";
import type { LayoutText } from "@/lib/scene-layout";
import type { Tale } from "@/lib/scenes";

/** PSD 버튼 크기 181×57 — 버튼 자리 = PSD 버튼 글씨의 중심 */
const W = 181;
const H = 57;
const at = (t: LayoutText) => ({ left: (t.bbox[0] + t.bbox[2]) / 2 - W / 2, top: (t.bbox[1] + t.bbox[3]) / 2 - H / 2 });
const base = { width: W, height: H, fontSize: 20, fontWeight: 500, letterSpacing: "-0.025em" } as const;

/**
 * 상세 CTA 두 개: [장바구니 추가](외곽선) + [전화 주문](채움). 모든 동화 공통, 색은 data/detail.ts CTA.theme.
 * data-dtext = DetailClient 의 등장 연출(투명도) 대상.
 */
export default function DetailCta({
  tale,
  cartT,
  phoneT,
  onCart,
  onPhone,
}: {
  tale: Tale;
  cartT?: LayoutText;
  phoneT?: LayoutText;
  onCart: () => void;
  onPhone: () => void;
}) {
  const theme = CTA.theme[tale];
  return (
    <>
      {cartT && (
        <button
          type="button"
          data-dtext=""
          onClick={onCart}
          className="pointer-events-auto absolute flex items-center justify-center border opacity-0 transition-[background,box-shadow] duration-500 hover:bg-cream/10 hover:shadow-[0_0_22px_rgba(253,241,202,.35)]"
          style={{ ...at(cartT), ...base, borderColor: theme.line, color: cartT.color }}
        >
          {CTA.labels.cart}
        </button>
      )}
      {phoneT && (
        <button
          type="button"
          data-dtext=""
          onClick={onPhone}
          className="pointer-events-auto absolute flex items-center justify-center opacity-0 transition-[filter,box-shadow] duration-500 hover:shadow-[0_0_22px_rgba(253,241,202,.45)] hover:brightness-105"
          style={{ ...at(phoneT), ...base, background: theme.fill, color: theme.fillText }}
        >
          {CTA.labels.phone}
        </button>
      )}
    </>
  );
}
