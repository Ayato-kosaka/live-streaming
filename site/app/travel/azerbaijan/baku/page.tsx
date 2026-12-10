import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("azerbaijan", "baku");

export default function Page() {
  return <CityEntry country="azerbaijan" city="baku" />;
}
