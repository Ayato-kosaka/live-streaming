/**
 * **着せ替え（棚）の口が、決まりどおりに動くか（#1564）。**
 *
 * 決まりは `docs/island-character.md` 5章（C-1〜C-10）。ここで確かめるのは:
 *
 * 1. ログインしていない人は 401。チャンネルを結んでいない人・2人当たる人には棚を返さない（C-4）
 * 2. 棚が空の人にあやとが足すと、**先にいまの1組が棚の1枚目に入る**（C-9）
 * 3. 着せると、棚の1組がいまの置き場へ写り、**同じ役どころの古いファイルが消える**（C-8）
 * 4. 棚の1枚が持っていない役どころは、いまの `images` からも消える
 * 5. 本人は自分の棚から着替えられ、前の絵に戻せる。**他人の棚の絵は着られない**（C-5）
 * 6. 着ている絵は消せない。ほかの1枚は、置き場ごと消える
 * 7. 本人の着替えは1日の枠を使う。同じ絵をもう一度押しても枠を使わない
 * 8. あやとの口は、あやとでなければ 403
 * 9. 持つ料理（`wearing.dish`。決定の記録 0057・C-12）は、**本人のくらしの `wear` を写すだけ**。
 *    作っていない料理・幅の外は書かない。送られた料理は使わない。全身の絵を着替えても残る。
 *    外したら欄ごと消える。変わらなければ枠を使わない。遊ぶ島と幅は `site/content/game.ts` と同じ。
 *    くらしの口が `wear` の前に聞く `hasCharacter` は、写す道と同じ引き当て（C-4。G-28）
 *
 * ## 偽物
 *
 * Firestore（書類の下の `wardrobe` と `where` 1つ・`update`）と置き場（名前 → 中身）を
 * 手元に立てて、**本物の `lib/wardrobe.js` と `lib/islandCharacter.js`** を通す。
 *
 * ## 対照（足を1本ずつ壊す）
 *
 * `lib/wardrobe.js` の守りを1つずつ字で外して読み込み直し、**そのたびに
 * 該当の確かめが赤くなる**ことまで見る。外す字が見つからなくなったら（本体の形が
 * 変わったら）、そこで赤くする。
 *
 * 回しかた:
 *
 * ```bash
 * node functions/selftest/wardrobe_selftest.mjs
 * ```
 */

import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {dirname, join} from "node:path";
import {fileURLToPath} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = join(HERE, "..");
const LIB = join(FUNCTIONS, "lib");

console.log("# tsc を回して、いまの src から読み込む");
execFileSync(join(FUNCTIONS, "node_modules/.bin/tsc"), ["-b"], {cwd: FUNCTIONS});

/* ---------------- 偽の置き場 ---------------- */

/** 名前 → {buf, meta} */
let FILES = new Map();

const fileOf = (name) => ({
  name,
  save: async (buf, opt) => {
    FILES.set(name, {buf, meta: {...(opt?.metadata ?? {})}});
  },
  copy: async (to) => {
    const had = FILES.get(name);
    if (!had) throw new Error(`no such file ${name}`);
    FILES.set(to.name, {buf: had.buf, meta: {...had.meta}});
  },
  setMetadata: async (m) => {
    const had = FILES.get(name);
    if (!had) throw new Error(`no such file ${name}`);
    had.meta = {...had.meta, ...m};
  },
  delete: async () => {
    FILES.delete(name);
  },
  download: async () => [FILES.get(name)?.buf],
});

const BUCKET = {
  file: (name) => fileOf(name),
  getFiles: async ({prefix}) => [
    [...FILES.keys()].filter((k) => k.startsWith(prefix)).sort().map(fileOf),
  ],
  deleteFiles: async ({prefix}) => {
    for (const k of [...FILES.keys()]) if (k.startsWith(prefix)) FILES.delete(k);
  },
};

/* ---------------- 偽の Firestore ---------------- */

/** 道（"islandCharacter/abc/wardrobe/x"）→ 中身 */
let DOCS = new Map();
const DELETE = Symbol("delete");

const snapOf = (path, v) => ({
  id: path.split("/").pop(),
  exists: v !== undefined,
  data: () => (v === undefined ? undefined : structuredClone(v)),
  ref: docRef(path),
});

