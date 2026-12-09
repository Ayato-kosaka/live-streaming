/**
 * ジュエルの台帳（`docs/island-game.md` G-51〜G-55・決定の記録 0056）。
 *
 * - 1件ごとに出どころ（投げ銭の Checkout の番号・はじめ・テスト・運営）と、
 *   付いた日・消える日を持つ。**消える日は付いた日から決まった日数で、延びない**
 *   （はじめに配るジュエルも同じ。0051 決定5）
 * - 使うときは**消える日の近いものから**
 * - 返金・チャージバックで1件を取り消す。使ってしまったぶんは**負い目**
 *   （`jewelDebt`）になり、負い目のあるあいだは使えない。残っているほかの
 *   ジュエルと、あとから付いたジュエルは、まず負い目を埋める
 *
 * 置き場は `gamePlayers/{島}_{uid}/jewels/{付けた id}`。負い目は、くらし
 * （`gamePlayers/{島}_{uid}`）が持つ。投げ銭で付く数に上限は無い（0051 決定4）。
 *
 * ## ここは実行時に何も読み込まない（`firebase-functions` の記録だけ）
 *
 * 投げ銭の受け口（`tip.ts` の `recordPaid`）がここを読む。**お金の道に
 * 遊びの中身を引き込まない**ために、決まりの数（`jewelsForTip`・期限の日数）は
 * 呼ぶ側が `rules.gen` から渡す。読み込むのは型だけ（書き出すと消える）。
 * 見張りの偽の `require` が `game/` の下の入れ子を辿れないことにも合う
 * （`functions/selftest/tip_selftest.mjs` ほか、`islandApi` を読む見張りぜんぶ）。
 */

import {logger} from "firebase-functions";

/** くらしの入れ物。書類 id は `{島}_{uid}`（`playerId`） */
export const PLAYERS = "gamePlayers";
/** くらしの下の、ジュエル1件ずつ */
export const JEWELS = "jewels";

/**
 * 1人の、いま使えるジュエルを読む窓（埋まったら `grantsOf` が鳴らす）。
 * 窓は**消える日の近い順**に切るので、超えても使う順（G-53）は崩れない。
 * 崩れるのは見せる数（窓の外のぶんが数えられない）だけ。窓は件数で数えるので
 * （1回の投げ銭がいくら大きくても1件）、そこまで持つには、消える前の180日のうちに
 * 200回より多く投げ銭をして、どれも使い切らずに持っている必要がある
 */
export const LOTS_MAX = 200;

/** 出どころ。投げ銭・はじめ（くらしを作ったときに1度だけ）・テスト・運営（試験・お詫び） */
export type JewelSource = "tip" | "starter" | "test" | "operator";

/** ジュエル1件 */
export type Grant = {
  id: string;
  n: number;
  left: number;
  source: JewelSource;
  /** 投げ銭なら Checkout の番号。テスト・運営なら、その操作の番号。はじめなら `starter` */
  ref: string;
  grantedAt: number;
  expiresAt: number;
  revoked?: boolean;
  revokedAt?: number;
};

/** 1件の残りを直す */
export type LotUpdate = {id: string; left: number};

/**
 * 1件の書類に書く「いま使えるか」（`usable`）。窓の問いが等号で引くための欄。
 * 残りが 0 になったもの・取り消したものは false にして、窓から外す
 * （`left > 0` と `expiresAt > いま` の2つの範囲を1つの問いに並べない）
 * @param {number} left 残り
 * @return {boolean} 使えるなら true
 */
export const usableOf = (left: number): boolean => left > 0;

/** 決まりの数。**呼ぶ側が `rules.gen` から渡す**（冒頭の注） */
export type JewelRules = {
  jewelsForTip: (yen: number) => number;
  jewelDays: number;
};

/**
 * くらしの書類 id。
 * @param {string} island 遊ぶ島
 * @param {string} uid ログインした人
 * @return {string} 書類 id
 */
export function playerId(island: string, uid: string): string {
  return `${island}_${uid}`;
}

/**
 * 投げ銭から付けた1件の id。**Checkout の番号から決める**ので、
 * 同じ投げ銭が何度来ても1件。
 * @param {string} sessionId Checkout Session の ID
 * @return {string} 書類 id
 */
