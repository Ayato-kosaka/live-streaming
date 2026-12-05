import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("germany", "cologne");

export default function Page() {
  return <CityEntry country="germany" city="cologne" />;
}
