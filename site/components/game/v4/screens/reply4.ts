/**
 * **行動への返事を、口の答えから組む。**（VU-45。島の画面 `Isle4.tsx` が、操作の答えを受け取った所で呼ぶ）
 *
 * - 品を手に入れた: 持ち物（`view.bag`）の前と後を比べ、増えた品を「トマト +1」で（品のイラストが持ち物のボタンへ飛ぶ）
 * - 経験値が入った: 答えの中の趣味の経験値（旅の受け取りなど）を「旅歩き +30」で（趣味のアイコンつき）
 * - デイリー依頼を達成した: 「デイリー依頼 達成」と報酬の数（2秒）
 * - 第8話から先の話を終えた: 「第8話のお礼」と報酬の数（VS-27）
 * - 島民レベル・趣味の習熟度が上がった: 短い祝いのあと、増えたもののカード（島民レベルの表 `view.levels` の行から）
 *
 * 字は遊ぶ人の言葉だけ（VU-8）。断りの字（`WHY4`）も、仕組みの言い方を出さない。
 */

import { UI_ART } from "../../art";
import type { Hobby4, Progress4, View4 } from "../api4";
import type { Gain4, Notice4 } from "../ui/notice";
import { CHAPTERS } from "../story/script";
import { gotLines4, type WhereView4 } from "../story/whereNext";
import { FEATURE4 } from "./feature4";
import { hobbyGainRows4, type HobbyRow4 } from "./hobby/hobby4";
import { HOBBY_NAME4, iconSrc4, itemLook4 } from "./table4";

/** 断りの理由 → 遊ぶ人に出す1行 */
export const WHY4: Record<string, string> = {
  signin: "ログインすると遊べます。",
  closed: "いまは遊べません。少し待ってから開き直してください。",
  maintenance: "いまは島の手入れ中です。少し待ってから開き直してください。",
  quota: "うまくいきませんでした。少し待ってから、もう一度押してください。",
  "bad-request": "うまくいきませんでした。もう一度押してください。",
  locked: "まだ始めていない趣味です。",
  "not-now": "まだ戻っていないみたい。少し待ってね。",
  stamina: "スタミナが足りません。",
  "stamina-guard": "うまくいきませんでした。もう一度押してください。",
  level: "旅歩きのレベルが上がると行けます。",
  full: "いまは旅に出せる人がいっぱいです。帰った旅を受け取ってからね。",
  "not-yet": "その旅は、まだ帰っていません。",
  "no-trip": "その旅は、もう受け取っています。",
  down: "島に届きませんでした。電波の良いところで、もう一度押してください。",
  coins: "コインが足りません。",
  limit: "今日の分はおしまい。また明日。",
  active: "同じ効き目が続いています。",
  "no-item": "持っていません。",
  "queue-full": "いまはこれ以上入れられません。仕上がってから、また入れてね。",
  "no-done": "仕上がった動画は、まだありません。",
  started: "作り始めたものは、もどせません。",
  "listing-limit": "いまは売りに出せる数がいっぱいです。",
};
export const why4 = (why: string) => WHY4[why] ?? "うまくいきませんでした。もう一度押してください。";

/** 答えの中の、趣味の経験値の欄（欄の名前 → 趣味） */
const XP_OF: Record<string, Hobby4> = { trip: "travel", cooked: "cook", dined: "gourmet", photo: "photo", cared: "pet", fed: "pet" };

/** 品の知らせは、1回の操作で3つまで（残りは「ほか n 種類」） */
const ITEM_MAX = 3;

/**
 * 1回の操作の返事。
 * @param prev 操作の前の答え（無ければ品の知らせを出さない）
 * @param next 操作の後の答え
 * @param got 操作で起きたこと（`Res4` の `got`）
 * @return 知らせと祝い
 */
