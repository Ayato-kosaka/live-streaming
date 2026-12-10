import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("jordan", "petra");

export default function Page() {
  return <CityEntry country="jordan" city="petra" />;
}
