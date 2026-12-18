import { SHKODER } from "./albania-shkoder";
import { TIRANA } from "./albania-tirana";
import { YEREVAN } from "./armenia-yerevan";
import { SIWA } from "./egypt-siwa";
import { BATUMI } from "./georgia-batumi";
import { KAZBEGI } from "./georgia-kazbegi";
import { TBILISI } from "./georgia-tbilisi";
import { SOFIA } from "./bulgaria-sofia";
import { ATHENS } from "./greece-athens";
import { DUBROVNIK } from "./croatia-dubrovnik";
import { SPLIT } from "./croatia-split";
import { SKOPJE } from "./north-macedonia-skopje";
import { BUCHAREST } from "./romania-bucharest";
import { BELGRADE } from "./serbia-belgrade";
import { ISTANBUL } from "./turkey-istanbul";
import { LONDON } from "./uk-london";
import type { Guidebook } from "./types";

/**
 * ガイドブック型の街の名簿（#1228）。街の面・国の面の入口・索引（sitemap）は、ここから中身を引く。
 *
 * ソフィアは手で組んだもの（`bulgaria-sofia.ts`）、スコピエは焼いたもの（`north-macedonia-skopje.ts`。
 * `python/guidebook_bake.py` が材料から焼く）。どちらも同じ型なので、面の部品は同じものを使う。
 */
export const GUIDEBOOKS: Guidebook[] = [SOFIA, SKOPJE, BUCHAREST, BELGRADE, TIRANA, YEREVAN, KAZBEGI, TBILISI, BATUMI, SIWA, DUBROVNIK, SPLIT, SHKODER, ATHENS, ISTANBUL, LONDON];

export const guidebookOf = (country: string, city: string) =>
  GUIDEBOOKS.find((g) => g.country === country && g.city === city);
