"use client";

import dynamic from "next/dynamic";

// 레이아웃 JSON 을 브라우저에서 불러오고 3D 와 진행률을 공유하므로 SSR 제외
const Journey = dynamic(() => import("./Journey"), {
  ssr: false,
  loading: () => <div style={{ height: "100vh" }} />,
});

export default function JourneyClient({ directCollection = false }: { directCollection?: boolean }) {
  return <Journey directCollection={directCollection} />;
}