export function replyOf4(prev: View4 | null, next: View4, got: Record<string, unknown> | undefined): { notices: Notice4[]; gains: Gain4[] } {
  const notices: Notice4[] = [];
  const gains: Gain4[] = [];
  const p = got?.progress as Progress4 | undefined;

  /* 島民レベルが上がった（いちばん先。祝い → 増えたもののカード） */
  for (const lv of p?.levels ?? []) {
    const row = next.levels?.find((r) => r.level === lv);
    const rows: Gain4["rows"] = [];
    for (const h of row?.hobbies ?? []) if (p?.unlocked.includes(h) || row?.pick !== "one") rows.push({ art: iconSrc4(h), label: `${HOBBY_NAME4[h]}が始められます` });
    for (const f of row?.features ?? []) rows.push({ art: FEATURE4[f]?.art ?? iconSrc4("level"), label: FEATURE4[f]?.name ?? f });
    if (row && row.stamina.to > row.stamina.from) rows.push({ art: iconSrc4("level"), label: `スタミナの上限 ${row.stamina.from} → ${row.stamina.to}` });
    if (row?.coins) rows.push({ art: UI_ART.coin, label: `コイン +${row.coins.toLocaleString("ja-JP")}` });
    gains.push({ title: `島民レベル ${lv}`, rows });
  }
  /* 趣味の習熟度が上がった（祝い → 増えたもののカード。行は趣味の画面の表 `hobby/hobby4.ts` から） */
  if (prev) {
    for (const h of next.hobbies ?? []) {
      const was = prev.hobbies?.find((x) => x.id === h.id);
      if (was?.open && h.open && h.level > was.level) gains.push({ title: `${HOBBY_NAME4[h.id]} レベル ${h.level}`, rows: hobbyGainRows4(h as HobbyRow4, was.level) });
    }
  }

  /* 品を手に入れた */
  if (prev?.bag && next.bag) {
    const before = new Map(prev.bag.items.map((it) => [it.key, it.n]));
    const up = next.bag.items.filter((it) => it.n > (before.get(it.key) ?? 0));
    for (const it of up.slice(0, ITEM_MAX)) {
      const look = itemLook4(it);
      if (!look.art) continue;
      notices.push({ text: `${look.name} +${it.n - (before.get(it.key) ?? 0)}`, art: look.art, fly: true });
    }
    if (up.length > ITEM_MAX) notices.push({ text: `ほか ${up.length - ITEM_MAX} 種類` });
  }

  /* 趣味の経験値 */
  for (const [k, h] of Object.entries(XP_OF)) {
    const xp = (got?.[k] as { xp?: unknown } | undefined)?.xp;
    if (typeof xp === "number" && xp > 0) notices.push({ text: `${HOBBY_NAME4[h]} +${xp}`, art: iconSrc4(h) });
  }

  /* 受け取った中身を、次にどこで使うか（VU-68。受け取った手順のすぐあとに、行く場所を1行で） */
  if (prev?.story && next.story) {
    for (const line of gotLines4(prev.story.done, next.story.done, next as WhereView4)) notices.push({ text: line, tone: "done", ms: 4000 });
  }

  /* 話を終えた報酬（第8話から先。VS-27） */
  if (p?.chapter) {
    notices.push({
      text: `${CHAPTERS[p.chapter.id]?.no ?? "物語"}のお礼　コイン +${p.chapter.coins}・島民経験値 +${p.chapter.xp}`,
      art: UI_ART.coin,
      tone: "done",
      ms: 2000,
    });
  }

  /* デイリー依頼を達成した */
  if (p?.daily.length) {
    const r = next.daily?.reward;
    notices.push({
      text: r ? `デイリー依頼 達成　コイン +${r.coins * p.daily.length}・島民経験値 +${r.xp * p.daily.length}` : "デイリー依頼 達成",
      art: iconSrc4("daily"),
      tone: "done",
      ms: 2000,
    });
  }
  return { notices, gains };
}

/**
 * 次に何かが戻る時刻（スタミナの次の1つ・採集のポイント。読み直す合図）。欄が無くても投げない。
 * @param v 口の答え
 * @return 時刻（無ければ null）
 */
export function nextChange4(v: View4): number | null {
  const at = [v.stamina?.nextAt, v.gather?.waiting?.pick?.nextAt, v.gather?.waiting?.shake?.nextAt].filter((x): x is number => typeof x === "number");
  return at.length ? Math.min(...at) : null;
}
