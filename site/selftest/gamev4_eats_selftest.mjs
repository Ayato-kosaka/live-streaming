/**
 * **美食家（島の中の店）の表と、店の見つかりかた。**（VU-103・V-C04-11・V-D05-10）
 *
 *     node site/selftest/gamev4_eats_selftest.mjs
 *     BREAK=id node site/selftest/gamev4_eats_selftest.mjs   # 対照を1本だけ → 1
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない。
 *
 * | 足 | 見ること |
 * | --- | --- |
 * | ids | 画面の店12軒・屋台の置き場と、口の表（`SHOP_OF4`・`CARTS4`）が、同じ id・同じ通り・同じ料理 |
 * | words | 店先のひとことが、問いの在庫の `intro`・`memory` の字のまま（言っていない言葉を作らない） |
 * | stands | どの店・屋台も、立つ所が足元の手前に在り、置き場の点が 1つずつ違う。歩いて着ける道が引ける |
 * | car | 屋台の足元（左右の車輪まで）と、その前に立つ所が、車道と石段の上に無い（道をふさがない） |
 * | arts | 在庫の料理の全部に、看板・窓・図鑑の影に使う絵が在り、どれも形が違う（どの影か見分けられる）。影絵には、中の境目の明るい筋が残る。サルマーレとパパナシは、段々の山（汚い物の絵文字の形）にならない |
 * | time | 戸を押さえる長さ・残り香の長さが、数の表（K-15）と同じ |
 * | phase | 店は「閉まる → 火を入れる → 開く（灯り3 → 2 → 1）→ 残り香 → 閉まる」の順に、切れ目なく替わる。食べ終えた店は出ない |
 * | hold | 扉の前に人が居るあいだは、店じまいの時刻を過ぎても、押さえる長さだけ開いている。離れたら閉まる |
 * | first | はじめの1軒は、近づくまで火を入れず、開いたら食べ終えるまで閉まらない |
 * | quiet | 開いている店の並びを、歩いて見つける前に画面へ出さない（決めるボタンの的は開いた店だけ・行き先の点は12軒とも同じ形）。レシピのある店は「入る」、無い店は「のぞく」 |
 * | near | 住人のひとことが、いま居る所で本当のこと: 別の通りの店の匂いが届く所で「しずかだね」と言わない・画面の外の遠い店は方角で言い、その場で待たせない・見えない店の灯りの話をしない。通りの境目では、店のすぐ前まで来るまで通りに入ったことにしない |
 * | later | 「もうすぐ」と音の話は、火を入れた店だけ。まだの店は「あとで」と言う。さっきと同じ字を、続けて言わない |
 * | folk | どの通りにも、店の前を行き来する住人が1人居て（人数を5人に減らす端末でも）、2軒以上の店の扉の前から、縦に持ったスマホの画に入る |
 * | sign | レシピを開いたとき、13品のどれでも、色のつく看板と扉が画の中に在る（390×664・390×844・844×390） |
 * | again | のぞくのは2度目でも、最後に店の人が「レシピ」の話をする。棚に在れば「レシピ屋へ」、買って物語の途中なら、並ぶのを待たせない |
 * | walk | 匂いを押しても、店の絵を押しても、歩いているあいだは戸を押さえる。匂いでは、着いても勝手に入らない。電波の話は、つながったら消える。「見わたす」の遠い店は、閉まった姿を重ねる |
 * | hint | 匂わせの字（扉の前の匂い・住人のひとこと）が、料理の名前も、時間の数も言わない。住人のひとことは28字まで |
 * | reach | 開いた店と屋台は、裏・左右・正面のどこから着いても「入る」が出る。それより先に、住人やほかの点を選ばない |
 * | row | 小さな店は、通りごとに軒を寄せて並ぶ（1軒だけ離れない）。公園の通りは、小道の両わきに2軒ずつ |
 * | gone | 前の全画面の板（`Eatery4`）と、その字の作り手（`eatAct4`）が残っていない |
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { transpile } from "./tscache.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(SITE, "..");
const V4 = join(SITE, "components", "game", "v4");
const SRC = join(ROOT, "functions", "src", "game", "v4", "streets.ts");
const STOCK = join(ROOT, "tools", "game", "quiz", "stock");
const req = createRequire(join(SITE, "package.json"));
const stop = (why) => {
  console.log(`見張れません: ${why}`);
  process.exit(2);
};
for (const p of [SRC, STOCK, join(V4, "world/gourmet/table.ts")]) if (!existsSync(p)) stop(`${p} が無い`);
let ts;
try {
  ts = req("typescript");
} catch {
  stop("typescript が無い（cd site && npm ci）");
}

/** TS を CommonJS に落として読む（css は読まない）。`swap` は差し替える字（ファイル → [元の字, 置き換える字]） */
function loader(swap) {
  const cache = new Map();
  const find = (base) => ["", ".tsx", ".ts", "/index.tsx", "/index.ts"].map((x) => base + x).find((p) => existsSync(p) && /\.(tsx?|json)$/.test(p));
  const load = (file) => {
    if (cache.has(file)) return cache.get(file).exports;
    const mod = { exports: {} };
    cache.set(file, mod);
    let src = readFileSync(file, "utf8");
    if (swap?.[0] === file) {
      if (!src.includes(swap[1])) stop(`対照が外す字が ${file} に無い: ${swap[1].slice(0, 60)}`);
      src = src.replace(swap[1], swap[2]);
    }
    if (file.endsWith(".json")) return (mod.exports = JSON.parse(src));
    const out = transpile(ts, src, {
      fileName: file,
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    });
    const r = (id) => {
      if (id.endsWith(".css")) return {};
      if (!id.startsWith("@/") && !id.startsWith(".")) return req(id);
      const f = find(id.startsWith("@/") ? join(SITE, id.slice(2)) : join(dirname(file), id.replace(/\.js$/, "")));
      if (!f) throw new Error(`${id} が見つからない（${file}）`);
      return load(f);
    };
    new Function("require", "module", "exports", out)(r, mod, mod.exports);
    return mod.exports;
  };
  return load;
}

