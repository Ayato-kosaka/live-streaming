/**
 * **住人・案内役と話したときの言葉**（呼ぶ側の入口。選び方 `pick4.ts`・記録 `said4.ts`・言葉 `pool4.ts` をつなぐ）。
 *
 * 言葉の表は大きいので、島の本体からは `later4.ts` を通して、島が出たあとに読む（読めるまでは前の `talkLines`）。
 *
 * **物語の手順の相手のときは、ここを呼ばない。** 物語の台詞が先（VS-3-1）。
 */

import { readNight } from "@/lib/nightly";
import { clock4 } from "./clock4";
import { fill4, talk4, type Ev4Kind, type Now4 } from "./pick4";
import { poolOf4 } from "./pool4";
import { arrive4, loadSaid4, noteEv4, saveSaid4, type Store4 } from "./said4";

/** 島のいま */
export type Isle4Now = {
  /** 利用者（入っていない人は null）。端末の記録を分けるためだけに使い、外へは送らない */
  uid: string | null;
  /** 建った名所（名前と、開いた時刻） */
  built: readonly { id: string; name: string; at?: number }[];
  /** 島民レベル */
  lv: number;
};

/** 建った名所の札を作る、さかのぼる日数（14日後の言葉が出終わるまで） */
const BUILT_BACK = 17;

/**
 * 1回の会話の言葉（1〜3言）。端末の記録も進める。
 * @param who 住人の `icon` か、案内役の id
 * @param isle 島のいま
 * @param now いま（ミリ秒）
 * @param store 置き場（自己テストが差し替える）
 * @return 言葉（この人の言葉が1つも無ければ空）
 */
export function say4(who: string, isle: Isle4Now, now: number = Date.now(), store?: Store4 | null): string[] {
  const c = clock4(now);
  let rec = arrive4(loadSaid4(isle.uid, store), c.day);
  for (const b of isle.built) {
    if (b.at === undefined) continue;
    const d = clock4(b.at).day;
    if (d <= c.day && c.day - d <= BUILT_BACK) rec = noteEv4(rec, "built", b.name, d);
  }
  const at: Now4 = { who, ...c, at: now, built: isle.built.map((b) => b.id), lv: isle.lv, night: !readNight(new Date(now)).loose };
  const r = talk4(poolOf4(who), at, rec);
  saveSaid4(isle.uid, r.rec, c.day, store);
  return r.words.map((w, i) => fill4(w.text, r.args[i]));
}

/**
 * 島に来たことを書く（島に降りたら1回。`later4.ts` の `landWords4` が呼ぶ）。同じ日の2回目からは何も変わらない。
 * @param uid 利用者
 * @param now いま（ミリ秒）
 * @param store 置き場（自己テストが差し替える）
 */
export function land4(uid: string | null, now: number = Date.now(), store?: Store4 | null): void {
  const { day } = clock4(now);
  const rec = loadSaid4(uid, store);
  if (rec.last !== day) saveSaid4(uid, arrive4(rec, day), day, store);
}

/**
 * 自分がしたことの札を足す（来た日も書く。話さずに料理や旅だけをした日も、島に来た日）（操作の答えを受け取った所で呼ぶ）。
 * @param uid 利用者
 * @param kind 旅から帰った・初めての料理・こがした
 * @param name 街・料理の、画面に出す名前
 * @param now いま（ミリ秒）
 * @param store 置き場（自己テストが差し替える）
 */
export function did4(uid: string | null, kind: Exclude<Ev4Kind, "built" | "away">, name: string, now: number = Date.now(), store?: Store4 | null): void {
  const { day } = clock4(now);
  saveSaid4(uid, noteEv4(arrive4(loadSaid4(uid, store), day), kind, name, day), day, store);
}
