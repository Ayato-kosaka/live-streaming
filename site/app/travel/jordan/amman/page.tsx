import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("jordan", "amman");

export default function Page() {
  return <CityEntry country="jordan" city="amman" />;
}
