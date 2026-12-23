/**
 * **島のくらし Ver.4 を公開に切り替える前に 0 にするものを数える。**（`docs/island-game-v4-screens.md` VU-62・VU-12・
 * `docs/island-standards.md` §36.8・§36.5）
 *
 *     node tools/game/legacy_residue.mjs              # 数えて出す。0 件のときだけ 0（切り替えの関所）
 *     node tools/game/legacy_residue.mjs --ratchet    # 基準（legacy_residue.base.json）より増えていなければ 0（毎 PR の歯止め）
 *     node tools/game/legacy_residue.mjs --lower      # 減った区分の基準を、いまの件数まで下げて書く（上げはしない）
 *     node tools/game/legacy_residue.mjs --json       # 機械で読む形
 *
 * 終了コード 0=通った / 1=残りが在る（--ratchet では、基準より増えた区分が在る） / 2=数えるものが無い
 * （入口の画面・島の定義・遊び方の面が読めない。数字を出さずに落ちる。§15）。
 *
 * ## 公開の切り替えには、全区分 0 が要る
 *
 * **切り替えの目印（`gameConfig/switch`）を `v4` にする前に、引数なしで回して 0 で終わること。** 1 のあいだは切り替えない
 * （§36.8「新しい版の画面から旧版の参照が0になるまで切り替えない」）。
 *
 * 毎 PR の自己テスト（`legacy_residue_selftest.mjs`）は、いまはまだ 0 でないので**歯止め**にしてある: 区分ごとに、
 * 基準の件数より増えたら赤。減ったら `--lower` で基準を下げる（下げるのは 0 にする担当。作り直しの A と次の段の担当）。
 * 基準を上げる道は置かない。増やしたいときは、まず残りを消す。
 *
 * ## 何を数えるか（区分）
 *
 * 「Ver.4 の画面のコード」は、島の層（`site/components/game/v4/Isle4.tsx`）から import をたどって届く
 * `site/components/game/v4/` の中のファイル（`*Bench.tsx` も、遊ぶ画面から import されているあいだは入る）。
 * コメントは数えない（遊ぶ人に見えない）。字と道と式だけを見る。
 *
 * | 区分 | 見るもの | 数えるもの |
 * | --- | --- | --- |
 * | 島の上 | Ver.4 の島の定義（`district.ts` の `ISLAND4`。実際に組んだ値）と、画面のコード | 野鳥冒険の巣箱の柱・桟橋・鶏小屋（野鳥の巣箱）・動物病院・園芸の畑・きせかえ小屋・種の小屋の流用・冒険の道しるべ・V3 のかまどの輪（`STOVES`） |
 * | 絵 | 画面のコード | 旧版だけの絵の鍵（巣箱・冒険の門・野鳥・動物病院・きせかえ小屋）と、メニューの借りた絵（`/game/ui/menu4/` の外の絵） |
 * | 文言 | 画面のコード | 旧版の字（野鳥・冒険・きせかえ小屋・かまど・導入クエスト・園芸・動物病院・巣箱・桟橋 ほか）と、旧版の字の表（`components/game/words.ts`）を読む import |
 * | 遊び方 | 遊び方の面（`site/app/play/`・`site/content/play.ts`・`play4.ts`） | 版を分ける定数 `PLAY_VERSION`・旧版の字・借りた絵（島の絵の写し・旧版の画面の写し・ほったらかしパン）・図の置き場（`/play/fig/`）の外の絵の道と、島の絵を鍵で引く呼び出し（面の道しるべの札 `.tile-icon` は図ではないので数えない） |
 * | 外部の連携 | アラートへ渡す口（`functions/src/islandCharacter.ts`）とアラート（`app/alertbox/`） | 連れて歩く子・料理以外の手に持つ品を読まない（V3 の `wearing.dish` だけを読む） |
 * | 検証用の画面 | `site/components/game/v4/` の `*Bench.tsx` 以外 | `*Bench` を import している行（VU-12・§36.5） |
 *
 * 区分と字の一覧を足すときは、`legacy_residue_selftest.mjs` の対照も1本足す（足した見分けが本当に拾うか）。
 */

import {existsSync, readFileSync, readdirSync, statSync, writeFileSync} from "node:fs";
import {register} from "node:module";
import {dirname, join, relative, resolve, sep} from "node:path";
import {fileURLToPath, pathToFileURL} from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const REPO = resolve(HERE, "..", "..");
export const BASE_FILE = join(HERE, "legacy_residue.base.json");

