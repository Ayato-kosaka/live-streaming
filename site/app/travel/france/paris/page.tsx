import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("france", "paris");

export default function Page() {
  return <CityEntry country="france" city="paris" />;
}
