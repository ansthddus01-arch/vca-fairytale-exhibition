import { notFound } from "next/navigation";
import { Suspense } from "react";
import AladdinLabels from "@/components/tale/AladdinLabels";
import TaleScene from "@/components/tale/TaleScene";
import BackButton from "@/components/ui/BackButton";
import { isTale, TALE_LABEL, TALES } from "@/lib/scenes";

export function generateStaticParams() {
  return TALES.map((tale) => ({ tale }));
}

/**
 * 동화 씬 (SPEC 6-4 ~ 6-8)
 * 배경(3D 월드)은 layout 에서 그리므로, 페이지는 params 를 Suspense 안에서 읽어 즉시 전환을 유지한다.
 * TODO(마일스톤 4): 씬 스크롤 타임라인 + 시그니처 클릭 연출 → /[tale]/detail
 */
export default function TalePage({ params }: PageProps<"/[tale]">) {
  return (
    <main className="relative">
      <Suspense fallback={<section className="h-[300vh]" />}>
        <TaleContent params={params} />
      </Suspense>
    </main>
  );
}

async function TaleContent({ params }: Pick<PageProps<"/[tale]">, "params">) {
  const { tale } = await params;
  if (!isTale(tale)) notFound();

  // 씬 안은 스크롤 없이 한 화면: 등장 연출 → 호버·클릭으로 둘러보기 → 제품 클릭 → 확대 → 상세 (SPEC 6-4)
  return (
    <>
      <h1 className="sr-only">{TALE_LABEL[tale]}</h1>
      <section className="h-screen" aria-label={`${TALE_LABEL[tale]} 씬`} />
      <TaleScene slug={tale} />
      {tale === "aladdin" && <AladdinLabels />}
      <BackButton href="/collection" label="컬렉션으로" scene={tale} />
    </>
  );
}