const V4_DIR = "site/components/game/v4";
/** 遊ぶ画面の入口（島の層）。ここから import をたどる */
const ENTRY = `${V4_DIR}/Isle4.tsx`;
/** Ver.4 の島の定義（実際に組んだ値を読む） */
const DISTRICT = `${V4_DIR}/district.ts`;
/** 遊び方の面 */
const PLAY_FILES = ["site/content/play.ts", `${V4_DIR}/play4.ts`, `${V4_DIR}/Play4Art.tsx`];
const PLAY_DIR = "site/app/play";
/** アラートへ渡す口と、アラートでキャラクターの絵に重ねるところ（季節の演出の「item」などを拾わないよう、名指しで見る） */
export const ALERT_API = "functions/src/islandCharacter.ts";
export const ALERT_READERS = [
  "app/alertbox/types.ts",
  "app/alertbox/matching.utils.ts",
  "app/alertbox/components/CharFit.tsx",
  "site/lib/held.ts",
];
/** 旧版の字の表 */
const OLD_WORDS_TABLE = "site/components/game/words.ts";

/** 区分（出す順） */
export const KINDS = [
  ["island", "島の上"],
  ["art", "絵"],
  ["words", "文言"],
  ["howto", "遊び方"],
  ["external", "外部の連携"],
  ["bench", "検証用の画面"],
];

/** 数えられない。数字を出さずに 2 で落ちる（§15） */
export class Blind extends Error {}

/* ================================================================ 字を読む */

/**
 * TS・TSX・JS のコメントを空白に替える（行の数と桁は変えない）。字の中・テンプレートの中・正規表現の中の `//` は残す。
 * JSX の `</a>` を正規表現と読まないよう、`<` の直後の `/` は割り算の側に倒す。
 * @param {string} src 元の字
 * @return {string} コメントを抜いた字
 */
export function stripComments(src) {
  let out = "";
  let i = 0;
  let mode = "code";
  let depth = 0;
  const tpl = [];
  let prev = "";
  const n = src.length;
  const blank = (ch) => (ch === "\n" ? "\n" : " ");
  while (i < n) {
    const c = src[i];
    const d = src[i + 1];
    if (mode === "code") {
      if (c === "/" && d === "/") {
        while (i < n && src[i] !== "\n") {
          out += " ";
          i += 1;
        }
        continue;
      }
      if (c === "/" && d === "*") {
        out += "  ";
        i += 2;
        while (i < n && !(src[i] === "*" && src[i + 1] === "/")) {
          out += blank(src[i]);
          i += 1;
        }
        if (i < n) {
          out += "  ";
          i += 2;
        }
        continue;
      }
      if (c === "'" || c === "\"") {
        mode = c;
        out += c;
        i += 1;
        continue;
      }
      if (c === "`") {
        mode = "tpl";
        out += c;
        i += 1;
        continue;
      }
      if (c === "/" && (prev === "" || "(,=:[!&|?{};+-*%>~^".includes(prev))) {
        out += c;
        i += 1;
        let cls = false;
        while (i < n && src[i] !== "\n") {
          const ch = src[i];
          out += ch;
          i += 1;
          if (ch === "\\" && i < n) {
            out += src[i];
            i += 1;
          } else if (ch === "[") cls = true;
          else if (ch === "]") cls = false;
          else if (ch === "/" && !cls) break;
        }
        prev = "a";
        continue;
      }
      if (c === "{") depth += 1;
      if (c === "}") {
        if (tpl.length && tpl[tpl.length - 1] === depth) {
          tpl.pop();
          depth -= 1;
          mode = "tpl";
          out += c;
          i += 1;
          continue;
        }
        depth -= 1;
      }
      if (!/\s/.test(c)) prev = c;
      out += c;
      i += 1;
      continue;
    }
    if (mode === "'" || mode === "\"") {
      if (c === "\\") {
        out += c + (d ?? "");
        i += 2;
        continue;
      }
      if (c === mode || c === "\n") {
        mode = "code";
        prev = "a";
      }
      out += c;
      i += 1;
      continue;
    }
    /* テンプレート */
    if (c === "\\") {
      out += c + (d ?? "");
      i += 2;
      continue;
    }
    if (c === "`") {
      mode = "code";
      prev = "a";
      out += c;
      i += 1;
      continue;
    }
    if (c === "$" && d === "{") {
      out += "${";
      i += 2;
      depth += 1;
      tpl.push(depth);
      mode = "code";
      prev = "(";
      continue;
    }
    out += c;
    i += 1;
  }
  return out;
}

