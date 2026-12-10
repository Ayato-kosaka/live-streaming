import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("egypt", "luxor");

export default function Page() {
  return <CityEntry country="egypt" city="luxor" />;
}
