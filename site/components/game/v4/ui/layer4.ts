"use client";

/**
 * **いま何が画面の前に出ているか。** 前にあるあいだ、ほかの出し物（思い出・案内鳥の1行・知らせ・祝い・コインの +N・HUD・歩く）を
 * どうするかの表は、ここの `RULE4` 1つ。（VU-100。どちらが上に描かれるかは `strata4.ts`）
 *
 * | 口 | 使う人 |
 * | --- | --- |
 * | `<Modal4 kind="…" />` | 板（`aria-modal` の箱）。中に1つ置くと、開いているあいだ列に載る。**種類を書かないと型検査が通らない** |
 * | `useLayer4("…")` | 板でないもの（会話・手順の板・着くまでの場面・全景・布の見せ場…）。閉じているあいだは null |
 * | `useStage4()` | 読む側。重なっている全部の規則を合わせた答え（1つでも「だめ」なら、だめ） |
 * | `notify4(知らせ)` | 知らせの口を渡されていない画面（持ち物・島民レベル）が、断りの1行を出す |
 *
 * 前は「いま前に何か出ているか」を、`board === null`・`covered`・`hudHidden`・`held` などの式が場所ごとに決めていた。ショート編集所は
 * `board` に null が渡るので、編集所だけ全部の式から漏れて、受け取りの札が思い出の1枚の裏に出ていた（2026-12-23 の総点検）。
 *
 * 載せる側と読む側は別の部品なので、ここは React の外に列を1つ持つ。
 */

import { useLayoutEffect, useSyncExternalStore } from "react";
import type { Notice4 } from "./notice";

/**
 * 層の種類。
 * 「見わたす」（カメラを引くだけで、前に何も出ない）は層に数えない。落ちたときの面（`Fallen.tsx`）は、読む側ごと外れるので載せない
 */
export type Stage4 =
  /** 全画面（施設・趣味・島民レベル・デイリー依頼・ショート編集所） */
  | "full"
  /** 世界を残す板（持ち物・行き方・アルバム・着せ替え） */
  | "world"
  /** メニュー */
  | "menu"
  /** 前の版の形の板（ログイン・名所・読み込み中） */
  | "sheet"
  /** 板を開いている途中（組み立てを読んでいて、まだ何も出ていない） */
  | "opening"
  /** 物語の会話・案内鳥のあいさつ */
  | "talk"
  /** 住人との立ち話 */
  | "chat"
  /** 物語の手順の板（押す・3択・待つ・そろえる・追う物語の一覧）。開いたまま歩ける */
  | "step"
  /** 思い出の場面 */
  | "memory"
  /** 思い出の1枚 */
  | "moment"
  /** 受け取りの札・確かめの札 */
  | "got"
  /** 獲得・レベルが上がった祝い（全画面の1行と札） */
  | "gain"
  /** 島に着くまでの場面 */
  | "arrive"
  /** 旅に出る場面 */
  | "depart"
  /** 案内鳥が飛んで来る */
  | "flying"
  /** 名所の布が落ちる見せ場 */
  | "unveil"
  /** 島の中の遊びの場面（店の席・シャッターを切るまで。`world/tier4.ts`） */
  | "play"
  /** 島の中の遊びの選び口（作る料理・使う光） */
  | "pick"
  /** 島の中の短い見せ場（皿を掲げる・場面が終わって画が戻るまで）。名前と星に、知らせと +N を重ねない */
  | "show"
  /** 島をながめている（全景） */
  | "far";

/** その層が前にあるあいだ、出してよいか（だめなものは、並べたまま待つ。閉じたあとに出る） */
export type Rule4 = {
  /** 島を歩ける（決めるボタン・「自動で歩く」も） */
  walk: boolean;
  /** 物語が自分から進む（会話を始める・着いたと送る・手順の板を出す・一言を言う） */
  story: boolean;
  /** 物語の帯を出しておく（板の下に薄く見える） */
  band: boolean;
  /** 思い出の1枚 */
  moment: boolean;
  /** 案内鳥の「初めての1行」 */
  tip: boolean;
  /** 知らせ（トマト +1・断りの1行） */
  notice: boolean;
  /** 獲得・レベルが上がった祝い */
  gain: boolean;
  /** コインの +N（だめなあいだは数を貯める） */
  purse: boolean;
  /** スタミナとメニューのボタン */
  hud: boolean;
};

const NONE: Rule4 = { walk: false, story: false, band: false, moment: false, tip: false, notice: false, gain: false, purse: false, hud: false };

/** 層ごとの規則。種類を1つ足すと、ここに行を書くまで型検査が通らない */
export const RULE4: Record<Stage4, Rule4> = {
  full: { ...NONE, notice: true },
  world: { ...NONE, notice: true, gain: true, hud: true },
  menu: { ...NONE, notice: true, hud: true, band: true },
  sheet: { ...NONE, notice: true },
  opening: { ...NONE, hud: true },
  /* 手順を1つ済ませた思い出は、次の会話・次の手順より先に出す（VS-4-1）。並べ替えは物語の層（`story/Layer4.tsx`）がする */
  talk: { ...NONE, story: true, moment: true },
  memory: { ...NONE, story: true, moment: true },
  step: { ...NONE, story: true, moment: true, walk: true, hud: true },
  chat: NONE,
  moment: { ...NONE, moment: true },
  got: NONE,
  /* 自動で歩いている途中でも、足は止めない（1.2秒の祝いのたびに止まると、つっかえる） */
  gain: { ...NONE, gain: true, walk: true, hud: true, band: true },
  /* 場面の下で島はもう動いている（着くまでの組み立てを止めない）。読むものだけ、場面が消えてから */
  arrive: { ...NONE, walk: true, band: true, hud: true },
  depart: NONE,
  flying: { ...NONE, walk: true, story: true, purse: true, hud: true },
  unveil: { ...NONE, walk: true, band: true, hud: true },
  play: NONE,
  pick: { ...NONE, notice: true, hud: true, band: true },
  show: { ...NONE, walk: true, band: true, hud: true },
  /* 歩く・見わたすは描き手の段（全景・近景）が決めるので、ここでは止めない */
  far: { ...NONE, walk: true, notice: true, gain: true, hud: true, band: true },
};

