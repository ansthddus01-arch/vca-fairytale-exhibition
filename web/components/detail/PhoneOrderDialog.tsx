"use client";

/** 전화 주문 안내 팝업 (번호·운영시간은 더미 — 실제 번호가 정해지면 여기만 고치면 됨) */
const PHONE = "02-0000-0000";
const HOURS = "운영시간 매일 10:30 – 20:00";

export default function PhoneOrderDialog({ product, onClose }: { product: { name: string; material: string }; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-deep/70 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="전화 주문"
        className="relative w-[min(420px,86vw)] border border-cream/50 bg-navy px-10 py-9 text-center font-sans text-cream"
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" aria-label="닫기" onClick={onClose} className="absolute top-3 right-4 text-xl text-cream/70 hover:text-cream">
          ×
        </button>
        <p className="font-serif text-[22px]">전화 주문</p>
        <p className="mt-2 text-[14px] font-extralight text-cream/80">
          {product.name} · {product.material}
        </p>
        <p className="mt-6 text-[26px] font-light tracking-[0.04em]">{PHONE}</p>
        <p className="mt-2 text-[13px] font-extralight text-cream/70">{HOURS}</p>
      </div>
    </div>
  );
}
