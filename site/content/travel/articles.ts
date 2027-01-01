import type { IconName } from "@/components/ui/Icon";
import type { GuideArticle } from "@/components/travel/article/types";
import { TRAVEL_ARTICLES, travelCity, type TravelArticle } from "@/content/travel";
import { ARTICLE as SOFIA_PRICES } from "./bulgaria/sofia-prices";
import { ARTICLE as SKOPJE_MATKA } from "./north-macedonia/skopje-matka";
import { ARTICLE as SOFIA_BANITSA } from "./bulgaria/sofia-banitsa";
import { ARTICLE as SOFIA_XMAS } from "./bulgaria/sofia-xmas";
import { ARTICLE as SOFIA_HOTSPRING } from "./bulgaria/sofia-hotspring";
import { ARTICLE as SOFIA_NEVSKY } from "./bulgaria/sofia-nevsky";
import { ARTICLE as SOFIA_MEKITSA } from "./bulgaria/sofia-mekitsa";
import { ARTICLE as SOFIA_BIRYANI } from "./bulgaria/sofia-biryani";
import { ARTICLE as SOFIA_XMAS_HOTWINE } from "./bulgaria/sofia-xmas-hotwine";
import { ARTICLE as SOFIA_FLIXBUS } from "./bulgaria/sofia-flixbus";
import { ARTICLE as BUCHAREST_COUSCOUS } from "./romania/bucharest-couscous";
import { ARTICLE as BUCHAREST_NIGHTLIFE } from "./romania/bucharest-nightlife";
import { ARTICLE as BUCHAREST_SUKIYAKI } from "./romania/bucharest-sukiyaki";
import { ARTICLE as BELGRADE_ICE } from "./serbia/belgrade-ice";
import { ARTICLE as BELGRADE_MIC } from "./serbia/belgrade-mic";
import { ARTICLE as BELGRADE_FORTRESS } from "./serbia/belgrade-fortress";
import { ARTICLE as BELGRADE_BUS_STATION } from "./serbia/belgrade-bus-station";
import { ARTICLE as BELGRADE_XMAS_MARKET } from "./serbia/belgrade-xmas-market";
import { ARTICLE as BELGRADE_SAINT_SAVA } from "./serbia/belgrade-saint-sava";
import { ARTICLE as SPLIT_STEAK } from "./croatia/split-steak";
import { ARTICLE as BATUMI_CAT_SCRATCH } from "./georgia/batumi-cat-scratch";
import { ARTICLE as BATUMI_POLICE } from "./georgia/batumi-police";
import { ARTICLE as TBILISI_DINNER } from "./georgia/tbilisi-dinner";
import { ARTICLE as SPLIT_SHRIMP } from "./croatia/split-shrimp";
import { ARTICLE as SPLIT_SHOES } from "./croatia/split-shoes";
import { ARTICLE as SPLIT_PALACE } from "./croatia/split-palace";
import { ARTICLE as SPLIT_MARJAN } from "./croatia/split-marjan";
import { ARTICLE as SPLIT_SOUVENIR } from "./croatia/split-souvenir";
import { ARTICLE as SPLIT_CHRISTMAS } from "./croatia/split-christmas";
import { ARTICLE as SPLIT_BUS } from "./croatia/split-bus";
import { ARTICLE as SHKODER_ONION } from "./albania/shkoder-onion";
import { ARTICLE as SHKODER_BANKNOTE } from "./albania/shkoder-banknote";
import { ARTICLE as SHKODER_ATM } from "./albania/shkoder-atm";
import { ARTICLE as SHKODER_CASTLE } from "./albania/shkoder-castle";
import { ARTICLE as ATHENS_BUS_FROM_ALBANIA } from "./greece/athens-bus-from-albania";
import { ARTICLE as ATHENS_CHRISTMAS_STREET } from "./greece/athens-christmas-street";
import { ARTICLE as ATHENS_KEBAB } from "./greece/athens-kebab";
import { ARTICLE as SHKODER_FRIED_CHICKEN } from "./albania/shkoder-fried-chicken";
import { ARTICLE as DUBROVNIK_POUCH } from "./croatia/dubrovnik-pouch";
import { ARTICLE as DUBROVNIK_STAIRS } from "./croatia/dubrovnik-stairs";
import { ARTICLE as DUBROVNIK_OLD_TOWN } from "./croatia/dubrovnik-old-town";
import { ARTICLE as DUBROVNIK_GAME_OF_THRONES } from "./croatia/dubrovnik-game-of-thrones";
import { ARTICLE as DUBROVNIK_BORDER_BUS } from "./croatia/dubrovnik-border-bus";
import { ARTICLE as BUCHAREST_SARMALE } from "./romania/bucharest-sarmale";
import { ARTICLE as BUCHAREST_STARBUCKS } from "./romania/bucharest-starbucks";
import { ARTICLE as BUCHAREST_CURRY } from "./romania/bucharest-curry";
import { ARTICLE as TIMISOARA_MCDONALDS } from "./romania/timisoara-mcdonalds";
import { ARTICLE as BUCHAREST_MILITARY_MUSEUM } from "./romania/bucharest-military-museum";
import { ARTICLE as BUCHAREST_PAPANASI } from "./romania/bucharest-papanasi";
import { ARTICLE as BUCHAREST_XMAS_MARKET } from "./romania/bucharest-xmas-market";
import { ARTICLE as SKOPJE_STRAY_CATS } from "./north-macedonia/skopje-stray-cats";
import { ARTICLE as SKOPJE_COOKIE } from "./north-macedonia/skopje-cookie";
import { ARTICLE as SKOPJE_PANPAN } from "./north-macedonia/skopje-panpan";
import { ARTICLE as SKOPJE_DEBAR_MAALO } from "./north-macedonia/skopje-debar-maalo";
import { ARTICLE as SKOPJE_CLEMENT } from "./north-macedonia/skopje-clement";
import { ARTICLE as SKOPJE_KOSMOS } from "./north-macedonia/skopje-kosmos";
import { ARTICLE as SKOPJE_SQUARE } from "./north-macedonia/skopje-square";
import { ARTICLE as SKOPJE_OLDTOWN } from "./north-macedonia/skopje-oldtown";
import { ARTICLE as SKOPJE_KALE } from "./north-macedonia/skopje-kale";
import { ARTICLE as SKOPJE_VODNO } from "./north-macedonia/skopje-vodno";
import { ARTICLE as SOFIA_YOGURT } from "./bulgaria/sofia-yogurt";
import { ARTICLE as SKOPJE_PRICES } from "./north-macedonia/skopje-prices";
import { ARTICLE as TIRANA_WALK } from "./albania/tirana-walk";
import { ARTICLE as TIRANA_SUFLLAQE } from "./albania/tirana-sufllaqe";
import { ARTICLE as TIRANA_MOSQUE } from "./albania/tirana-mosque";
import { ARTICLE as TIRANA_GJELLTORE } from "./albania/tirana-gjelltore";
import { ARTICLE as TIRANA_AIRPORT } from "./albania/tirana-airport";
import { ARTICLE as TIRANA_HOSTEL } from "./albania/tirana-hostel";
import { ARTICLE as ISTANBUL_BLUE } from "./turkey/istanbul-blue";
import { ARTICLE as ISTANBUL_GALATA } from "./turkey/istanbul-galata";
import { ARTICLE as ISTANBUL_FERRY } from "./turkey/istanbul-ferry";
import { ARTICLE as ISTANBUL_TOUTS } from "./turkey/istanbul-touts";
import { ARTICLE as ISTANBUL_ARRIVAL } from "./turkey/istanbul-arrival";
import { ARTICLE as YEREVAN_SEVAN } from "./armenia/yerevan-sevan";
import { ARTICLE as YEREVAN_BUS } from "./armenia/yerevan-bus";
import { ARTICLE as YEREVAN_LAKE } from "./armenia/yerevan-lake";
import { ARTICLE as YEREVAN_CASCADE } from "./armenia/yerevan-cascade";
import { ARTICLE as YEREVAN_MEMORIAL } from "./armenia/yerevan-memorial";
import { ARTICLE as YEREVAN_BAKERY } from "./armenia/yerevan-bakery";
import { ARTICLE as YEREVAN_MARKET } from "./armenia/yerevan-market";
import { ARTICLE as SIWA_LAKE } from "./egypt/siwa-lake";
import { ARTICLE as SIWA_SUNSET } from "./egypt/siwa-sunset";
import { ARTICLE as CAIRO_GIZA } from "./egypt/cairo-giza";
import { ARTICLE as CAIRO_ARRIVAL } from "./egypt/cairo-arrival";
import { ARTICLE as CAIRO_FOOD } from "./egypt/cairo-food";
import { ARTICLE as LUXOR_ARRIVAL } from "./egypt/luxor-arrival";
import { ARTICLE as LUXOR_WEST_BANK } from "./egypt/luxor-west-bank";
import { ARTICLE as LARNACA_AIRPORT } from "./cyprus/larnaca-airport";
import { ARTICLE as LARNACA_AFTER_EGYPT } from "./cyprus/larnaca-after-egypt";
import { ARTICLE as NICOSIA_FIRST_WEEK } from "./cyprus/nicosia-first-week";
import { ARTICLE as NICOSIA_OLD_TOWN } from "./cyprus/nicosia-old-town";
import { ARTICLE as SOUTH_FRANCE_VILLAGES } from "./france/south-france-villages";
import { ARTICLE as SOUTH_FRANCE_BAUX_COLLIOURE } from "./france/south-france-baux-collioure";
import { ARTICLE as PARIS_ARRIVAL } from "./france/paris-arrival";
import { ARTICLE as PARIS_WALK } from "./france/paris-walk";
import { ARTICLE as PARIS_BAGUETTE } from "./france/paris-baguette";
import { ARTICLE as PARIS_SEINE_CRUISE } from "./france/paris-seine-cruise";
import { ARTICLE as PARIS_FIRST_WEEK } from "./france/paris-first-week";
import { ARTICLE as DEAD_SEA_BEACH } from "./jordan/dead-sea-beach";
import { ARTICLE as AMMAN_FOOD } from "./jordan/amman-food";
import { ARTICLE as AMMAN_WALK } from "./jordan/amman-walk";
import { ARTICLE as AMMAN_CITADEL } from "./jordan/amman-citadel";
import { ARTICLE as AMMAN_ARRIVAL } from "./jordan/amman-arrival";
import { ARTICLE as PETRA_TOWN } from "./jordan/petra-town";
import { ARTICLE as PETRA_DINNER } from "./jordan/petra-dinner";
import { ARTICLE as PETRA_RUINS } from "./jordan/petra-ruins";
import { ARTICLE as BAKU_OLD_TOWN } from "./azerbaijan/baku-old-town";
import { ARTICLE as BAKU_FOOD } from "./azerbaijan/baku-food";
import { ARTICLE as BIRMINGHAM_BALTI } from "./uk/birmingham-balti";
import { ARTICLE as LIVERPOOL_DOCK } from "./uk/liverpool-dock";
import { ARTICLE as CHESTER_WALLS } from "./uk/chester-walls";
import { ARTICLE as GLASGOW_WALK } from "./uk/glasgow-walk";
import { ARTICLE as BATH_ROMAN_BATHS } from "./uk/bath-roman-baths";
import { ARTICLE as BRISTOL_WALK } from "./uk/bristol-walk";
import { ARTICLE as LONDON_GUARD } from "./uk/london-guard";
import { ARTICLE as BAKU_BORDER_BUS } from "./azerbaijan/baku-border-bus";
import { ARTICLE as LIEGE_WAFFLE } from "./belgium/liege-waffle";
import { ARTICLE as LIEGE_WALK } from "./belgium/liege-walk";
import { ARTICLE as LIEGE_OUTDOORS } from "./belgium/liege-outdoors";
import { ARTICLE as BRUSSELS_CHOCO_MOULES } from "./belgium/brussels-choco-moules";
import { ARTICLE as BRUSSELS_SATURDAY } from "./belgium/brussels-saturday";
import { ARTICLE as BERLIN_ARRIVAL } from "./germany/berlin-arrival";
import { ARTICLE as BERLIN_WALL } from "./germany/berlin-wall";
import { ARTICLE as BERLIN_SWEETS } from "./germany/berlin-sweets";
import { ARTICLE as COLOGNE_ARRIVAL } from "./germany/cologne-arrival";
import { ARTICLE as COLOGNE_CATHEDRAL } from "./germany/cologne-cathedral";
import { ARTICLE as COLOGNE_AIRPORT } from "./germany/cologne-airport";
import { ARTICLE as KUTAISI_CHEESE_BREAD } from "./georgia/kutaisi-cheese-bread";
import { ARTICLE as KUTAISI_WALK } from "./georgia/kutaisi-walk";
import { ARTICLE as BORJOMI_ARRIVAL } from "./georgia/borjomi-arrival";
import { ARTICLE as BORJOMI_FALLS_HIKE } from "./georgia/borjomi-falls-hike";
import { ARTICLE as BORJOMI_QUIET_TOWN } from "./georgia/borjomi-quiet-town";
import { ARTICLE as ZUGDIDI_WALK } from "./georgia/zugdidi-walk";
import { ARTICLE as ZUGDIDI_EAT_DRINK } from "./georgia/zugdidi-eat-drink";
import { ARTICLE as MESTIA_FIRST_DAYS } from "./georgia/mestia-first-days";
import { ARTICLE as TBILISI_ROPEWAY } from "./georgia/tbilisi-ropeway";
import { ARTICLE as TBILISI_BOTANICAL } from "./georgia/tbilisi-botanical";
import { ARTICLE as TBILISI_HILL } from "./georgia/tbilisi-hill";
import { ARTICLE as TBILISI_JAPANESE_FOOD } from "./georgia/tbilisi-japanese-food";
import { ARTICLE as BATUMI_SUNSET } from "./georgia/batumi-sunset";
import { ARTICLE as BATUMI_NIGHT } from "./georgia/batumi-night";
import { ARTICLE as KAZBEGI_BUS } from "./georgia/kazbegi-bus";
import { ARTICLE as KAZBEGI_VALLEY } from "./georgia/kazbegi-valley";

