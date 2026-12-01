import JourneyClient from "@/components/journey/JourneyClient";

export default function CollectionPage() {
  return (
    <main className="relative">
      <h1 className="sr-only">제품 컬렉션</h1>
      <JourneyClient directCollection />
    </main>
  );
}
