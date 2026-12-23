/**
 * **初めて起きたときの1行が、いま起きたか**（物語の仕様 VS-26・表7-1 の「物語の外で補うもの」）。
 *
 * 口の答え（`view`）の前と今を比べて（着せ替えは、開いている板と今の答えを見て）、出す1行の名前を返す純粋な関数だけを
 * 置く。出したかは口が覚える
 * （人ごとの書類の `story.done` に `tip:<名前>`。`view.story.tips` に名前で返る）ので、端末を替えても2回出さない。
 *
 * | 名前 | 起きたとき | 読む `view` の欄 |
 * | --- | --- | --- |
 * | `pick` | 拾った数が 0 → 1 以上 | `intro.step`（導入クエスト K-77 の最初の手順「初めて拾う」`pick` の進み `n`。済むと次の手順に替わる） |
 * | `hobby:<趣味>` | その趣味のレベルが 1 → 2 以上（趣味ごと） | `hobbies[].level` |
 * | `petHungry` | 迎えた子の誰かが、ご飯をあげられるところまでおなかをすかせた | `pet.pets[].full.room`（ペットの板と同じ欄。口の `feedRoom` の答えで、式を写さない） |
 * | `wearOpen` | キャラクターを持つ人が、着せ替えの板を開いた（`wearOpenTip`） | 島の画面の開いている板 `board` が `"wear"`（図鑑の `"book"` は同じ板でも数えない）と、`card === true`（口がキャラクターの書類の有無だけを返す。移行の文書 表8-15） |
 *
 * - 拾う・趣味のレベルは、前の答えがあるときだけ（開いた直後の答えでは、いつ起きたか分からない。開くたびに
 *   前のことを言わない）。おなかは時間で減って、離れているあいだに起きるので、開いた直後の答えでも出す
 *   （前の答えで、その子がもうおなかをすかせていたら出さない）
 * - 口の答えに `story.tips` が無い（1行を覚えない口）ときは何も返さない（覚えられないので、毎回出てしまう）
 * - 名前は台本の表 `TIPS` に在るものだけ（口の閉じた表と同じ。`site/selftest/story_tips_selftest.mjs` が突き合わせる）
 * - 着せ替えは、開いた直後の答えでも出す（板を開いたことは前の答えと比べなくても分かる）。キャラクターを持たない人・
 *   古い答え（`card` が欠ける）には出さない（アラートに出る姿が無い）
 * - **全画面（島民レベル・デイリー依頼・趣味・施設）を開いているあいだは出さない**（`tipShowsOver`）。1行は画面の上の
 *   まん中に出るので、全画面の見出しに重なる（2026-12-14 の所見: ペットのおなかの1行が8秒、島民レベルの見出しを隠した）。
 *   起きた1行は並べたまま待ち、全画面を閉じてから出す。世界を残す板（持ち物・着せ替え・行き方。VU-5）の上には出す
 *
 * React も `@/` も読まない（見張りがその場で tsc に通して読むため）。
 */

import { TIPS } from "./script";

/** 判断に読む `view` の欄（口の `me`。`api4.ts` の `View4` と、ペットの欄 `pet` のうち、読むものだけ） */
export type TipView = {
  /** 導入クエストの次の手順（全部済めば null） */
  intro: { step: { ev: string; n: number } | null };
  /** 趣味ごとのレベル（開いていない趣味も 1 で並ぶ） */
  hobbies: readonly { id: string; level: number }[];
  /** 物語の欄（物語の部品の無い口は返さない）。`tips` は出した1行の名前 */
  story?: { tips?: readonly string[] };
  /** ペットの欄（ペットの部品の無い口は返さない）。`full.room` は1皿ぶんの空きがあるか */
  pet?: { pets: readonly { id: string; name?: string; full: { room: boolean } }[] };
  /** キャラクターの書類を持つか（口が書類の有無だけを返す。古い答えでは欠ける） */
  card?: boolean;
};

/** 導入クエストの「初めて拾う」の行動（K-77 の最初の手順） */
const PICK_EV = "pick";

/**
 * 拾った数（導入クエストの「初めて拾う」の進み。上限1で数える）。読めなければ null。
 * 「初めて拾う」は K-77 の最初の手順なので、次の手順がほかに替わっていれば済んでいる。
 * @param v 口の答え
 * @return 拾った数か null
 */
