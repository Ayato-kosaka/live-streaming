/**
 * **手に入れた品を、次にどこで使うか**（図鑑・受け取ったときの知らせが読む。`docs/island-game-v4-screens.md` VU-94）。
 *
 * 美食家の料理を買って受け取ると「準備中」の行が消え、図鑑では影絵のままで、どの店で食べられるかがどこにも無かった
 * （利用者の指摘 2026-12-23）。レシピ・旅の行き先・料理・名所・ペットの5つを同じ1つの表で持ち、字と行き先を決める。
 *
 * 画面の部品を読まない（自己テスト `functions/selftest/game_v4_dish_where_selftest.mjs` がその場で読む）。
 */

import { EATS4, PLACES4 } from "../district";
import type { Hobby4 } from "../api4";
import type { OwnDish4 } from "../screens/place/fields4";
import { nameOfKey4 } from "../name4";
import { clock } from "./left";
import type { StepNow } from "./aim";
import { CHAPTERS, LATER_SHOT } from "./script";

/** ここが読む口の欄（`gourmet.dishes` は持っている料理。どの通りの、どの店で、いつ食べられるか） */
export type WhereView4 = { gourmet?: { dishes?: (OwnDish4 & { shop?: string })[] } };

/** 次に使う所（`go` は行き方の行き先・`line` は1行・`at` は場所の名前） */
export type Next4 = { go: string; at: string; line: string };

/** 飲食店街（口の `street`）の行き方の行き先（その通りの店の扉の前） */
export const eatGo4 = (street: string): string | null => EATS4.find((x) => x.street === street)?.doors[0].id ?? null;

/**
 * **図鑑の鍵（`d:`・`o:`・`t:`・`l:`・`p:`）の品を、次に使う所。**
 * @param key 図鑑の鍵
 * @param v 口の答え
 * @return 場所と1行（引けなければ null）
 */
export function nextOf4(key: string, v: WhereView4): Next4 | null {
  const id = key.slice(key.indexOf(":") + 1);
  switch (key.slice(0, key.indexOf(":"))) {
    case "d":
      return { go: "kitchen", at: PLACES4.kitchen.name, line: `${PLACES4.kitchen.name}で作れます` };
    case "t":
      return { go: "busstop", at: PLACES4.busstop.name, line: `${PLACES4.busstop.name}から${nameOfKey4(key, "次の街")}へ旅に出られます` };
    case "l":
      return { go: "tower", at: PLACES4.tower.name, line: `${PLACES4.tower.name}から撮れます` };
    case "p":
      return { go: "petshop", at: PLACES4.petshop.name, line: `${PLACES4.petshop.name}にいます` };
    case "o": {
      const d = v.gourmet?.dishes?.find((x) => x.id === id);
      const go = d && eatGo4(d.street);
      if (!d || !go) return null;
      const when = d.seat !== null ? "いま食べられます" : d.backAt ? `${clock(d.backAt)}に席が空きます` : d.eaten ? "いまはほかの料理の番です" : "ほかの料理を食べると、席に出ます";
      return { go, at: d.streetName, line: `${d.streetName}${d.shop ? `「${d.shop}」` : "の店"}。${when}` };
    }
    default:
      return null;
  }
}

/** 物語の中身の種類 → 趣味 */
const HOBBY_OF: Readonly<Record<string, Hobby4>> = { recipe: "cook", dish: "gourmet", trip: "travel", landmark: "photo", pet: "pet" };
/** 物語の中身の種類 → 図鑑の鍵の頭 */
const KEY_OF: Readonly<Record<string, string>> = { recipe: "d", dish: "o", trip: "t", landmark: "l", pet: "p" };

/**
 * **受け取ったときの知らせの1行**（1回の操作で終えた中身の物語ごと）。受け取った品と、次に使う場所を言う。
 * @param before 前に終えていた物語
 * @param after いま終えている物語
 * @param v 口の答え
 * @param open 終える前の、進めていた手順。名所の物語を終えてもまだ撮れない人には「撮れます」と言わず、撮るのを次の楽しみとして言う
 *   （名所の布は、名所写真家を始める前から外せる。決定の記録 0146）
 * @return 1行と、その中身の趣味（知らせの絵に使う。中身を受け取っていなければ空）
 */
export function gotLines4(before: readonly string[], after: readonly string[], v: WhereView4, open: readonly StepNow[] = []): { hobby: Hobby4; line: string }[] {
  return after.flatMap((s) => {
    const m = /^(recipe|dish|trip|landmark|pet):([a-z0-9-]+)$/.exec(s);
    if (!m || before.includes(s)) return [];
    const n = nextOf4(`${KEY_OF[m[1]]}:${m[2]}`, v);
    /* 章が渡す料理は、題の台本を持たないので、口の名前 */
    const name = Object.hasOwn(CHAPTERS, s) ? CHAPTERS[s].title : v.gourmet?.dishes?.find((d) => s === `dish:${d.id}`)?.name;
    if (!n || !name) return [];
    const later = open.find((x) => x.chapter === s)?.later;
    if (later) return [{ hobby: HOBBY_OF[m[1]], line: LATER_SHOT[later](name) }];
    return [{ hobby: HOBBY_OF[m[1]], line: m[1] === "dish" ? `${name}は、${n.at}で食べられます` : `${name}は、${n.line}` }];
  });
}