export function tipGrantId(sessionId: string): string {
  return `tip_${sessionId}`;
}

/**
 * はじめに配るジュエルの1件の id。**1人に1件で、決まった名前**にするので、
 * くらしを作る取引が2本ぶつかっても、作り直しても、2件にならない（`store.ts` の `bornLife`）。
 */
export const STARTER_GRANT = "starter";

/**
 * 書類の中身を、ジュエル1件として読む。読めなければ null。
 * @param {string} id 書類 id
 * @param {Record<string, unknown>} v 中身
 * @return {Grant | null} 1件
 */
export function grantOf(id: string, v: Record<string, unknown>): Grant | null {
  const num = (x: unknown): number => (typeof x === "number" ? x : NaN);
  const g: Grant = {
    id,
    n: num(v.n),
    left: num(v.left),
    source: v.source as JewelSource,
    ref: String(v.ref ?? ""),
    grantedAt: num(v.grantedAt),
    expiresAt: num(v.expiresAt),
    ...(v.revoked === true ? {revoked: true} : {}),
  };
  if (![g.n, g.left, g.grantedAt, g.expiresAt].every(Number.isFinite)) {
    return null;
  }
  return g;
}

/**
 * いま使えるもの。**消える日の近い順**（同じなら付いた順・id の順）。
 * @param {Grant[]} grants 台帳
 * @param {number} now いま
 * @return {Grant[]} 使える順
 */
