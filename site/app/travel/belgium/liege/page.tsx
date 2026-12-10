import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("belgium", "liege");

export default function Page() {
  return <CityEntry country="belgium" city="liege" />;
}
