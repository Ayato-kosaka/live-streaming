/**
 * **島のくらし（ゲーム）の見張りが共有する道具。** これ自体は見張りではない
 * （名前が `_selftest.mjs` で終わらないので、`python/selftest_runner.py` は拾わない）。
 *
 * - `tsc -b` を回して、いまの `src/` から書き出した `lib/` を読む
 * - Firestore は手元の Map。**取引は楽観的に回す**: 取引の中で読んだ書類と問いの
 *   答えを覚えておき、書く前にほかの取引が触っていたら、やり直す（本物の
 *   Firestore も、ぶつかった取引の片方をやり直させる。結果は1本ずつ通したのと同じ）。
 *   読むたびに1回ほかへ順番を譲るので、同時に走らせた2本は**本当に途中で交わる**
 * - 取引の中で、書いたあとに読むと落とす（本物と同じ決まり）
 * - 読み込みは道を辿る偽の `require`。`firebase-admin` と `firebase-functions` は偽物、
 *   名前を渡したものは差し替える。**守りを外す細工**は、書き出した JS の字を
 *   置き換えて当てる。当たらなければ落とす（外したつもりで外れていない、を残さない）
 *
 * 本番にも資格情報にも1バイトも触らない。
 */

import {execFile, execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";
import {dirname, join, resolve} from "node:path";
import {fileURLToPath} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const FUNCTIONS = join(HERE, "..");
export const LIB = join(FUNCTIONS, "lib");
export const REPO = join(FUNCTIONS, "..");

/** 並べて回す対照の子に付ける印（子は `tsc` を回さず、落ちた確かめの名前を1行の JSON で返す） */
const CHILD = "SELFTEST_CHILD";

/** 数えるものが無い・道具が壊れている。**数字を出さずに 2 で落ちる**（§15） */
export function blind(why) {
  console.error(`見張れません: ${why}`);
  process.exit(2);
}

/** `src/` を書き出す（見張りごとに1回） */
export function build() {
  /* 並べた対照の子は、親がいま書き出した lib/ を読む（子が書くと、隣の子が書きかけを読む） */
  if (process.env[CHILD]) return;
  console.log("# tsc を回して、いまの src から読み込む");
  try {
    execFileSync(join(FUNCTIONS, "node_modules/.bin/tsc"), ["-b"],
      {cwd: FUNCTIONS, stdio: "inherit"});
  } catch (e) {
    blind(`tsc が通らない: ${String(e).slice(0, 200)}`);
  }
}

/* ================================================================ Firestore */

const INC = Symbol("increment");
const DEL = Symbol("delete");
const isPlain = (v) =>
  v !== null && typeof v === "object" && !Array.isArray(v) &&
  v[INC] === undefined && v[DEL] === undefined;

/**
 * 写しを作る（`structuredClone` と同じ答え）。
 *
 * 書類と口の答えはほとんどが JSON の値で、`structuredClone` は1回ごとに C++ の側へ渡して戻すぶん、
 * 答えを1つ写すのに 1〜3ms かかる。7,000回叩く見張り（`game_v4_caps`）は、CPU の3割がここだった。
 * だから素の入れ物と配列だけを自分で写し、ほかの種類（日付・Map・関数）は `structuredClone` に渡す
 * （写せないものは、今までどおりそこで投げる）。
 * @param {unknown} v 値
 * @return {unknown} 写し
 */
export function copy(v) {
  if (v === null || (typeof v !== "object" && typeof v !== "function" && typeof v !== "symbol")) return v;
  if (Array.isArray(v)) {
    const out = new Array(v.length);
    for (let i = 0; i < v.length; i++) out[i] = copy(v[i]);
    return out;
  }
  const proto = Object.getPrototypeOf(v);
  if (proto !== Object.prototype && proto !== null) return structuredClone(v);
  const out = {};
  for (const k of Object.keys(v)) out[k] = copy(v[k]);
  return out;
}

/**
 * 書く中身を、いまの中身に当てる（深い merge・`increment`・`delete`）。
 * @param {unknown} cur いまの値
 * @param {unknown} v 書く値
 * @param {boolean} merge merge するか
 * @return {unknown} 当てたあとの値
 */
function apply(cur, v, merge) {
  if (v && typeof v === "object" && v[INC] !== undefined) {
    return (typeof cur === "number" ? cur : 0) + v[INC];
  }
  if (!isPlain(v)) return copy(v);
  const base = merge && isPlain(cur) ? {...cur} : {};
  for (const [k, x] of Object.entries(v)) {
    if (x && typeof x === "object" && x[DEL] !== undefined) {
      delete base[k];
      continue;
    }
    base[k] = apply(base[k], x, merge);
  }
  return base;
}

const tick = () => new Promise((r) => setImmediate(r));

/**
 * `update` の `{"a.b": x}` を当てる。**名指した欄だけを差し替える**（本物と同じ。欄の値が入れ物なら、
 * 重ねずに丸ごと替わる。前は重ねていて、消えるはずの欄が残って見えた）。
 * @param {unknown} cur いまの中身
 * @param {object} v 書くもの
 * @return {object} 当てたあとの中身
 */
function applyUpdate(cur, v) {
  const out = isPlain(cur) ? {...cur} : {};
  for (const [k, x] of Object.entries(v)) {
    const keys = k.split(".");
    let at = out;
    for (const key of keys.slice(0, -1)) {
      at[key] = isPlain(at[key]) ? {...at[key]} : {};
      at = at[key];
    }
    const last = keys[keys.length - 1];
    if (x && typeof x === "object" && x[DEL] !== undefined) delete at[last];
    else at[last] = apply(at[last], x, false);
  }
  return out;
}

/**
 * 偽の Firestore を1つ作る。
 * @return {object} `{db, docs, stats, faults}`
 */
export function makeDb() {
  /** 道 → {v, ver} */
  const docs = new Map();
  /* reads は読んだ書類の数（問いなら返った件数）。温かいインスタンスの控えを見る */
  const stats = {retries: 0, commits: 0, writes: [], reads: 0};
  /* 取引の中の読みで1回だけ投げるもの（`{when(ref), err}`）。本物の答えを真似る */
  const faults = [];
  let seq = 0;

  const verOf = (p) => docs.get(p)?.ver ?? 0;
  const write = (op, path, v, opt) => {
    seq += 1;
    stats.writes.push(path);
    if (op === "delete") {
      docs.delete(path);
      return;
    }
    const had = docs.get(path)?.v;
    /* `update` の `a.b` は入れ物の中の1欄だけ（本物と同じ） */
    docs.set(path, {v: op === "update" ? applyUpdate(had, v) : apply(had, v, !!opt?.merge), ver: seq});
  };

  /* 読んだ時点の中身を写して持つ（あとで書類を直に書き換えても、読んだものは変わらない） */
  const snapOf = (path) => {
    const d = docs.get(path);
    const v = d ? copy(d.v) : undefined;
    return {
      id: path.split("/").pop(),
      exists: !!d,
      ref: docRef(path),
      data: () => (v ? copy(v) : undefined),
      get: (k) => (v ? copy(v[k]) : undefined),
    };
  };

  function docRef(path) {
    return {
      id: path.split("/").pop(),
      path,
      kind: "doc",
      get: async () => {
        await tick();
        stats.reads += 1;
        return snapOf(path);
      },
      set: async (v, opt) => write("set", path, v, opt),
      update: async (v) => write("update", path, v),
      delete: async () => write("delete", path),
      collection: (name) => collRef(`${path}/${name}`),
    };
  }

  const cmp = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

  function collRef(path, q = {where: [], order: [], lim: 0}) {
    const next = (patch) => collRef(path, {...q, ...patch});
    const rows = () => {
      const depth = path.split("/").length + 1;
      let out = [...docs.keys()]
        .filter((k) => k.startsWith(path + "/") && k.split("/").length === depth)
        .filter((k) => q.where.every(([f, op, want]) => {
          const x = docs.get(k).v[f];
          if (op === "==") return x === want;
          if (op === "!=") return x !== want && x !== undefined;
          if (op === "<") return x < want;
          if (op === "<=") return x <= want;
          if (op === ">") return x > want;
          if (op === ">=") return x >= want;
          if (op === "in") return want.includes(x);
          blind(`偽の Firestore が知らない演算子: ${op}`);
          return false;
        }));
      out.sort((a, b) => {
        for (const [f, dir] of q.order) {
          const c = cmp(docs.get(a).v[f], docs.get(b).v[f]);
          if (c) return dir === "desc" ? -c : c;
        }
        return cmp(a, b);
      });
      if (q.lim) out = out.slice(0, q.lim);
      return out;
    };
    const run = () => {
      const ds = rows().map(snapOf);
      return {docs: ds, size: ds.length, empty: !ds.length,
        forEach: (f) => ds.forEach(f)};
    };
    return {
      path,
      kind: "query",
      rows,
      doc: (id) => docRef(`${path}/${id}`),
      where: (f, op, v) => next({where: [...q.where, [f, op, v]]}),
      orderBy: (f, dir = "asc") => next({order: [...q.order, [f, dir]]}),
      limit: (n) => next({lim: n}),
      get: async () => {
        await tick();
        const out = run();
        stats.reads += out.size;
        return out;
      },
      run,
    };
  }

  async function runTransaction(fn) {
    for (let attempt = 0; attempt < 8; attempt++) {
      const reads = new Map();
      const queries = [];
      const writes = [];
      const tx = {
        get: async (x) => {
          if (writes.length) throw new Error("取引の中で、書いたあとに読んだ");
          await tick();
          const f = faults.findIndex((y) => y.when(x));
          if (f >= 0) throw faults.splice(f, 1)[0].err;
          if (x.kind === "query") {
            const ids = x.rows();
            queries.push({x, key: ids.join("|")});
            for (const p of ids) reads.set(p, verOf(p));
            stats.reads += ids.length;
            return x.run();
          }
          reads.set(x.path, verOf(x.path));
          stats.reads += 1;
          return snapOf(x.path);
        },
        /* 書類をまとめて読む（Admin SDK の `tx.getAll`。読みは1本ずつと同じに数える） */
        getAll: async (...xs) => {
          const out = [];
          for (const x of xs) out.push(await tx.get(x));
          return out;
        },
        set: (ref, v, opt) => {
          writes.push(["set", ref.path, v, opt]);
          return tx;
        },
        update: (ref, v) => {
          writes.push(["update", ref.path, v]);
          return tx;
        },
        delete: (ref) => {
          writes.push(["delete", ref.path]);
          return tx;
        },
      };
      const out = await fn(tx);
      await tick();
      const stale = [...reads].some(([p, v]) => verOf(p) !== v) ||
        queries.some((q) => q.x.rows().join("|") !== q.key);
      if (stale) {
        stats.retries += 1;
        continue;
      }
      for (const [op, p, v, opt] of writes) write(op, p, v, opt);
      stats.commits += 1;
      return out;
    }
    throw Object.assign(new Error("ABORTED"), {code: 10});
  }

  const db = {
    collection: (name) => collRef(name),
    doc: (p) => docRef(p),
    runTransaction,
    getAll: async (...refs) => Promise.all(refs.map((r) => r.get())),
  };
  return {db, docs, stats, faults};
}

/** 偽の firebase-admin。`firestore()` は、いま差している Firestore を返す */
export function fakeAdmin(holder) {
  return {
    apps: [{}],
    initializeApp: () => {},
    firestore: Object.assign(() => holder.db, {
      FieldValue: {
        increment: (n) => ({[INC]: n}),
        delete: () => ({[DEL]: true}),
        serverTimestamp: () => Date.now(),
      },
    }),
  };
}

/** 記録（`error` は数える。窓の鳴りを見るため） */
export const logs = {error: [], warn: []};
const fakeFunctions = {
  logger: {
    info: () => {},
    warn: (...a) => logs.warn.push(a.map(String).join(" ")),
    error: (...a) => logs.error.push(a.map(String).join(" ")),
  },
};

/* ================================================================ 読み込み */

const nodeRequire = createRequire(import.meta.url);

/** 読んだ `lib/` の字（道 → 字）と、組んだ関数（道と細工 → 関数）。`lib/` は見張りの頭で1度だけ書き出すので、途中で変わらない */
const TEXT_OF = new Map();
const CODE_OF = new Map();

/**
 * `lib/` の1枚を、細工を当てて関数にする。確かめ1本ごとに読み込み直す（中の控えを持ち越さない）のは
 * 変えず、**読む・組む**だけを使い回す。前は確かめ × 対照の回数だけ、同じ字を読んで組み直していた。
 * @param {string} file 道
 * @param {string} rel `lib/` からの名前
 * @param {string[][]} list 細工
 * @return {Function} 1枚
 */
function codeOf(file, rel, list) {
  const key = list.length ? `${file}\n${JSON.stringify(list)}` : file;
  const hit = CODE_OF.get(key);
  if (hit) return hit;
  let src = TEXT_OF.get(file);
  if (src === undefined) TEXT_OF.set(file, src = readFileSync(file, "utf8"));
  for (const [from, to] of list) {
    if (!src.includes(from)) {
      throw new Error(`細工が当たらない（${rel}）: ${from}`);
    }
    src = src.split(from).join(to);
  }
  const fn = new Function("require", "exports", "module", "__filename", "__dirname", src);
  CODE_OF.set(key, fn);
  return fn;
}

/**
 * `lib/` の何枚かを、偽物を差して、**同じ1つの読み込み**で読む（部品どうしが同じ表・同じ控えを見る。
 * 本番の1つの箱と同じ）。
 * @param {string[]} names `lib/` からの名前（`game/http` など。`.js` なし）
 * @param {object} o `{holder, patches, stubs}`。patches は `{名前: [[外す字, 入れる字]]}`、
 *   stubs は `{名前: exports}`（`liveChat` など、`lib/` からの名前で）
 * @return {object[]} 名前の順の exports
 */
export function loadAll(names, {holder, patches = {}, stubs = {}} = {}) {
  const admin = fakeAdmin(holder);
  const loaded = new Map();
  const hits = new Map();
  const one = (abs) => {
    const rel = abs.slice(LIB.length + 1).replace(/\.js$/, "");
    if (stubs[rel]) return stubs[rel];
    if (loaded.has(rel)) return loaded.get(rel);
    const file = join(LIB, `${rel}.js`);
    const list = patches[rel] ?? [];
    const code = codeOf(file, rel, list);
    if (list.length) hits.set(rel, list.length);
    const mod = {exports: {}};
    loaded.set(rel, mod.exports);
    const req = (id) => {
      if (id === "firebase-admin") return admin;
      if (id === "firebase-functions") return fakeFunctions;
      if (id.startsWith(".")) return one(resolve(dirname(file), id));
      if (stubs[id]) return stubs[id];
      return nodeRequire(id);
    };
    code(req, mod.exports, mod, file, dirname(file));
    loaded.set(rel, mod.exports);
    return mod.exports;
  };
  const out = names.map((name) => one(join(LIB, name)));
  for (const [rel, list] of Object.entries(patches)) {
    if ((hits.get(rel) ?? 0) !== list.length) {
      throw new Error(`細工が ${rel} に読み込まれていない（読み込みの道の外）`);
    }
  }
  return out;
}

/**
 * `lib/` の1枚を、偽物を差して読み込む（{@link loadAll} の1枚だけの形）。
 * @param {string} name `lib/` からの名前
 * @param {object} o `loadAll` と同じ
 * @return {object} exports
 */
export function load(name, o) {
  return loadAll([name], o)[0];
}

/* ================================================================ 中身を持つ書類 */

/**
 * 行き先・料理・名所を、どれも物語を終えて持っている書類にする（決定の記録 0092 で、中身はレシピ屋で
 * 買う → 物語 → 増える形になった。中身を持っているかを見ない確かめの下ごしらえ。持っているかを見る
 * 確かめは game_v4_items が持つ）。
 * @param {object} s 書類（書き換える）
 * @param {number} at 終えた時刻
 * @return {object} 同じ書類
 */
export function ownAll(s, at = 1) {
  const c4 = nodeRequire(join(LIB, "game/v4/content4.js"));
  const q = nodeRequire(join(LIB, "game/v4/quiz.gen.js"));
  const ph = nodeRequire(join(LIB, "game/v4/photo.js"));
  const ids = [
    ...c4.CITIES4.map((c) => `trip:${c.id}`),
    ...q.QUIZ_DISHES4.map((d) => `dish:${d.id}`),
    ...ph.landmarks4().map((m) => `landmark:${m.plot.id}`),
  ];
  const done = {...(s.story?.done ?? {})};
  for (const id of ids) done[id] = at;
  s.story = {...(s.story ?? {}), done};
  return s;
}

/* ================================================================ 店の時刻表 */

/** 見本の、店の時刻表の種（`World4.eats`。本番の種は島の書類に在り、ここには書かない） */
export const EATS = "5e1f7e575e1f7e575e1f7e575e1f7e57";

/**
 * 島の書類に、店の種をもう置いてある所から始める（種は島につき1度だけ口が書く。書き込みの数や道を数える見張りは、
 * その1度をここで済ませておく。種を書く所そのものは、美食家の見張りの GM-19・GM-20 が見る）。
 * @param {Map} docs `makeDb` の書類
 * @param {string} island 章の島
 */
export function seedEats(docs, island = "balkans") {
  for (const path of [`gameIsland/${island}`, `gameTrial/island/gameIsland/${island}`]) {
    if (!docs.has(path)) docs.set(path, {v: {island, eats: EATS, v: 4}, ver: 0});
  }
}

/**
 * **その人が次に入れる店と、その時刻**（店は時刻表で現れるので、食事を回す見本は、時刻をここまで進める）。
 * 開いたばかりか、`now` のときに開いていて1分より長く残っている店を返す。
 * @param {object} go `lib/game/v4/gourmet` の exports
 * @param {object} s 書類（レシピを持っている料理の店だけを探す）
 * @param {object} world 島の様子（`eats` を持つこと）
 * @param {number} now いま
 * @param {Function} want 選ぶ条件（店 → 使うか）
 * @return {object} `{street, eat, dish, at, now, body}`（`body` は入る操作の本文）
 */
export function nextEat(go, s, world, now, want = () => true) {
  const all = go.streetsOf4(world.island)
    .flatMap((st) => go.shopsOf4(s, world.island, world.eats, st, now, now + 26 * 3_600_000))
    .filter((e) => !e.ate && go.owns4(s, e.dish) && want(e) && (e.closeAt === null || e.closeAt - now > 60_000))
    .sort((a, b) => a.openAt - b.openAt);
  const e = all[0];
  if (!e) blind("入れる店が時刻表に無い（見本の島の様子に `eats: EATS` が無い・レシピを持っていない）");
  return {street: e.street, eat: e.id, dish: e.dish, at: e.at, now: Math.max(now, e.openAt),
    body: {type: "gourmet.enter", street: e.street, eat: e.id}};
}

/* ================================================================ 乱数 */

/** 行動の名前 → 見本の対象（`did.ts` の `Did4` の `on`） */
const DID_ON = {
  pick: "m:flour", shake: "m:olive", cook: "d:raisin-walnut-bread", cook2: "d:assassins-pasta",
  eat: "d:raisin-walnut-bread", buyRecipe: "d:assassins-pasta", dispatch: "t:skopje", dispatch2: "t:skopje",
  trip2city: "t:tirana", receiveTrip: "t:skopje", dine: "o:bakery", photo: "l:white-stairs",
  enqueue: "o:bakery", receiveEdit: "o:bakery", sellMedia: "o:bakery", sellShop: "m:flour",
  adoptPet: "p:kuro", petCare: "p:kuro",
};

/**
 * 行動の名前から、部品が返すのと同じ形（`did.ts` の `Did4`）を作る。
 * @param {string} ev 行動
 * @param {string} on 対象（無ければ見本）
 * @return {object} 行動
 */
export function didOf(ev, on = DID_ON[ev]) {
  if (on === undefined) blind(`行動 ${ev} の見本の対象が無い（game_harness.mjs の DID_ON）`);
  return {ev, on, ...(ev === "petCare" ? {care: "pet"} : {})};
}

/** 数えの種類（表1-6） */
export const KINDS = ["cook", "trip", "dine", "shot", "gather", "edit"];
/** どの種類も0の数え */
export const zero = () => Object.fromEntries(KINDS.map((k) => [k, 0]));
/**
 * 数え札を足し合わせたもの（まとめに渡す形）。`plays` に無い分は、対象の無い数えとして種類だけの鍵に入れる。
 * @param {object} counts 数え
 * @param {number} active 人数
 * @param {object} plays 種類と対象の鍵 → 回数
 * @return {object} 形
 */
export const sumOf = (counts, active = 1, plays = {}) => {
  const all = {...zero(), ...counts};
  /* 種類ごとに札を全部なめ直すと、札の多い見張り（`game_v4_coop`）の時間の4分の1がここになる。1回なめて種類に振り分ける */
  const named = zero();
  for (const [key, n] of Object.entries(plays)) {
    const at = key.indexOf(":");
    if (at > 0 && Object.hasOwn(named, key.slice(0, at))) named[key.slice(0, at)] += n;
  }
  return {counts: all, plays: {...plays, ...Object.fromEntries(KINDS.map((k) => [k, all[k] - named[k]]))}, active};
};

/** デイリーの型 → その依頼を進める行動（採集はどちらでも同じ `gather` に数える） */
const DAILY_EV = {gather: "pick", trip: "receiveTrip", cook: "cook", dine: "dine", photo: "photo", edit: "receiveEdit", pet: "petCare"};

/** 島で揺する・掘る食材（ほかは拾う。`gather.ts` の表を写さず、ここで別に書く） */
const SHAKE_FOODS = ["m:olive", "m:potato", "m:carrot", "m:onion", "m:garlic"];
/**
 * 名指しのデイリー1件の書類の形（`shape.ts` の `DailyTask4`）。**見本の依頼は、必ずこれで作る**（`on` と `target` の
 * 分けかたが1か所で変えられる）。
 * @param {string} type 依頼の型
 * @param {string} on 対象の鍵（ペットは `p:<子>:<世話>`。食事は通り `s:<飲食店街>` で、書類には `street` と書く）
 * @param {object} over 上書き（番号・量など）
 * @return {object} 1件
 */
export const task4 = (type, on, over = {}) => ({id: "t0", type,
  target: type === "gather" ? SHAKE_FOODS.includes(on) ? "shake" : "pick" : null,
  ...(on?.startsWith("s:") ? {street: on.slice(2)} : {on}), need: 1, n: 0, done: null, op: null, ...over});

/** 通り → その通りの料理1つ（食事の依頼を進める見本） */
const STREET_DISH = {s1: "o:sufllaqe", s2: "o:bakery", s3: "o:sarmale", any: "o:bakery"};

/**
 * デイリーの1件を1つ進める行動。
 * @param {object} t 依頼（`daily.tasks` の1件）
 * @return {object} 行動
 */
export function didFor(t) {
  if (t.street) return didOf("dine", STREET_DISH[t.street]);
  const [, on, care] = /^(\w:[^:]+)(?::(\w+))?$/.exec(t.on) ?? blind(`依頼の対象が読めない: ${t.on}`);
  return {...didOf(DAILY_EV[t.type], on), ...(care ? {care} : {})};
}

/**
 * 口の乱数（`crypto` の `randomInt`・`randomBytes`）を、決まった並びにした偽物。
 * `load(..., {stubs: {crypto: fixedCrypto(種)}})` で差す。
 *
 * 山札の種（`randomInt(0, 2 ** 32)`）は**いつも渡した種**、数え札の番号と券の番号は、
 * 種から決まる並び。見張りの答えを、回すたびに同じにするため（種を毎回引くと、
 * めずらしい品の出る回などに当たった回だけ落ちる）。ほかの関数は本物のまま。
 *
 * @param {number} seed 山札の種（0〜2^32-1）
 * @return {object} `crypto` の代わり
 */
export function fixedCrypto(seed) {
  let a = seed >>> 0;
  /* mulberry32。0 以上 1 未満 */
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const real = nodeRequire("node:crypto");
  return {
    ...real,
    randomInt: (lo, hi) => {
      const [min, max] = hi === undefined ? [0, lo] : [lo, hi];
      if (min === 0 && max === 2 ** 32) return seed >>> 0;
      return min + Math.floor(next() * (max - min));
    },
    randomBytes: (n) => Buffer.from(Array.from({length: n}, () => Math.floor(next() * 256))),
  };
}

/* ================================================================ 叩く */

/** 合言葉。**ぜんぶ偽の字** */
export const TOKENS = {
  "Bearer a": "uidAAAAAAAAAAAAAAAAAAAAAAAAA",
  "Bearer b": "uidBBBBBBBBBBBBBBBBBBBBBBBBB",
  "Bearer c": "uidCCCCCCCCCCCCCCCCCCCCCCCCC",
  "Bearer t": "uidTTTTTTTTTTTTTTTTTTTTTTTTT",
  "Bearer owner": "uidOWNEROWNEROWNEROWNEROWNER",
};
export const UID = {
  a: TOKENS["Bearer a"],
  b: TOKENS["Bearer b"],
  c: TOKENS["Bearer c"],
  t: TOKENS["Bearer t"],
  owner: TOKENS["Bearer owner"],
};

/**
 * 結んだチャンネル（`whoIs` の `channelId`）。**ぜんぶ偽の字。** `b` と `t` は結んでいない。
 * 既定の `hasCharacter` では、`a` だけがキャラクターを持つ（`c` は持たない）。
 * 本物の引き当て（`wardrobe.ts`）で確かめる見張りは、`deps.hasCharacter` を差し替える
 */
export const CHANNELS = {
  "Bearer a": "UCselftestAAAAAAAAAAAAAA",
  "Bearer c": "UCselftestCCCCCCCCCCCCCC",
  "Bearer owner": "UCselftestOWNEROWNEROWNE",
};

/**
 * 口を叩く道具一式を作る（時計・1日の枠・`res` の偽物）。
 * @param {object} http `lib/game/http.js` の exports
 * @param {object} clock `{t}`（ms）。進めると口の時計が進む
 * @return {object} `{call, quota}`
 */
export function caller(http, clock) {
  const quota = new Map();
  const deps = {
    whoIs: async (h) => (TOKENS[h] ?
      {uid: TOKENS[h], name: "x", ...(CHANNELS[h] ? {channelId: CHANNELS[h]} : {})} :
      null),
    ownerUid: async (h) => (h === "Bearer owner" ? UID.owner : null),
    takeQuota: async (who, kind, limit) => {
      const k = `${kind}_${who}`;
      const n = quota.get(k) ?? 0;
      if (n >= limit) return false;
      quota.set(k, n + 1);
      return true;
    },
    now: () => clock.t,
    hasCharacter: async (channelId) => channelId === CHANNELS["Bearer a"],
  };
  const call = async (method, path, auth, body = {}) => {
    const out = {status: 200, headers: {}, body: undefined};
    const res = {
      set: (k, v) => {
        out.headers[k] = v;
        return res;
      },
      status: (n) => {
        out.status = n;
        return res;
      },
      json: (b) => {
        out.body = copy(b);
      },
    };
    /* 口（`islandApi.ts`）と同じに、道と `?ops=` を分けて渡す */
    const u = new URL(path, "http://x");
    out.handled = await http.handleGame({method, path: u.pathname, auth, body, ops: u.searchParams.get("ops") ?? undefined}, res, deps);
    return out;
  };
  return {call, quota, deps};
}

/* ================================================================ 回し方 */

const oneBreak = (tag) => new Promise((done) => {
  execFile(process.execPath, [process.argv[1]], {
    env: {...process.env, BREAK: tag, [CHILD]: "1"}, maxBuffer: 1 << 26,
  }, (_, out, err) => done(`${out}\n${err}`));
});
const readRed = (out) => {
  const line = out.split("\n").find((x) => x.startsWith(`${CHILD} `));
  if (!line) throw new Error(out.trim().split("\n").slice(-3).join(" / "));
  return JSON.parse(line.slice(CHILD.length + 1));
};

/**
 * 確かめを全部回し、対照（守りを1本ずつ外した写し）で狙った確かめだけが
 * 赤くなるかを見る。終了コードまで決める。
 *
 * @param {object} o
 * @param {string} o.title 見出し
 * @param {Array<{name: string, run: Function}>} o.checks 確かめ。
 *   `run(env)` は true か、落ちた理由の字を返す
 * @param {Object<string, {patches: object, red: string[]}>} o.breaks 対照
 * @param {Function} o.envOf `(patches) => env`（読み込み直したもの）
 * @param {number} o.mustPass 先に通らなければならない確かめの数（§15）
 * @param {number} [o.jobs] 対照を何本ずつ並べるか（既定は1）。確かめ1周に数秒かかり、対照の数だけ掛け算になる見張りだけに使う。
 *   子は同じファイルを `BREAK=` で1本ずつ回す。`lib/` は親が書き出したものを読む（子は書かない）
 * @param {[number, number]} [o.part] 対照を分けて回すときの [何本目, 何本で]。1本目だけが、素の確かめを回す。
 *   2本目からは対照だけ（子が全部の足を回して狙いと突き合わせるので、偽物が壊れていれば赤くなる）
 */
export async function runAll({title, checks, breaks, envOf, mustPass, jobs = 1, part = [1, 1]}) {
  const runChecks = async (patches, loud) => {
    const failed = [];
    for (const c of checks) {
      let r;
      try {
        r = await c.run(await envOf(patches));
      } catch (e) {
        r = `投げた: ${String(e?.stack ?? e).slice(0, 300)}`;
      }
      const good = r === true;
      if (!good) failed.push(c.name);
      if (loud) console.log(`  ${good ? "ok" : "NG"}   ${c.name}${good ? "" : ` — ${r}`}`);
    }
    return failed;
  };

  const only = process.env.BREAK;
  if (only) {
    if (!breaks[only]) blind(`知らない BREAK: ${only}`);
    console.log(`# ${title}（BREAK=${only}: ${breaks[only].why}）`);
    const failed = await runChecks(breaks[only].patches, true);
    console.log(`\n落ちた ${failed.length} 本: ${failed.join(" / ") || "なし"}`);
    if (process.env[CHILD]) console.log(`${CHILD} ${JSON.stringify(failed)}`);
    process.exit(failed.length ? 1 : 0);
  }

  const [nth, of] = part;
  const mine = Object.entries(breaks).filter((_, i) => i % of === nth - 1);
  if (!mine.length) blind(`対照の ${nth} / ${of} に、回すものが無い`);
  console.log(`# ${title}${of > 1 ? `（対照の ${nth} / ${of}）` : ""}`);
  const failed = nth === 1 ? await runChecks({}, true) : [];
  const passed = checks.length - failed.length;
  if (passed < mustPass) {
    blind(`通った確かめが ${passed} 本（${mustPass} 本は通るはず）。偽物が壊れている`);
  }
  let bad = failed.length;

  console.log("\n# 対照: 守りを1本ずつ外すと、狙った確かめだけが赤くなる");
  const childs = new Map();
  if (jobs > 1) {
    const tags = mine.map(([tag]) => tag);
    await Promise.all(Array.from({length: jobs}, async () => {
      for (let tag = tags.shift(); tag; tag = tags.shift()) childs.set(tag, await oneBreak(tag));
    }));
  }
  for (const [tag, b] of mine) {
    let red;
    try {
      red = jobs > 1 ? readRed(childs.get(tag)) : await runChecks(b.patches, false);
    } catch (e) {
      console.log(`  NG   BREAK=${tag} — 読み込めない: ${String(e).slice(0, 200)}`);
      bad += 1;
      continue;
    }
    const want = [...b.red].sort().join(" / ");
    const got = [...red].sort().join(" / ");
    const good = want === got;
    if (!good) bad += 1;
    console.log(`  ${good ? "ok" : "NG"}   BREAK=${tag}（${b.why}）→ ` +
      (good ? `赤いのは狙った ${red.length} 本だけ` : `赤: [${got}] 狙い: [${want}]`));
  }
  console.log(`\n確かめ ${nth === 1 ? checks.length : 0} 本・対照 ${mine.length} 本 / 落ちた ${bad}`);
  process.exit(bad ? 1 : 0);
}
