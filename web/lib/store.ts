"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Tale } from "./scenes";

type ExperienceState = {
  /** 프리로더 완료 여부 */
  ready: boolean;
  /** 씬 전환 연출 중 (입력 잠금) */
  transitioning: boolean;
  /** 시그니처 연출을 이미 본 동화 (다시 들어오면 완료 상태로 복원) */
  signatureDone: Partial<Record<Tale, boolean>>;
  setReady: (v: boolean) => void;
  setTransitioning: (v: boolean) => void;
  markSignatureDone: (tale: Tale) => void;
};

export const useExperience = create<ExperienceState>((set) => ({
  ready: false,
  transitioning: false,
  signatureDone: {},
  setReady: (ready) => set({ ready }),
  setTransitioning: (transitioning) => set({ transitioning }),
  markSignatureDone: (tale) => set((s) => ({ signatureDone: { ...s.signatureDone, [tale]: true } })),
}));

type CartState = {
  items: { productId: string; qty: number }[];
  add: (productId: string) => void;
  count: () => number;
};

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      add: (productId) =>
        set((s) => {
          const found = s.items.find((i) => i.productId === productId);
          return {
            items: found
              ? s.items.map((i) => (i.productId === productId ? { ...i, qty: i.qty + 1 } : i))
              : [...s.items, { productId, qty: 1 }],
          };
        }),
      count: () => get().items.reduce((n, i) => n + i.qty, 0),
    }),
    { name: "vca-cart" },
  ),
);
