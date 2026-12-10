import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("uk", "chester");

export default function Page() {
  return <CityEntry country="uk" city="chester" />;
}
