/**
 * **行動への返事を、口の答えから組む。**（VU-45。島の画面 `Isle4.tsx` が、操作の答えを受け取った所で呼ぶ）
 *
 * - 品を手に入れた: 持ち物（`view.bag`）の前と後を比べ、増えた品を「トマト +1」で（品のイラストが持ち物のボタンへ飛ぶ）
 * - 経験値が入った: 答えの中の趣味の経験値（旅の受け取りなど）を「旅歩き +30」で（趣味のアイコンつき）
 * - デイリー依頼を達成した: 「デイリー依頼 達成」と報酬の数（2秒）
 * - 第8話から先の話を終えた: 「第8話のお礼」と報酬の数（VS-27）
 * - 島民レベル・趣味の習熟度が上がった: 短い祝いのあと、増えたもののカード（島民レベルの表 `view.levels` の行から）
 *
 * 字は遊ぶ人の言葉だけ（VU-8）。断りの字は `../why4.ts` の1枚が持つ。
 */

import { UI_ART } from "../../art";
import type { Hobby4, Progress4, View4, Why4 } from "../api4";
import { why4 as sayWhy4, type Op4 } from "../why4";
import type { Gain4, Notice4 } from "../ui/notice";
import { CHAPTERS } from "../story/script";
import { gotLines4, type WhereView4 } from "../story/whereNext";
import { FEATURE4 } from "./feature4";
import { hobbyGainRows4, type HobbyRow4 } from "./hobby/hobby4";
import { HOBBY_LINE4, HOBBY_NAME4, iconSrc4, itemLook4 } from "./table4";

/** スタミナの印（左上のスタミナの帯 `Hud4.tsx` と同じ稲妻）。前は島民レベルのメダルを借りていて、何が増えたか絵で分からなかった */
const STAMINA_ART4 = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#fff3c4"/><path d="M27 7 12 27.5h10L20 41l17-22H27z" fill="#f59a1b"/></svg>')}`;

/** 操作の名前を渡さない前の呼び方で、操作ごとに意味の変わる理由をどの操作の字で言うか（前の画面と同じ字） */
const LOOSE4: Record<string, Op4> = { "not-now": "gather", full: "trip.go", "not-yet": "trip.take", "no-item": "market.list", owned: "recipe.buy", "not-done": "cook.end" };

/**
 * 断りの1行（**前の呼び方。** 字は `../why4.ts` の1枚。新しく書く所は `why4(操作, 理由)` を使う。
 * 残りの数は `gamev4_why_selftest.mjs` の足 callers が数える）。
 * @param why 口の断りの理由
 * @param type 送った操作
 * @return 遊ぶ人に出す1行
 */
export const why4 = (why: string, type?: string): string => sayWhy4((type ?? LOOSE4[why] ?? "region.go") as Op4, why as Why4);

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
    /* いちばん大きいのは、始められる趣味（大きい絵と、先生の一言）。使えるようになった所は小さい絵で横に並べる */
    for (const h of row?.hobbies ?? []) if (p?.unlocked.includes(h) || row?.pick !== "one") rows.push({ as: "lead", art: iconSrc4(h), label: `${HOBBY_NAME4[h]}が始められます`, note: row?.hobbies.length === 1 ? HOBBY_LINE4[h] : undefined });
    for (const f of row?.features ?? []) rows.push({ as: "tile", art: FEATURE4[f]?.art ?? iconSrc4("level"), label: FEATURE4[f]?.name ?? f });
    if (row && row.stamina.to > row.stamina.from) rows.push({ art: STAMINA_ART4, label: `スタミナの上限 ${row.stamina.from} → ${row.stamina.to}` });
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

  /* 受け取った中身を、次にどこで使うか（VU-94。受け取った手順のすぐあとに、行く場所を1行で） */
  if (prev?.story && next.story) {
    for (const g of gotLines4(prev.story.done, next.story.done, next as WhereView4)) notices.push({ text: g.line, art: iconSrc4(g.hobby), tone: "done", ms: 4000 });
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
      text: r ? `デイリー依頼 達成\nコイン +${r.coins * p.daily.length}・島民経験値 +${r.xp * p.daily.length}` : "デイリー依頼 達成",
      art: iconSrc4("daily"),
      tone: "done",
      ms: 2000,
    });
  }
  return { notices, gains };
}

/** 返事が消えていた操作が、届いていた・届いていなかった（`lost4.ts`） */
export const LANDED4 = "さっきの分は、届いていました。";
export const MISSED4 = "さっきの分は、届いていませんでした。もう一度押してください。";

/** 日が替わったときの1行（デイリー依頼・店の品・広告の回数は、日の切れ目で替わる） */
export const NEW_DAY4 = "新しい依頼が届いたよ。";
