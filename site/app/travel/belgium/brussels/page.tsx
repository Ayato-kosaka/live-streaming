import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("belgium", "brussels");

export default function Page() {
  return <CityEntry country="belgium" city="brussels" />;
}
