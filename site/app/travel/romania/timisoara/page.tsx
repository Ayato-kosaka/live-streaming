import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("romania", "timisoara");

export default function Page() {
  return <CityEntry country="romania" city="timisoara" />;
}
