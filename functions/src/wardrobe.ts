/**
 * 着せ替え（棚）の口（#1564）。決まりは `docs/island-character.md` 5章と
 * `docs/adr/0040-character-wardrobe.md`・`0043-wardrobe-slots.md`。
 *
 * ## 形
 *
 * - **棚**: キャラクターの書類の下の `wardrobe/{絵のid}`。1枚は背景なし・背景ありの1組
 *   （`images`）と名前・足した日。絵の実物は `island/wardrobe/{id}/{絵のid}/` に置く
 * - **いま着ているもの**: キャラクターの書類の `wearing`。**入れ物（map）**で、
 *   いまは `outfit`（棚の絵のid）だけ。帽子・サングラス・ペットは、あとで鍵を足す（0043）
 * - **いまの1組**: キャラクターの書類の `images` と `island/characters/{id}/`。
 *   **着ているものから作った出来上がり**で、書くのはここの着替えだけ。
 *   読む側（島・図鑑・`/me`・カード・アラート）は、いままでどおりここだけを読む
 *
 * ## 着替え = 棚から、いまの置き場へ写す
 *
 * 読む側を1行も変えないため（0040 の理由）。写した組に無い同じ役どころの
 * ファイル（型や幅の違う古いもの）は消す。残すと、口が前の絵の webp を
 * 選び続ける（`islandCharacter.ts` の「短い名前で絵を返す」）。
 *
 * 帽子やペットを足す日は、ここの「写す」が「棚の絵に小物を重ねて焼く」に
 * 変わるだけで、読む側はそのまま（0043）。
 *
 * ## 持つ料理（`wearing.dish`）は焼かない（0057）
 *
 * 島のくらしで作った料理を1皿持たせる枠。**正はくらしの `wear`**
 * （`gamePlayers/{遊ぶ島}_{uid}`。くらしの口が書く）で、ここはそれを位置ごと
 * 写すだけ（`syncHeldDish`）。絵は1枚も作らない。見せる側が、いまの1組の上に
 * 料理を重ねる（`site/lib/held.ts`）。写すのは本人・作った料理・幅の中、の
 * 3つがそろったときだけ（`docs/island-character.md` C-12）。
 *
 * ## 誰が何をできるか
 *
 * | 誰 | できること |
 * | --- | --- |
 * | あやと（`ownerUid`） | 棚に足す・名前を付ける・消す・着せる |
 * | 本人（結んだチャンネル＝キャラクターの `channelId`） | 自分の棚から着る絵を選ぶ |
 *
 * 本人を、名乗りや呼び名では引かない。`islandUsers.channelId` は YouTube に
 * `mine=true` で確かめた値しか入らない（`POST /me`）。2人当たったら決めない。
 */

import {logger} from "firebase-functions";
import {GAME_ISLAND, WEAR_RANGE, findRare} from "./game/rules.gen";
/* くらしの書類は章の島でなく台帳の接頭辞で引く（V-G04-6・VM-1。章が変わっても同じ書類） */
import {LEDGER_PREFIX} from "./game/v4/shape";
import * as admin from "firebase-admin";
import {randomUUID} from "crypto";
import {
  BUCKET,
  CHARACTERS,
  CHARACTER_ID,
  DISH_SLUG,
  IMAGE_TYPES,
  ROLES,
  heldOf,
  picture,
  saveRole,
  shapeFull,
  storageUrl,
  wear4Of,
  type Held,
  type Json,
  type Role,
} from "./islandCharacter";

/** 棚の絵のid。乱数の16進（`randomUUID` の - を抜いたもの）。 */
const OUTFIT_ID = /^[A-Za-z0-9]{8,40}$/;

/** 1人の棚に置ける枚数。年に1枚描き直す人で、40年ぶん。 */
const MAX_OUTFITS = 40;

/** 名前の長さ。「1周年」「ハロウィン2026」くらい。 */
const MAX_OUTFIT_NAME = 40;

/**
 * 着替えの歯止め（1日の回数）。着替えを1日で止めるための数ではなく、壊れた画面が
 * 口を叩き続けたときに止まる数（1回ごとに置き場の絵を写すので、歯止めは残す）。
 * 前は 30 で、着くらべていて届く数だった。
 */
const WEARS_PER_DAY = 1000;

/** 棚が空の人に足すとき、先に入れるいまの1組の名前（決まりの C-9）。 */
const KEEP_NAME_DEFAULT = "はじめの絵";

/** 置き場の1ファイルの頭のほうに付ける、手前の覚え方。 */
const CACHE = "public, max-age=31536000, immutable";