export function pickedOf(v: TipView): number | null {
  if (!v.intro) return null;
  const st = v.intro.step;
  if (st && st.ev === PICK_EV) return typeof st.n === "number" ? st.n : null;
  return 1;
}

/**
 * 趣味のレベル（並んでいなければ null）。
 * @param v 口の答え
 * @param id 趣味
 * @return レベルか null
 */
function levelOf(v: TipView, id: string): number | null {
  const h = (v.hobbies ?? []).find((x) => x.id === id);
  return h && typeof h.level === "number" ? h.level : null;
}

/**
 * ご飯をあげられるところまでおなかをすかせている、迎えた子。
 * @param v 口の答え
 * @return その子の id
 */
function hungryOf(v: TipView): Set<string> {
  return new Set((v.pet?.pets ?? []).filter((p) => p.full?.room === true).map((p) => p.id));
}

/**
 * **前の答えと今の答えを比べて、出す1行の名前を返す**（並びは 拾う → 趣味（並びの順）→ おなか）。
 * 出したことのある名前（`story.tips`）と、台本に無い名前は返さない。
 * @param prev 前の答え（開いた直後・読めていなければ null）
 * @param next 今の答え
 * @return 出す1行の名前
 */
export function tipsBetween(prev: TipView | null, next: TipView | null): string[] {
  if (!next) return [];
  const told = next.story?.tips;
  if (!Array.isArray(told)) return [];
  const out: string[] = [];
  if (prev) {
    const a = pickedOf(prev);
    const b = pickedOf(next);
    if (a === 0 && b !== null && b >= 1) out.push("pick");
    for (const h of next.hobbies ?? []) {
      const was = levelOf(prev, h.id);
      if (was !== null && was <= 1 && typeof h.level === "number" && h.level >= 2) out.push(`hobby:${h.id}`);
    }
  }
  const before = prev ? hungryOf(prev) : new Set<string>();
  if ([...hungryOf(next)].some((id) => !before.has(id))) out.push("petHungry");
  return out.filter((name, i) => Object.hasOwn(TIPS, name) && !told.includes(name) && out.indexOf(name) === i);
}

/** 着せ替えの板（島の画面の `Board4`。図鑑は同じ板でも `"book"`） */
/**
 * 世界を残す板（VU-5。開いていても島が見えていて、1行を重ねてよい板）。島の画面（`Isle4.tsx`）の `WORLD4` と同じ並び
 * （`site/selftest/story_tips_selftest.mjs` の full の足が突き合わせる）。ほかの板は全画面で、1行を出さない
 */
export const WORLD_BOARDS4: readonly string[] = ["bag", "route", "wear", "album"];

/**
 * **いま開いている板の上に、1行を出してよいか。** 板が開いていない・世界を残す板（着せ替えを除く）なら true、全画面と
 * 着せ替えなら false（着せ替えは品の棚と姿が画面の上まで来て、案内鳥の吹き出しが重なる。開いているあいだに起きた1行は
 * 閉じてから出す）。
 * @param board 島の画面の開いている板（開いていなければ null）
 * @return 出してよいか
 */
export function tipShowsOver(board: string | null): boolean {
  return board === null || (board !== WEAR_BOARD && WORLD_BOARDS4.includes(board));
}

const WEAR_BOARD = "wear";
/** 着せ替えを開いたときの1行の名前 */
const WEAR_OPEN = "wearOpen";

/**
 * **着せ替えを初めて開いた1行を、いま出すか**（`wearOpen`）。島の画面の開いている板が着せ替えで、キャラクターを持つ人
 * （`card === true`）のときだけ名前を返す。出したことのある名前（`story.tips`）・1行を覚えない口・答えが無いときは返さない。
 * @param board 島の画面の開いている板（開いていなければ null）
 * @param v 今の答え
 * @return 出す1行の名前（出さなければ空）
 */
export function wearOpenTip(board: string | null, v: TipView | null): string[] {
  if (board !== WEAR_BOARD || !v || v.card !== true) return [];
  const told = v.story?.tips;
  if (!Array.isArray(told) || told.includes(WEAR_OPEN)) return [];
  return [WEAR_OPEN];
}
