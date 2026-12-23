/**
 * **行動への返事を、口の答えから組む。**（VU-45。島の画面 `Isle4.tsx` が、操作の答えを受け取った所で呼ぶ）
 *
 * - 品を手に入れた: 持ち物（`view.bag`）の前と後を比べ、増えた品を「トマト +1」で（品のイラストが持ち物のボタンへ飛ぶ）
 * - 経験値が入った: 答えの中の趣味の経験値（旅の受け取りなど）を「旅歩き +30」で（趣味のアイコンつき）
 * - 名所が進んだ: 進んだ名所の絵と「+25」「+5」を1枚で（VU-31-1。最初の品のすぐ次に並べる）
 * - デイリー依頼を達成した: 「トマトを4こ拾う　達成」と報酬の数（2秒）
 * - 第8話から先の話を終えた: 「第8話のお礼」と報酬の数（VS-27）
 * - 島民レベル・趣味の習熟度が上がった: 短い祝いのあと、増えたもののカード（島民レベルの表 `view.levels` の行から）
 *
 * 字は遊ぶ人の言葉だけ（VU-8）。断りの字（`WHY4`）も、仕組みの言い方を出さない。
 */

import { UI_ART } from "../../art";
import type { Hobby4, Progress4, Quest4, View4 } from "../api4";
import type { Gain4, Notice4 } from "../ui/notice";
import { questLine4 } from "../quest4";
import { CHAPTERS } from "../story/script";
import { gotLines4, type WhereView4 } from "../story/whereNext";
import { FEATURE4 } from "./feature4";
import { hobbyGainRows4, type HobbyRow4 } from "./hobby/hobby4";
import { dailyLook4, HOBBY_LINE4, HOBBY_NAME4, iconSrc4, itemLook4 } from "./table4";

/** スタミナの印（左上のスタミナの帯 `Hud4.tsx` と同じ稲妻）。前は島民レベルのメダルを借りていて、何が増えたか絵で分からなかった */
const STAMINA_ART4 = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#fff3c4"/><path d="M27 7 12 27.5h10L20 41l17-22H27z" fill="#f59a1b"/></svg>')}`;