/**
 * 遊ぶ島と、持たせる位置・大きさの幅。**正は `site/content/game.ts`**
 * （`GAME_ISLAND`・`WEAR_RANGE`）で、ここは機械の写し（`functions/src/game/rules.gen.ts`。
 * `functions/tools/gamerules.mjs` が写し、ずれたら `--check` が落ちる）から読む。
 */
export {GAME_ISLAND};
export const HELD_RANGE = WEAR_RANGE;

/** くらしの書類（#1633 が書く。ここは読むだけ）。 */
const PLAYERS = admin.firestore().collection("gamePlayers");

/**
 * 本人のくらしの書類。**本人の uid でしか引かない**（他人の料理を写す道を作らない）。
 * @param {string} uid ログインしている人
 * @return {FirebaseFirestore.DocumentReference} くらしの書類
 */
const playerDoc = (uid: string) => PLAYERS.doc(`${LEDGER_PREFIX}_${uid}`);

/** 呼ぶ側から借りるもの。「誰か」を見るところを増やさない。 */
export type WardrobeDeps = {
  /** ログインしている人。チャンネルを結んでいれば channelId が入る */
  whoIs: (header?: string) => Promise<{uid: string; channelId?: string} | null>;
  /** あやとなら uid、違えば null */
  ownerUid: (header?: string) => Promise<string | null>;
  /** 1日の枠を1つ使う。枠の中なら true */
  takeQuota: (who: string, kind: string, limit: number) => Promise<boolean>;
};

export type WardrobeReq = {
  method: string;
  path: string;
  auth?: string;
  body: Json;
};

export type WardrobeRes = {
  set(k: string, v: string): unknown;
  status(n: number): WardrobeRes;
  json(b: unknown): unknown;
};

/** 置き場の1ファイルを、名前から読んだもの。 */
type Part = {role: Role; key: string; ext: string; name: string};

/**
 * 置き場の名前を、役どころ・幅・型に分ける。
 * @param {string} name 置き場の名前
 * @return {Part | null} 分けたもの。絵でなければ null
 */
function partOf(name: string): Part | null {
  const m = /\/(plain|scene)-(\d+|full)\.([A-Za-z0-9]+)$/.exec(name);
  if (!m || !IMAGE_TYPES[m[3].toLowerCase()]) return null;
  return {role: m[1] as Role, key: m[2], ext: m[3].toLowerCase(), name};
}

/**
 * 置き場の頭の下にある絵を、役どころと幅ごとに1つずつ選ぶ。
 *
 * **同じ幅が2つあれば webp を採る。** 口（「短い名前で絵を返す」）と同じ選びかた。
 * 選ばなかったほうは、写さない。
 * @param {string} prefix 置き場の頭（末尾の / あり）
 * @return {Promise<Map<string, Part>>} `役どころ-幅` → 1ファイル
 */
async function listParts(prefix: string): Promise<Map<string, Part>> {
  const [files] = await admin.storage().bucket(BUCKET).getFiles({prefix});
  const have = new Map<string, Part>();
  for (const f of files) {
    const p = partOf(f.name);
    if (!p) continue;
    const k = `${p.role}-${p.key}`;
    const now = have.get(k);
    if (!now || (p.ext === "webp" && now.ext !== "webp")) have.set(k, p);
  }
  return have;
}

/**
 * 1ファイルを写して、新しい合言葉を付ける。
 *
 * **合言葉は新しくする。** 置き場の手前は1年覚える（`immutable`）ので、
 * 同じ URL のまま中身を変えると、覚えている端末には前の絵が出続ける。
 * URL が変われば、名簿を読み直した側から新しい絵になる。
 * @param {string} from 写す元
 * @param {string} to 写す先
 * @return {Promise<string>} 写した先の URL
 */
async function copyOne(from: string, to: string): Promise<string> {
  const bucket = admin.storage().bucket(BUCKET);
  const token = randomUUID();
  await bucket.file(from).copy(bucket.file(to));
  await bucket.file(to).setMetadata({
    cacheControl: CACHE,
    metadata: {firebaseStorageDownloadTokens: token},
  });
  return storageUrl(to, token);
}

/**
 * 選んだファイルを、別の頭の下へ写し、書類に入れる `images` を作る。
 * @param {Map<string, Part>} parts 写すもの
 * @param {string} toDir 写す先の頭（末尾の / なし）
 * @param {Json} sizesFrom 大きさ（w・h）を引く元の `images`
 * @return {Promise<Json>} 役どころ → 絵（`url` `sizes` `w` `h`）
 */
