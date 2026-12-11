import CityEntry, { entryMetadata } from "@/components/travel/CityEntry";

export const metadata = entryMetadata("uk", "bath");

export default function Page() {
  return <CityEntry country="uk" city="bath" />;
}
