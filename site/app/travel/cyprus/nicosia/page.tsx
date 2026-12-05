import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("cyprus", "nicosia");

export default function Page() {
  return <CityEntry country="cyprus" city="nicosia" />;
}
