/**
 * **いまどこに、どの店があるか。**（口の `gourmet.shops` と、島の時計から。V-C04-11）
 *
 * 口は、火を入れる時刻・開く時刻・店じまいの時刻を返すだけで、「いま開いているか」は言わない。時刻から見え方を出すのは、ここの
 * `phaseOf4` だけ（層・決めるボタン・島の点が、同じ答えを見る）。店の見え方は、レシピを持っているかでは変えない。
 *
 * 決めるボタンの口（`act`）は層の外から呼ばれるので、層がすることを、ここに1つだけ預ける。
 */

import { useSyncExternalStore } from "react";
import type { View4 } from "../../api4";
import type { XY } from "../../../islands/types";
import { now4 } from "../../clock4";
import { eateryOf, type Dish4, type Eat4 } from "../../screens/place/fields4";
import { placeAt4, TIME4, type Smell4 } from "./table";

/** 火を入れた・開いた・閉まったばかり（残り香）。閉まった店は、ここに出ない */
export type Phase4 = "lit" | "open" | "ember";

export type Open4 = {
  /** 1回の出現に1つの字（口の番号。席を離れた店は `play:<回>`） */
  key: string;
  /** 口へ渡す、出現の番号 */
  eat: string;
  at: string;
  spot: string;
  street: string;
  phase: Phase4;
  /** 点いている軒の灯り（3→1。店じまいが近いほど減る） */
  lamps: number;
  /** レシピを持っていて、入れるか */
  own: boolean;
  /** 会ったことのある料理（まだなら null。名前も絵も、のぞくまで分からない） */
  dish: Dish4 | null;
  rarity: Dish4["rarity"];
  scent: Smell4;
  foot: XY;
  stand: XY;
  /** 席に着いたまま離れた店（続きから食べる） */
  resume: boolean;
};

/** 戸を押さえて待っている店（扉の前に居る・その店へ歩いている。層が書く） */
export const held4 = new Set<string>();
/** 戸を離した時刻（待っていたぶん、残り香が遅れて始まる） */
const shutAt = new Map<string, number>();
/** はじめの1軒が、目の前で火を入れた時刻（層が書く。VS-14-2） */
const risen = new Map<string, number>();
export const rise4 = (key: string): void => void (risen.has(key) || risen.set(key, now4()));

/**
 * 時刻から、店の見え方を出す。
 * @param x 店の時刻（`litAt` 火を入れる・`openAt` 開く・`closeAt` 店じまい。閉めない店は null）と、食べ終えたか
 * @param now いま（島の時計）
 * @param held 戸を押さえて待っているか
 * @param left 待つのをやめた時刻
 * @return 見え方（閉まっているなら null）と、点いている軒の灯り
 */
export function phaseOf4(x: Pick<Eat4, "litAt" | "openAt" | "closeAt" | "ate">, now: number, held = false, left?: number): { phase: Phase4; lamps: number } | null {
  if (x.ate || now < x.litAt) return null;
  if (now < x.openAt) return { phase: "lit", lamps: 0 };
  if (x.closeAt === null) return { phase: "open", lamps: 3 };
  if (now < x.closeAt) return { phase: "open", lamps: Math.max(1, Math.min(3, Math.ceil((3 * (x.closeAt - now)) / (x.closeAt - x.openAt)))) };
  if (held && now < x.closeAt + TIME4.hold * 1000) return { phase: "open", lamps: 1 };
  return now < Math.max(x.closeAt, left ?? 0) + TIME4.scent * 1000 ? { phase: "ember", lamps: 0 } : null;
}

const RANK_OF: Readonly<Record<Phase4, number>> = { open: 0, lit: 1, ember: 2 };
/**
 * いま見える店（続きの席が在れば、それがはじめ）。同じ置き場には1軒だけ
 * @param v くらし
 * @param now いま（島の時計）
 */
export function shopsOf4(v: View4, now = now4()): Open4[] {
  const g = eateryOf(v);
  if (!g?.open) return [];
  const list: Open4[] = [];
  const p = g.play && placeAt4(g.play.at);
  if (g.play && p)
    list.push({ key: `play:${g.play.id}`, eat: g.play.eat ?? "", at: g.play.at, spot: p.spot, street: p.street, phase: "open", lamps: 3, own: true, dish: g.play.dish, rarity: g.play.dish.rarity, scent: "meat", foot: p.foot, stand: p.stand, resume: true });
  const rows: Open4[] = [];
  for (const x of g.shops ?? []) {
    const q = placeAt4(x.at);
    if (!q || x.id === g.play?.eat) continue;
    let t: Pick<Eat4, "litAt" | "openAt" | "closeAt" | "ate"> = x;
    if (x.first) {
      const at = risen.get(x.id);
      if (at === undefined) continue;
      t = { litAt: at, openAt: at + TIME4.first * 1000, closeAt: null, ate: x.ate };
    }
    const held = held4.has(x.id);
    const s = phaseOf4(t, now, held, shutAt.get(x.id));
    if (held && x.closeAt !== null && now >= x.closeAt) shutAt.set(x.id, now);
    if (s) rows.push({ key: x.id, eat: x.id, at: x.at, spot: q.spot, street: x.street, ...s, own: x.own, dish: x.dish, rarity: x.rarity, scent: x.scent, foot: q.foot, stand: q.stand, resume: false });
  }
  rows.sort((a, b) => RANK_OF[a.phase] - RANK_OF[b.phase]);
  for (const o of rows) if (!list.some((y) => y.at === o.at)) list.push(o);
  return list;
}

/** いま開いている店 */
export const openOf4 = (v: View4, now = now4()): Open4[] => shopsOf4(v, now).filter((o) => o.phase === "open");

/** はじめの1軒（まだ火を入れていない。VS-14-2） */
export function waiting4(v: View4): { key: string; at: string; stand: XY } | null {
  const x = eateryOf(v)?.shops?.find((s) => s.first && !s.ate && !risen.has(s.id));
  const p = x && placeAt4(x.at);
  return x && p ? { key: x.id, at: x.at, stand: p.stand } : null;
}

/* ------------------------------------------------------------ 開いた・閉まったの合図 */

/* 店は時刻で開いて閉まる。くらしの読み直しを待たずに、島の点と決めるボタンを引き直すための合図 */
let rev = 0;
let sig = "";
const ears = new Set<() => void>();
/** 層が毎コマ呼ぶ。開いている店の顔ぶれが替わったときだけ、知らせる */
export function settle4(list: readonly Open4[]): void {
  const next = list.map((o) => `${o.key}:${o.phase}:${o.own}`).join("|");
  if (next === sig) return;
  sig = next;
  rev += 1;
  for (const f of [...ears]) f();
}
const hear = (f: () => void) => {
  ears.add(f);
  return () => void ears.delete(f);
};
/** 店が開く・閉まるたびに増える数 */
export const useShops4 = (): number => useSyncExternalStore(hear, () => rev, () => 0);

/** 層がすること（決めるボタンから） */
export const doing4: { enter: ((spot: string) => void) | null } = { enter: null };

/** 決めるボタンの字（持っている店は入る、持っていない店はのぞく） */
export const actWord4 = (o: Open4): string => (o.resume ? "席にもどる" : o.own ? "入る" : "のぞく");
