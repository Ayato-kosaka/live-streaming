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
  if (!rumor.length) return out;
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
      const g = greetOf(icon, kind);
      if (sayable(g)) out.push(g);
    }
  }
  const lines = (keeper ? [...keeper.lines] : linesOf(icon, now)).filter(sayable);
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
