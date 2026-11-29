"use client";

import dynamic from "next/dynamic";
import type { Tale } from "@/lib/scenes";

// 레이아웃 JSON 을 브라우저에서 불러오고 3D 와 상태를 공유하므로 SSR 제외 (JourneyClient 와 같은 방식)
const DetailClient = dynamic(() => import("./DetailClient"), {
  ssr: false,
  loading: () => <div style={{ height: "100vh" }} />,
});

export default function DetailClientLoader({ tale, initial }: { tale: Tale; initial: number }) {
  return <DetailClient tale={tale} initial={initial} />;
}
