/**
 * **行動への返事を、口の答えから組む。**（VU-45。島の画面 `Isle4.tsx` が、操作の答えを受け取った所で呼ぶ）
 *
 * - 品・コインが増えた: 答えの前と後を比べ、「トマト +1」「コイン +4」を1度だけ（品のイラストが持ち物のボタンへ飛ぶ）
 * - 趣味の経験値・市場・アプリ・物語の受け取り・島民レベル・デイリー依頼: 口の答え `got` の欄ごとの言い方（`SAY_GOT4`）
 * - 名所が進んだ: 進んだ名所の絵と「+25」「+5」を1枚で（VU-31-1。最初の品のすぐ次に並べる）
 * - 趣味の習熟度が上がった: 短い祝いのあと、増えたもののカード
 *
 * 字は遊ぶ人の言葉だけ（VU-8）。断りの字は `../why4.ts` の1枚が持つ。
 */

import { appBySlug } from "@/content/apps";
import type { Got4 } from "../../../../../functions/src/game/v4/got4";
import { UI_ART } from "../../art";
import type { Hobby4, Progress4, Quest4, View4, Why4 } from "../api4";
import type { Gain4, Notice4 } from "../ui/notice";
import { questLine4 } from "../quest4";
import { CHAPTERS } from "../story/script";
import { gotLines4, type WhereView4 } from "../story/whereNext";
import { featuresOf4 } from "./feature4";
import { hobbyGainRows4, type HobbyRow4 } from "./hobby/hobby4";
import { dailyLook4, HOBBY_LINE4, HOBBY_NAME4, iconSrc4, itemLook4 } from "./table4";

/** スタミナの印（左上のスタミナの帯 `Hud4.tsx` と同じ稲妻）。前は島民レベルのメダルを借りていて、何が増えたか絵で分からなかった */
const STAMINA_ART4 = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"><circle cx="24" cy="24" r="22" fill="#fff3c4"/><path d="M27 7 12 27.5h10L20 41l17-22H27z" fill="#f59a1b"/></svg>')}`;

/** 品の知らせは、1回の操作で3つまで（残りは「ほか n 種類」） */
const ITEM_MAX = 3;
const jp = (n: number) => n.toLocaleString("ja-JP");

/** 答えの中の、名所の進み（前の口は返さない） */
export const questOf4 = (got: Record<string, unknown> | undefined): Quest4[] => (Array.isArray(got?.quest) ? (got.quest as Quest4[]) : []);

/** 答えの前と後 */
type Turn4 = { prev: View4 | null; next: View4 };
type Said4 = { notices?: Notice4[]; gains?: Gain4[] };
/**
 * 起きたことの言い方。`board` は施設・島の場面が大きく見せる（星・はじめて・荷物の中身）。`diff` は品とコインの増減で、
 * 下の `replyOf4` が答えの前と後を比べて1度だけ言う。`quiet` は言わないと決めたもの
 */
type Way4<K extends keyof Got4> = ((g: NonNullable<Got4[K]>, t: Turn4) => Said4) | "board" | "diff" | "quiet";

/** この画面が名前を持っている趣味か（口だけ新しいあいだに、鍵や「undefined」を字に出さない） */
const known4 = (h: string): h is Hobby4 => Object.hasOwn(HOBBY_NAME4, h);

/** 開いた趣味の行（大きい絵と、先生の一言） */
const openRow4 = (h: Hobby4, note = true): Gain4["rows"][number] => ({ as: "lead", art: iconSrc4(h), label: `${HOBBY_NAME4[h]}が始められます`, note: note ? HOBBY_LINE4[h] : undefined });

