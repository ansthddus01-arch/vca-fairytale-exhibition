import type { Metadata } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import SmoothScroll from "@/components/providers/SmoothScroll";
import WorldClient from "@/components/three/WorldClient";
import Preloader from "@/components/ui/Preloader";
import "./globals.css";

// 본문·버튼 (PSD: Pretendard ExtraLight~Medium)
const pretendard = localFont({
  src: "./fonts/PretendardVariable.woff2",
  variable: "--font-pretendard",
  weight: "100 900",
  display: "swap",
});

// 제목·제품명 (PSD: MaruBuriot Regular/Bold, 네이버 마루 부리)
const maruBuri = localFont({
  src: [
    { path: "./fonts/MaruBuri-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/MaruBuri-Bold.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-maruburi",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Van Cleef & Arpels — 동화 전시관",
  description: "반클리프 아펠의 세계로 초대합니다.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`${pretendard.variable} ${maruBuri.variable} antialiased`}>
      <body className="bg-navy-deep font-sans text-cream">
        <SmoothScroll>
          <Suspense fallback={null}>
            <WorldClient />
          </Suspense>
          <Preloader />
          {children}
        </SmoothScroll>
      </body>
    </html>
  );
}
