import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("georgia", "zugdidi");

export default function Page() {
  return <CityEntry country="georgia" city="zugdidi" />;
}