/** 進んだもの（島民レベル・開いた趣味・話の報酬・デイリー依頼） */
function sayProgress4(p: Progress4, { next }: Turn4): Said4 {
  const gains: Gain4[] = [];
  const notices: Notice4[] = [];
  const told = new Set<Hobby4>();
  /* 島民レベルが上がった（いちばん先。祝い → 増えたもののカード） */
  for (const lv of p.levels ?? []) {
    const row = next.levels?.find((r) => r.level === lv);
    const rows: Gain4["rows"] = [];
    /* いちばん大きいのは、始められる趣味（大きい絵と、先生の一言）。使えるようになった所は小さい絵で横に並べる */
    for (const h of row?.hobbies ?? []) {
      if (!known4(h)) continue;
      if (!p.unlocked.includes(h) && row?.pick === "one") continue;
      told.add(h);
      rows.push(openRow4(h, row?.hobbies.length === 1));
    }
    for (const f of featuresOf4(row?.features)) rows.push({ as: "tile", art: f.art ?? iconSrc4("level"), label: f.name });
    if (row && row.stamina.to > row.stamina.from) rows.push({ art: STAMINA_ART4, label: `スタミナの上限 ${row.stamina.from} → ${row.stamina.to}` });
    if (row?.coins) rows.push({ art: UI_ART.coin, label: `コイン +${jp(row.coins)}` });
    gains.push({ title: `島民レベル ${lv}`, rows });
  }
  /* レベルが上がらずに開いた趣味（自分で選んだ）。前はレベルの行の中でしか見ず、選んでも何も出なかった */
  for (const h of p.unlocked) if (!told.has(h) && known4(h)) gains.push({ title: `${HOBBY_NAME4[h]}`, rows: [openRow4(h)] });
  /* 話を終えた報酬（第8話から先。VS-27） */
  if (p.chapter) notices.push({ text: `${CHAPTERS[p.chapter.id]?.no ?? "物語"}のお礼　コイン +${p.chapter.coins}・島民経験値 +${p.chapter.xp}`, art: UI_ART.coin, tone: "done", ms: 2000 });
  /* デイリー依頼を達成した */
  if (p.daily.length) {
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
  return { gains, notices };
}

/** 市場（品とコインの増減は `diff` と同じ所が言う。ここは、増減だけでは分からないことだけ） */
function sayMarket4(m: NonNullable<Got4["market"]>): Said4 {
  const one = (text: string): Said4 => ({ notices: [{ text, tone: "done" }] });
  switch (m.did) {
    case "list":
      return one(`${m.n}こを売りに出した`);
    case "cancel":
      return one(m.n > 0 ? "取り下げて、持ち物に戻した" : "売り場から下げた");
    case "claim":
      return m.n > 0 ? one("売れ残りを持ち物に戻した") : {};
    case "buy":
      return m.want && m.n < m.want ? one(`${m.want}こ頼んで、${m.n}こ買えました`) : {};
  }
}

/**
 * **操作で起きたことの、言い方の表。** 口の `Got4` に欄を足すと、ここに言い方を書くまで型検査が通らない
 * （読まれない欄が残らない）。並びは知らせの出る順
 */
export const SAY_GOT4 = {
  xp: (g) => ({ notices: (Object.entries(g) as [Hobby4, number][]).filter(([h]) => known4(h)).map(([h, n]) => ({ text: `${HOBBY_NAME4[h]} +${n}`, art: iconSrc4(h) })) }),
  market: sayMarket4,
  used: (g) => ({ notices: [{ text: `${appBySlug(g.app)?.name ?? "アプリ"}を使った`, art: appBySlug(g.app)?.logo ?? null, tone: "done" }] }),
  /* 受け取った中身を、次にどこで使うか（VU-94。受け取った手順のすぐあとに、行く場所を1行で）。章の終わりの一言は物語の層が言う */
  story: (_g, { prev, next }) => ({
    notices: prev?.story && next.story ? gotLines4(prev.story.done, next.story.done, next as WhereView4, prev.story.open).map((g) => ({ text: g.line, art: iconSrc4(g.hobby), tone: "done", ms: 4000 })) : [],
  }),
  progress: sayProgress4,
  /* 名所の進みは、品の知らせのすぐ次に並べる（`replyOf4`） */
  quest: "diff",
  gathered: "diff",
  bought: "diff",
  sold: "diff",
  trip: "board",
  sent: "board",
  boost: "board",
  ad: "board",
  ads: "quiet",
  jewels: "board",
  cook: "board",
  cooked: "board",
  ate: "quiet",
  entered: "board",
  /* のぞいた店と、早く来た店は、街の場面（窓ごしの一皿・煙）が見せる */
  peeked: "board",
  called: "board",
  answered: "board",
  dined: "board",
  started: "board",
  shot: "board",
  photo: "board",
  adopted: "board",
  cared: "board",
  fed: "board",
  wear: "board",
  edit: "board",
  unveiled: "board",
  region: "board",
  resting: "board",
  again: "quiet",
  /* 選んだ趣味の祝いは、開いた趣味（`progress.unlocked`）が言う */
  chose: "quiet",
  tip: "quiet",
  reset: "quiet",
  ev: "quiet",
} satisfies { [K in keyof Got4]-?: Way4<K> };

/** 板がコインの数を大きく見せる分（知らせで2度言わない） */
const boardCoins4 = (g: Got4): number => (g.trip?.coins ?? 0) + (g.edit?.taken?.coins ?? 0);

/**
 * 珍品を売ったときだけ、コインの知らせに品の絵と名前を添える（280コインの品が、4コインの野菜と同じ返事だった）。同じ品を
 * 続けて売れば、1枚のまま数が足される（`noticeQueue.ts` の `sumOf4`）。
 * @return 差し替える字と絵（珍品を売っていなければ空）
 */
function soldRare4(prev: View4 | null, got: Got4, coin: number): Partial<Notice4> {
  const key = got.sold?.key;
  const it = key?.startsWith("r:") ? prev?.bag?.items.find((x) => x.key === key) : undefined;
  const look = it && itemLook4(it);
  return look?.art ? { text: `${look.name}\nコイン +${jp(coin)}`, art: look.art } : {};
}

/**
 * 1回の操作の返事。**品・コイン・経験値が増えたことを言うのは、ここだけ**（施設の画面は自分で「+n」を出さない。2か所が
 * 言うと、同じ種類の知らせは足し合わさって2倍の数になる）。
 * @param prev 操作の前の答え（無ければ品とコインの知らせを出さない）
 * @param next 操作の後の答え
 * @param raw 操作で起きたこと（`Res4` の `got`）
 * @param lost 返事が消えていて、あとで届いていたと分かった操作（板は開かないので、板が見せるコインもここで言う）
 * @return 知らせと祝い
 */
export function replyOf4(prev: View4 | null, next: View4, raw: Got4 | Record<string, unknown> | undefined, lost = false): { notices: Notice4[]; gains: Gain4[] } {
  const got = (raw ?? {}) as Got4;
  const notices: Notice4[] = [];
  const said = (Object.keys(SAY_GOT4) as (keyof Got4)[]).map((k) => {
    const way = SAY_GOT4[k] as Way4<typeof k>;
    return typeof way === "function" && got[k] != null ? (way as (g: unknown, t: Turn4) => Said4)(got[k], { prev, next }) : {};
  });
  const gains: Gain4[] = said.flatMap((x) => x.gains ?? []);
  if (prev) {
    /* 趣味の習熟度が上がった（祝い → 増えたもののカード。行は趣味の画面の表 `hobby/hobby4.ts` から） */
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
      notices.push({ text: `${look.name} +${it.n - (before.get(it.key) ?? 0)}`, art: look.art, item: it.key, star: it.star, fly: true });
    }
    if (up.length > ITEM_MAX) notices.push({ text: `ほか ${up.length - ITEM_MAX} 種類` });
  }
  /* 名所が進んだ（品の知らせの隣に並ぶように、2枚目に置く。`SAY_GOT4` の `quest`） */
  const quest = questLine4(questOf4(got as Record<string, unknown>));
  if (quest.length) notices.splice(Math.min(1, notices.length), 0, { text: "", quest, ms: 1800 });
  /* コインが増えた（レベル・デイリー・話の報酬は、それぞれのカードと知らせが数を言う） */
  const coin = prev && typeof prev.coins === "number" && typeof next.coins === "number" ? next.coins - prev.coins - (got.progress?.coins ?? 0) - (lost ? 0 : boardCoins4(got)) : 0;
  if (coin > 0) notices.push({ text: `コイン +${jp(coin)}`, art: UI_ART.coin, tone: "done", ...soldRare4(prev, got, coin) });
  notices.push(...said.flatMap((x) => x.notices ?? []));
  return { notices, gains };
}

/** 返事が消えていた操作が、届いていた・届いていなかった（`lost4.ts`） */
export const LANDED4 = "さっきの分は、届いていました。";
export const MISSED4 = "さっきの分は、届いていませんでした。もう一度押してください。";

/** 日が替わったときの1行（デイリー依頼・店の品・広告の回数は、日の切れ目で替わる） */
export const NEW_DAY4 = "新しい依頼が届いたよ。";