/** 板（電波・案内鳥・知らせの1行を、頭の下か外の余白に置く相手） */
const BOARD: ReadonlySet<Stage4> = new Set<Stage4>(["full", "world", "menu", "sheet"]);
/** 島の中の遊びが自分で載せる層。島の動きは、遊びの側が歩きの止め（`stage.ts` の `lock`）だけで止める */
const INNER: ReadonlySet<Stage4> = new Set<Stage4>(["play", "pick", "show"]);
/** 板の上にも重なる札（出ているあいだ、上の1行は下の板の頭ではなく、札の外の余白に置く） */
const CARD: ReadonlySet<Stage4> = new Set<Stage4>(["got", "moment", "gain"]);

/**
 * 自分から出るもの（人が押して開くのではないもの）が、どの欄の許しで出るか。2つが同じ瞬間に出ようとしたら、先に載ったほうが残り、
 * あとのほうは数えない（数えると、互いに相手を止めて、2つとも消えたり出たりをくり返す）
 */
const OWN: Partial<Record<Stage4, keyof Rule4>> = { talk: "story", memory: "story", step: "story", flying: "story", moment: "moment", gain: "gain" };

export type Layer4 = {
  kind: Stage4;
  /** この1枚だけ、規則と違うところ（売店・レシピ屋は思い出を出してよい、など） */
  but?: Partial<Rule4>;
  /** 箱（上の1行の置き場を測る） */
  box?: Element | null;
};

export type Front4 = {
  /** いちばん上に開いた層（無ければ null） */
  top: Stage4 | null;
  /** 島の上に何も重なっていないか */
  bare: boolean;
  /** 全部の規則を合わせた答え */
  may: Rule4;
  /** いちばん上の板とその箱（受け取りの札が重なっていても、下の板） */
  board: { kind: Stage4; box: Element | null } | null;
  /** 板の上に重なっている札の箱（無ければ null） */
  card: Element | null;
  /** 島をながめているか */
  far: boolean;
  /** 島の動きを止めるものが前に在るか（島の中の遊びそのものは数えない。数えると、遊びが動かしている島まで止まる） */
  over: boolean;
  /** 開いている層の種類（下から） */
  kinds: readonly Stage4[];
};

const KEYS = Object.keys(NONE) as (keyof Rule4)[];

/**
 * 重なっている層から、答えを作る（純粋な関数。`gamev4_front_selftest.mjs` が全部の組を当てる）。
 * @param stack 開いている層（下から）
 */
export function frontOf4(stack: readonly Layer4[]): Front4 {
  const rules: Rule4[] = [];
  for (const l of stack) {
    const own = OWN[l.kind];
    if (own && rules.some((r) => !r[own])) continue;
    rules.push(l.but ? { ...RULE4[l.kind], ...l.but } : RULE4[l.kind]);
  }
  const boards = stack.filter((l) => BOARD.has(l.kind));
  const b = boards[boards.length - 1];
  return {
    top: stack[stack.length - 1]?.kind ?? null,
    bare: !stack.length,
    may: Object.fromEntries(KEYS.map((k) => [k, rules.every((r) => r[k])])) as Rule4,
    board: b ? { kind: b.kind, box: b.box ?? null } : null,
    card: stack.filter((l) => l.box && CARD.has(l.kind)).pop()?.box ?? null,
    far: stack.some((l) => l.kind === "far"),
    over: stack.some((l) => !INNER.has(l.kind) && !(l.but?.walk ?? RULE4[l.kind].walk)),
    kinds: stack.map((l) => l.kind),
  };
}

const stack: Layer4[] = [];
const subs = new Set<() => void>();
const pushers = new Set<(n: Notice4) => void>();
const EMPTY = frontOf4([]);
let front: Front4 = EMPTY;

/**
 * 層を列に載せる（React の外から。ふつうは `useLayer4`・`<Modal4 />` を使う）。
 * @return 列から外す
 */
export function pushLayer4(l: Layer4): () => void {
  stack.push(l);
  settle();
  return () => {
    const i = stack.indexOf(l);
    if (i < 0) return;
    stack.splice(i, 1);
    settle();
  };
}
function settle() {
  front = stack.length ? frontOf4(stack) : EMPTY;
  subs.forEach((f) => f());
}

/**
 * 板でない層を、出ているあいだ列に載せる。
 * @param kind 種類（出ていないあいだは null）
 */
export function useLayer4(kind: Stage4 | null): void {
  useLayoutEffect(() => (kind ? pushLayer4({ kind }) : undefined), [kind]);
}

/** いま前に出ているもの（読む側） */
export function useStage4(): Front4 {
  return useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => void subs.delete(f);
    },
    () => front,
    () => EMPTY,
  );
}

/**
 * 知らせを1つ出す（知らせの口を渡されていない画面から）。同じ字が出ているあいだは、重ねずに1枚のまま。
 * @param n 知らせ
 */
export const notify4 = (n: Notice4): void => pushers.forEach((f) => f(n));

/** 知らせを受ける口を置く（`useNotices4` だけが呼ぶ） */
export function onNotify4(f: (n: Notice4) => void): () => void {
  pushers.add(f);
  return () => void pushers.delete(f);
}
