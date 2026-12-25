/**
 * **島の上で、何が前か。**（重なりの決まりは、この1つの表だけ。`site/selftest/gamev4_world_selftest.mjs` が全部の組を総当たりで見る）
 *
 * 前から順に: 旅に発つ場面 → 会話 → 思い出・物語の板 → 帳面（板） → メニュー → 名所の布の見せ場 → **遊びの場面** → 知らせ →
 * **気配** → 物語の足あと。
 *
 * - 場面が始まったら、知らせ・帯の1行・コインの +N は、場面が終わるまで待つ
 * - 島を歩いたままの短い見せ場（できた皿を掲げる）も、知らせ・コインの +N は終わるまで待つ（`holdShow4`。料理の名前と星に重なる）
 * - 会話・思い出は、場面の前で始めない（物語の層には「その遊びの板が開いている」と見せる）
 * - 帳面・メニュー・会話が前に来たら、場面は**終わらせず止める**（`away`）。閉じたら続きから
 * - 気配どうしは、火の合図が先。コンロが呼んでいるあいだと、選び口を開いているあいだは、店の匂いを引っ込める
 * - 気配が届いているあいだ、足あと・矢印は3割の濃さ。押せる「自動で歩く」は薄くしない（押せないように見えた）。自動の歩みは止めない
 *
 * 画面を知らない関数と、React の外に1つだけ持つ「いまの場面・気配」を置く
 */

import type { Stage4 as Layer4 } from "../ui/layer4";

export type PlayId4 = "gourmet" | "cook" | "photo";

/** 前から順の並び */
export const TIER4 = ["depart", "talk", "memory", "board", "menu", "unveil", "scene", "notice", "air", "route"] as const;
export type Tier4 = (typeof TIER4)[number];

export type On4 = Partial<Record<Tier4, boolean>> & {
  /** 島の上に居て、画面が見えている（引き・見わたし・ページ隠れでは false） */
  near: boolean;
};

export type Front4 = {
  /** いちばん前のもの */
  top: Tier4 | null;
  /** 場面・気配・泡を止める（終わらせない） */
  away: boolean;
  /** 遊びの場面を動かしているか・止めているか・無いか */
  scene: "run" | "pause" | null;
  /** 遊びの場面を始めてよいか */
  mayStart: boolean;
  /** 会話・思い出を始めてよいか */
  mayTalk: boolean;
  /** 知らせを待たせるか */
  waitNotice: boolean;
  /** 物語の足あと・矢印・「自動で歩く」の濃さ */
  route: 0 | 0.3 | 1;
  /** 右下の決めるボタンを出すか */
  action: boolean;
};

/**
 * 画面の層（`ui/layer4.ts` の種類）→ 遊びから見た並びのどこか。null は、遊びを止めないもの。
 * 前に何が出ているかを知るのは `layer4.ts` の列1つだけで、遊びの側では数え直さない。種類を足すと、ここに行を書くまで型検査が通らない
 */
const SEEN4: Readonly<Record<Layer4, Tier4 | null>> = {
  full: "board", world: "board", sheet: "board", opening: "board", got: "board", menu: "menu",
  talk: "talk", chat: "talk", flying: "talk", step: "memory", memory: "memory", moment: "memory",
  gain: "notice", arrive: "depart", depart: "depart", unveil: "unveil", play: null, pick: null, show: null, far: null,
};
/** 開いている層から、遊びより前に在るものを引く */
export const seen4 = (kinds: readonly Layer4[]): Partial<Record<Tier4, boolean>> => Object.fromEntries(kinds.flatMap((k) => (SEEN4[k] ? [[SEEN4[k], true]] : [])));

/** 遊びを止めるもの（場面より前） */
const OVER: readonly Tier4[] = TIER4.slice(0, TIER4.indexOf("scene"));

/**
 * いま何が前かを決める。
 * @param on いま出ているもの
 */
