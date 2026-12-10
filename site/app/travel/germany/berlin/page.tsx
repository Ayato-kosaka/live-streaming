import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("germany", "berlin");

export default function Page() {
  return <CityEntry country="germany" city="berlin" />;
}
