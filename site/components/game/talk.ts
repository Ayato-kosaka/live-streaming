/**
 * **住人と話す（近景だけ。0053 決定5・interaction.md 4章）の、言葉の選びかた。**
 *
 * 前の島（`components/island/villagers.ts` の `talkTo`）の選び方を、島の形に依らない形で写したもの。
 * 前の島は住人1人ずつに「並び」を持たせて、吹き出しに1言ずつ出していた。島のゲームは会話の板で
 * 1回に3言まで話すので、並びをここ（ページのあいだ）に持ち、1回ぶんを束で返す。
 *
 * - 並びは住人ごとにシャッフルし、**一周するまで同じ話をしない**（前の島と同じ）
 * - 「はじめまして」「久しぶり」の挨拶は**1ページで1回だけ**。要るかどうかは前の島と同じ
 *   `greetingNow()`（鍵 `ayato-island-met` を共有する。前の島で挨拶した人に、ここでもう一度言わない）
 * - **島の出来事を話す**（レビュー第1周）: 建った名所があるとき、3言のうち1言をそのうわさ（`LANDMARK_RUMORS`）に、
 *   工事中の建物だけがあるときは工事のうわさ（`BUILDING_RUMORS`。何が建つかは言わない）にする
 * - **絵文字と名前の手がかりを含む言葉は出す前に捨てる**（`content/chatter.ts` の決まり 5・6 を、
 *   書く人の注意だけに頼らないため）。名前そのものは手元に無いので、ハンドル（`@`）と
 *   チャンネルの id の形だけを見る
 */

import { BUILDING_RUMORS, CHAPTER_RUMORS, COMMON_GREET, COMMON_HOURS, COMMON_LINES, COMMON_TRIP, LANDMARK_RUMORS, VOICES, greetOf, linesOf } from "@/content/chatter";
import { greetingNow } from "@/components/island/villagers";
import { KEEPERS, keeperOf } from "./keepers";

/** 1回の会話で話す言葉の数の上限（4回目の押しで閉じる。interaction.md 4.3） */
export const TALK_LINES = 3;

const PICTO = /\p{Extended_Pictographic}/u;
/** ハンドル（@〜）と YouTube のチャンネルの id（UC＋22字）。名前の手がかりになる字 */
const NAMEISH = /@[\w.-]|UC[\w-]{22}/;

/** 板に出してよい言葉か（空でない・絵文字が無い・名前の手がかりが無い） */
export function sayable(t: string): boolean {
  return t.trim().length > 0 && !PICTO.test(t) && !NAMEISH.test(t);
}

/** 頭の時刻のあいさつ（「こんばんはー。」「おはよう、」「こんにちは！」など。続く句読点・空きまで） */
const HELLO_AT = /^(?:おはよう(?:ございます)?|こんにちは|こんばんは)[ーぁ〜～っ]*[。、！!？?\s　]*/u;
/** 終わりの夜のあいさつ（「〜。おやすみなさい」。「おやすみの日」のような言葉の中の「おやすみ」は残す。前の1字は `$1` で戻す。後読みは使わない: `lib/cut.ts`） */
const NIGHT_END = /(^|[。、！!？?\s　])おやすみ(?:なさい)?[ーぁ〜～]*[。！!]*$/u;
/**
 * **住人は時刻のあいさつを言わない**（頭の「おはよう・こんにちは・こんばんは」と、終わりの「おやすみなさい」を外す）。
 * 島の中の時刻は案内鳥の台本（第1話は「おはよう」）が持つ。住人の言葉は配信のチャットの口調を写しているので夜のあいさつが
 * 多く、案内鳥が「おはよう」と言った直後に住人が「こんばんはー」と言い、同じ時刻にあいさつが食い違った（受入の審査
 * 2026-12-16 `phone-story-c1-folk`）。口調（語尾・のばし）は残し、あいさつの語だけを外す。外して何も残らなければ空
 * @param t 元の言葉
 * @return 時刻のあいさつを外した言葉
 */
export function timeless(t: string): string {
  return t.replace(HELLO_AT, "").replace(NIGHT_END, "$1").trim();
}

