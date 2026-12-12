import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("georgia", "kutaisi");

export default function Page() {
  return <CityEntry country="georgia" city="kutaisi" />;
}
