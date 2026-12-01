import { notFound } from "next/navigation";
import { Suspense } from "react";
import DetailClientLoader from "@/components/detail/DetailClientLoader";
import BackButton from "@/components/ui/BackButton";
import { products } from "@/data/products";
import { isTale, TALE_LABEL, TALES, type Tale } from "@/lib/scenes";

/** 상세 구현이 끝난 동화 (4개 모두 2026-11-27) */
const DETAIL_READY: Tale[] = ["rapunzel", "mermaid", "aladdin", "cinderella"];

export function generateStaticParams() {
  return TALES.map((tale) => ({ tale }));
}

/**
 * 제품 상세 (SPEC 7장): 제품 고정 + 스크롤로 제품 전환. ?p=<index> 면 그 제품부터
 * 지금은 라푼젤·인어공주만 구현 (DetailClient). 나머지 동화는 정적 레이어만 표시.
 */
export default function DetailPage({ params, searchParams }: PageProps<"/[tale]/detail">) {
  return (
    <Suspense fallback={<main className="relative h-screen" />}>
      <DetailContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function DetailContent({ params, searchParams }: Pick<PageProps<"/[tale]/detail">, "params" | "searchParams">) {
  const { tale } = await params;
  if (!isTale(tale)) notFound();
  const sp = await searchParams;
  const initial = Number(Array.isArray(sp.p) ? sp.p[0] : (sp.p ?? 0)) || 0;
  const list = products[tale];

  return (
    <main className="relative">
      <h1 className="sr-only">{TALE_LABEL[tale]} 제품</h1>
      {DETAIL_READY.includes(tale) ? (
        <DetailClientLoader tale={tale} initial={initial} />
      ) : (
        <div style={{ height: `${list.length * 100}vh` }} />
      )}
      <BackButton href={`/${tale}`} label="동화 장면으로" scene={`${tale}-detail`} />{/* 2026-11-30 사용자 요청: 왼쪽 위 뒤로가기 → 동화 씬 */}
    </main>
  );
}