/** 断りの理由 → 遊ぶ人に出す1行 */
export const WHY4: Record<string, string> = {
  signin: "ログインが切れました。ログインしなおすと、続きから遊べます。",
  closed: "いまは遊べません。少し待ってから開き直してください。",
  maintenance: "いまは島の手入れ中です。少し待ってから開き直してください。",
  quota: "うまくいきませんでした。少し待ってから、もう一度押してください。",
  "bad-request": "うまくいきませんでした。もう一度押してください。",
  locked: "まだ始めていない趣味です。",
  "not-now": "まだ戻っていないみたい。少し待ってね。",
  stamina: "スタミナが足りません。",
  "stamina-guard": "うまくいきませんでした。もう一度押してください。",
  level: "旅歩きのレベルが上がると行けます。",
  full: "いまは待てる荷物がいっぱいです。受け取ってから、次の旅に出てね。",
  "not-yet": "その荷物は、まだ届いていません。",
  "no-trip": "その荷物は、もう受け取っています。",
  /* 届いて済んだのに、返事だけが消えていることがある。「届きませんでした」と言い切らない（`lost4.ts`） */
  down: "電波が弱いようです。つながったら、届いたかを確かめます。",
  /* くらしを読めていない（押す物はまだ出ていない。つながったら自分で読み直す） */
  unread: "島を読み込めません。つながったら、続きを出します。",
  coins: "コインが足りません。",
  active: "同じ効き目が続いています。",
  "no-item": "持っていません。",
  "queue-full": "いまはこれ以上入れられません。仕上がってから、また入れてね。",
  "no-done": "仕上がった動画は、まだありません。",
  started: "作り始めたものは、もどせません。",
  "listing-limit": "いまは売りに出せる数がいっぱいです。売れるか取り下げると、また出せます。",
  "claim-first": "先に「出している物」で、売れた分と売れ残りを受け取ってください。",
  jewels: "ジュエルが足りません。",
  ticket: "広告を最後まで見られませんでした。もう一度どうぞ。",
  "ad-limit": "いまは、これ以上早められません。少し待ってね。",
  "ad-off": "いまは広告を出せません。",
  "no-target": "もう終わっています。開き直してね。",
  "no-play": "もう終わっています。開き直してね。",
  settled: "もう終わっています。開き直してね。",
  "not-owned": "まだ持っていません。",
  "not-worn": "いまは身につけていません。",
  "not-built": "島に名所が建つと、できるようになります。",
  "no-character": "その姿は、まだ選べません。",
  "no-landmark": "まだ、遠くに何も見えません。",
  "no-chance": "天候が悪くて、いまはよく見えません。",
  "no-art": "その姿は、まだ選べません。",
  "no-material": "材料が足りません。",
  "no-pet": "その子はいません。",
  "not-started": "まだ始まっていません。",
  "not-done": "まだできあがっていません。",
  already: "もう済んでいます。",
  owned: "それは、もう持っています。",
  gone: "もうありません。開き直してね。",
  seat: "その席は、いま空いていません。",
  wrong: "ちがうみたい。もう一度見てみてね。",
};
/** もう終わっている1回に、続きを送ったとき（コンロ・撮影・飲食店） */
const COOK_WHY4 = { "no-play": "そのコンロは空いています。" };
const PHOTO_WHY4 = { "no-play": "この回は、もう撮り終わっています。もう一度のぞいてみてね。" };
const DINE_WHY4 = { "no-play": "このお店の問題は、もう終わっています。席を選び直してね。" };
/** 同じ理由でも、操作によって言い方が変わるもの（`full` は旅では「待てる荷物がいっぱい」、食べるでは「おなかがいっぱい」） */
const WHY_ACT4: Record<string, Record<string, string>> = {
  "cook.show": COOK_WHY4,
  "cook.step": COOK_WHY4,
  "cook.end": COOK_WHY4,
  "cook.start": COOK_WHY4,
  "photo.shoot": PHOTO_WHY4,
  "photo.finish": PHOTO_WHY4,
  "gourmet.answer": DINE_WHY4,
  "gourmet.finish": DINE_WHY4,
  "dish.eat": { full: "おなかがいっぱい。島で揺するか掘ると、おなかがすくよ。", "no-item": "その料理は、もう持っていません。" },
};
/**
 * 断りの1行。
 * @param why 口の断りの理由
 * @param type 送った操作（同じ理由の言い分けに使う）
 * @return 遊ぶ人に出す1行
 */
export const why4 = (why: string, type?: string): string => (type ? WHY_ACT4[type]?.[why] : undefined) ?? WHY4[why] ?? "うまくいきませんでした。もう一度押してください。";

/** 答えの中の、趣味の経験値の欄（欄の名前 → 趣味） */
const XP_OF: Record<string, Hobby4> = { trip: "travel", cooked: "cook", dined: "gourmet", photo: "photo", cared: "pet", fed: "pet" };

/** 品の知らせは、1回の操作で3つまで（残りは「ほか n 種類」） */
const ITEM_MAX = 3;

/** 答えの中の、名所の進み（前の口は返さない） */
export const questOf4 = (got: Record<string, unknown> | undefined): Quest4[] => (Array.isArray(got?.quest) ? (got.quest as Quest4[]) : []);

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

  /* 名所が進んだ（品の知らせの隣に並ぶように、2枚目に置く） */
  const quest = questLine4(questOf4(got));
  if (quest.length) notices.splice(Math.min(1, notices.length), 0, { text: "", quest, ms: 1800 });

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
    const done = (next.daily?.tasks ?? []).filter((t) => p.daily.includes(t.id)).map(dailyLook4);
    const what = done.length ? `${done[0].what}${done.length > 1 ? ` ほか${done.length - 1}件` : ""}　達成` : "デイリー依頼 達成";
    notices.push({
      text: r ? `${what}\nコイン +${r.coins * p.daily.length}・島民経験値 +${r.xp * p.daily.length}` : what,
      art: done[0]?.art || iconSrc4("daily"),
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
