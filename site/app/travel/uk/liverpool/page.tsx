import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("uk", "liverpool");

export default function Page() {
  return <CityEntry country="uk" city="liverpool" />;
}