const merge = (a, b) => {
  const out = {...a};
  for (const [k, v] of Object.entries(b)) {
    if (v === DELETE) delete out[k];
    else if (v && typeof v === "object" && !Array.isArray(v) &&
      out[k] && typeof out[k] === "object") out[k] = merge(out[k], v);
    else out[k] = v;
  }
  return out;
};

function docRef(path) {
  return {
    id: path.split("/").pop(),
    get: async () => snapOf(path, DOCS.get(path)),
    set: async (v, opt) => {
      const had = DOCS.get(path);
      DOCS.set(path, opt?.merge && had ? merge(had, v) : structuredClone(v));
    },
    /* 本物と同じく、`a.b` は入れ物の中の1欄だけを書く（`wearing.outfit`）。
       `FieldValue.delete()` はその欄を消す */
    update: async (v) => {
      const had = DOCS.get(path);
      if (!had) throw new Error(`no doc ${path}`);
      const out = structuredClone(had);
      for (const [k, val] of Object.entries(v)) {
        const keys = k.split(".");
        let at = out;
        for (const key of keys.slice(0, -1)) {
          if (!at[key] || typeof at[key] !== "object") at[key] = {};
          at = at[key];
        }
        const last = keys[keys.length - 1];
        if (val === DELETE) delete at[last];
        else at[last] = structuredClone(val);
      }
      DOCS.set(path, out);
    },
    delete: async () => {
      DOCS.delete(path);
    },
    collection: (name) => collRef(`${path}/${name}`),
  };
}

function collRef(path, where = null, lim = undefined) {
  const rows = () => {
    const depth = path.split("/").length + 1;
    let out = [...DOCS.entries()]
      .filter(([k]) => k.startsWith(path + "/") && k.split("/").length === depth)
      .map(([k, v]) => snapOf(k, v));
    if (where) out = out.filter((s) => s.data()[where[0]] === where[1]);
    if (lim !== undefined) out = out.slice(0, lim);
    return out;
  };
  return {
    doc: (id) => docRef(`${path}/${id}`),
    where: (f, op, v) => collRef(path, [f, v], lim),
    limit: (n) => collRef(path, where, n),
    get: async () => {
      const r = rows();
      return {size: r.length, docs: r, forEach: (f) => r.forEach(f)};
    },
  };
}

/* 取引は、読んで・書くものを溜めて・最後にまとめて書く（持たせた料理を写す
   `applyHeld` が使う）。ぶつかりのやり直しは `game_held_selftest.mjs` が見る */
const DB = {
  collection: (name) => collRef(name),
  runTransaction: async (fn) => {
    const writes = [];
    const tx = {
      get: (ref) => ref.get(),
      set: (ref, v, opt) => {
        writes.push(() => ref.set(v, opt));
        return tx;
      },
      update: (ref, v) => {
        writes.push(() => ref.update(v));
        return tx;
      },
    };
    const out = await fn(tx);
    for (const w of writes) await w();
    return out;
  },
};
const admin = {
  apps: [{}],
  initializeApp: () => {},
  firestore: Object.assign(() => DB, {
    FieldValue: {serverTimestamp: () => 0, delete: () => DELETE},
  }),
  storage: () => ({bucket: () => BUCKET}),
};
const functions = {logger: {warn: () => {}, info: () => {}, error: () => {}}};

/* ---------------- lib/*.js を、偽の admin で読み込む ---------------- */

const nodeRequire = createRequire(import.meta.url);

/**
 * `lib/wardrobe.js` を読み込む。`patch` があれば字を差し替えてから。
 * @param {[string, string] | null} patch [外す字, 入れる字]
 * @return {object} exports
 */
function loadWardrobe(patch = null) {
  const loaded = new Map();
  const load = (name) => {
    if (loaded.has(name)) return loaded.get(name);
    const file = join(LIB, `${name}.js`);
    let src = readFileSync(file, "utf8");
    if (patch && name === "wardrobe") {
      const found = typeof patch[0] === "string" ? src.includes(patch[0]) : patch[0].test(src);
      if (!found) throw new Error(`外す字が無い: ${patch[0]}`);
      src = src.replace(patch[0], patch[1]);
    }
    const mod = {exports: {}};
    loaded.set(name, mod.exports);
    const req = (id) => {
      if (id === "firebase-admin") return admin;
      if (id === "firebase-functions") return functions;
      if (id.startsWith("./")) return load(id.slice(2));
      return nodeRequire(id);
    };
    new Function("require", "exports", "module", "__filename", "__dirname", src)(
      req, mod.exports, mod, file, dirname(file),
    );
    loaded.set(name, mod.exports);
    return mod.exports;
  };
  return load("wardrobe");
}