async function copyParts(
  parts: Map<string, Part>,
  toDir: string,
  sizesFrom: Json,
): Promise<Json> {
  const images: Json = {};
  for (const p of parts.values()) {
    const base = p.name.slice(p.name.lastIndexOf("/") + 1);
    const url = await copyOne(p.name, `${toDir}/${base}`);
    const now = (images[p.role] ?? {sizes: {}}) as Json;
    if (p.key === "full") now.url = url;
    else (now.sizes as Json)[p.key] = url;
    images[p.role] = now;
  }
  for (const role of ROLES) {
    const now = images[role] as Json | undefined;
    if (!now) continue;
    const was = (sizesFrom[role] ?? {}) as Json;
    if (typeof was.w === "number") now.w = was.w;
    if (typeof was.h === "number") now.h = was.h;
  }
  return images;
}

/**
 * 棚の1枚を、画面に返す形にする。
 * @param {string} id 棚の絵のid
 * @param {Json} v 入っている値
 * @return {Json} 画面に返す形
 */
function shapeOutfit(id: string, v: Json): Json {
  const im = (typeof v.images === "object" && v.images ? v.images : {}) as Json;
  return {
    id,
    name: typeof v.name === "string" ? v.name : "",
    addedAt: typeof v.addedAt === "string" ? v.addedAt : "",
    plain: picture(im.plain),
    scene: picture(im.scene),
  };
}

/**
 * 1人の棚と、いま着ているものを読む。
 * @param {string} id キャラクターの書類ID
 * @param {Json} had キャラクターの書類
 * @return {Promise<Json>} `{wearing, outfits}`
 */
async function readShelf(id: string, had: Json): Promise<Json> {
  const snap = await CHARACTERS.doc(id).collection("wardrobe")
    .limit(MAX_OUTFITS + 1).get();
  const outfits: Json[] = [];
  snap.forEach((d) => outfits.push(shapeOutfit(d.id, d.data() ?? {})));
  /* 古い順。並べ替えは引いてから（索引を作らない・#168） */
  outfits.sort((a, b) => String(a.addedAt).localeCompare(String(b.addedAt)));
  const w = (typeof had.wearing === "object" && had.wearing ?
    had.wearing : {}) as Json;
  return {
    /* **入れ物で返す。** あとで帽子（`head`）などが増える（0043）。
       画面は知らない鍵を無視する */
    wearing: {
      outfit: typeof w.outfit === "string" ? w.outfit : null,
      /* 持つ料理（0057）。絵には焼いていないので、画面は上に重ねて出す */
      dish: heldOf(w.dish),
      /* Ver.4 の着せ替えの写し（手に持つ品と連れて歩く子。V-A06-1・
         V-C09-4）。アラートの名簿と同じ形・同じ関数（`wear4Of`）。
         Ver.4 がまだ写していなければ null で、画面は `dish` を描く
         （`/me` の立ち位置がアラートと同じ姿を出す。`wearOf`） */
      wear4: wear4Of(w),
    },
    outfits,
  };
}

/**
 * 棚が空の人の、いまの1組を棚の1枚目に入れる（C-9）。
 *
 * **描き直しで前の絵を失わない**ため。いまの差し替えは同じ名前で上書きするので、
 * 棚を作っても、足す前に入れておかなければ同じ失いかたを繰り返す。
 * @param {string} id キャラクターの書類ID
 * @param {Json} had キャラクターの書類
 * @param {string} name 付ける名前
 * @param {string} by 入れた人の uid
 * @return {Promise<string | null>} 入れた棚の絵のid。いまの絵が無ければ null
 */
async function keepCurrent(
  id: string,
  had: Json,
  name: string,
  by: string,
): Promise<string | null> {
  const parts = await listParts(`island/characters/${id}/`);
  if (parts.size === 0) return null;
  const oid = newOutfitId();
  const images = await copyParts(
    parts,
    `island/wardrobe/${id}/${oid}`,
    (typeof had.images === "object" && had.images ? had.images : {}) as Json,
  );
  const now = new Date().toISOString();
  await CHARACTERS.doc(id).collection("wardrobe").doc(oid).set({
    slot: "outfit",
    name,
    images,
    addedAt: now,
    addedBy: by,
  });
  /* いまの1組そのものなので、**着ているのはこの1枚。** 置き場は写さない */
  await CHARACTERS.doc(id).set(
    {wearing: {outfit: oid, at: now, by}},
    {merge: true},
  );
  return oid;
}

/**
 * 棚の絵のidを振る。
 * @return {string} 32字の16進
 */
function newOutfitId(): string {
  return randomUUID().replace(/-/g, "");
}