const need = (ok, why) => {
  if (!ok) throw new Error(why);
};
const stock = Object.fromEntries(readdirSync(STOCK).filter((f) => f.endsWith(".json")).map((f) => JSON.parse(readFileSync(join(STOCK, f), "utf8")).dish).map((d) => [d.id, d]));
/* 口の表は字で持つので、置き場の写しだけを読む（`streets.ts`） */
const serverTables = () => {
  const sf = ts.createSourceFile(SRC, readFileSync(SRC, "utf8"), ts.ScriptTarget.ES2022, true);
  const got = {};
  const val = (n) =>
    ts.isAsExpression(n) || ts.isSatisfiesExpression?.(n) ? val(n.expression)
      : ts.isStringLiteralLike(n) ? n.text
        : n.kind === ts.SyntaxKind.TrueKeyword ? true
          : ts.isNumericLiteral(n) ? Number(n.text)
            : ts.isArrayLiteralExpression(n) ? n.elements.map(val)
              : ts.isObjectLiteralExpression(n) ? Object.fromEntries(n.properties.map((p) => [p.name.text, val(p.initializer)]))
                : undefined;
  const walk = (n) => {
    if (ts.isVariableDeclaration(n) && ["SHOP_OF4", "CARTS4"].includes(n.name.text)) got[n.name.text] = val(n.initializer);
    ts.forEachChild(n, walk);
  };
  walk(sf);
  need(got.SHOP_OF4 && got.CARTS4?.length, "口の表 SHOP_OF4・CARTS4 が読めない");
  return got;
};
const SERVER = serverTables();

/** 通り1つに、頼んだ店の開いているくらし */
const view = (rows) => {
  const now = Date.now();
  const shops = rows.map((r) => ({ id: "s1:1", street: "s1", at: "shop:sufllaqe", face: "own", dish: { id: "sufllaqe", name: "x", shop: "x", rarity: "common" }, rarity: "common", scent: "meat", litAt: 0, openAt: 0, closeAt: now + 600_000, own: true, ate: false, ...r }));
  return { gourmet: { open: true, canPay: true, sec: 20, play: null, streets: [{ id: "s1", name: "x", signs: [], seats: [] }], shops } };
};

/** 影の外の形の、高さごとの左の端と右の端（上から下へ）。絵の字（`M…A…Q…L…H…V…Z`）から数える */
function edges(art) {
  const span = new Map();
  const put = (x, y) => {
    const k = Math.round(y);
    const [a, b] = span.get(k) ?? [Infinity, -Infinity];
    span.set(k, [Math.min(a, x), Math.max(b, x)]);
  };
  for (const { d, f, thin } of art) {
    if (!f || thin) continue;
    let x = 0;
    let y = 0;
    const line = (tx, ty, at = (t) => [x + (tx - x) * t, y + (ty - y) * t]) => {
      for (let i = 0; i <= 200; i++) put(...at(i / 200));
      [x, y] = [tx, ty];
    };
    for (const [, c, args] of d.matchAll(/([MLHVQAZ])([^MLHVQAZ]*)/g)) {
      const n = (args.match(/-?[\d.]+/g) ?? []).map(Number);
      if (c === "M") [x, y] = n;
      else if (c === "L") for (let i = 0; i < n.length; i += 2) line(n[i], n[i + 1]);
      else if (c === "H") line(n[0], y);
      else if (c === "V") line(x, n[0]);
      else if (c === "Q")
        for (let i = 0; i < n.length; i += 4) {
          const [px, py, cx, cy, ex, ey] = [x, y, ...n.slice(i, i + 4)];
          line(ex, ey, (t) => [(1 - t) ** 2 * px + 2 * t * (1 - t) * cx + t * t * ex, (1 - t) ** 2 * py + 2 * t * (1 - t) * cy + t * t * ey]);
        }
      else if (c === "A") {
        /* 使うのは、横に半分ずつ描く楕円だけ */
        const [rx, ry, , , up, ex, ey] = n;
        const [mx, my] = [(x + ex) / 2, (y + ey) / 2];
        const s = ex > x ? 1 : -1;
        line(ex, ey, (t) => [mx - s * rx * Math.cos(t * Math.PI), my - s * (up ? 1 : -1) * ry * Math.sin(t * Math.PI)]);
      }
    }
  }
  return [...span].sort((a, b) => a[0] - b[0]).map(([, v]) => v);
}