/* ---------------- 材料 ---------------- */

const PNG = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  Buffer.alloc(400, 1),
]);
const WEBP = (tag) => Buffer.concat([
  Buffer.from("RIFF"), Buffer.alloc(4), Buffer.from("WEBP"),
  Buffer.from(tag.padEnd(400, "."), "ascii"),
]);
const b64 = (buf) => buf.toString("base64");

const CH_A = "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa"; // 本人のキャラクター
const CH_B = "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"; // 別の人
const CH_C = "ccccccccccccccccccccccccccccccccc"; // 同じチャンネルの2人目（2人当たる）

function reset() {
  FILES = new Map();
  DOCS = new Map();
  const put = (path, buf) => FILES.set(path, {buf, meta: {}});
  /* 本人: いまの絵は1周年。背景なしは png と webp が両方残っている（型の違う古いもの） */
  put(`island/characters/${CH_A}/plain-128.webp`, WEBP("y1-plain-128"));
  put(`island/characters/${CH_A}/plain-128.png`, PNG);
  put(`island/characters/${CH_A}/plain-full.webp`, WEBP("y1-plain-full"));
  put(`island/characters/${CH_A}/scene-128.webp`, WEBP("y1-scene-128"));
  DOCS.set(`islandCharacter/${CH_A}`, {
    channelName: "@fake-a", emoji: "🐟", channelId: "UCfakeA",
    images: {plain: {url: "u", sizes: {"128": "u"}, w: 900, h: 900},
      scene: {url: "u", sizes: {"128": "u"}, w: 1000, h: 1000}},
  });
  put(`island/characters/${CH_B}/plain-128.webp`, WEBP("b-plain"));
  DOCS.set(`islandCharacter/${CH_B}`, {
    channelName: "@fake-b", emoji: "🐻", channelId: "UCfakeB",
    images: {plain: {url: "u", sizes: {"128": "u"}}},
  });
  DOCS.set(`islandCharacter/${CH_C}`, {channelName: "@fake-c", channelId: "UCtwin"});
  DOCS.set(`islandCharacter/${CH_C}x`, {channelName: "@fake-cx", channelId: "UCtwin"});
}

/** くらしの書類（#1633 が書く形。`site/content/game.ts` の `Me` の `cooked`・`wear`） */
const play = (uid, wear, cooked = {}) =>
  DOCS.set(`gamePlayers/balkans_${uid}`, {cooked, wear});

/* ---------------- 呼び出し ---------------- */

let quotaLeft = 99;
const deps = {
  whoIs: async (h) => ({
    "Bearer a": {uid: "uid-a", channelId: "UCfakeA"},
    "Bearer none": {uid: "uid-none"},
    "Bearer twin": {uid: "uid-twin", channelId: "UCtwin"},
    "Bearer owner": {uid: "uid-owner"},
  })[h] ?? null,
  ownerUid: async (h) => (h === "Bearer owner" ? "uid-owner" : null),
  takeQuota: async () => {
    if (quotaLeft <= 0) return false;
    quotaLeft -= 1;
    return true;
  },
};

async function call(mod, method, path, auth, body = {}) {
  const out = {status: 200, body: undefined};
  const res = {
    set: () => {},
    status: (n) => {
      out.status = n;
      return res;
    },
    json: (b) => {
      out.body = b;
    },
  };
  out.handled = await mod.handleWardrobe({method, path, auth, body}, res, deps);
  return out;
}

const charFiles = (id) =>
  [...FILES.keys()].filter((k) => k.startsWith(`island/characters/${id}/`)).sort()
    .map((k) => k.slice(k.lastIndexOf("/") + 1));
const content = (path) => FILES.get(path)?.buf.toString("latin1").slice(12, 40)
  .replace(/\.+$/, "");

/* ---------------- 確かめ ---------------- */

/**
 * 全部の確かめを回し、落ちた名前の一覧を返す。
 * @param {object} mod 読み込んだ wardrobe
 * @param {boolean} loud 1件ずつ出すか
 * @return {Promise<string[]>} 落ちた確かめの名前
 */
