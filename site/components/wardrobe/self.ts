/**
 * **自分の姿を決める、ただ1つの決まり。**（VU-35。2026-12-19・2026-12-22 の問い合わせ）
 *
 * 島を歩く姿・着せ替えの見本・「配信での姿」は、どれもここの2つの式で決める。
 *
 * ## 1. 自分のキャラクターは誰か（`selfCharOf`。`useSelfChar.ts` が呼ぶ）
 *
 * 棚の口の答え（`GET /me/wardrobe`）→ ログインの口の答え（`POST /me` の `icon`）→ この端末で前に引けた答え、の順。
 * **「引けなかった」と「居ない」を混ぜない。** 前は、口の失敗も、チャンネルがまだ読めていないのも「居ない」に倒し、
 * 引き直しもしなかったので、キャラクターを持つ人が島でもあやとの姿のままになった。
 *
 * ## 2. 着せ替えは何を着せるか（`wearSelfOf`）
 *
 * | 棚（`/me/wardrobe`） | 島を歩く姿（`self`） | 対象 |
 * | --- | --- | --- |
 * | 自分のキャラクターで引けて、絵が在る | 同じ人・まだ決まらない・渡されない | 棚（着替えられる） |
 * | 自分のキャラクターで引けたが、絵が1枚も無い | 同じ | そのキャラクターの1枚（棚に絵を足していないだけで、姿は在る） |
 * | 引けない・読んでいる・別の人 | キャラクターの id | 歩く姿の1枚 |
 * | 引けない | 居ない・まだ決まらない | 下の表 |
 *
 * 最後の行は、自分の読み（`POST /me`）と棚の読みで分ける。**「まだ」「読めなかった」「居ない」を混ぜない**（混ぜると、
 * 読めていない人があやとの姿になり、理由も読み直す手段も無いまま待たされる）。
 *
 * | 自分の読み | 棚の読み | 対象 |
 * | --- | --- | --- |
 * | チャンネルが無く、読んでいる・結んでいる最中 | どれでも | 待つ（あやとの姿を先に見せない） |
 * | チャンネルが無く、読めなかった | — | 読めなかった（あやとの姿・理由・読み直す） |
 * | チャンネルが無い | — | あやとの姿（理由: チャンネル） |
 * | チャンネルが在る | 読んでいる | 待つ。自分の読みも落ちていれば、読めなかった |
 * | チャンネルが在る | 読めなかった | 読めなかった |
 * | チャンネルが在る | 居ない | あやとの姿（理由: キャラクター） |
 *
 * 前は「引けたが絵が無い」をあやとの姿にしていた。読み終わるまでは歩く姿（自分のキャラクター）と「配信での姿」が出るので、
 * 開いた直後に自分のキャラクターが見えて、棚を読み終えた瞬間にあやとへ変わり、「配信での姿」ごと消えていた。
 *
 * 画面と口を知らない関数だけ（自己テスト `site/selftest/gamev4_wearself_selftest.mjs` がそのまま読む）。
 */

/** 着せ替えの対象。`down` は読めなかった（見本はあやとの姿）。`why` は、あやとの姿になっている理由 */
export type WearSelf =
  | { kind: "shelf" }
  | { kind: "char"; id: string }
  | { kind: "ayato"; why?: "channel" | "character" }
  | { kind: "down" }
  | { kind: "wait" };

/** 自分の読み（`POST /me`）。チャンネルが在るか・結んでいる最中か */
export type SelfMe = { read: "wait" | "ok" | "down"; channel: boolean; linking: boolean };

/** 自分のキャラクター。`wait` は、居るとも居ないともまだ言えない */
export type SelfChar = { id: string | null; wait: boolean };

/** 口に聞いた結果。`undefined` はまだ聞けていない（読んでいる・届かなかった） */
export type Answer = string | null | undefined;

/**
 * 自分のキャラクターを決める。
 * @param answer 口の答え（id・居ない `null`・まだ `undefined`）
 * @param known ログインの口（`POST /me`）が返した自分のキャラクター
 * @param last この端末で前に引けた答え
 * @return 自分のキャラクター
 */
export function selfCharOf(answer: Answer, known: string | null, last: string | null): SelfChar {
  if (answer) return { id: answer, wait: false };
  if (known) return { id: known, wait: false };
  if (answer === null) return { id: null, wait: false };
  return { id: last, wait: !last };
}

/**
 * 着せ替えの対象を決める。
 * @param shelf 棚の読み（`st` が `ok` のとき `who` が棚のキャラクターの id、`pics` が絵の在る枚数）
 * @param self 島を歩く姿のキャラクターの id（居なければ null。棚だけで決める入口は渡さない）
 * @param wait 歩く姿がまだ決まっていないか
 * @param me 自分の読み（撮影の台のように、ログインの無い入口は渡さない）
 * @return 着せ替えの対象
 */
export function wearSelfOf(shelf: { st: string; who?: string; pics?: number }, self: string | null | undefined, wait = false, me?: SelfMe): WearSelf {
  if (shelf.st === "ok" && shelf.who && (!self || self === shelf.who)) {
    return shelf.pics ? { kind: "shelf" } : { kind: "char", id: shelf.who };
  }
  if (self) return { kind: "char", id: self };
  if (me && !me.channel) {
    if (me.read === "wait" || me.linking) return { kind: "wait" };
    return me.read === "down" ? { kind: "down" } : { kind: "ayato", why: "channel" };
  }
  if (me) {
    if (shelf.st === "down" || (shelf.st === "wait" && me.read === "down")) return { kind: "down" };
    return shelf.st === "none" ? { kind: "ayato", why: "character" } : { kind: "wait" };
  }
  if (wait || (self === undefined && shelf.st === "wait")) return { kind: "wait" };
  return { kind: "ayato" };
}
