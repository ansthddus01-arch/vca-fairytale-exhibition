"use client";

import dynamic from "next/dynamic";

// Three.js 는 브라우저 전용 → SSR 제외 (ssr:false 는 Client Component 안에서만 허용)
const World = dynamic(() => import("./World"), { ssr: false });

export default function WorldClient() {
  return <World />;
}