async function run(mod, loud) {
  const failed = [];
  const check = (name, good, why = "") => {
    if (!good) failed.push(name);
    if (loud) console.log(`  ${good ? "ok" : "NG"}   ${name}${good || !why ? "" : ` — ${why}`}`);
  };
  reset();
  quotaLeft = 99;

  /* 1 */
  let r = await call(mod, "GET", "/me/wardrobe", undefined);
  check("1a ログインしていない人は 401", r.status === 401, `${r.status}`);
  r = await call(mod, "GET", "/me/wardrobe", "Bearer none");
  check("1b チャンネルを結んでいない人には棚を返さない", r.status === 200 && r.body?.character === null,
    JSON.stringify(r.body));
  r = await call(mod, "GET", "/me/wardrobe", "Bearer twin");
  check("1c 2人当たる人には棚を返さない", r.body?.character === null, JSON.stringify(r.body));
  r = await call(mod, "GET", "/me/wardrobe", "Bearer a");
  check("1d 本人には自分のキャラクター（棚は空）", r.body?.character?.id === CH_A &&
    r.body?.outfits?.length === 0 && r.body?.wearing?.outfit === null, JSON.stringify(r.body));

  /* 8 */
  r = await call(mod, "GET", `/characters/${CH_A}/wardrobe`, "Bearer a");
  check("8 あやとの口は、あやとでなければ 403", r.status === 403, `${r.status}`);

  /* 2 */
  r = await call(mod, "POST", `/characters/${CH_A}/wardrobe`, "Bearer owner", {
    name: "2周年", keepName: "1周年",
    plain: {full: b64(WEBP("y2-plain-full")), sizes: {"128": b64(WEBP("y2-plain-128"))}, w: 800, h: 800},
  });
  const y2 = r.body?.outfit?.id;
  const names = (r.body?.outfits ?? []).map((o) => o.name);
  check("2a 足せる", r.status === 200 && !!y2, `${r.status} ${JSON.stringify(r.body)}`);
  check("2b 棚が空だったので、いまの1組が先に1枚目に入る", names.join(",") === "1周年,2周年",
    names.join(","));
  const y1 = (r.body?.outfits ?? []).find((o) => o.name === "1周年")?.id;
  check("2c 1枚目を着ている（足しただけでは着替えない）", r.body?.wearing?.outfit === y1 && !!y1,
    JSON.stringify(r.body?.wearing));
  check("2d 1枚目の置き場には、型の違う古いものは写らない（1幅1ファイル）",
    [...FILES.keys()].filter((k) => k.startsWith(`island/wardrobe/${CH_A}/${y1}/plain-128.`)).length === 1,
    [...FILES.keys()].filter((k) => k.includes(y1 ?? "-")).join(" "));
  check("2e いまの置き場は、足しただけでは変わらない", content(`island/characters/${CH_A}/plain-128.webp`) === "y1-plain-128",
    content(`island/characters/${CH_A}/plain-128.webp`));

  /* 2本目（背景あり）を同じ1枚に足す */
  r = await call(mod, "POST", `/characters/${CH_A}/wardrobe/${y2}`, "Bearer owner", {
    scene: {full: b64(PNG), sizes: {}, w: 1200, h: 1200},
  });
  check("2f 同じ1枚に役どころを足せる", r.status === 200 && !!r.body?.outfit?.scene,
    `${r.status} ${JSON.stringify(r.body?.outfit)}`);
  check("2g 着ていない1枚に足しても、character は返さない（島は変わらない）",
    r.body?.character === undefined, JSON.stringify(r.body?.character));

  /* 3・4 */
  r = await call(mod, "POST", `/characters/${CH_A}/wardrobe/${y2}/wear`, "Bearer owner");
  check("3a 着せられる", r.status === 200 && r.body?.wearing?.outfit === y2, `${r.status}`);
  const after = charFiles(CH_A).join(" ");
  check("3b 棚の1組がいまの置き場へ写る", content(`island/characters/${CH_A}/plain-128.webp`) === "y2-plain-128", after);
  check("3c 同じ役どころの古いファイルが消える（plain-128.png・前の scene-128）",
    after === "plain-128.webp plain-full.webp scene-full.png", after);
  const doc = DOCS.get(`islandCharacter/${CH_A}`);
  check("3d いまの images が新しい合言葉の URL になる",
    String(doc?.images?.plain?.sizes?.["128"] ?? "").includes(encodeURIComponent(`island/characters/${CH_A}/plain-128.webp`)),
    JSON.stringify(doc?.images?.plain));
  check("3e 返す character は名前まで入った形（机の一覧を差し替えられる）",
    r.body?.character?.id === CH_A && r.body?.character?.channelName === "@fake-a", JSON.stringify(r.body?.character));

  /* 4: 1周年は背景ありを持っている。2周年から背景ありを外した1枚を足して着ると、いまの scene が消える */
  r = await call(mod, "POST", `/characters/${CH_A}/wardrobe`, "Bearer owner", {
    name: "背景なしだけ", plain: {full: b64(WEBP("only-plain")), sizes: {}},
  });
  const only = r.body?.outfit?.id;
  r = await call(mod, "POST", `/characters/${CH_A}/wardrobe/${only}/wear`, "Bearer owner");
  const d4 = DOCS.get(`islandCharacter/${CH_A}`);
  check("4 棚の1枚が持っていない役どころは、いまの images からも消える",
    !!d4?.images?.plain && d4?.images?.scene === undefined && !charFiles(CH_A).some((n) => n.startsWith("scene-")),
    `${JSON.stringify(Object.keys(d4?.images ?? {}))} ${charFiles(CH_A).join(" ")}`);

  /* 着ている1枚に役どころを足すと、島にも写り、机の一覧を差し替える1人ぶんが返る */
  r = await call(mod, "POST", `/characters/${CH_A}/wardrobe/${only}`, "Bearer owner", {
    scene: {full: b64(PNG), sizes: {}, w: 1200, h: 1200},
  });
  const d4b = DOCS.get(`islandCharacter/${CH_A}`);
  check("4b 着ている1枚に足すと島にも写り、character を返す",
    r.status === 200 && !!d4b?.images?.scene && r.body?.character?.id === CH_A &&
      !!r.body?.character?.scene,
    `${r.status} ${JSON.stringify(r.body?.character?.scene ?? null)}`);

  /* 5 */
  r = await call(mod, "GET", "/me/wardrobe", "Bearer a");
  check("5a 本人に棚が3枚見える", r.body?.outfits?.length === 3, `${r.body?.outfits?.length}`);
  r = await call(mod, "POST", "/me/wardrobe", "Bearer a", {outfit: y1});
  check("5b 本人が前の絵（1周年）に戻せる", r.status === 200 && r.body?.wearing?.outfit === y1, `${r.status}`);
  check("5c 戻すと、いまの置き場が1周年の中身になる",
    content(`island/characters/${CH_A}/plain-128.webp`) === "y1-plain-128" &&
    content(`island/characters/${CH_A}/scene-128.webp`) === "y1-scene-128", charFiles(CH_A).join(" "));
  const bShelf = await call(mod, "POST", `/characters/${CH_B}/wardrobe`, "Bearer owner", {
    name: "別の人", plain: {full: b64(WEBP("b2"))},
  });
  const bOutfit = bShelf.body?.outfit?.id;
  r = await call(mod, "POST", "/me/wardrobe", "Bearer a", {outfit: bOutfit});
  check("5d 他人の棚の絵は着られない", r.status === 404 && content(`island/characters/${CH_A}/plain-128.webp`) === "y1-plain-128",
    `${r.status}`);
  r = await call(mod, "POST", "/me/wardrobe", "Bearer twin", {outfit: y2});
  check("5e 2人当たる人は着替えられない", r.status === 404, `${r.status}`);
  r = await call(mod, "POST", "/me/wardrobe", "Bearer a", {outfit: "../x"});
  check("5f 形の違う id は断る", r.status === 400, `${r.status}`);

  /* 6 */
  r = await call(mod, "DELETE", `/characters/${CH_A}/wardrobe/${y1}`, "Bearer owner");
  check("6a 着ている絵は消せない", r.status === 409, `${r.status}`);
  r = await call(mod, "DELETE", `/characters/${CH_A}/wardrobe/${only}`, "Bearer owner");
  check("6b ほかの1枚は消せて、置き場からも消える", r.status === 200 && r.body?.outfits?.length === 2 &&
    ![...FILES.keys()].some((k) => k.includes(`/${only}/`)), `${r.status}`);

  /* 7 */
  quotaLeft = 1;
  r = await call(mod, "POST", "/me/wardrobe", "Bearer a", {outfit: y1});
  check("7a 着ている絵をもう一度押しても枠を使わない", r.status === 200 && quotaLeft === 1, `${r.status} ${quotaLeft}`);
  r = await call(mod, "POST", "/me/wardrobe", "Bearer a", {outfit: y2});
  r = await call(mod, "POST", "/me/wardrobe", "Bearer a", {outfit: y1});
  check("7b 枠を使い切ったら 429", r.status === 429, `${r.status}`);

  /* 9 持つ料理 */
  quotaLeft = 99;
  const dishOf = () => DOCS.get(`islandCharacter/${CH_A}`)?.wearing?.dish;
  r = await call(mod, "GET", "/me/wardrobe", "Bearer a");
  check("9a 持たせていない人の wearing.dish は null", r.body?.wearing?.dish === null &&
    "outfit" in (r.body?.wearing ?? {}), JSON.stringify(r.body?.wearing));
  r = await call(mod, "POST", "/me/wardrobe", "Bearer a", {dish: "sync"});
  check("9b くらしが無い人が写しても、何も書かず枠も使わない",
    r.status === 200 && r.body?.wearing?.dish === null && quotaLeft === 99 && dishOf() === undefined,
    `${r.status} ${quotaLeft} ${JSON.stringify(dishOf())}`);
  play("uid-a", {dish: "biryani", x: 0.7, y: 0.6, s: 0.3}, {"hottarakashi-bread": 2});
  r = await call(mod, "POST", "/me/wardrobe", "Bearer a", {dish: "sync"});
  check("9c 作っていない料理は持たせない（403・書かない）", r.status === 403 &&
    r.body?.error === "not-cooked" && dishOf() === undefined, `${r.status} ${JSON.stringify(r.body)}`);
  /* 別の人のくらしでビリヤニを作っていても、本人のくらししか見ない */
  play("uid-other", {dish: "biryani", x: 0.7, y: 0.6, s: 0.3}, {biryani: 1});
  r = await call(mod, "POST", "/me/wardrobe", "Bearer a", {dish: "sync"});
  check("9d 他人のくらしは読まない", r.status === 403 && dishOf() === undefined, `${r.status}`);
  play("uid-a", {dish: "hottarakashi-bread", x: 0.72, y: 0.58, s: 0.32}, {"hottarakashi-bread": 2});
  r = await call(mod, "POST", "/me/wardrobe", "Bearer a", {dish: "sync"});
  check("9e 作った料理は、位置と大きさごと写る（枠を1つ使う）",
    r.status === 200 && r.body?.wearing?.dish?.dish === "hottarakashi-bread" &&
    r.body?.wearing?.dish?.x === 0.72 && dishOf()?.slug === "hottarakashi-bread" &&
    dishOf()?.s === 0.32 && dishOf()?.by === "uid-a" && quotaLeft === 98,
    `${r.status} ${JSON.stringify(r.body?.wearing)} ${quotaLeft}`);
  r = await call(mod, "POST", "/me/wardrobe", "Bearer a", {dish: "sync"});
  check("9f 同じものをもう一度写しても枠を使わない", r.status === 200 && quotaLeft === 98, `${quotaLeft}`);
  play("uid-a", {dish: "hottarakashi-bread", x: 0.72, y: 0.58, s: 0.9}, {"hottarakashi-bread": 2});
  r = await call(mod, "POST", "/me/wardrobe", "Bearer a", {dish: "sync"});
  check("9g 幅の外（s 0.9）は写さない（400・前のまま）", r.status === 400 && dishOf()?.s === 0.32,
    `${r.status} ${JSON.stringify(dishOf())}`);
  r = await call(mod, "POST", "/me/wardrobe", "Bearer a",
    {dish: {dish: "biryani", x: 0.5, y: 0.5, s: 0.3}});
  check("9h 送られた料理は使わない（\"sync\" 以外は 400）", r.status === 400 &&
    dishOf()?.slug === "hottarakashi-bread", `${r.status}`);
  r = await call(mod, "POST", "/me/wardrobe", "Bearer twin", {dish: "sync"});
  check("9i 2人当たる人には写さない", r.status === 404, `${r.status}`);
  /* 7 のあとは y2 を着ている。**本当に着替える**（同じ絵だと写し直さないので確かめにならない） */
  r = await call(mod, "POST", "/me/wardrobe", "Bearer a", {outfit: y1});
  check("9j 全身の絵を着替えても、持つ料理は残る", r.status === 200 && r.body?.wearing?.outfit === y1 &&
    dishOf()?.slug === "hottarakashi-bread" && r.body?.wearing?.dish?.dish === "hottarakashi-bread",
    `${r.status} ${JSON.stringify(DOCS.get(`islandCharacter/${CH_A}`)?.wearing)}`);
  r = await call(mod, "POST", `/characters/${CH_A}/wardrobe/${y2}/wear`, "Bearer owner");
  check("9k OBS とあやとの名簿（shapeFull）に held が乗る", r.status === 200 &&
    r.body?.character?.held?.dish === "hottarakashi-bread" && r.body?.character?.held?.s === 0.32,
    `${r.status} ${JSON.stringify(r.body?.character?.held)}`);
  play("uid-a", {dish: null, x: 0.72, y: 0.58, s: 0.32}, {"hottarakashi-bread": 2});
  const synced = await mod.syncHeldDish("uid-a", "UCfakeA");
  check("9l 外すと欄ごと消える（くらしの口が呼ぶ syncHeldDish。枠は使わない）",
    synced.ok && synced.changed && synced.held === null && dishOf() === undefined &&
    "outfit" in (DOCS.get(`islandCharacter/${CH_A}`)?.wearing ?? {}) && quotaLeft === 97,
    `${JSON.stringify(synced)} ${JSON.stringify(DOCS.get(`islandCharacter/${CH_A}`)?.wearing)} ${quotaLeft}`);
  const twin = await mod.syncHeldDish("uid-twin", "UCtwin");
  check("9m syncHeldDish も2人当たる人には写さない", !twin.ok && twin.why === "no-character",
    JSON.stringify(twin));
  const has = await Promise.all(
    ["UCfakeA", "UCfakeB", "UCtwin", undefined, "UCnobody"].map((c) => mod.hasCharacter(c)));
  check("9o hasCharacter は、結んだチャンネルで1人だけ当たる人だけ true（くらしの口の wear の前。G-28）",
    JSON.stringify(has) === JSON.stringify([true, true, false, false, false]), JSON.stringify(has));

  /* 9p: Ver.4 の着せ替えの写し（`wearing.item`・`wearing.pet`）を、棚の答えにアラートの名簿と同じ形（`wear4`）で返す。
     `/me` の立ち位置が、アラートと同じ姿（Ver.4 の品）を出すため。写していない人は null（画面は `dish` を描く） */
  r = await call(mod, "GET", "/me/wardrobe", "Bearer a");
  const before4 = r.body?.wearing?.wear4;
  const had4 = DOCS.get(`islandCharacter/${CH_A}`);
  DOCS.set(`islandCharacter/${CH_A}`, {...had4, wearing: {...(had4?.wearing ?? {}),
    item: {key: "d:hottarakashi-bread:2", hold: {kind: "dish", recipe: "hottarakashi-bread"},
      x: 0.7, y: 0.6, s: 0.3, at: 1, by: "uid-a"}, pet: "kitten"}});
  r = await call(mod, "GET", "/me/wardrobe", "Bearer a");
  const w4 = r.body?.wearing?.wear4;
  check("9p 棚の答えに Ver.4 の着せ替えの写し（wear4）が、アラートの名簿と同じ形で乗る（写す前は null。写した人・品の鍵は返さない）",
    before4 === null && r.status === 200 && w4?.item?.hold?.kind === "dish" &&
    w4?.item?.hold?.recipe === "hottarakashi-bread" && w4?.item?.x === 0.7 && w4?.pet === "kitten" &&
    !("by" in (w4?.item ?? {})) && !("key" in (w4?.item ?? {})),
    `${r.status} 前 ${JSON.stringify(before4)} 後 ${JSON.stringify(w4)}`);
  DOCS.set(`islandCharacter/${CH_A}`, had4);

  return failed;
}