const LEGS = {
  ids(L) {
    const { SHOPS4, CARTS4, EATS4 } = L(join(V4, "district.ts"));
    need(SHOPS4.length === 12, `店が ${SHOPS4.length} 軒`);
    const mine = Object.fromEntries(SHOPS4.flatMap((s) => s.dishes.map((d) => [d, s.id])));
    const a = Object.entries(mine).sort().join(" ");
    const b = Object.entries(SERVER.SHOP_OF4).sort().join(" ");
    need(a === b, `料理 → 店 が口と違う: ${a} ／ ${b}`);
    need(SHOPS4.every((s) => EATS4.some((e) => e.street === s.street && e.doors.some((d) => d.id === s.spot))), "通りの扉に無い店が在る");
    const row = (c) => `${c.id}:${c.street}:${c.back ? 1 : 0}`;
    need(CARTS4.map(row).sort().join() === SERVER.CARTS4.map(row).sort().join(), "屋台の置き場が口と違う");
  },
  words(L) {
    const { DISH4 } = L(join(V4, "world/gourmet/table.ts"));
    const flat = (s) => s.replace(/[。、\s]/g, "");
    const lost = Object.values(stock).filter((d) => !DISH4[d.id]).map((d) => d.id);
    need(!lost.length, `ひとことの無い料理: ${lost.join("・")}`);
    const bad = Object.entries(DISH4).flatMap(([id, x]) => [x.call, x.more].filter((w) => !w || !flat(`${stock[id]?.intro}／${stock[id]?.memory}`).includes(flat(w))).map((w) => `${id}「${w}」`));
    need(!bad.length, `在庫に無いひとこと: ${bad.join("・")}`);
    /* 同じ料理の、次の席では言葉が替わる。同じ席では替わらない */
    const { callOf4 } = L(join(V4, "world/gourmet/table.ts"));
    const [a, b, again] = [callOf4("byrek", "s1:0:byrek"), callOf4("byrek", "s1:3:byrek"), callOf4("byrek", "s1:0:byrek")];
    need(a !== b && a === again, `同じ料理の2軒目が、同じひとこと（${a}／${b}／${again}）`);
  },
  stands(L) {
    const { SHOPS4, CARTS4 } = L(join(V4, "district.ts"));
    const { roadTo4 } = L(join(V4, "world/gourmet/road.ts"));
    const { placeOf } = L(join(V4, "district.ts"));
    const from = placeOf("busstop").at;
    const all = [...SHOPS4, ...CARTS4];
    for (const s of all) {
      need(s.stand[1] - s.foot[1] >= 20 && s.stand[1] - s.foot[1] <= 60, `${s.id} の立つ所が足元の手前でない（${s.stand}／${s.foot}）`);
      const r = roadTo4(s.at, s.stand, { x: from[0], y: from[1] });
      need(r.pts.length > 2 && r.far < 5000, `${s.id} まで、道が引けない`);
    }
    need(new Set(all.map((s) => s.spot)).size === all.length, "点の id が重なる");
    const near = all.flatMap((a, i) => all.slice(i + 1).filter((b) => Math.hypot(a.stand[0] - b.stand[0], a.stand[1] - b.stand[1]) < 76).map((b) => `${a.id}と${b.id}`));
    need(!near.length, `立つ所が近すぎる: ${near.join("・")}`);
  },
  car(L) {
    const { CARTS4, ISLAND4 } = L(join(V4, "district.ts"));
    const roads = ISLAND4.paths.filter((p) => p.surface === "asphalt" || p.surface === "steps");
    need(roads.length >= 10, `車道と石段が ${roads.length} 本`);
    const gap = (x, y) =>
      Math.min(
        ...roads.flatMap((p) =>
          p.pts.slice(1).map(([bx, by], i) => {
            const [ax, ay] = p.pts[i];
            const t = Math.max(0, Math.min(1, ((x - ax) * (bx - ax) + (y - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1)));
            return Math.hypot(x - ax - t * (bx - ax), y - ay - t * (by - ay)) - p.w / 2;
          }),
        ),
      );
    const bad = CARTS4.filter((c) => [c.foot, c.stand, [c.foot[0] - 30, c.foot[1]], [c.foot[0] + 30, c.foot[1]]].some(([x, y]) => gap(x, y) < 0));
    need(!bad.length, `車道か石段に掛かる屋台: ${bad.map((c) => c.id).join("・")}`);
  },
  arts(L) {
    const { DISH_ART4, dishUrl4 } = L(join(V4, "dishArt4.ts"));
    const lost = Object.keys(stock).filter((id) => !DISH_ART4[id]?.length);
    need(!lost.length, `絵の無い料理: ${lost.join("・")}`);
    const shades = Object.keys(stock).map((id) => dishUrl4(id, "#000"));
    need(new Set([...shades, dishUrl4(null, "#000")]).size === shades.length + 1, "同じ影の料理が在る");
    const { SLIT4 } = L(join(V4, "dishArt4.ts"));
    const flat = Object.keys(stock).filter((id) => id !== "mekitsa" && !decodeURIComponent(dishUrl4(id, "#000")).includes(SLIT4));
    need(!flat.length, `中の境目の無い、塗りつぶしの影: ${flat.join("・")}`);
    /* サルマーレ（ロールの盛り合わせ）とパパナシ（輪と玉）は、頂上へ段々に細くなる山にしない。茶色1色にすると、汚い物の絵文字の形に見えた */
    for (const id of ["sarmale", "papanasi"]) {
      const row = edges(DISH_ART4[id]);
      /* 頂上の丸み（上から3つ）を除いて、左右がそろって外へ張り出す高さ＝段。輪と玉のように片側だけ出る形は、山に見えない */
      const step = row.findIndex(([l, r], i) => i > 2 && row[i - 1][0] - l >= 2 && r - row[i - 1][1] >= 2);
      need(step < 0, `${id} の影が、段々の山になっている（上から ${step} の高さで、左右がそろって張り出す）`);
    }
  },
  time(L) {
    const { TIME4 } = L(join(V4, "world/gourmet/table.ts"));
    const k = L(join(ROOT, "functions/src/game/v4/k.gen.ts")).K["K-15"];
    need(TIME4.hold === k.holdSec && TIME4.scent === k.scentSec, `押さえる ${TIME4.hold}・残り香 ${TIME4.scent} が、K-15 の ${k.holdSec}・${k.scentSec} と違う`);
  },
  phase(L) {
    const { phaseOf4 } = L(join(V4, "world/gourmet/store.ts"));
    const x = { litAt: 100_000, openAt: 190_000, closeAt: 430_000, ate: false };
    const seen = [];
    for (let t = 90_000; t < 500_000; t += 1000) {
      const p = phaseOf4(x, t);
      const k = p ? (p.phase === "open" ? `open${p.lamps}` : p.phase) : "shut";
      if (seen.at(-1)?.[0] !== k) seen.push([k, t]);
    }
    need(seen.map((r) => r[0]).join() === "shut,lit,open3,open2,open1,ember,shut", `順が違う: ${seen.map((r) => r[0]).join()}`);
    const at = Object.fromEntries(seen);
    need(Math.abs(at.open2 - at.open3 - (at.open1 - at.open2)) <= 1000, "灯りの落ちる間が、等しくない");
    need(phaseOf4({ ...x, ate: true }, 200_000) === null, "食べ終えた店が、まだ開いている");
  },
  hold(L) {
    const { shopsOf4, held4 } = L(join(V4, "world/gourmet/store.ts"));
    const { TIME4 } = L(join(V4, "world/gourmet/table.ts"));
    const v = view([{ closeAt: 1_000_000 }]);
    const at = (t) => shopsOf4(v, t)[0]?.phase;
    need(at(999_000) === "open" && at(1_001_000) === "ember", "時刻どおりに閉まらない");
    held4.add("s1:1");
    need(at(1_001_000) === "open" && at(1_000_000 + TIME4.hold * 1000 - 1000) === "open", "扉の前に居るのに、閉まった");
    need(at(1_000_000 + TIME4.hold * 1000 + 1000) === "ember", "いつまでも閉まらない");
    held4.delete("s1:1");
    need(at(1_020_000) === "ember", "離れても、開いたまま");
  },
  first(L) {
    const { shopsOf4, waiting4, rise4 } = L(join(V4, "world/gourmet/store.ts"));
    const v = view([{ id: "first", first: true, litAt: 0, openAt: 0, closeAt: null }]);
    const now = Date.now();
    need(!shopsOf4(v, now).length && waiting4(v)?.key === "first", "近づく前から、火が入っている");
    rise4("first");
    need(shopsOf4(v, Date.now() + 500)[0]?.phase === "lit" && !waiting4(v), "近づいても、火が入らない");
    need(shopsOf4(v, now + 9 * 3_600_000)[0]?.phase === "open", "食べる前に閉まった");
    need(!shopsOf4(view([{ id: "first", first: true, litAt: 0, openAt: 0, closeAt: null, ate: true }]), now + 60_000).length, "食べ終えても、残っている");
  },
  quiet(L) {
    const { PLAYS4 } = L(join(V4, "world/plays.ts"));
    const g = PLAYS4.find((p) => p.id === "gourmet");
    const now = Date.now();
    const soon = { litAt: now - 9000, openAt: now + 60_000, closeAt: now + 300_000 };
    const v = view([{ own: true }, { id: "s1:2", at: "shop:byrek", own: false }, { id: "s1:3", at: "shop:gjelltore", ...soon }]);
    const spots = g.spots(v);
    const on = spots.filter((s) => s.focus).map((s) => s.id).sort().join();
    need(spots.length === 12 && on === "eat:byrek,eat:ring", `的が ${on}`);
    need(g.act("eat:ring", v)?.label === "入る" && g.act("eat:byrek", v)?.label === "のぞく", "レシピのある店・無い店の、決めるボタンの字が違う");
    need(g.act("eat:gjelltore", v) === null && g.act("eat:doner", v) === null, "開いていない店に、ボタンが出る");
  },
  near(L) {
    const { gossip4, streetAt4 } = L(join(V4, "world/gourmet/hear.ts"));
    const { HUSH4, LATE4, SMELL4, AIR4 } = L(join(V4, "world/gourmet/table.ts"));
    const { SHOPS4, CARTS4 } = L(join(V4, "district.ts"));
    const sites = [...SHOPS4, ...CARTS4];
    const [a] = sites.filter((s) => s.street === "s1");
    const me = { x: a.stand[0], y: a.stand[1] };
    const shop = (o) => ({ street: "s1", phase: "open", lamps: 3, stand: [me.x + 200, me.y], foot: [me.x + 200, me.y - 30], ...o });
    const say = (o) => gossip4({ me, id: "s1", seen: [], next: [], first: false, ...o })?.text ?? null;
    need(say({}) === HUSH4, "静かな通りで、何も言わない");
    for (const phase of ["open", "lit"]) need(say({ seen: [shop({ street: "s3", phase })] }) === null, "隣の通りの店の匂いが届く所で、しずかと言う");
    need(say({ seen: [shop({ street: "s3", stand: [me.x + 1500, me.y] })] }) === HUSH4, "遠い通りの店のせいで、黙る");
    const next = (x, y, lit = true) => [{ street: "s1", openAt: 1, lit, scent: "meat", stand: [me.x + x, me.y + y] }];
    need(say({ next: next(200, 0) }) === SMELL4.meat.soon, "近くで開く店のことを言わない");
    for (const [x, y, w] of [[-1300, 80, "西"], [1300, 80, "東"], [40, -1300, "北"], [40, 1300, "南"]]) {
      const t = say({ next: next(x, y) });
      need(t?.startsWith(`${w}のほう`) && !t.includes("もうすぐ"), `遠い店（${x}, ${y}）を「${t}」と言う`);
    }
    need(say({ seen: [shop({ lamps: 1 })] }) === LATE4 && say({ seen: [shop({ lamps: 1, stand: [me.x + 1500, me.y] })] }) === null, "見えない店の灯りの話をする");
    need(say({ first: true }) === null, "はじめの1軒の前で、しずかと言う");
    /* 境目: 2つの通りの店が、同じくらい近い所の全部で、通りに入ったことにしない。1軒1軒の前では、その通りに居る */
    for (const s of sites) need(streetAt4({ x: s.stand[0], y: s.stand[1] }, null) === s.street, `${s.id} の前に居るのに、その通りに居ない`);
    let edge = 0;
    for (let x = 1400; x < 4200; x += 40)
      for (let y = 1400; y < 3200; y += 40) {
        const by = {};
        for (const s of sites) by[s.street] = Math.min(by[s.street] ?? Infinity, Math.hypot(x - s.stand[0], y - s.stand[1]));
        const [p, q] = Object.values(by).sort((m, n) => m - n);
        if (p >= AIR4.street || p < 200 || q - p > 120) continue;
        edge += 1;
        need(streetAt4({ x, y }, null) === null, `境目（${x}, ${y}）で、どちらかの通りに入ったことにする`);
      }
    need(edge > 0, "通りの境目が1か所も無い（見ていない）");
  },
  later(L) {
    const { gossip4 } = L(join(V4, "world/gourmet/hear.ts"));
    const { SMELL4 } = L(join(V4, "world/gourmet/table.ts"));
    const me = { x: 1000, y: 1000 };
    const say = (lit, x, scent, last) => gossip4({ me, id: "s1", seen: [], next: [{ street: "s1", openAt: 1, lit, scent, stand: [me.x + x, me.y] }], first: false, last })?.text ?? null;
    for (const scent of Object.keys(SMELL4))
      for (const x of [120, 1300]) {
        const [yet, lit] = [say(false, x, scent), say(true, x, scent)];
        need(yet?.startsWith("あとで") && !/もうすぐ|音|鳴/.test(yet), `火を入れる前の店を「${yet}」と言う`);
        need(lit && !lit.includes("あとで"), `火を入れた店を「${lit}」と言う`);
        need(x < 200 ? lit.includes("もうすぐ") : !lit.includes("もうすぐ"), `火を入れた店（${x} 先）を「${lit}」と言う`);
        need(say(false, x, scent, yet) !== yet && say(true, x, scent, lit) !== lit, "さっきと同じ字を、続けて言う");
      }
    const quiet = (last) => gossip4({ me, id: "s1", seen: [], next: [], first: false, last })?.text;
    need(quiet() && quiet(quiet()) && quiet(quiet()) !== quiet(), "静かな通りで、続けて同じ字を言うか、黙る");
  },
  folk(L) {
    const { ISLAND4, SHOPS4 } = L(join(V4, "district.ts"));
    const { onCarriage, makeGeo } = L(join(SITE, "components/game/layout.ts"));
    const geo = makeGeo(ISLAND4);
    const at = ISLAND4.residentsWander.findIndex((w) => w.area.startsWith("eats-"));
    const mine = ISLAND4.residentsWander.filter((w) => w.area.startsWith("eats-"));
    need(at === 1 && mine.length === 3 && ISLAND4.residentsWander[0].max === 2, "人数を5人に減らす端末で、料理通りに住人が居ない");
    const seen = new Set();
    for (const w of mine) {
      const pts = [];
      for (let x = -1; x <= 1; x += 0.125) for (let y = -1; y <= 1; y += 0.125) if (x * x + y * y <= 1) pts.push([w.x + x * w.rx, w.y + y * w.ry]);
      const ok = pts.filter(([x, y]) => geo.walkable(x, y) && !onCarriage(ISLAND4, x, y));
      need(ok.length > pts.length * 0.8, `${w.area} の住人の歩く所が、車道か建物に掛かる（歩ける ${ok.length}/${pts.length}）`);
      /* 扉の前に立つ主人公から、縦に持ったスマホ（390×844。横 166・縦 359 単位）の、ひとことを言える所（横 49・縦 145）に、歩く所の3割より多くが入る */
      const shops = SHOPS4.filter((s) => ok.filter(([x, y]) => Math.abs(x - s.stand[0]) < 49 && Math.abs(y - s.stand[1]) < 145).length > ok.length * 0.3);
      need(shops.length >= 2, `${w.area} の住人が、${shops.length}軒の店の前からしか見えない`);
      for (const s of shops) seen.add(s.street);
    }
    need(seen.size === 3, "住人の見えない通りが在る");
  },
  sign(L) {
    const { SHOPS4 } = L(join(V4, "district.ts"));
    const { look4, signAt4 } = L(join(V4, "world/gourmet/table.ts"));
    const { boardFit4 } = L(join(V4, "world/gourmet/fit.ts"));
    const { sNear } = L(join(SITE, "components/game/layout.ts"));
    let n = 0;
    for (const [w, h] of [[390, 664], [390, 844], [844, 390]])
      for (const s of SHOPS4)
        s.dishes.forEach((d, i) => {
          const l = look4(s.at, false);
          const p = signAt4(s.at, l, i);
          const f = boardFit4({ w, h, s: sNear(w, h) }, { x: p.x, y: p.y, door: l.door.x });
          const k = f.zoom * sNear(w, h);
          const out = [[p.x, p.y, 15], [l.door.x, -20, 12]].some(([x, y, r]) => Math.abs(x - f.x) + r > w / 2 / k || Math.abs(y - f.y) + r > h / 2 / k);
          need(!out && f.zoom > 0.6, `${w}×${h} の ${d}: 看板か扉が画の外（倍率 ${f.zoom.toFixed(2)}）`);
          n += 1;
        });
    need(n === 39, `見た料理が ${n / 3} 品`);
  },
  again(L) {
    const src = L0["Peek.tsx"] ?? readFileSync(T("world/gourmet/Peek.tsx"), "utf8");
    need(src.includes('if (step === "pass") return setStep(got.current?.first ? "learn" : "word");'), "2度目からは、入るのに何が要るかを言わずに終わる");
    const at = { shelf: "shelf", mid: "bought", none: "later" };
    const m = src.match(/export const recipeAt4 = [\s\S]*?;\n/)?.[0];
    need(m, "レシピの在りかを決める式が読めない");
    const f = new Function(`${ts.transpileModule(m.replace("export ", ""), { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText}; return recipeAt4;`)();
    const v = { shelf: { gourmet: [{ id: "shelf" }], gourmetBought: [{ id: "mid" }] } };
    for (const [id, want] of Object.entries(at)) need(f(v, id) === want, `${id} の在りかが ${f(v, id)}`);
    need(f({}, "none") === "later" && /at === "later" \? "レシピ屋にレシピが並んだら/.test(src) && /\{sold \? \(/.test(src), "棚に在る料理・まだの料理の、言い分けが無い");
  },
  walk() {
    const src = L0["Layer.tsx"] ?? readFileSync(T("world/gourmet/Layer.tsx"), "utf8");
    const cut = (from, to) => src.slice(src.indexOf(from), src.indexOf(to, src.indexOf(from)));
    const go = cut("const walkTo = async", "\n  };");
    need(go.includes("going.current = o.key;") && go.includes("stage.goTo("), "歩いているあいだ、戸を押さえる印が立たない");
    const follow = cut("const follow = usePress4", "\n  });");
    need(follow.includes("walkTo(o)") && !follow.includes("start("), "匂いを押したとき、戸を押さえずに歩くか、着いて勝手に入る");
    need(cut("const visit = async", "\n  };").includes("if (await walkTo(o)) start(o.spot);"), "店の絵を押しても、着いて席に着かない");
    need(src.split("stage.goTo(").length === 2, "戸を押さえずに店へ歩く道が、ほかに在る");
    need(/window\.addEventListener\("online", back\);[\s\S]{0,120}\}, \[view\]\);/.test(src), "つながっても、電波の話が店の前に残る");
    need(src.includes("const cover = gone && !!look4(s.at, false).shut && stage.inView(") && src.includes("const o = cover ? undefined :"), "「見わたす」の遠い店が、営業中の姿のまま見える");
  },
  hint(L) {
    const { SMELL4, HUSH4, HUSH4B, LATE4 } = L(join(V4, "world/gourmet/table.ts"));
    const names = Object.values(stock).flatMap((d) => [d.name, d.id]);
    const all = [...Object.values(SMELL4).flatMap((x) => [x.door, x.soon, `西のほうから、${x.far}`, `あとで、${x.later}がしてきそう`, `このあたり、あとで${x.later}がしそうだね`, `あとで、西のほうから${x.later}がしてきそう`]), HUSH4, HUSH4B, LATE4];
    const bad = all.filter((w) => names.some((n) => w.includes(n)) || /[0-9０-９]|分|秒/.test(w) || w.length > 28);
    need(!bad.length, `言いすぎの匂わせ: ${bad.join("・")}`);
  },
  reach(L) {
    const { SHOPS4, CARTS4 } = L(join(V4, "district.ts"));
    const { footOf4 } = L(join(V4, "world/gourmet/table.ts"));
    const { shopReach4 } = L(join(V4, "world/gourmet/reach.ts"));
    const bad = [];
    for (const s of [...SHOPS4, ...CARTS4]) {
      const f = footOf4(s.at, s.foot);
      /* 歩いて着ける、いちばん近い所: 正面・左右の壁ぎわ・裏の壁ぎわ */
      const at = { 正面: s.stand, 左: [f.at[0] - f.w / 2 - 20, f.at[1]], 右: [f.at[0] + f.w / 2 + 20, f.at[1]], 裏: [f.at[0], f.at[1] - f.d - 18] };
      for (const [k, [x, y]] of Object.entries(at)) if (!(shopReach4(f, s.stand, { x, y }) < 1)) bad.push(`${s.id}の${k}`);
      if (shopReach4(f, s.stand, { x: s.stand[0] + 260, y: s.stand[1] }) < 1) bad.push(`${s.id}から遠いのに出る`);
    }
    need(!bad.length, `「入る」が出ない: ${bad.join("・")}`);
    const { isleOrder } = L(join(V4, "story/aim.ts"));
    need(typeof isleOrder === "function", "決めるボタンの順が無い");
  },
  row(L) {
    const { EAT_SHOPS_SMALL } = L(join(V4, "island4.ts"));
    const by = {};
    for (const r of EAT_SHOPS_SMALL) (by[r.street] ??= []).push(r);
    for (const [k, v] of Object.entries(by)) {
      need(v.length >= 2, `${k} に店が1軒だけ離れている`);
      const xs = v.map((r) => r.x).sort((a, b) => a - b);
      need(xs.slice(1).every((x, i) => x - xs[i] <= 190), `${k} の店が離れすぎる（${xs.join("・")}）`);
    }
    const park = by["eats-park"].map((r) => r.x);
    need(park.filter((x) => x < 2120).length === 2 && park.filter((x) => x > 2120).length === 2, `公園の通りが、小道の両わきに2軒ずつでない（${park.join("・")}）`);
  },
  gone() {
    need(!existsSync(join(V4, "screens/place/Eatery4.tsx")) && !existsSync(join(V4, "screens/place/eatery4.css")), "前の板が残っている");
    const isle = L0["Isle4.tsx"] ?? readFileSync(join(V4, "Isle4.tsx"), "utf8");
    need(!/Eatery4|eatAct4|eatStreet/.test(isle), "島の画面が、前の板を呼ぶ");
  },
};
const L0 = {};
const T = (f) => join(V4, f);
/** [名前, 赤くなるはずの足, ファイル, 元の字, 置き換える字] */
const BREAKS = {
  id: ["ids", T("district.ts"), 'shop4("doner", "eat-doner", "eat:doner", ["doner"])', 'shop4("doner", "eat-doner", "eat:doner", ["donner"])'],
  word: ["words", T("world/gourmet/table.ts"), "念願のムサカ", "世界一のムサカ"],
  far: ["stands", T("district.ts"), "stand: [c.at[0], c.at[1] + EAT_STAND]", "stand: [c.at[0], c.at[1] - EAT_STAND]"],
  road: ["car", T("island4.ts"), "at: [3420, 2320]", "at: [3420, 2420]"],
  same: ["arts", T("dishArt4.ts"), "DISH_ART4[id ?? \"?\"]", "DISH_ART4[id && id === \"doner\" ? \"byrek\" : id ?? \"?\"]"],
  poop: ["arts", T("dishArt4.ts"), "  sarmale: [\n    { d: oval(0, 1.6, 12, 8.6), f: \"#fffaf0\", o: 1 },", "  sarmale: [PLATE, { d: bar(-10, 0.4, 10, 6, 3), f: \"#8fae52\", o: 1 }, { d: bar(0, 0.4, 10, 6, 3), f: \"#8fae52\", o: 1 }, { d: bar(-5, -5, 10, 6, 3), f: \"#a3c063\", o: 1 }, { d: \"M-1 -7.4Q3 -8 5 -5.4Q1 -4 -2 -5Z\", f: \"#ffffff\", o: 1 }],\n  spare: ["],
  swirl: ["arts", T("dishArt4.ts"), "    { d: oval(-2.6, 0.6, 9.2, 8.6), f: \"#e39a4a\", o: 1 },", "    { d: oval(0, 2.4, 11, 7.8), f: \"#e39a4a\", o: 1 }, { d: oval(0, -4.6, 4), f: \"#efae5f\", o: 1 }, { d: \"M-3.2 -6Q0 -9.6 3.2 -6Z\", f: \"#fffdf6\" },"],
  blot: ["arts", T("dishArt4.ts"), "slit: x.c ?? 0", "slit: 0"],
  hush: ["near", T("world/gourmet/hear.ts"), "o.first || live.some((x) => far(me, x.stand) < AIR4.sound)", "o.first"],
  await: ["near", T("world/gourmet/hear.ts"), 'text: `${way}のほうから、${s.far}`', "text: s.far"],
  hasty: ["later", T("world/gourmet/hear.ts"), "if (soon.lit) return", "if (true) return"],
  twice: ["later", T("world/gourmet/hear.ts"), "linesOf(o).find((x) => x.text !== o.last)", "linesOf(o)[0]"],
  alone: ["folk", T("island4.ts"), '{ area: "eats-old", x: 2050, y: 1585,', '{ area: "eats-old", x: 2450, y: 1585,'],
  crop: ["sign", T("world/gourmet/fit.ts"), "x: (x0 + x1) / 2, y: top / 2, zoom: Math.min(1.5, (o.w * 0.9) / (x1 - x0) / o.s,", "x: b.door < 0 ? -20 : 20, y: -36, zoom: Math.min(1.5,"],
  mute: ["again", null, "Peek.tsx", 'return setStep(got.current?.first ? "learn" : "word");', 'return got.current?.first ? setStep("learn") : end();'],
  slip: ["walk", null, "Layer.tsx", "void walkTo(o);", "void stage.goTo({ x: o.stand[0], y: o.stand[1] });"],
  linger: ["walk", null, "Layer.tsx", 'window.addEventListener("online", back);', ""],
  lure: ["walk", null, "Layer.tsx", "const o = cover ? undefined :", "const o ="],
  border: ["near", T("world/gourmet/hear.ts"), "(b?.[1] ?? Infinity) - a[1] > AIR4.edge", "true"],
  short: ["time", T("world/gourmet/table.ts"), "scent: 45", "scent: 20"],
  dark: ["phase", T("world/gourmet/store.ts"), "Math.ceil((3 *", "Math.ceil((2 *"],
  slam: ["hold", T("world/gourmet/store.ts"), "held && now <", "false && now <"],
  early: ["first", T("world/gourmet/store.ts"), "if (at === undefined) continue;", ""],
  name: ["hint", T("world/gourmet/table.ts"), "お肉の焼ける匂いがする", "ムサカの焼ける匂いがする"],
  all: ["quiet", T("world/gourmet/index.tsx"), "focus: open || shut,", "focus: true,"],
  narrow: ["reach", T("world/gourmet/reach.ts"), "SHOP_REACH4 = 78", "SHOP_REACH4 = 14"],
  lone: ["row", T("island4.ts"), 'x: 1935, door: -28, y: 2632', 'x: 1765, door: -28, y: 2632'],
  board: ["gone", null, "", ""],
};

