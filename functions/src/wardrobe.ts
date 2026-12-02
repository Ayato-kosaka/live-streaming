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
import * as admin from "firebase-admin";
import {randomUUID} from "crypto";
import {
  BUCKET,
  CHARACTERS,
  CHARACTER_ID,
  IMAGE_TYPES,
  ROLES,
  picture,
  saveRole,
  shapeFull,
  storageUrl,
  type Json,
  type Role,
} from "./islandCharacter";

/** 棚の絵のid。乱数の16進（`randomUUID` の - を抜いたもの）。 */
const OUTFIT_ID = /^[A-Za-z0-9]{8,40}$/;

/** 1人の棚に置ける枚数。年に1枚描き直す人で、40年ぶん。 */
const MAX_OUTFITS = 40;

/** 名前の長さ。「1周年」「ハロウィン2026」くらい。 */
const MAX_OUTFIT_NAME = 40;

/** 本人が1日に着替えられる回数。押し間違えて戻すぶんを見ても足りる。 */
const WEARS_PER_DAY = 30;

/** 棚が空の人に足すとき、先に入れるいまの1組の名前（決まりの C-9）。 */
const KEEP_NAME_DEFAULT = "はじめの絵";

/** 置き場の1ファイルの頭のほうに付ける、手前の覚え方。 */
const CACHE = "public, max-age=31536000, immutable";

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
    wearing: {outfit: typeof w.outfit === "string" ? w.outfit : null},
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
    wearing: {outfit: oid, at: now, by},
    /* 画面から直したのと同じ扱い。移行の道具はこれが入った行を触らない */
    editedAt: now,
    editedBy: by,
    updatedAt: now,
  };
  /* **`update` で欄ごと入れ替える。** `set` の merge は入れ物の中まで混ぜるので、
     棚の1枚が持っていない役どころ（前の絵の背景あり）が `images` に残る */
  await ref.update(patch);
  const had = (await ref.get()).data() ?? {};
  return {...had, ...patch};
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
