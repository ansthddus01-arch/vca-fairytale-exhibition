import JourneyClient from "@/components/journey/JourneyClient";

/**
 * 여정: 인트로(성) → 게이트 → 컬렉션 (SPEC 5장, 6-1~6-3)
 * 3D 는 layout 의 <World/> → JourneyWorld 가 그리고, 이 페이지는 스크롤 트랙과 DOM 텍스트를 담당한다.
 */
export default function JourneyPage() {
  return (
    <main className="relative">
      <h1 className="sr-only">반클리프 아펠 동화 전시관</h1>
      <JourneyClient />
    </main>
  );
}