const run = (tag) => {
  const b = BREAKS[tag];
  const red = [];
  for (const k of Object.keys(L0)) delete L0[k];
  if (tag === "board") L0["Isle4.tsx"] = 'import Eatery4 from "./screens/place/Eatery4";';
  else if (b && !b[1]) {
    const src = readFileSync(T(`world/gourmet/${b[2]}`), "utf8");
    if (!src.includes(b[3])) stop(`対照 ${tag} が外す字が ${b[2]} に無い`);
    L0[b[2]] = src.replace(b[3], b[4]);
  }
  for (const [leg, f] of Object.entries(LEGS)) {
    try {
      f(loader(b?.[1] ? b.slice(1) : null));
      if (!tag) console.log(`ok     ${leg}`);
    } catch (e) {
      red.push(leg);
      if (!tag) console.log(`落ちた ${leg}: ${e.message}`);
    }
  }
  return red;
};
const only = process.env.BREAK;
if (only) {
  if (!BREAKS[only]) stop(`対照 ${only} が無い（${Object.keys(BREAKS).join("・")}）`);
  const red = run(only);
  console.log(`BREAK=${only} → 赤 ${red.join("・") || "なし"}`);
  process.exit(red.length ? 1 : 0);
}
let bad = run("").length;
for (const [tag, [leg]] of Object.entries(BREAKS)) {
  const red = run(tag);
  const ok = red.join("・") === leg;
  if (!ok) bad += 1;
  console.log(`${ok ? "ok    " : "落ちた"} 対照 ${tag} → 赤 ${red.join("・") || "なし"}`);
}
process.exit(bad ? 1 : 0);
