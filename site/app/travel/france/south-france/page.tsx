import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("france", "south-france");

export default function Page() {
  return <CityEntry country="france" city="south-france" />;
}
