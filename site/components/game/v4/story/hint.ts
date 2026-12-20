/**
 * **手順の補足の1行**（帯の字の下・準備中の行・追う物語の一覧に出す。`docs/island-game-v4-screens.md` VU-62）。
 *
 * 帯の字（台本の `act`・「（名前）と話す」）だけでは、どこで・何を・いくつが分からない手順があった（「売店に寄る」と
 * 出て売店で小麦を買っても進まず、何をすればよいか分からない。オーナー 2026-12-20。記録 #394）。
 * 帯の字と補足を合わせて、どの手順も「どこで・何を・いくつ」が読めるようにする（`docs/island-standards.md` §36.19）。
 * 字は遊ぶ人に向けた案内だけにし、仕組みの言葉（物語・手順・サーバー）を出さない（§6）。
 *
 * React も `@/` も読まない（自己テスト `site/selftest/story_follow_selftest.mjs` がその場で読む）。
 */

import { PLACES4 } from "../district";
import { aimOf, type StepNow } from "./aim";
import { stepOf } from "./items";
import { waitLeft } from "./left";
import type { Who } from "./script";

/** どこでもできる手順の補足 */
export const ANYWHERE = "どこでも、下のボタンからできます";

/** 食材の手に入れ方の字（口の `needs[].at`） */
export const NEED_AT: Readonly<Record<string, string>> = {
  store: "売店で買う",
  pick: "拾う",
  shake: "揺する",
  dig: "掘る",
  trip: "旅で持ち帰る",
};

/**
 * 話す人がいる場所の名前（場所の表の `npc` から引く。子猫は料理通りの奥の店先）。
 * @param who 話す人
 * @return 場所の名前（決まらなければ null）
 */
export function whereOf(who: Who): string | null {
  if (who === "kitten") return "料理通りの奥の店先";
  const key = who === "bird" ? "guide" : who;
  const p = Object.values(PLACES4).find((x) => x.npc && Object.hasOwn(x.npc, key));
  return p ? p.name : null;
}

/**
 * 要る食材の数の1行（「小麦 1/2（売店で買う・拾う）、ミルクとチーズ 0/1（旅で持ち帰る）」）。そろったものは後ろへ。
 * @param needs 口の `needs`
 * @param name 食材の名前
 * @return 字（要る食材が無ければ null）
 */
export function needsLine(needs: StepNow["needs"], name: (food: string) => string): string | null {
  if (!needs?.length) return null;
  const rows = [...needs].sort((a, b) => Number(a.have >= a.n) - Number(b.have >= b.n));
  return rows
    .map((x) => {
      const got = `${name(x.food)} ${Math.min(x.have, x.n)}/${x.n}`;
      if (x.have >= x.n) return `${got}（そろった）`;
      return `${got}（${x.at.map((a) => NEED_AT[a] ?? a).join("・")}）`;
    })
    .join("、");
}

/**
 * **手順の補足。** 帯の字に足りない「どこで・いくつ」を1行で。
 * - 話す・3択: その人がいる場所
 * - 建物へ行く: 中に入れば次へ進むこと
 * - 思い出・受け取る・品をそろえる（数が来ていないとき）: どこでもできること
 * - 押す: 押す場所と回数
 * - 待つ: 残りの時間（待つあいだも遊べること）
 * - 品をそろえる: 要る食材ごとの数と手に入れ方（`needsLine`）
 * @param st 手順
 * @param opt 食材の名前・いま
 * @return 字（足すことが無ければ null）
 */
export function hintOf(st: StepNow, opt: { name: (food: string) => string; now: number }): string | null {
  const s = stepOf(st.step);
  if (!s) return null;
  switch (s.kind) {
    case "talk":
    case "quiz": {
      const w = whereOf(s.who);
      return w ? `${w}にいます` : null;
    }
    case "go": {
      const id = st.step.slice("go:".length);
      const p = (PLACES4 as Record<string, { building?: string } | undefined>)[id];
      return p?.building ? "中に入ると、次にすることが出ます" : "着くと、次にすることが出ます";
    }
    case "memory":
    case "reward":
      return ANYWHERE;
    case "tap": {
      const at = aimOf(st, { district: null, points: [] }) ? "宿の台所で" : "どこでも";
      return s.taps > 1 ? `${at}「${s.label}」を${s.taps}回押す` : `${at}「${s.label}」を押す`;
    }
    case "wait": {
      const left = waitLeft(st.until, opt.now);
      return left ? `${left}。待つあいだも島で遊べます` : "もう終わったころです。下のボタンから見られます";
    }
    case "own":
      return needsLine(st.needs, opt.name) ?? ANYWHERE;
    case "open":
      return ANYWHERE;
    case "wear":
      return "メニューの「着せ替え」からできます";
    default:
      return null;
  }
}

/**
 * 手順の字と補足をつないだ1行（準備中の行・追う物語の一覧）。
 * @param act 手順の字
 * @param hint 補足
 * @return 字
 */
export function withHint(act: string, hint: string | null): string {
  return hint ? `${act}（${hint}）` : act;
}