export function usable(grants: readonly Grant[], now: number): Grant[] {
  return grants
    .filter((g) => !g.revoked && g.left > 0 && g.expiresAt > now)
    .sort((a, b) =>
      a.expiresAt - b.expiresAt ||
      a.grantedAt - b.grantedAt ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/**
 * 画面に出す4つ（`Me.jewels`）。`starter` は、はじめに配ったジュエルの残り
 * （案内が「すすめる」を出し続けるか。`tutorialSkip`。決定の記録 0054）。
 * @param {Grant[]} grants 台帳
 * @param {number} debt 負い目
 * @param {number} now いま
 * @return {object} `{n, nextExpiry, debt, starter}`
 */
export function jewelSummary(
  grants: readonly Grant[],
  debt: number,
  now: number,
): {n: number; nextExpiry: number | null; debt: number; starter: number} {
  const lots = usable(grants, now);
  return {
    n: lots.reduce((a, g) => a + g.left, 0),
    nextExpiry: lots.length ? lots[0].expiresAt : null,
    debt: Math.max(0, debt),
    starter: lots.filter((g) => g.source === "starter")
      .reduce((a, g) => a + g.left, 0),
  };
}

/**
 * `cost` 個を、はじめのジュエルから、そのあとは消える日の近いものから使う。足りなければ null（何も使わない）。
 * @param {Grant[]} grants 台帳
 * @param {number} cost 使う数
 * @param {number} now いま
 * @return {LotUpdate[] | null} 直す残り
 */
export function spend(
  grants: readonly Grant[],
  cost: number,
  now: number,
): LotUpdate[] | null {
  let need = cost;
  const out: LotUpdate[] = [];
  /* **はじめのジュエルから使う**（案内の時短で投げ銭のジュエルを使いこまない。4-6）。
     そのあとは消える日の近いものから */
  const lots = usable(grants, now);
  const order = [
    ...lots.filter((g) => g.source === STARTER_GRANT),
    ...lots.filter((g) => g.source !== STARTER_GRANT),
  ];
  for (const g of order) {
    if (need <= 0) break;
    const take = Math.min(g.left, need);
    out.push({id: g.id, left: g.left - take});
    need -= take;
  }
  return need > 0 ? null : out;
}

/**
 * 負い目を、残っているジュエルで埋める（消える日の近いものから）。
 * @param {Grant[]} grants 台帳
 * @param {number} debt 負い目
 * @param {number} now いま
 * @return {object} 直す残りと、埋めたあとの負い目
 */
export function settleDebt(
  grants: readonly Grant[],
  debt: number,
  now: number,
): {updates: LotUpdate[]; debt: number} {
  let owe = Math.max(0, debt);
  const updates: LotUpdate[] = [];
  for (const g of usable(grants, now)) {
    if (owe <= 0) break;
    const take = Math.min(g.left, owe);
    updates.push({id: g.id, left: g.left - take});
    owe -= take;
  }
  return {updates, debt: owe};
}

/**
 * 1件を取り消したあと。**使ってしまったぶん（`n - left`）は負い目**になり、
 * ほかに残っているもので埋められるだけ埋める。
 * @param {Grant} grant 取り消す1件
 * @param {Grant[]} others ほかの台帳（取り消す1件を含んでいてもよい）
 * @param {number} debt いまの負い目
 * @param {number} now いま
 * @return {object} 直す残りと、取り消したあとの負い目
 */
export function revokeOne(
  grant: Grant,
  others: readonly Grant[],
  debt: number,
  now: number,
): {updates: LotUpdate[]; debt: number} {
  const used = Math.max(0, grant.n - Math.max(0, grant.left));
  const rest = others.filter((g) => g.id !== grant.id);
  return settleDebt(rest, Math.max(0, debt) + used, now);
}

/**
 * 1件を**一部の返金**で減らしたあと。残すのは `keep` 個（今より多くはしない）。
 * 減らすぶんは、まだ残っているところから引き、足りないぶん（もう使ってしまったぶん）は
 * 負い目になって、ほかに残っているもので埋められるだけ埋める（全部の取り消しと同じ）。
 * @param {Grant} grant 減らす1件
 * @param {number} keep 残す数
 * @param {Grant[]} others ほかの台帳（減らす1件を含んでいてもよい）
 * @param {number} debt いまの負い目
 * @param {number} now いま
 * @return {object} 1件の新しい数と残り、ほかの残りの直し、負い目
 */
export function cutOne(
  grant: Grant,
  keep: number,
  others: readonly Grant[],
  debt: number,
  now: number,
): {n: number; left: number; updates: LotUpdate[]; debt: number} {
  const cut = Math.max(0, grant.n - Math.max(0, keep));
  const fromLeft = Math.min(cut, Math.max(0, grant.left));
  const rest = others.filter((g) => g.id !== grant.id);
  const after = settleDebt(rest, Math.max(0, debt) + cut - fromLeft, now);
  return {
    n: grant.n - cut,
    left: Math.max(0, grant.left) - fromLeft,
    updates: after.updates,
    debt: after.debt,
  };
}

/**
 * 新しい1件の残り。**負い目があれば、まずそれを埋める。**
 * @param {number} n 付ける数
 * @param {number} debt いまの負い目
 * @return {object} 1件の残りと、埋めたあとの負い目
 */
export function payIn(n: number, debt: number): {left: number; debt: number} {
  const pay = Math.min(n, Math.max(0, debt));
  return {left: n - pay, debt: Math.max(0, debt) - pay};
}

/* ------------------------------------------------------------ 置き場 */

type Db = FirebaseFirestore.Firestore;
type Tx = FirebaseFirestore.Transaction;
type Ref = FirebaseFirestore.DocumentReference;

/**
 * いま使えるジュエルを引く問い。**使い切った・取り消した・期限の過ぎたものは
 * 読まず、消える日の近い順に** `LOTS_MAX` 件まで（G-53）。
 *
 * 前は `left > 0` だけで順を付けずに切っていた。期限の過ぎた使い残しが窓を埋めると、
 * 使えるものが窓の外に落ちて、残りが 0 に見え、使えなくなる（#1633 の見直し 5）。
 * 等号（`usable`）と1つの範囲（`expiresAt`）に並べ、索引は
 * `firestore.indexes.json` の `jewels`（`usable, expiresAt`）。
 * @param {Ref} player くらし
 * @param {number} now いま
 * @return {FirebaseFirestore.Query} 問い
 */
export function lotsQuery(player: Ref, now: number): FirebaseFirestore.Query {
  return player.collection(JEWELS)
    .where("usable", "==", true)
    .where("expiresAt", ">", now)
    .orderBy("expiresAt", "asc")
    .limit(LOTS_MAX);
}

/**
 * 引いたものを台帳にする。窓が埋まっていたら鳴らす。
 * @param {FirebaseFirestore.QuerySnapshot} snap 引いたもの
 * @return {Grant[]} 台帳
 */
export function grantsOf(snap: FirebaseFirestore.QuerySnapshot): Grant[] {
  if (snap.size >= LOTS_MAX) {
    /* 素性は出さない。どの窓か・いくつで切ったかだけ（`capWatch.ts` と同じ形。
       あちらを読み込まないのは冒頭の注のとおり） */
    logger.error(
      `窓が埋まりました: jewels LOTS_MAX（${LOTS_MAX}件で切っています）`,
    );
  }
  const grants: Grant[] = [];
  snap.forEach((d) => {
    const g = grantOf(d.id, d.data() ?? {});
    if (g) grants.push(g);
  });
  return grants;
}

/** 取引の中で読んだ、1人ぶんの台帳 */
export type Book = {
  player: Ref;
  /** くらしの中身。まだ無ければ空 */
  had: Record<string, unknown>;
  grants: Grant[];
};

/**
 * 1人ぶんの台帳を、**取引の中で**読む（取引は読みが先、書きが後）。
 * @param {Tx} tx 取引
 * @param {Db} db Firestore
 * @param {string} island 遊ぶ島
 * @param {string} uid その人
 * @param {number} now いま（期限の過ぎたものを読まない）
 * @return {Promise<Book>} 台帳
 */
export async function readBook(
  tx: Tx,
  db: Db,
  island: string,
  uid: string,
  now: number,
): Promise<Book> {
  const player = db.collection(PLAYERS).doc(playerId(island, uid));
  const [p, lots] = await Promise.all([
    tx.get(player),
    tx.get(lotsQuery(player, now)),
  ]);
  return {player, had: p.exists ? p.data() ?? {} : {}, grants: grantsOf(lots)};
}

/**
 * 残りを直す（取引の中で。`readBook` のあと）。
 * @param {Tx} tx 取引
 * @param {Ref} player くらし
 * @param {LotUpdate[]} updates 直す残り
 */
export function writeLots(
  tx: Tx,
  player: Ref,
  updates: readonly LotUpdate[],
): void {
  for (const u of updates) {
    tx.set(player.collection(JEWELS).doc(u.id),
      {left: u.left, usable: usableOf(u.left)}, {merge: true});
  }
}

/** 1件を付けるときに渡すもの */
export type GrantIn = {
  id: string;
  n: number;
  source: JewelSource;
  ref: string;
  now: number;
  days: number;
};

/**
 * 1件の書類の中身と、付けたあとの負い目（**負い目があれば、まずそれを埋める**）。
 * 書かない。書くのは呼ぶ側（`addGrant`・くらしを作る取引）。
 * @param {GrantIn} g 付けるもの
 * @param {number} debt いまの負い目
 * @return {object} 書く中身と、埋めたあとの負い目
 */
export function lotDoc(
  g: GrantIn,
  debt: number,
): {doc: Record<string, unknown>; debt: number} {
  const paid = payIn(g.n, debt);
  return {
    doc: {
      n: g.n,
      left: paid.left,
      usable: usableOf(paid.left),
      source: g.source,
      ref: g.ref,
      grantedAt: g.now,
      expiresAt: g.now + g.days * 86400_000,
    },
    debt: paid.debt,
  };
}

/**
 * 1件を付ける（取引の中で。`readBook` のあと）。**もう在れば付けない**のは、
 * 呼ぶ側が先に確かめる（投げ銭は台帳の元の書類、運営は操作の番号で）。
 * @param {Tx} tx 取引
 * @param {Book} book 読んだ台帳
 * @param {GrantIn} g 付けるもの
 * @return {number} 付けた数
 */
export function addGrant(tx: Tx, book: Book, g: GrantIn): number {
  const lot = lotDoc(g, Number(book.had.jewelDebt) || 0);
  tx.set(book.player.collection(JEWELS).doc(g.id), lot.doc);
  tx.set(book.player, {jewelDebt: lot.debt}, {merge: true});
  return g.n;
}

/**
 * 本物の投げ銭1件ぶんを付ける（`recordPaid` の取引の中。`readBook` のあと）。
 * 数は `jewelsForTip`（¥100 ごとに1つ。上限なし）。0 なら何も書かない。
 * @param {Tx} tx 取引
 * @param {Book} book 読んだ台帳
 * @param {string} sessionId Checkout Session の ID
 * @param {number} yen 払われた額（Stripe の値）
 * @param {number} now いま
 * @param {JewelRules} rules 決まりの数
 * @return {number} 付けた数
 */
export function addTipGrant(
  tx: Tx,
  book: Book,
  sessionId: string,
  yen: number,
  now: number,
  rules: JewelRules,
): number {
  const n = rules.jewelsForTip(yen);
  if (n <= 0) return 0;
  return addGrant(tx, book, {
    id: tipGrantId(sessionId),
    n,
    source: "tip",
    ref: sessionId,
    now,
    days: rules.jewelDays,
  });
}

/**
 * 返金・払い戻し請求で、投げ銭1件ぶんを取り消す。**取引は自分で張る。**
 * 付けていなければ（止めていた・0 だった）何もしない。2度目も何もしない。
 * @param {Db} db Firestore
 * @param {string} island 遊ぶ島
 * @param {string} uid 払った人
 * @param {string} sessionId Checkout Session の ID
 * @param {number} now いま
 * @return {Promise<boolean>} 取り消したか
 */
export async function revokeTipGrant(
  db: Db,
  island: string,
  uid: string,
  sessionId: string,
  now: number,
): Promise<boolean> {
  const player = db.collection(PLAYERS).doc(playerId(island, uid));
  const ref = player.collection(JEWELS).doc(tipGrantId(sessionId));
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return false;
    const grant = grantOf(ref.id, snap.data() ?? {});
    if (!grant || grant.revoked) return false;
    const book = await readBook(tx, db, island, uid, now);
    const debt = Number(book.had.jewelDebt) || 0;
    const after = revokeOne(grant, book.grants, debt, now);
    tx.set(ref, {left: 0, usable: false, revoked: true, revokedAt: now},
      {merge: true});
    writeLots(tx, player, after.updates);
    tx.set(player, {jewelDebt: after.debt}, {merge: true});
    return true;
  });
}