/**
 * 棚の1枚を着る。**いまの置き場へ写し、`images` と `wearing` を書く。**
 *
 * 写すのは棚の1枚が持っている役どころだけ。**持っていない役どころは、
 * いまの置き場からも消す**（背景ありの無い絵を着たのに、前の絵の背景ありが
 * 図鑑に残ると、別々の絵が1人に並ぶ）。
 * @param {string} id キャラクターの書類ID
 * @param {string} oid 棚の絵のid
 * @param {string} by 着せた人の uid
 * @return {Promise<Json | null>} 書いたあとのキャラクターの書類。棚に無ければ null
 */
async function wear(id: string, oid: string, by: string): Promise<Json | null> {
  const ref = CHARACTERS.doc(id);
  const o = await ref.collection("wardrobe").doc(oid).get();
  if (!o.exists) return null;
  const outfit = o.data() ?? {};
  const parts = await listParts(`island/wardrobe/${id}/${oid}/`);
  if (parts.size === 0) return null;

  const images = await copyParts(
    parts,
    `island/characters/${id}`,
    (typeof outfit.images === "object" && outfit.images ?
      outfit.images : {}) as Json,
  );

  /* 写した組に無い名前を消す（C-8）。写したあとで消すので、途中で
     こけても「絵が1枚も無い人」にはならない */
  const kept = new Set(
    [...parts.values()].map((p) =>
      `island/characters/${id}/${p.name.slice(p.name.lastIndexOf("/") + 1)}`),
  );
  const bucket = admin.storage().bucket(BUCKET);
  const [files] = await bucket.getFiles({prefix: `island/characters/${id}/`});
  for (const f of files) {
    if (!partOf(f.name) || kept.has(f.name)) continue;
    try {
      await f.delete();
    } catch (e) {
      logger.warn("wardrobe stale delete failed", id, String(e));
    }
  }

  const now = new Date().toISOString();
  const patch: Json = {
    images,
    /* **入れ物の中は、全身の絵の鍵だけ書く。** `wearing` ごと書くと、
       持たせている料理（`wearing.dish`。0057）が着替えるたびに消える */
    "wearing.outfit": oid,
    "wearing.at": now,
    "wearing.by": by,
    /* 画面から直したのと同じ扱い。移行の道具はこれが入った行を触らない */
    editedAt: now,
    editedBy: by,
    updatedAt: now,
  };
  /* **`update` で欄ごと入れ替える。** `set` の merge は入れ物の中まで混ぜるので、
     棚の1枚が持っていない役どころ（前の絵の背景あり）が `images` に残る */
  await ref.update(patch);
  return (await ref.get()).data() ?? {};
}

/** 持つ料理を写せなかった理由。 */
type HeldWhy = "no-character" | "not-cooked" | "bad-wear";

/** 持つ料理を写した結果。断ったときは理由。 */
export type HeldSync =
  | {ok: true; id: string; held: Held | null; changed: boolean}
  | {ok: false; why: HeldWhy};

/** 写す前に決めたこと。書くのは `applyHeld`。 */
type HeldPlan =
  | {ok: true; next: Held | null; changed: boolean}
  | {ok: false; why: Exclude<HeldWhy, "no-character">};

/**
 * 幅の中か。**丸めない。** 外れた値は、くらしの口かこちらのどちらかが
 * 壊れているので、写さずに断る（黙って端へ寄せると、本人が決めた位置と違う絵が出る）。
 * @param {unknown} v 値
 * @param {number[]} r 幅
 * @return {boolean} 中なら true
 */
function within(v: unknown, r: readonly number[]): v is number {
  return typeof v === "number" && Number.isFinite(v) && v >= r[0] && v <= r[1];
}

/**
 * くらしの `wear` を読んで、何を写すかを決める。**読みも書きもしない。**
 *
 * 送られた値は使わない。本人のキャラクター（C-4 で引いたもの）と、本人の
 * くらしの書類を呼ぶ側が自分で読むので、画面から他人の料理や作っていない料理を
 * 持たせる道が無い。
 * @param {Json} had 本人のキャラクターの書類
 * @param {Json} g 本人のくらしの書類（無ければ空）
 * @return {HeldPlan} 写すもの。写せなければ理由
 */