console.log("\n# 本物で回す");
const failed = await run(loadWardrobe(), true);
let bad = failed.length;

/* 遊ぶ島と幅は、決まりの表（`site/content/game.ts`）が正。口は機械の写し（`rules.gen.ts`）から引く。
   写しが表と同じかは `functions/tools/gamerules.mjs --check` が見るので、ここで TS を字で読まない
   （字で読む手は1か所に集める。`tools/sprites/tsread_selftest.mjs` の4） */
{
  let same = false;
  try {
    execFileSync(process.execPath, [join(FUNCTIONS, "tools", "gamerules.mjs"), "--check"], {stdio: "pipe"});
    same = true;
  } catch {
    same = false;
  }
  const gen = nodeRequire(join(LIB, "game", "rules.gen.js"));
  const mod = loadWardrobe();
  const want = [...gen.WEAR_RANGE.x, ...gen.WEAR_RANGE.y, ...gen.WEAR_RANGE.s];
  const mine = [...mod.HELD_RANGE.x, ...mod.HELD_RANGE.y, ...mod.HELD_RANGE.s];
  const good = same && mod.GAME_ISLAND === gen.GAME_ISLAND && want.join() === mine.join();
  if (!good) bad += 1;
  console.log(`  ${good ? "ok" : "NG"}   9n 遊ぶ島と幅が game.ts の写しと同じ（写しの突き合わせ ${same ? "ok" : "NG"}・${mod.GAME_ISLAND}/${gen.GAME_ISLAND} ${mine}/${want}）`);
}