export function front4(on: On4): Front4 {
  const top = TIER4.find((k) => on[k]) ?? null;
  const away = !on.near || OVER.some((k) => on[k]);
  const scene = on.scene ? (away ? "pause" : "run") : null;
  return {
    top,
    away,
    scene,
    mayStart: !away && !on.scene,
    mayTalk: !on.scene,
    waitNotice: !!on.scene || !!on.depart || !!on.talk || !!on.memory || !!on.unveil,
    route: !on.route || away || scene ? 0 : on.air ? 0.3 : 1,
    action: !away && !on.scene,
  };
}

/* ------------------------------------------------------------ いまの場面・気配（遊びが書き、島の画面が読む） */

export type World4Now = {
  /** 場面をやっている遊び（同時に1つだけ） */
  scene: PlayId4 | null;
  /** 気配が届いている（匂い・泡・影が、歩いて行ける所に在る） */
  air: boolean;
  /** 選び口が出ている（地図・スティック・決めるボタンを引っ込める） */
  pick: boolean;
  /** 火にかけた台の前に立っている（店の匂いを止め、足あとを薄くする） */
  stove: boolean;
  /** 短い見せ場の途中（知らせとコインの +N を待たせる。帯とボタンは引っ込めない） */
  show: boolean;
};

const airs = new Set<PlayId4>();
let picks = 0;
let shows = 0;
let now: World4Now = { scene: null, air: false, pick: false, stove: false, show: false };
/** 場面を始めてよいか（島の画面が入れる） */
let may = true;
const subs = new Set<() => void>();
function settle(next: Partial<World4Now>) {
  const v = { ...now, ...next };
  if (v.scene === now.scene && v.air === now.air && v.pick === now.pick && v.stove === now.stove && v.show === now.show) return;
  now = v;
  for (const f of [...subs]) f();
}

export const worldNow4 = (): World4Now => now;
export function onWorld4(f: () => void): () => void {
  subs.add(f);
  return () => void subs.delete(f);
}

/**
 * **場面を始める・終える。** 始めると、歩き・帯・元気・ボタン・スティックが引っ込み、知らせと会話は終わるまで待つ。
 * @return 始められたか（会話・板が前に在る・ほかの遊びの場面の途中なら false。始めないこと）
 */
export function setScene4(id: PlayId4, on: boolean): boolean {
  if (!on) {
    if (now.scene === id) settle({ scene: null });
    return true;
  }
  if (now.scene === id) return true;
  if (now.scene || !may) return false;
  settle({ scene: id });
  return true;
}

/** **気配が届いた・離れた。** 届いているあいだ、物語の足あとが薄くなる */
export function setAir4(id: PlayId4, on: boolean): void {
  if (on) airs.add(id);
  else airs.delete(id);
  settle({ air: airs.size > 0 });
}

/** 店の匂いを出してよいか（コンロの火の合図・選び口のあいだと、火にかけた台の前では出さない。急ぐものの上に、匂いの帯が重なっていた） */
export const mayScent4 = (): boolean => !airs.has("cook") && !now.pick && !now.stove;

/** 火にかけた台の前に立った・離れた（コンロだけが呼ぶ） */
export const atStove4 = (on: boolean): void => settle({ stove: on });

/** 選び口が開いた・閉じた（`Pick4.tsx` だけが呼ぶ） */
export function holdPick4(): () => void {
  picks++;
  settle({ pick: true });
  let done = false;
  return () => {
    if (done) return;
    done = true;
    picks--;
    settle({ pick: picks > 0 });
  };
}

/** 短い見せ場を始める。返す関数で終える（2度呼んでもよい） */
export function holdShow4(): () => void {
  shows++;
  settle({ show: true });
  let done = false;
  return () => {
    if (done) return;
    done = true;
    shows--;
    settle({ show: shows > 0 });
  };
}

/** 場面を始めてよいか（`Isle4.tsx` だけが呼ぶ） */
export function allowScene4(ok: boolean): void {
  may = ok;
}