/** 言葉の切れ目（語）。無い環境（古い端末）では切らない */
const WORDS: Intl.Segmenter | null = typeof Intl !== "undefined" && "Segmenter" in Intl ? new Intl.Segmenter("ja", { granularity: "word" }) : null;
/** 前の塊に付ける字（閉じのかっこ・句読点・のばし） */
const TAIL = /^[、。，．！？!?」』）)\]】ー〜～…・]+$/u;
/** 文の切れ目（このあとのひらがなは、新しい塊の頭） */
const STOP_END = /[、。，．！？!?]$/u;
const KANA_ONLY = /^[\p{Script=Hiragana}ー]+$/u;
const DIGITS_END = /[0-9０-９]$/u;
/** 次の語と同じ塊にする頭（「お久しぶり」の「お」、「この場所」の「この」） */
const LEAD = /^(?:お|ご|この|その|あの|どの|こんな|そんな|あんな)$/u;
/** 開いたまま閉じていないかっこの数 */
const opened = (s: string) => (s.match(/[「『（(【]/gu)?.length ?? 0) - (s.match(/[」』）)】]/gu)?.length ?? 0);
/** 1つの塊の字数の上限（会話の板の1行は、幅 360 のスマホで 11 字前後。これより長い塊は、板が中で折る） */
export const PHRASE_MAX = 11;
/**
 * **会話の板の言葉を、折ってよい塊に分ける**（文節のような塊。板は塊と塊のあいだでだけ折る）。
 * 前は字のどこでも折れて「見るとい／いよ」と語の中で切れた（受入の審査 2026-12-16 `phone-story-c1-folk`）。
 * 語（`Intl.Segmenter`）を並べ、ひらがなだけの語（助詞・送りがな・語尾）・閉じのかっこ・句読点は前の塊に付け、
 * 開いたかっこの中・「お」「この」のような頭（これは前に付けず、新しい塊の頭）・数字のあとの漢字（「12日間」）は次の語と同じ塊にする。句読点のあとは新しい塊。
 * 付けると `PHRASE_MAX` を越えるときは語の切れ目で分ける（閉じのかっこ・句読点は越えても前に付ける）。塊をつなぐと元の言葉
 * @param t 言葉
 * @return 塊（Segmenter が無ければ言葉そのもの1つ）
 */
export function talkPhrases(t: string): string[] {
  if (!WORDS || !t) return t ? [t] : [];
  const out: string[] = [];
  for (const { segment: w } of WORDS.segment(t)) {
    const last = out.length ? out[out.length - 1] : "";
    const tail = TAIL.test(w);
    const glue =
      out.length > 0 &&
      (tail ||
        opened(last) > 0 ||
        LEAD.test(last) ||
        (KANA_ONLY.test(w) && !LEAD.test(w) && !STOP_END.test(last)) ||
        (DIGITS_END.test(last) && /^[\p{Script=Han}\p{Script=Katakana}]/u.test(w)));
    if (glue && (tail || last.length + w.length <= PHRASE_MAX)) out[out.length - 1] = last + w;
    else out.push(w);
  }
  return out;
}

/** 住人ごとの並び（シャッフルした添字と、次に話す位置）。ページを開いているあいだだけ持つ */
const queues = new Map<string, { order: number[]; at: number }>();
/** このページで、もう挨拶したか（挨拶は1回でいい。前の島の `greeted` と同じ考え） */
let greeted = false;