/** 字の位置 → 行番号（1から） */
const lineAt = (text, idx) => text.slice(0, idx).split("\n").length;

/**
 * import の行（`import … from`・`export … from`・`import "…"`・`import("…")`）を拾う。
 * @param {string} code コメントを抜いた字
 * @return {{spec: string, line: number}[]} 読む先と行
 */
export function importsOf(code) {
  const out = [];
  const pats = [
    /\bimport\s+(?:type\s+)?[^;'"`]*?\bfrom\s*["']([^"']+)["']/g,
    /\bexport\s+(?:type\s+)?[^;'"`=]*?\bfrom\s*["']([^"']+)["']/g,
    /\bimport\s*["']([^"']+)["']/g,
    /\bimport\s*\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const re of pats) {
    for (const m of code.matchAll(re)) out.push({spec: m[1], line: lineAt(code, m.index)});
  }
  return out.sort((a, b) => a.line - b.line);
}

/* ================================================================ ファイル */

/**
 * 読み手。`overlay` に道（リポジトリからの相対）→字 を渡すと、その字で読む（対照で、1行足した写しを数えるため）。
 * @param {Record<string, string>} overlay 差し替え
 * @return {{read: Function, exists: Function, list: Function}} 読み手
 */
function reader(overlay = {}) {
  const abs = (rel) => join(REPO, rel);
  const exists = (rel) => rel in overlay || existsSync(abs(rel));
  const read = (rel) => (rel in overlay ? overlay[rel] : readFileSync(abs(rel), "utf8"));
  /** 置き場の下の .ts・.tsx（深さを問わない）。`overlay` で足した新しいファイルも入れる */
  const list = (dir) => {
    const got = new Set();
    const walk = (d) => {
      if (!existsSync(abs(d))) return;
      for (const name of readdirSync(abs(d))) {
        if (name === "node_modules" || name === "__tests__") continue;
        const rel = `${d}/${name}`;
        if (statSync(abs(rel)).isDirectory()) walk(rel);
        else if (/\.(tsx?|mjs|js)$/.test(name)) got.add(rel);
      }
    };
    walk(dir);
    for (const rel of Object.keys(overlay)) {
      if (rel.startsWith(`${dir}/`) && /\.(tsx?|mjs|js)$/.test(rel)) got.add(rel);
    }
    return [...got].sort();
  };
  return {read, exists, list};
}

/**
 * import の先をファイルに直す（`@/` は `site/`、拡張子なしは .tsx・.ts・/index.ts の順に探す）。
 * @param {string} from 読む側のファイル（相対）
 * @param {string} spec 読む先
 * @param {Function} exists 在るか
 * @return {string|null} 読む先のファイル（相対）。パッケージなら null
 */
function resolveSpec(from, spec, exists) {
  let base;
  if (spec.startsWith("@/")) base = `site/${spec.slice(2)}`;
  else if (spec.startsWith(".")) base = relative(REPO, resolve(REPO, dirname(from), spec)).split(sep).join("/");
  else return null;
  for (const ext of ["", ".tsx", ".ts", "/index.ts", "/index.tsx"]) {
    const p = base + ext;
    if (/\.(tsx?|mjs|js)$/.test(p) && exists(p)) return p;
  }
  return null;
}

const isBench = (rel) => /Bench\.tsx?$/.test(rel);

/* ================================================================ 物差し */

/** 旧版の字（長い語を先に。「野鳥冒険」を「野鳥」と2回数えない） */
export const OLD_WORDS =
  /野鳥冒険|前の冒険|野鳥|冒険|きせかえ小屋|かまど広場|かまど|導入クエスト|園芸|種の小屋|動物病院|病院|巣箱|桟橋|おつかい|建築観察|鶏小屋|工事中|肥料|作物|収穫/g;
/** 遊び方の面だけで見る旧版の字（畑の園芸・種まき。Ver.4 の島の採集の「畑」は画面のコードでは数えない） */
const OLD_WORDS_PLAY = /畑|種(?!類)|かかし/g;
/** 旧版だけの絵の鍵 */
export const OLD_ART = /chicken-coop|errand-post|errand-birdhouse|errand-bird|adventure-gate|adventure-signpost|vet-clinic|wardrobe-house|menu-farm/g;
/** メニューのアイコンの置き場（VU-6。ここの絵だけがメニューに出てよい） */
const MENU4_ART = "/game/ui/menu4/";
/** 字で書いた絵の道 */
const IMG_PATH = /["'`](\/[^"'`\s]+\.(?:webp|png|jpe?g|svg|gif))["'`]/g;
/** 島の絵を鍵で引く手助け（字の鍵を渡している呼び出し） */
const ART_CALL = /\b(?:art|gameSize|sceneDish|menuTileArt|tileImg|materialArt|pic)\(\s*["'`]/;
/** 遊び方の面の借りた絵（島の絵の写しを立てる・旧版の画面の写し・ほったらかしパン） */
const PLAY_BORROWED = /<Stand\b|<Ayato\b|<Shot\b|\/play\/shot\/|hottarakashi-bread/g;
/**
 * 遊び方の面の絵の置き場（VU-39。実際の画面の撮影 `site/public/play/fig/<id>.webp` と、この面のために描いた挿し絵
 * `site/public/play/art/<id>.webp`）と、メニューのアイコン（`MENU4_ART`。ゲームの中と同じ Ver.4 の印）。
 * 面に出す絵の道はここだけ。ほかの絵の道（`/game/…` の島の絵・旧版の画面の写しなど）は借りた絵として数える
 */
const PLAY_OWN = ["/play/fig/", "/play/art/", MENU4_ART];
/** 面の道しるべの札（ほかの面へのリンクの札。サイトの全部の面で同じ形）。図ではないので、その行の絵は数えない */
const PLAY_TILE = /className="tile-icon"/;

/* ================================================================ 島の定義 */

let ISLAND_CACHE;
/**
 * Ver.4 の島の定義を、実際に組んで読む（`@/` と拡張子なしの import を site/ の .ts に向ける。district の自己テストと同じ読み方）。
 * @return {Promise<object>} ISLAND4
 */
export async function loadIsland() {
  if (ISLAND_CACHE) return ISLAND_CACHE;
  const SITE = join(REPO, "site");
  register("data:text/javascript," + encodeURIComponent(`
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
const json = (r, ctx) => (r.url.endsWith(".json")
  ? {...r, importAttributes: {...(ctx.importAttributes || {}), type: "json"}} : r);
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  try { return json(await next(spec, ctx), ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) {
      try { return json(await next(spec + ext, ctx), ctx); } catch {}
    }
    throw e;
  }
}`));
  process.removeAllListeners("warning");
  try {
    const m = await import(pathToFileURL(join(REPO, DISTRICT)).href);
    if (!m.ISLAND4 || typeof m.ISLAND4 !== "object") throw new Error("ISLAND4 が無い");
    ISLAND_CACHE = m.ISLAND4;
  } catch (e) {
    throw new Blind(`Ver.4 の島の定義（${DISTRICT}）を読めない: ${String(e?.message ?? e).slice(0, 200)}`);
  }
  return ISLAND_CACHE;
}

/**
 * 島の定義の欄が、どのファイルのどの行から来たか（Ver.4 の島の定義に書いてあればそこ、無ければいまの島を写した行）。
 * @param {Function} read 読み手
 * @param {string} key 欄の名前
 * @return {{file: string, line: number}} 場所
 */
function islandWhere(read, key) {
  for (const file of [`${V4_DIR}/island4.ts`, DISTRICT]) {
    let code;
    try {
      code = stripComments(read(file));
    } catch {
      continue;
    }
    const m = code.match(new RegExp(`\\b(?:d|def|island|isle)\\.${key}\\s*=|\\b${key}\\s*:`));
    if (m) return {file, line: lineAt(code, m.index)};
    const c = code.match(/structuredClone\(\s*BALKANS\s*\)|\.\.\.\s*BALKANS\b/);
    if (c) return {file, line: lineAt(code, c.index)};
  }
  return {file: `${V4_DIR}/island4.ts`, line: 1};
}

/** 島の定義の旧版の欄（欄 → 見分け・名前） */
const ISLAND_OLD = [
  ["errand", (v) => !!v, "野鳥冒険の巣箱の柱（島の定義の errand）"],
  ["errand", (v) => !!v?.pier, "冒険の桟橋（島の定義の errand.pier）"],
  ["coop", (v) => !!v, "鶏小屋・野鳥の巣箱（島の定義の coop）"],
  ["vet", (v) => !!v, "動物病院（島の定義の vet）"],
  ["farm", (v) => !!v?.beds?.length, "園芸の畑の区画（島の定義の farm.beds）"],
  ["wardrobe", (v) => !!v, "きせかえ小屋（島の定義の wardrobe）"],
  ["seedShed", (v) => !!v, "種の小屋の流用（島の定義の seedShed）"],
];

/* ================================================================ 数える */

/**
 * 数える。
 * @param {{overlay?: Record<string, string>, island?: object}} o 差し替え（対照用）
 * @return {Promise<{kinds: Record<string, {label: string, items: {file: string, line: number, what: string}[]}>, seen: object}>} 結果
 */
export async function census(o = {}) {
  const {read, exists, list} = reader(o.overlay);
  const kinds = Object.fromEntries(KINDS.map(([id, label]) => [id, {label, items: []}]));
  const add = (kind, file, line, what) => kinds[kind].items.push({file, line, what});
  const codeOf = new Map();
  const code = (rel) => {
    if (!codeOf.has(rel)) codeOf.set(rel, stripComments(read(rel)));
    return codeOf.get(rel);
  };
  const lines = (rel) => code(rel).split("\n");
  const isImportLine = (rel, n, imp) => imp.some((x) => x.line === n);

  /* ---- 遊ぶ画面のコード（入口から import をたどる） */
  if (!exists(ENTRY)) throw new Blind(`遊ぶ画面の入口 ${ENTRY} が無い`);
  const reach = new Set([ENTRY]);
  const queue = [ENTRY];
  const importsByFile = new Map();
  while (queue.length) {
    const f = queue.shift();
    const imp = importsOf(code(f));
    importsByFile.set(f, imp);
    for (const {spec} of imp) {
      const to = resolveSpec(f, spec, exists);
      if (to && to.startsWith(`${V4_DIR}/`) && /\.tsx?$/.test(to) && !reach.has(to)) {
        reach.add(to);
        queue.push(to);
      }
    }
  }
  if (reach.size < 5) throw new Blind(`入口から届くファイルが ${reach.size} 本しか無い（import のたどり方が壊れている）`);
  const screen = [...reach].sort();

  /* ---- 島の上: 島の定義 */
  const island = o.island ?? (await loadIsland());
  for (const [key, has, what] of ISLAND_OLD) {
    if (has(island[key])) {
      const at = islandWhere(read, key);
      add("island", at.file, at.line, what);
    }
  }
  for (const p of island.decor ?? []) {
    const m = String(p.art ?? "").match(OLD_ART);
    if (m) {
      const at = islandWhere(read, "decor");
      add("island", at.file, at.line, `旧版の飾り ${p.art}（${p.x},${p.y}）`);
    }
  }

  /* ---- 画面のコード: 島の上（V3 のかまどの輪）・絵・文言。遊び方の字（「？」の正）は遊び方の区分で数える（2つの区分で数えない） */
  for (const f of screen.filter((x) => !PLAY_FILES.includes(x))) {
    const imp = importsByFile.get(f) ?? importsOf(code(f));
    const ls = lines(f);
    const isMenu = /(^|\/)menu[^/]*$/i.test(f) || /\/menu[^/]*\//i.test(f);
    ls.forEach((text, i) => {
      const n = i + 1;
      const isImp = isImportLine(f, n, imp);
      if (!isImp && /\bSTOVES\b/.test(text)) add("island", f, n, "V3 のかまどの輪（STOVES）を描く");
      if (!isImp) {
        const arts = [...text.matchAll(OLD_ART)].map((m) => m[0]);
        let menuBorrow = null;
        if (isMenu) {
          const paths = [...text.matchAll(IMG_PATH)].map((m) => m[1]).filter((p) => !p.startsWith(MENU4_ART));
          if (paths.length) menuBorrow = paths[0];
          else if (ART_CALL.test(text) || /\bpetPic\(/.test(text)) menuBorrow = text.trim().slice(0, 60);
        }
        if (arts.length || menuBorrow) {
          add("art", f, n, [arts.length ? `旧版の絵 ${[...new Set(arts)].join("・")}` : "",
            menuBorrow ? `メニューの借りた絵 ${menuBorrow}` : ""].filter(Boolean).join("／"));
        }
        for (const m of text.matchAll(OLD_WORDS)) add("words", f, n, `旧版の字「${m[0]}」`);
      }
    });
    for (const {spec, line} of imp) {
      if (resolveSpec(f, spec, exists) === OLD_WORDS_TABLE) add("words", f, line, "旧版の字の表（words.ts）を読む");
    }
  }

  /* ---- 遊び方 */
  if (!exists(`${PLAY_DIR}/page.tsx`)) throw new Blind(`遊び方の面 ${PLAY_DIR}/page.tsx が無い`);
  const playFiles = [...list(PLAY_DIR).filter((f) => /\.tsx?$/.test(f)), ...PLAY_FILES.filter(exists)];
  const seenPlay = new Set();
  for (const f of playFiles) {
    if (seenPlay.has(f)) continue;
    seenPlay.add(f);
    lines(f).forEach((text, i) => {
      const n = i + 1;
      if (/\bPLAY_VERSION\b/.test(text)) add("howto", f, n, "版を分ける定数 PLAY_VERSION");
      for (const m of text.matchAll(OLD_WORDS)) add("howto", f, n, `旧版の字「${m[0]}」`);
      for (const m of text.matchAll(OLD_WORDS_PLAY)) add("howto", f, n, `旧版の字「${m[0]}」`);
      for (const m of text.matchAll(PLAY_BORROWED)) add("howto", f, n, `借りた絵 ${m[0]}`);
      if (!PLAY_TILE.test(text)) {
        /* 図の置き場の外の絵の道（上の借りた絵で数えたものは2回数えない） */
        for (const m of text.matchAll(IMG_PATH)) {
          if (!PLAY_OWN.some((d) => m[1].startsWith(d)) && !new RegExp(PLAY_BORROWED.source).test(m[1])) add("howto", f, n, `図の外の絵 ${m[1]}`);
        }
        if (ART_CALL.test(text)) add("howto", f, n, `島の絵を鍵で引く ${text.trim().slice(0, 60)}`);
      }
    });
  }
  /* 版の定数は、遊び方の面の外（索引・llms.txt・ほかの面）にも置かない */
  for (const f of list("site/app").concat(list("site/lib"), list("site/content"))) {
    if (seenPlay.has(f) || !/\.tsx?$/.test(f)) continue;
    lines(f).forEach((text, i) => {
      if (/\bPLAY_VERSION\b/.test(text)) add("howto", f, i + 1, "版を分ける定数 PLAY_VERSION");
    });
  }

  /* ---- 外部の連携 */
  if (!exists(ALERT_API)) throw new Blind(`アラートへ渡す口 ${ALERT_API} が無い`);
  const alertCode = [ALERT_API, ...ALERT_READERS.filter(exists)].map(code).join("\n");
  const apiLines = lines(ALERT_API);
  const dishAt = apiLines.findIndex((t) => /\.dish\b/.test(t));
  const where = dishAt >= 0 ? dishAt + 1 : 1;
  if (!/\bpet\b/.test(alertCode)) add("external", ALERT_API, where, "アラートが連れて歩く子（wearing.pet）を読まない");
  if (!/\bitem\b/.test(alertCode)) add("external", ALERT_API, where, "アラートが料理以外の手に持つ品（wearing.item）を読まない");

  /* ---- 検証用の画面（VU-12）: Bench 以外のファイルから Bench を import している行 */
  const v4files = list(V4_DIR).filter((f) => /\.tsx?$/.test(f) && !isBench(f));
  if (v4files.length < 5) throw new Blind(`${V4_DIR} のファイルが ${v4files.length} 本しか無い`);
  for (const f of v4files) {
    for (const {spec, line} of importsOf(code(f))) {
      const to = resolveSpec(f, spec, exists);
      if ((to && isBench(to)) || /Bench$/.test(spec)) add("bench", f, line, `検証用の画面 ${spec} を import`);
    }
  }

  return {kinds, seen: {screen: screen.length, play: seenPlay.size, v4: v4files.length}};
}

/* ================================================================ 基準 */

/**
 * 基準を読む。
 * @return {Record<string, number>} 区分 → 件数
 */
export function readBase() {
  if (!existsSync(BASE_FILE)) throw new Blind(`基準のファイル ${relative(REPO, BASE_FILE)} が無い`);
  const j = JSON.parse(readFileSync(BASE_FILE, "utf8"));
  const out = {};
  for (const [id] of KINDS) {
    if (typeof j.base?.[id] !== "number") throw new Blind(`基準に区分 ${id} が無い`);
    out[id] = j.base[id];
  }
  return out;
}

/**
 * 歯止め: 区分ごとに、基準より増えたものを返す。
 * @param {object} kinds 数えた結果
 * @param {Record<string, number>} base 基準
 * @return {{id: string, label: string, now: number, base: number}[]} 増えた区分
 */
export function overBase(kinds, base) {
  return KINDS.map(([id, label]) => ({id, label, now: kinds[id].items.length, base: base[id]}))
    .filter((r) => r.now > r.base);
}

/* ================================================================ 出す */

function show(r, base) {
  const total = KINDS.reduce((s, [id]) => s + r.kinds[id].items.length, 0);
  console.log("# 公開の切り替えの前に 0 にするもの（旧版の残り VU-62・検証用の画面の流用 VU-12）");
  console.log(`見たファイル: 遊ぶ画面 ${r.seen.screen} 本・遊び方 ${r.seen.play} 本・Ver.4 の置き場 ${r.seen.v4} 本`);
  console.log("");
  console.log("| 区分 | いま | 基準 |");
  console.log("| --- | --- | --- |");
  for (const [id, label] of KINDS) console.log(`| ${label} | ${r.kinds[id].items.length} | ${base?.[id] ?? "-"} |`);
  console.log(`| 計 | ${total} | ${base ? Object.values(base).reduce((a, b) => a + b, 0) : "-"} |`);
  for (const [id, label] of KINDS) {
    const items = r.kinds[id].items;
    if (!items.length) continue;
    console.log(`\n## ${label}（${items.length}）`);
    for (const it of items) console.log(`${it.file}:${it.line}  ${it.what}`);
  }
  return total;
}

async function main() {
  const args = new Set(process.argv.slice(2));
  let r;
  let base = null;
  try {
    r = await census();
    if (args.has("--ratchet") || args.has("--lower") || existsSync(BASE_FILE)) base = readBase();
  } catch (e) {
    if (e instanceof Blind) {
      console.error(`数えられません: ${e.message}`);
      process.exit(2);
    }
    throw e;
  }
  if (args.has("--json")) {
    console.log(JSON.stringify({
      seen: r.seen,
      base,
      kinds: Object.fromEntries(KINDS.map(([id]) => [id, r.kinds[id]])),
    }, null, 1));
  } else {
    show(r, base);
  }
  if (args.has("--lower")) {
    const next = {...base};
    let moved = false;
    for (const [id] of KINDS) {
      const now = r.kinds[id].items.length;
      if (now < next[id]) {
        next[id] = now;
        moved = true;
      }
    }
    const j = JSON.parse(readFileSync(BASE_FILE, "utf8"));
    j.base = next;
    writeFileSync(BASE_FILE, JSON.stringify(j, null, 2) + "\n");
    console.log(moved ? "\n基準を下げた（上げはしない）" : "\n下げる区分は無い");
    process.exit(overBase(r.kinds, next).length ? 1 : 0);
  }
  if (args.has("--ratchet")) {
    const over = overBase(r.kinds, base);
    for (const o of over) console.log(`\n✕ ${o.label} が基準より増えた: ${o.base} → ${o.now}`);
    const down = KINDS.filter(([id]) => r.kinds[id].items.length < base[id]);
    if (down.length) {
      console.log(`\n基準を下げられる区分: ${down.map(([, l]) => l).join("・")}（node tools/game/legacy_residue.mjs --lower）`);
    }
    process.exit(over.length ? 1 : 0);
  }
  const total = KINDS.reduce((s, [id]) => s + r.kinds[id].items.length, 0);
  /* --json の標準出力は JSON だけにする（読む側がそのまま JSON.parse できるように）。一言は標準エラーへ */
  (args.has("--json") ? console.error : console.log)(total ? `\n残りが ${total} 件。公開の切り替えはまだ（§36.8）` : "\n残りは 0 件。");
  process.exit(total ? 1 : 0);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