function planFrom(had: Json, g: Json): HeldPlan {
  const w = (typeof had.wearing === "object" && had.wearing ?
    had.wearing : {}) as Json;
  const now = heldOf(w.dish);
  const wear = (typeof g.wear === "object" && g.wear ? g.wear : {}) as Json;
  /* くらしが無い・何も持たせていない → 外す */
  if (wear.dish === null || wear.dish === undefined) {
    return {ok: true, next: null, changed: now !== null};
  }
  const slug = typeof wear.dish === "string" ? wear.dish : "";
  /* めずらしい品（決定の記録 0061）はアラートに写さない（次の段）。前の料理を残さず、外す */
  if (findRare(slug)) return {ok: true, next: null, changed: now !== null};
  if (!DISH_SLUG.test(slug)) return {ok: false, why: "bad-wear"};
  /* **自分で作った料理だけ**（G-27）。市場で買った皿・レシピだけでは持てない */
  const cooked = (typeof g.cooked === "object" && g.cooked ?
    g.cooked : {}) as Json;
  const n = cooked[slug];
  if (!(typeof n === "number" && n >= 1)) {
    return {ok: false, why: "not-cooked"};
  }
  if (
    !within(wear.x, HELD_RANGE.x) ||
    !within(wear.y, HELD_RANGE.y) ||
    !within(wear.s, HELD_RANGE.s)
  ) {
    return {ok: false, why: "bad-wear"};
  }
  const next: Held = {dish: slug, x: wear.x, y: wear.y, s: wear.s};
  const same = !!now && now.dish === next.dish && now.x === next.x &&
    now.y === next.y && now.s === next.s;
  return {ok: true, next, changed: !same};
}

/**
 * くらしの `wear` を読んで、何を写すかだけを決める（枠を使うかを見るため）。
 * **書かない。** 書くのは `applyHeld` で、そこでもう一度読み直して決める。
 * @param {string} uid ログインしている人
 * @param {Json} had 本人のキャラクターの書類
 * @return {Promise<HeldPlan>} 写すもの。写せなければ理由
 */
async function planHeld(uid: string, had: Json): Promise<HeldPlan> {
  const game = await playerDoc(uid).get();
  return planFrom(had, (game.exists ? game.data() ?? {} : {}) as Json);
}

/**
 * **くらしとキャラクターを1つの取引で読み、決めて、写す。** 入れ物の中の `dish` だけ。
 *
 * 前は読むのと書くのが取引の外で分かれていて、続けて2回持ち替えると、
 * 先に読んだ古いほうの写しが後から書き終わり、キャラクターが前の料理のまま
 * 残ることがあった（#1633 の見直し 8）。取引にすれば、途中でくらしか
 * キャラクターが変わったら読み直すので、残るのはいつも、くらしのいまの `wear`。
 * @param {string} id キャラクターの書類ID
 * @param {string} uid ログインしている人（写した人）
 * @return {Promise<HeldPlan>} 写したもの。写せなければ理由
 */
async function applyHeld(id: string, uid: string): Promise<HeldPlan> {
  const ref = CHARACTERS.doc(id);
  return admin.firestore().runTransaction(async (tx) => {
    const [c, game] = await Promise.all([tx.get(ref), tx.get(playerDoc(uid))]);
    const plan = planFrom(
      (c.exists ? c.data() ?? {} : {}) as Json,
      (game.exists ? game.data() ?? {} : {}) as Json,
    );
    if (plan.ok && plan.changed) {
      const at = new Date().toISOString();
      const next = plan.next;
      tx.update(ref, {
        "wearing.dish": next ?
          {slug: next.dish, x: next.x, y: next.y, s: next.s, at, by: uid} :
          admin.firestore.FieldValue.delete(),
        updatedAt: at,
      });
    }
    return plan;
  });
}

/**
 * 本人のキャラクターの書類ID。**結んだチャンネルだけで引く。** 結んでいない・
 * 当たらない・2人当たったら null（決めない。C-4）。
 * @param {string | undefined} channelId 結んだチャンネル（`whoIs` のもの）
 * @return {Promise<string | null>} 書類ID
 */
async function characterIdOf(
  channelId: string | undefined,
): Promise<string | null> {
  const hit = channelId ?
    await CHARACTERS.where("channelId", "==", channelId).limit(2).get() :
    null;
  if (!hit || hit.docs.length !== 1) return null;
  return hit.docs[0].id;
}

/**
 * **描いたキャラクターを持つ人か**（くらしの口が `wear` の前に聞く。G-28・0051 決定2）。
 * 引き当ては、持つ料理を写す道（`syncHeldDish`）と同じ1か所（`characterIdOf`）。
 * 持っていない人は、あやとの決まった姿で歩き、料理を持たせない。
 * @param {string | undefined} channelId 結んだチャンネル（`whoIs` のもの）
 * @return {Promise<boolean>} 持っていれば true
 */
export async function hasCharacter(
  channelId: string | undefined,
): Promise<boolean> {
  return (await characterIdOf(channelId)) !== null;
}

