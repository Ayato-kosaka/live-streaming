/**
 * **自分の姿が誰かを、1か所で決める。**（VU-35。2026-12-19 と 2026-12-23 の問い合わせ）
 *
 * 島を歩く姿（`Isle4.tsx`）・着せ替えの板（`WearPanel.tsx`）・`/me` の入口の札（`WearDoor.tsx`）が、同じ `selfOf` の答えを使う。
 * **「まだ読んでいる」「読めなかった」「居ない」「居る」を混ぜない。** 前は「あやとの姿なら null」の1つに畳んでいて、
 * 読めていないだけの人も、棚が空の人も、あやとの姿になった（`docs/island-standards.md` §10）。
 *
 * | 利用者の状態 | `selfOf` | いまの姿 | 配信での姿 |
 * | --- | --- | --- | --- |
 * | ログインしていない | none（out） | あやと＋「ログインすると…」 | 枠を出さない |
 * | 自分を読んでいる・キャラクターを読んでいる | wait | 読み込み中の枠 | 読み込み中の枠 |
 * | キャラクターの書類が在り、棚に絵が在る | ok | 着ている1枚（着替えられる） | 同じ絵 |
 * | キャラクターの書類は在るが、**棚が空**（描き直したことの無い人。C-9） | ok | いまの1組 | 同じ絵 |
 * | 住人の名簿でだけ結ばれている（口は「居ない」と答える） | ok | いまの1組 | 同じ絵 |
 * | 口が読めない・断られた。名簿には居る | ok | いまの1組 | 同じ絵 |
 * | 口が読めない・断られた。名簿にも居ない | down | あやと＋「読めませんでした」と読み直し | 「読めませんでした」 |
 * | チャンネルを結んでいない | none（channel） | あやと＋理由の1行 | 理由の字 |
 * | チャンネルは結んだが、キャラクターが居ない | none（character） | あやと＋理由の1行 | 理由の字 |
 *
 * 画面と口を知らない関数だけ（自己テスト `site/selftest/gamev4_wearself_selftest.mjs` がそのまま読む）。
 */

/** 自分の姿の読み。`ok` の `id` がキャラクターの id（＝島を歩く姿） */
export type SelfRead =
  | { st: "wait" }
  | { st: "down" }
  | { st: "none"; why: "out" | "channel" | "character" }
  | { st: "ok"; id: string };

/** `selfOf` が見るもの（ログインと、口の棚と、住人の名簿） */
export type SelfFrom = {
  /** ログイン。引き継ぎの途中は wait */
  user: "wait" | "in" | "out";
  /** 覚えてもらっている自分（`POST /me`）を読めたか */
  me: "wait" | "ok" | "down";
  /** 結んだチャンネル */
  channelId?: string;
  /** チャンネルを結んでいる最中か（結ぶ前の答えで「居ない」と言わない） */
  linking?: boolean;
  /** 口の棚（`useMyShelf`）。`on` は読みに行っているか */
  shelf: { on: boolean; st: "wait" | "down" | "none" | "ok"; who?: string };
  /** 住人の名簿を、結んだチャンネルで引いたキャラクターの id */
  known?: string;
};

/** 自分の姿を決める。口が言ったキャラクターが先、無ければ住人の名簿 */
export function selfOf(f: SelfFrom): SelfRead {
  if (f.user === "wait") return { st: "wait" };
  if (f.user === "out") return { st: "none", why: "out" };
  if (f.shelf.st === "ok" && f.shelf.who) return { st: "ok", id: f.shelf.who };
  if (f.known) return { st: "ok", id: f.known };
  if (f.me === "wait" || f.linking) return { st: "wait" };
  if (f.me === "ok" && !f.channelId) return { st: "none", why: "channel" };
  if (f.shelf.on && f.shelf.st === "wait") return { st: "wait" };
  if (f.me === "down" || f.shelf.st === "down") return { st: "down" };
  return f.shelf.st === "none" ? { st: "none", why: "character" } : { st: "wait" };
}

/** 着せ替えの対象。`shelf` は棚から着替えられる人、`char` は絵が1組だけの人 */
export type WearSelf = { kind: "shelf"; id: string } | { kind: "char"; id: string } | Exclude<SelfRead, { st: "ok" }>;

/**
 * 着せ替えの対象を決める。**歩く姿が居る人は、棚がどうであっても、その姿が対象。**
 * 棚を出すのは、同じキャラクターの棚に絵が1枚でも在るときだけ（空の棚を「あやとの姿」と読まない）。
 */
export function wearSelfOf(shelf: { st: string; who?: string; w?: { outfits: unknown[] } }, self: SelfRead): WearSelf {
  if (self.st !== "ok") return self;
  if (shelf.st === "ok" && shelf.who === self.id && (shelf.w?.outfits.length ?? 0) > 0) return { kind: "shelf", id: self.id };
  return { kind: "char", id: self.id };
}