/**
 * **一部の返金**で、投げ銭1件ぶんを減らす。**取引は自分で張る。**
 *
 * 残すのは、返したあとの額で付く数（`keep`。呼ぶ側が `jewelsForTip` で数える）と、
 * いまの数の小さいほう（上限が無いので、ふつうは `keep` そのもの）。**同じ知らせが何度来ても、2度目は何もしない**
 * （数を `keep` に下げたあとは、もう減らすものが無い）。順が入れ替わって
 * 返した額の小さい知らせが後から来ても、数は増やさない。
 * 付けていなければ（止めていた・0 だった）・取り消し済みなら何もしない。
 * @param {Db} db Firestore
 * @param {string} island 遊ぶ島
 * @param {string} uid 払った人
 * @param {string} sessionId Checkout Session の ID
 * @param {number} keep 残す数
 * @param {number} now いま
 * @return {Promise<boolean>} 減らしたか
 */
export async function cutTipGrant(
  db: Db,
  island: string,
  uid: string,
  sessionId: string,
  keep: number,
  now: number,
): Promise<boolean> {
  const player = db.collection(PLAYERS).doc(playerId(island, uid));
  const ref = player.collection(JEWELS).doc(tipGrantId(sessionId));
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists) return false;
    const grant = grantOf(ref.id, snap.data() ?? {});
    if (!grant || grant.revoked || keep >= grant.n) return false;
    const book = await readBook(tx, db, island, uid, now);
    const debt = Number(book.had.jewelDebt) || 0;
    const after = cutOne(grant, keep, book.grants, debt, now);
    tx.set(ref, {n: after.n, left: after.left, usable: usableOf(after.left),
      cutAt: now}, {merge: true});
    writeLots(tx, player, after.updates);
    tx.set(player, {jewelDebt: after.debt}, {merge: true});
    return true;
  });
}
