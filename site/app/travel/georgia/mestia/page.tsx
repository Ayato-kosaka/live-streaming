import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("georgia", "mestia");

export default function Page() {
  return <CityEntry country="georgia" city="mestia" />;
}
