import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("cyprus", "larnaca");

export default function Page() {
  return <CityEntry country="cyprus" city="larnaca" />;
}
