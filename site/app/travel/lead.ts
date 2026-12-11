/**
 * 「歩いた国」の面の頭（`./parts.tsx` の `MapHead`）が「いま」を言うのに引く答え。
 *
 * **焼くとき（`BUILT_AT`）も、画面が出たあと（`new Date()`）も、ここ1本で引く。**
 * 2つの字が食い違ってよいのは、焼いた日と読んだ日が違うときだけ。
 * 見張りは `site/selftest/travellead_selftest.mjs`。
 *
 * React を持たない1枚に分けてあるのは、その見張りが node でここをそのまま呼ぶため。
 */
import { tripPageOf } from "@/content/trip";
import { stayNow, travelNow, type StayNow, type TravelNow } from "@/lib/stay";
import { stayHere } from "@/lib/stayHere";

export type MapLead = {
  /** いま歩いている旅。いる国が引けるあいだは `null`（`travelNow`） */
  trip: TravelNow | null;
  /** いまいる国。旅に出たら `null`（`stayNow`） */
  stay: StayNow | null;
  /** 旅の名前から送る先。旅の面を持たない章では `null` */
  dest: string | null;
  /** 「◯◯まで来ました」の国。滞在の表の［いまここ］の国 */
  region: string;
};

/**
 * その瞬間の、面の頭の答え。
 *
 * **「◯◯まで来ました」の国は、島の［いまここ］（`lib/stayHere.ts` の `stayHere`）をそのまま言う。**
 * 前はここが自前で滞在の表を引き、日を旅の暦（`content/chapters.ts` の `tripDate`。UTC+2）で切っていた。
 * 島の［いまここ］と毎晩の焼き直し（`python/stays.py`）は日本時間で切る（`docs/island-standards.md` §28.2）ので、
 * 国を移る日の日本時間 00:00〜07:00 は、表紙が「いま クロアチア」、この面が「セルビアまで来ました」と割れた。
 * 旅の暦の0時（22:00 UTC）は毎晩の焼き直しが走る時刻のまん中に落ちるので、焼いた字と画面の字も割れた
 * （2026-12-11、重い見張りの preclaim が赤。`docs/island-misses.md` #376）。
 *
 * 国の名前は滞在の表から引く（歩き終わった国の表 `COUNTRIES` ではなく）。いま歩いている国
 * （記録をまだ持たない国）まで言うため。地域（「コーカサス」）では言わない（`docs/spec/model.md` M-5）。
 */
export function mapLead(at: Date): MapLead {
  const trip = travelNow(at);
  return { trip, stay: stayNow(at), dest: tripPageOf(trip?.slug), region: stayHere(at)?.countryName ?? "" };
}
