import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("egypt", "cairo");

export default function Page() {
  return <CityEntry country="egypt" city="cairo" />;
}