/**
 * 記事（`/travel/<国>/<街>/<話>`）の中身（焼いたもの）の名簿。鍵は `<国>/<街>/<話>`。
 *
 * 道と公開前の印は `content/travel.ts` の `TRAVEL_ARTICLES` が持つ。ここは中身だけ
 * （`content/travel/guides.ts` が街の中身を持つのと同じ分けかた）。
 * 街の面の「もっと詳しく」の札と、索引の更新日がここを読む。
 */
const ARTICLES: Record<string, GuideArticle> = {
  "north-macedonia/skopje/prices": SKOPJE_PRICES,
  "north-macedonia/skopje/matka": SKOPJE_MATKA,
  "bulgaria/sofia/banitsa": SOFIA_BANITSA,
  "bulgaria/sofia/xmas": SOFIA_XMAS,
  "bulgaria/sofia/hotspring": SOFIA_HOTSPRING,
  "bulgaria/sofia/nevsky": SOFIA_NEVSKY,
  "bulgaria/sofia/mekitsa": SOFIA_MEKITSA,
  "bulgaria/sofia/biryani": SOFIA_BIRYANI,
  "bulgaria/sofia/xmas-hotwine": SOFIA_XMAS_HOTWINE,
  "bulgaria/sofia/flixbus": SOFIA_FLIXBUS,
  "romania/bucharest/couscous": BUCHAREST_COUSCOUS,
  "romania/bucharest/nightlife": BUCHAREST_NIGHTLIFE,
  "romania/bucharest/sukiyaki": BUCHAREST_SUKIYAKI,
  "romania/bucharest/sarmale": BUCHAREST_SARMALE,
  "romania/bucharest/starbucks": BUCHAREST_STARBUCKS,
  "romania/bucharest/curry": BUCHAREST_CURRY,
  "romania/timisoara/mcdonalds": TIMISOARA_MCDONALDS,
  "romania/bucharest/military-museum": BUCHAREST_MILITARY_MUSEUM,
  "serbia/belgrade/ice": BELGRADE_ICE,
  "serbia/belgrade/mic": BELGRADE_MIC,
  "serbia/belgrade/fortress": BELGRADE_FORTRESS,
  "serbia/belgrade/bus-station": BELGRADE_BUS_STATION,
  "serbia/belgrade/xmas-market": BELGRADE_XMAS_MARKET,
  "serbia/belgrade/saint-sava": BELGRADE_SAINT_SAVA,
  "croatia/split/steak": SPLIT_STEAK,
  "georgia/batumi/cat-scratch": BATUMI_CAT_SCRATCH,
  "georgia/batumi/police": BATUMI_POLICE,
  "georgia/tbilisi/dinner": TBILISI_DINNER,
  "croatia/split/shrimp": SPLIT_SHRIMP,
  "croatia/split/shoes": SPLIT_SHOES,
  "croatia/split/palace": SPLIT_PALACE,
  "croatia/split/marjan": SPLIT_MARJAN,
  "croatia/split/souvenir": SPLIT_SOUVENIR,
  "croatia/split/christmas": SPLIT_CHRISTMAS,
  "croatia/split/bus": SPLIT_BUS,
  "albania/shkoder/onion": SHKODER_ONION,
  "albania/shkoder/banknote": SHKODER_BANKNOTE,
  "albania/shkoder/atm": SHKODER_ATM,
  "albania/shkoder/castle": SHKODER_CASTLE,
  "greece/athens/bus-from-albania": ATHENS_BUS_FROM_ALBANIA,
  "greece/athens/christmas-street": ATHENS_CHRISTMAS_STREET,
  "greece/athens/kebab": ATHENS_KEBAB,
  "albania/shkoder/fried-chicken": SHKODER_FRIED_CHICKEN,
  "croatia/dubrovnik/pouch": DUBROVNIK_POUCH,
  "croatia/dubrovnik/stairs": DUBROVNIK_STAIRS,
  "croatia/dubrovnik/old-town": DUBROVNIK_OLD_TOWN,
  "croatia/dubrovnik/game-of-thrones": DUBROVNIK_GAME_OF_THRONES,
  "croatia/dubrovnik/border-bus": DUBROVNIK_BORDER_BUS,
  "romania/bucharest/papanasi": BUCHAREST_PAPANASI,
  "romania/bucharest/xmas-market": BUCHAREST_XMAS_MARKET,
  "north-macedonia/skopje/stray-cats": SKOPJE_STRAY_CATS,
  "north-macedonia/skopje/cookie": SKOPJE_COOKIE,
  "north-macedonia/skopje/panpan": SKOPJE_PANPAN,
  "north-macedonia/skopje/debar-maalo": SKOPJE_DEBAR_MAALO,
  "north-macedonia/skopje/clement": SKOPJE_CLEMENT,
  "north-macedonia/skopje/kosmos": SKOPJE_KOSMOS,
  "north-macedonia/skopje/square": SKOPJE_SQUARE,
  "north-macedonia/skopje/oldtown": SKOPJE_OLDTOWN,
  "north-macedonia/skopje/kale": SKOPJE_KALE,
  "north-macedonia/skopje/vodno": SKOPJE_VODNO,
  "bulgaria/sofia/yogurt": SOFIA_YOGURT,
  "bulgaria/sofia/prices": SOFIA_PRICES,
  "albania/tirana/walk": TIRANA_WALK,
  "albania/tirana/sufllaqe": TIRANA_SUFLLAQE,
  "albania/tirana/mosque": TIRANA_MOSQUE,
  "albania/tirana/gjelltore": TIRANA_GJELLTORE,
  "albania/tirana/airport": TIRANA_AIRPORT,
  "albania/tirana/hostel": TIRANA_HOSTEL,
  "turkey/istanbul/blue": ISTANBUL_BLUE,
  "turkey/istanbul/galata": ISTANBUL_GALATA,
  "turkey/istanbul/ferry": ISTANBUL_FERRY,
  "turkey/istanbul/touts": ISTANBUL_TOUTS,
  "turkey/istanbul/arrival": ISTANBUL_ARRIVAL,
  "armenia/yerevan/sevan": YEREVAN_SEVAN,
  "armenia/yerevan/bus": YEREVAN_BUS,
  "armenia/yerevan/lake": YEREVAN_LAKE,
  "armenia/yerevan/cascade": YEREVAN_CASCADE,
  "armenia/yerevan/memorial": YEREVAN_MEMORIAL,
  "armenia/yerevan/bakery": YEREVAN_BAKERY,
  "armenia/yerevan/market": YEREVAN_MARKET,
  "egypt/siwa/lake": SIWA_LAKE,
  "egypt/siwa/sunset": SIWA_SUNSET,
  "egypt/cairo/giza": CAIRO_GIZA,
  "egypt/cairo/arrival": CAIRO_ARRIVAL,
  "egypt/cairo/food": CAIRO_FOOD,
  "egypt/luxor/arrival": LUXOR_ARRIVAL,
  "egypt/luxor/west-bank": LUXOR_WEST_BANK,
  "cyprus/larnaca/airport": LARNACA_AIRPORT,
  "cyprus/larnaca/after-egypt": LARNACA_AFTER_EGYPT,
  "cyprus/nicosia/first-week": NICOSIA_FIRST_WEEK,
  "cyprus/nicosia/old-town": NICOSIA_OLD_TOWN,
  "france/south-france/villages": SOUTH_FRANCE_VILLAGES,
  "france/south-france/baux-collioure": SOUTH_FRANCE_BAUX_COLLIOURE,
  "france/paris/arrival": PARIS_ARRIVAL,
  "france/paris/walk": PARIS_WALK,
  "france/paris/baguette": PARIS_BAGUETTE,
  "france/paris/seine-cruise": PARIS_SEINE_CRUISE,
  "france/paris/first-week": PARIS_FIRST_WEEK,
  "jordan/dead-sea/beach": DEAD_SEA_BEACH,
  "jordan/amman/food": AMMAN_FOOD,
  "jordan/amman/walk": AMMAN_WALK,
  "jordan/amman/citadel": AMMAN_CITADEL,
  "jordan/amman/arrival": AMMAN_ARRIVAL,
  "jordan/petra/town": PETRA_TOWN,
  "jordan/petra/dinner": PETRA_DINNER,
  "jordan/petra/ruins": PETRA_RUINS,
  "azerbaijan/baku/old-town": BAKU_OLD_TOWN,
  "azerbaijan/baku/food": BAKU_FOOD,
  "azerbaijan/baku/border-bus": BAKU_BORDER_BUS,
  "uk/birmingham/balti": BIRMINGHAM_BALTI,
  "uk/liverpool/dock": LIVERPOOL_DOCK,
  "uk/chester/walls": CHESTER_WALLS,
  "uk/glasgow/walk": GLASGOW_WALK,
  "uk/bath/roman-baths": BATH_ROMAN_BATHS,
  "uk/bristol/walk": BRISTOL_WALK,
  "uk/london/guard": LONDON_GUARD,
  "belgium/liege/waffle": LIEGE_WAFFLE,
  "belgium/liege/walk": LIEGE_WALK,
  "belgium/liege/outdoors": LIEGE_OUTDOORS,
  "belgium/brussels/choco-moules": BRUSSELS_CHOCO_MOULES,
  "belgium/brussels/saturday": BRUSSELS_SATURDAY,
  "germany/berlin/arrival": BERLIN_ARRIVAL,
  "germany/berlin/wall": BERLIN_WALL,
  "germany/berlin/sweets": BERLIN_SWEETS,
  "germany/cologne/arrival": COLOGNE_ARRIVAL,
  "germany/cologne/cathedral": COLOGNE_CATHEDRAL,
  "germany/cologne/airport": COLOGNE_AIRPORT,
  "georgia/kutaisi/cheese-bread": KUTAISI_CHEESE_BREAD,
  "georgia/kutaisi/walk": KUTAISI_WALK,
  "georgia/borjomi/arrival": BORJOMI_ARRIVAL,
  "georgia/borjomi/falls-hike": BORJOMI_FALLS_HIKE,
  "georgia/borjomi/quiet-town": BORJOMI_QUIET_TOWN,
  "georgia/zugdidi/walk": ZUGDIDI_WALK,
  "georgia/zugdidi/eat-drink": ZUGDIDI_EAT_DRINK,
  "georgia/mestia/first-days": MESTIA_FIRST_DAYS,
  "georgia/tbilisi/ropeway": TBILISI_ROPEWAY,
  "georgia/tbilisi/botanical": TBILISI_BOTANICAL,
  "georgia/tbilisi/hill": TBILISI_HILL,
  "georgia/tbilisi/japanese-food": TBILISI_JAPANESE_FOOD,
  "georgia/batumi/sunset": BATUMI_SUNSET,
  "georgia/batumi/night": BATUMI_NIGHT,
  "georgia/kazbegi/bus": KAZBEGI_BUS,
  "georgia/kazbegi/valley": KAZBEGI_VALLEY,
};