/**
 * **本人のキャラクターの書類の道**（Ver.4 の口が、着せ替えのあとに札へ写す先。V-A06-1・V-A02-4。
 * `functions/src/game/http.ts` の `GameDeps.characterPath`）。持っていなければ null。
 * 引き当ては `hasCharacter`・`walkPass`・持つ料理の写し（`syncHeldDish`）と
 * 同じ1か所（`characterIdOf`）。
 * 結んだチャンネルだけで引き、2人当たれば決めない（C-4）。画面から送られた値は使わない。
 * @param {string | undefined} channelId 結んだチャンネル（`whoIs` のもの）
 * @return {Promise<string | null>} 書類の道（`islandCharacter/{id}`）
 */
export async function characterPath(
  channelId: string | undefined,
): Promise<string | null> {
  const id = await characterIdOf(channelId);
  return id ? CHARACTERS.doc(id).path : null;
}

/** 近景でほかの人に歩いて見える絵の通行証（`firestore.rules` の `gameWalk` が突き合わせる） */
const WALK_PASS = admin.firestore().collection("gameWalkPass");

/**
 * **描いたキャラクターを持つ人かを答え、持っていれば通行証を置く**（`docs/island-game.md` G-103）。
 *
 * 近景のほかの人の印（`gameWalk/{島}/walkers/{uid}`）はブラウザが直に書く。絵（`icon`）を
 * 本人に書かせると、他人のキャラクターを名乗れる。ルールが、ここで置いた `gameWalkPass/{uid}.icon`
 * と突き合わせる（ブラウザからは読めない・書けない）。引き当ては `hasCharacter` と同じ1か所。
 * 持っていない人の通行証は消す（キャラクターを外した人が、前の絵で歩き続けない）。
 * @param {string} uid ログインしている人
 * @param {string | undefined} channelId 結んだチャンネル（`whoIs` のもの）
 * @return {Promise<boolean>} 持っていれば true
 */
export async function walkPass(
  uid: string,
  channelId: string | undefined,
): Promise<boolean> {
  const id = await characterIdOf(channelId);
  try {
    if (id) await WALK_PASS.doc(uid).set({icon: id});
    else await WALK_PASS.doc(uid).delete();
  } catch (e) {
    /* 通行証が置けなくても、くらしは続ける（近景でほかの人に見えないだけ） */
    logger.warn("walkPass", {err: String(e)});
  }
  return id !== null;
}

/**
 * **くらしの `wear` を、本人のキャラクターの `wearing.dish` へ写す**（0057・C-12）。
 *
 * くらしの口（#1633）が `wear` を書いたあと、同じ回に呼ぶ。1日の枠は数えない
 * （くらしの口が自分の枠を持つ）。同じものなら書かない。
 * @param {string} uid ログインしている人
 * @param {string | undefined} channelId 結んだチャンネル（`whoIs` のもの）
 * @return {Promise<HeldSync>} 写した結果
 */
export async function syncHeldDish(
  uid: string,
  channelId: string | undefined,
): Promise<HeldSync> {
  /* **結んだチャンネルだけで引く。** 2人当たったら決めない（C-4） */
  const id = await characterIdOf(channelId);
  if (!id) return {ok: false, why: "no-character"};
  const plan = await applyHeld(id, uid);
  if (!plan.ok) return plan;
  return {ok: true, id, held: plan.next, changed: plan.changed};
}

/** 役どころを置いた結果。断ったときは理由と役どころ。 */
type Put = {images: Json; changed: boolean} | {error: string; role?: string};

/**
 * 送られてきた役どころを、棚の1枚に置く。
 * @param {string} id キャラクターの書類ID
 * @param {string} oid 棚の絵のid
 * @param {Json} body 送られてきたもの
 * @param {Json} had 棚の1枚に入っていた `images`
 * @return {Promise<Put>} 書く `images`。断ったときは理由
 */
async function putRoles(
  id: string,
  oid: string,
  body: Json,
  had: Json,
): Promise<Put> {
  const dir = `island/wardrobe/${id}/${oid}`;
  const images = {...had};
  let changed = false;
  for (const role of ROLES) {
    const sent = body[role];
    if (!sent || typeof sent !== "object") continue;
    /* **元の1枚が来たら、その役どころを置き直す。** 型が変わると
       （png → webp）古いほうが残り、着替えで両方写ってしまう */
    if ((sent as Json).full) {
      const [old] = await admin.storage().bucket(BUCKET)
        .getFiles({prefix: `${dir}/${role}-`});
      for (const f of old) await f.delete().catch(() => undefined);
    }
    const was = (sent as Json).full ? {} :
      ((typeof had[role] === "object" && had[role] ? had[role] : {}) as Json);
    const saved = await saveRole(dir, role, sent as Json, was);
    if ("error" in saved) return {error: String(saved.error), role};
    images[role] = saved;
    changed = true;
  }
  return {images, changed};
}

