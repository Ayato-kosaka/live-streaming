import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("jordan", "dead-sea");

export default function Page() {
  return <CityEntry country="jordan" city="dead-sea" />;
}