/** 記事の中身。**無ければ書き出しを止める**（名簿に在るのに中身の無い記事を黙って出さない） */
export function articleOf(country: string, city: string, slug: string): GuideArticle {
  const a = ARTICLES[`${country}/${city}/${slug}`];
  if (!a) throw new Error(`content/travel/articles.ts: ${country}/${city}/${slug} の中身が無い（python/guide_article.py で焼く）`);
  return a;
}

/**
 * **街の面が指す記事の行**（`/travel/<国>/<街>` → `/travel/<国>/<街>/<話>`）。記事の名簿（`content/travel.ts` の
 * `TRAVEL_ARTICLES`）から引く。**面ごとに手で並べない。**
 *
 * 2026-12-08 に本番を読んだら、公開の記事のうち6本（ソフィアの `xmas-hotwine` `biryani` `flixbus`・ブカレストの
 * `couscous` `nightlife`・シワの `sunset`）に、親の街の面から `<a href>` が1本も無かった。記事の札を出していたのは
 * スコピエの面だけで、ほかの街は行った箱の「続きを読む」（焼いた中身が持つリンク）に頼っていた——行った箱に
 * 結んでいない記事へは、親の街の面から入れない。いまは街のガイドの「〈街〉の記事」（`components/guidebook/Videos.tsx`）と
 * 入口の面（`content/travel/entry.ts`）の両方がここを読むので、記事を名簿に1行足せば親の面に札が出る。
 * 見張りは `python/seo_audit.py` の `article-unlinked=0`（公開の記事のうち、親の街の面から指されていない面）。
 *
 * **公開前の印どうしで繋ぐ**——公開した街の面から、公開前の記事へは繋がない（街も記事も公開前なら繋ぐ。
 * あやとが読むときに辿れるように）。記事の印を外した日に、札がひとりでに出る
 */
export function cityArticleRows(country: string, city: string): TravelArticle[] {
  const cityDraft = !!travelCity(country, city).draft;
  return TRAVEL_ARTICLES.filter((a) => a.country === country && a.city === city && (!a.draft || cityDraft));
}

/** 街の面の「〈街〉の記事」の札1枚 */
export type CityArticleCard = { href: string; title: string; note: string; icon: IconName };

/** 街のガイドの面に並べる記事の札（並びは名簿の順）。行は `cityArticleRows` */
export function cityArticles(country: string, city: string): CityArticleCard[] {
  return cityArticleRows(country, city).map((a) => {
    const x = articleOf(a.country, a.city, a.slug);
    return { href: a.href, title: x.h1[0], note: x.h1.slice(1).join(""), icon: x.answer.icon };
  });
}