/* ---------------- 対照 ---------------- */

const CONTROLS = [
  ["2人当たったら決めない", ["hit.size !== 1", "hit.size < 1"], "1c 2人当たる人には棚を返さない"],
  ["棚が空なら先にいまの1組を入れる", ["if (count === 0) {", "if (count === -1) {"],
    "2b 棚が空だったので、いまの1組が先に1枚目に入る"],
  ["写した組に無い古いファイルを消す", ["if (!partOf(f.name) || kept.has(f.name))", "if (true)"],
    "3c 同じ役どころの古いファイルが消える（plain-128.png・前の scene-128）"],
  ["images は欄ごと入れ替える", ["await ref.update(patch);", "await ref.set(patch, {merge: true});"],
    "4 棚の1枚が持っていない役どころは、いまの images からも消える"],
  ["着ている絵は消さない", [/if \(w\.outfit === oid\) \{(\s*)res\.status\(409\)/, "if (false) {$1res.status(409)"],
    "6a 着ている絵は消せない"],
  ["同じ絵は枠を使わない", ["if (now.outfit !== oid) {", "if (true) {"],
    "7a 着ている絵をもう一度押しても枠を使わない"],
  ["写し直したら1人ぶんを返す", ["(rewore ? {", "(false ? {"],
    "4b 着ている1枚に足すと島にも写り、character を返す"],
  ["くらしから写すときも2人当たったら決めない", ["hit.docs.length !== 1", "hit.docs.length < 1"],
    "9m syncHeldDish も2人当たる人には写さない"],
  ["キャラクターを引かずに、誰でも持っているとみなす",
    ["return (await characterIdOf(channelId)) !== null;", "return true;"],
    "9o hasCharacter は、結んだチャンネルで1人だけ当たる人だけ true（くらしの口の wear の前。G-28）"],
  ["作った料理だけを持たせる", ["if (!(typeof n === \"number\" && n >= 1)) {", "if (false) {"],
    "9c 作っていない料理は持たせない（403・書かない）"],
  ["本人のくらしだけを読む", ["${shape_1.LEDGER_PREFIX}_${uid}", "${shape_1.LEDGER_PREFIX}_uid-other"],
    "9d 他人のくらしは読まない"],
  ["幅の外は写さない", ["!within(wear.s, exports.HELD_RANGE.s)", "false"],
    "9g 幅の外（s 0.9）は写さない（400・前のまま）"],
  ["着替えで入れ物ごと書かない", ["\"wearing.outfit\": oid,", "wearing: {outfit: oid},"],
    "9j 全身の絵を着替えても、持つ料理は残る"],
  ["変わらなければ枠を使わない", ["if (plan.changed) {", "if (true) {"],
    "9f 同じものをもう一度写しても枠を使わない"],
  ["棚の答えに Ver.4 の写しを載せない", ["wear4: (0, islandCharacter_1.wear4Of)(w),", "wear4: null,"],
    "9p 棚の答えに Ver.4 の着せ替えの写し（wear4）が、アラートの名簿と同じ形で乗る（写す前は null。写した人・品の鍵は返さない）"],
];

console.log("\n# 対照（守りを1つ外すと、その確かめだけが落ちるか）");
for (const [what, patch, want] of CONTROLS) {
  let got;
  try {
    got = await run(loadWardrobe(patch), false);
  } catch (e) {
    console.log(`  NG   ${what} — ${String(e)}`);
    bad += 1;
    continue;
  }
  const good = got.includes(want);
  if (!good) bad += 1;
  console.log(`  ${good ? "ok" : "NG"}   外す: ${what} → 落ちた: ${got.join(" / ") || "（なし）"}`);
}

console.log(`\n${bad === 0 ? "ok" : "NG"}: 落ちた ${bad}`);
process.exit(bad === 0 ? 0 : 1);