function shuffled(n: number, rand: () => number): number[] {
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * 1回の会話で話す言葉（1〜3言）。話す相手が言葉を1つも持っていなければ空。
 * 挨拶が要るときは1言目を挨拶にし、残りを並びから出す
 */
export function talkLines(
  icon: string,
  now: Date = new Date(),
  rand: () => number = Math.random,
  /** 島のいま: 建った名所の id と、工事中の建物があるか */
  isle: { built: readonly string[]; building: boolean } = { built: [], building: false },
  /**
   * 案内鳥の最初の一周の案内が出ているあいだか。そのあいだは「初めてなら『あやとのこと』から」の挨拶を言わない
   * （案内鳥の「かまどで、パンを焼いてみよう」と、はじめの一歩が2つ聞こえる。copy.md P6・レビュー r5 words）
   */
  guiding = false,
): string[] {
  const out = baseLines(icon, now, rand, guiding);
  /* 3言のうち1言は章のうわさ（旅で本当にあったこと）にする。施設の主は自分の言葉だけ（r4: 7割が道案内だった） */
  if (!keeperOf(icon) && out.length >= 2) {
    const ch = CHAPTER_RUMORS.filter((t) => sayable(t) && !out.includes(t));
    if (ch.length) out[1] = ch[Math.floor(rand() * ch.length)];
  }
  const pool = isle.built.flatMap((id) => LANDMARK_RUMORS[id] ?? []).filter(sayable);
  const rumor = pool.length ? pool : isle.building ? BUILDING_RUMORS.filter(sayable) : [];
  /* 物語の先生と案内鳥は、自分の口調の言葉だけを話す（うわさは住人の口調で書いてある） */
  if (!rumor.length || keeperOf(icon)?.yields) return out;
  const r = rumor[Math.floor(rand() * rumor.length)];
  if (out.includes(r)) return out;
  /* 最後の1言をうわさにする（挨拶は残す）。言葉が3つに満たなければ足す */
  if (out.length >= TALK_LINES) out[out.length - 1] = r;
  else out.push(r);
  return out;
}

function baseLines(icon: string, now: Date, rand: () => number, guiding = false): string[] {
  const out: string[] = [];
  /* 施設の主（`keepers.ts`）は挨拶をはさまず、自分の言葉だけを話す */
  const keeper = keeperOf(icon);
  if (!keeper && !greeted) {
    greeted = true;
    const kind = greetingNow();
    if (kind && !(guiding && kind === "first")) {
      const g = timeless(greetOf(icon, kind));
      if (sayable(g)) out.push(g);
    }
  }
  const lines = (keeper ? [...keeper.lines] : linesOf(icon, now)).map(timeless).filter(sayable);
  if (!lines.length) return out;
  let q = queues.get(icon);
  /* 言葉の数が変わった（旅の段が替わって1本入れ替わった、など）ら並べ直す */
  if (!q || q.order.length !== lines.length) {
    q = { order: shuffled(lines.length, rand), at: 0 };
    queues.set(icon, q);
  }
  /* 同じ会話の中で同じことを2回言わない（一周して並べ直した直後に、いま言ったものが先頭に来ても飛ばす）。
     持っている言葉が3つより少ない人は、持っている数だけ話す */
  const want = Math.min(TALK_LINES, out.length + lines.length);
  const said = new Set<number>();
  while (out.length < want) {
    if (q.at >= q.order.length) {
      q.order = shuffled(lines.length, rand);
      q.at = 0;
    }
    const k = q.order[q.at++];
    if (said.has(k)) continue;
    said.add(k);
    out.push(lines[k]);
  }
  return out;
}

/** 名前の札の色（6色のどれか。1〜6）。住人ごとに決まる（`icon` の文字コードの和）。interaction.md 4.4 */
export function tagColor(icon: string): number {
  let sum = 0;
  for (let i = 0; i < icon.length; i++) sum += icon.charCodeAt(i);
  return (sum % 6) + 1;
}

/** 確かめる道具だけが使う: 挨拶と並びを、ページを開いた直後に戻す */
export function resetTalk() {
  greeted = false;
  queues.clear();
}

/**
 * 確かめる道具だけが使う: 住人が言いうる言葉の、元の字ぜんぶ（全員・時間と旅の全部の言い方・挨拶）。
 * いまの時点で出るものだけでなく、時点で替わる言い方まで見て、絵文字と名前の手がかりが無いことを確かめる
 */
export function allSayings(): string[] {
  const out: string[] = [...COMMON_HOURS, ...COMMON_TRIP, ...COMMON_LINES, COMMON_GREET.first, COMMON_GREET.back, ...BUILDING_RUMORS, ...CHAPTER_RUMORS];
  for (const v of Object.values(LANDMARK_RUMORS)) out.push(...v);
  for (const v of VOICES) out.push(...(v.hours ?? []), ...(v.trip ?? []), ...v.lines, v.greet.first, v.greet.back);
  for (const k of KEEPERS) out.push(...k.lines);
  return out;
}