/**
 * 名前を整える。
 * @param {unknown} v 送られてきた値
 * @return {string} 前後の空白を落として切ったもの
 */
function nameOf(v: unknown): string {
  return typeof v === "string" ? v.trim().slice(0, MAX_OUTFIT_NAME) : "";
}

/**
 * 着せ替えの口。**扱った URL なら true を返す。**
 * @param {WardrobeReq} q 受け取ったもの
 * @param {WardrobeRes} res 返す先
 * @param {WardrobeDeps} deps 呼ぶ側から借りるもの
 * @return {Promise<boolean>} ここで扱ったかどうか
 */
export async function handleWardrobe(
  q: WardrobeReq,
  res: WardrobeRes,
  deps: WardrobeDeps,
): Promise<boolean> {
  /* ---------------- 本人 ---------------- */
  const mine = q.method === "GET" || q.method === "POST";
  if (q.path === "/me/wardrobe" && mine) {
    res.set("Cache-Control", "no-store");
    const who = await deps.whoIs(q.auth);
    if (!who) {
      res.status(401).json({error: "sign in"});
      return true;
    }
    try {
      /* **結んだチャンネルだけで引く。** 名乗り・呼び名では引かない（C-4） */
      const hit = who.channelId ?
        await CHARACTERS.where("channelId", "==", who.channelId)
          .limit(2).get() :
        null;
      if (!hit || hit.size !== 1) {
        if (q.method === "POST") {
          res.status(404).json({error: "no character"});
        } else {
          res.json({character: null});
        }
        return true;
      }
      const doc = hit.docs[0];
      const id = doc.id;
      let had = doc.data() ?? {};

      if (q.method === "POST") {
        /* 持つ料理を、くらしから写す（0057）。**送られた料理と位置は使わない。**
           写す中身はくらしの書類が決める（`planHeld`）。口は同じ1本
           （本文の `dish` で分ける） */
        if (q.body.dish !== undefined) {
          if (q.body.dish !== "sync") {
            res.status(400).json({error: "bad dish"});
            return true;
          }
          const plan = await planHeld(who.uid, had);
          if (!plan.ok) {
            res.status(plan.why === "not-cooked" ? 403 : 400)
              .json({error: plan.why});
            return true;
          }
          /* 変わらないなら何もしない（枠も使わない） */
          if (plan.changed) {
            if (!(await deps.takeQuota(who.uid, "wear", WEARS_PER_DAY))) {
              res.status(429).json({error: "too many"});
              return true;
            }
            /* 書くときは取引の中で読み直して決め直す（上の決めは枠を使うかを見るだけ） */
            const done = await applyHeld(id, who.uid);
            if (!done.ok) {
              res.status(done.why === "not-cooked" ? 403 : 400)
                .json({error: done.why});
              return true;
            }
            had = (await CHARACTERS.doc(id).get()).data() ?? {};
          }
        } else {
          const oid = typeof q.body.outfit === "string" ? q.body.outfit : "";
          if (!OUTFIT_ID.test(oid)) {
            res.status(400).json({error: "bad outfit"});
            return true;
          }
          const now = (typeof had.wearing === "object" && had.wearing ?
            had.wearing : {}) as Json;
          /* いま着ている絵をもう一度押しただけなら、何もしない（枠も使わない） */
          if (now.outfit !== oid) {
            if (!(await deps.takeQuota(who.uid, "wear", WEARS_PER_DAY))) {
              res.status(429).json({error: "too many"});
              return true;
            }
            const after = await wear(id, oid, who.uid);
            if (!after) {
              res.status(404).json({error: "no outfit"});
              return true;
            }
            had = after;
          }
        }
      }
      const shelf = await readShelf(id, had);
      res.json({
        character: {id, emoji: typeof had.emoji === "string" ? had.emoji : ""},
        ...shelf,
      });
    } catch (e) {
      logger.warn("me wardrobe failed", String(e));
      res.status(502).json({error: "unavailable"});
    }
    return true;
  }

  /* ---------------- あやと ---------------- */
  const m = /^\/characters\/([^/]+)\/wardrobe(?:\/([^/]+)(\/wear)?)?$/
    .exec(q.path);
  if (!m) return false;
  res.set("Cache-Control", "no-store");
  const uid = await deps.ownerUid(q.auth);
  if (!uid) {
    res.status(403).json({error: "not allowed"});
    return true;
  }
  const id = decodeURIComponent(m[1]);
  const oid = m[2] ? decodeURIComponent(m[2]) : "";
  if (!CHARACTER_ID.test(id) || (m[2] && !OUTFIT_ID.test(oid))) {
    res.status(400).json({error: "bad id"});
    return true;
  }
  try {
    const ref = CHARACTERS.doc(id);
    const cur = await ref.get();
    if (!cur.exists) {
      res.status(404).json({error: "no character"});
      return true;
    }
    let had = cur.data() ?? {};
    const shelfRef = ref.collection("wardrobe");

    /* 棚を読む */
    if (q.method === "GET" && !m[2]) {
      res.json(await readShelf(id, had));
      return true;
    }

    /* 棚に1枚足す。**役どころは1つずつ来る**（2枚まとめると細い電波で落ちる） */
    if (q.method === "POST" && !m[2]) {
      const count = (await shelfRef.limit(MAX_OUTFITS + 1).get()).size;
      if (count >= MAX_OUTFITS) {
        res.status(400).json({error: "shelf full"});
        return true;
      }
      if (!ROLES.some((r) => q.body[r] && typeof q.body[r] === "object")) {
        res.status(400).json({error: "no image"});
        return true;
      }
      if (count === 0) {
        const keep = nameOf(q.body.keepName) || KEEP_NAME_DEFAULT;
        await keepCurrent(id, had, keep, uid);
        had = (await ref.get()).data() ?? {};
      }
      const nid = newOutfitId();
      const put = await putRoles(id, nid, q.body, {});
      if ("error" in put) {
        await admin.storage().bucket(BUCKET)
          .deleteFiles({prefix: `island/wardrobe/${id}/${nid}/`})
          .catch(() => undefined);
        res.status(400).json(put);
        return true;
      }
      const doc = {
        slot: "outfit",
        name: nameOf(q.body.name),
        images: put.images,
        addedAt: new Date().toISOString(),
        addedBy: uid,
      };
      await shelfRef.doc(nid).set(doc);
      res.json({outfit: shapeOutfit(nid, doc), ...(await readShelf(id, had))});
      return true;
    }

    const oref = shelfRef.doc(oid);

    /* 着せる */
    if (q.method === "POST" && m[3]) {
      const after = await wear(id, oid, uid);
      if (!after) {
        res.status(404).json({error: "no outfit"});
        return true;
      }
      res.json({
        character: shapeFull(id, after),
        ...(await readShelf(id, after)),
      });
      return true;
    }

    /* 1枚を直す（名前・役どころを足す） */
    if (q.method === "POST" && !m[3]) {
      const o = await oref.get();
      if (!o.exists) {
        res.status(404).json({error: "no outfit"});
        return true;
      }
      const ov = o.data() ?? {};
      const put = await putRoles(
        id,
        oid,
        q.body,
        (typeof ov.images === "object" && ov.images ? ov.images : {}) as Json,
      );
      if ("error" in put) {
        res.status(400).json(put);
        return true;
      }
      const patch: Json = {images: put.images};
      if (typeof q.body.name === "string") patch.name = nameOf(q.body.name);
      await oref.set(patch, {merge: true});
      /* **着ている1枚の絵を直したら、そのまま島にも写す。** 写さないと、
         棚では新しく、島では古いままになる */
      const w = (typeof had.wearing === "object" && had.wearing ?
        had.wearing : {}) as Json;
      let rewore = false;
      if (put.changed && w.outfit === oid) {
        const after = await wear(id, oid, uid);
        if (after) {
          had = after;
          rewore = true;
        }
      }
      /* 写し直したら、机の一覧もそのまま差し替えられるように1人ぶんを返す
         （写すと古い絵の合言葉が切れるので、一覧が古い URL のまま割れる） */
      res.json({
        outfit: shapeOutfit(oid, {...ov, ...patch}),
        ...(rewore ? {character: shapeFull(id, had)} : {}),
        ...(await readShelf(id, had)),
      });
      return true;
    }

    /* 1枚を消す。**着ている絵は消さない** */
    if (q.method === "DELETE" && !m[3]) {
      const w = (typeof had.wearing === "object" && had.wearing ?
        had.wearing : {}) as Json;
      if (w.outfit === oid) {
        res.status(409).json({error: "wearing"});
        return true;
      }
      try {
        await admin.storage().bucket(BUCKET)
          .deleteFiles({prefix: `island/wardrobe/${id}/${oid}/`});
      } catch (e) {
        logger.warn("wardrobe files delete failed", id, String(e));
      }
      await oref.delete();
      res.json(await readShelf(id, had));
      return true;
    }
  } catch (e) {
    logger.warn("wardrobe failed", String(e));
    res.status(502).json({error: "unavailable"});
    return true;
  }
  res.status(405).json({error: "method"});
  return true;
}
