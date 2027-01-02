/**
 * **物語の全手順の目的地が、島に描かれ、ほかの絵に隠れず、歩いて着けるか**の確かめ（Ver.4 の画面の仕様
 * `docs/island-game-v4-screens.md` VU-43）。
 *
 *     node site/selftest/story_reach_selftest.mjs
 *     BREAK=v3-stoves node site/selftest/story_reach_selftest.mjs   # 守りを1つ外した形で回す → 1
 *
 * 前は、V3 のかまどの輪が Ver.4 の島に描かれたままで、次に開くかまどがシェフおじの真ん前（21 手前）に布をかぶって描かれ、
 * シェフおじの絵の 99% を隠した。足元もかまどの通れない円の中で、第3話の「シェフおじと話す」で誰も進めなかった。
 * 足あとは 67.2 で消え、話せるのは 64 未満だったので、自動で歩くと相手の手前で止まった（調査 2026-12-14）。
 * どの確かめも表と座標しか見ておらず、**描いた絵を見ていなかった。**
 *
 * **島の定義は読むだけ**（`v4/district.ts` の `ISLAND4`・`placeOf`、`keepers.ts` の立ち位置、`aim.ts` の目的地の決め方）。
 * 特定の座標を書き込まないので、街並みを作り直しても、そのまま新しい島を確かめる。
 *
 * ## 何を見ているか（足は6本）
 *
 *  1. drawn   目的地が島に描かれる。話す相手は島の主の表（`keepersOn(ISLAND4)`）に居て、絵が在り、立つ点が目的地の点と
 *             同じ。島の主の表に居ない話し相手（`AS_PROP`。子猫）は、島の定義の飾りの絵が印の点の近くに描かれている。
 *             場所・食材は、点が島の陸の上で、建物の足元の外。**絵を待っている相手**（`WAITING`。いまは居ない）は理由を出す
 *  2. hidden  話す相手の絵が、手前に描かれる絵（建物・建物の小物・広場の目印・飾り・ほかの主・**島が描くなら V3 の
 *             かまどの輪**）に半分以上隠れない。絵の大きさと足元の y は、描き手と同じ表（`art.ts` の `ART`・`townArt`・
 *             `stoveArt` と `art.json` の画素）から出す。前後は足元の y（描き手の zIndex と同じ）
 *  3. reach   目的地へ歩いて着ける: 降り立つ点から、歩ける升（陸・川の外・建物と飾りの通れない円の外）だけを通って、
 *             目的地から `ARRIVE_STOP`（足あとが消えて自動の歩きが止まる近さ）の内の升に着く
 *  4. one     止まる近さと話す近さが1つの定数: 描き手の足あとが `ARRIVE_STOP` で消え、`ARRIVE_STOP` は `ARRIVE` から引き、
 *             島の画面の話す・着くの近さが `ARRIVE`、物語の層が印を「着いた」を見る点（`a.at`）へ引く
 *  5. stoves  Ver.4 の島は V3 のかまどの輪を描かない（`stoves: null`）、描き手は null のとき輪の絵と通れない円を外す
 *  6. cook    中庭の6台のどれで料理しても、主人公の体と鍋に、動かない人（宿の人・シェフおじ）の絵が重ならない。前は宿の人が
 *             2台目の立つ点の 19 横に立ち、鍋を振る手も焦げた皿を見つめる姿も、始めから終わりまで隠していた（審査 2026-12-24）
 *
 * ## 対照（わざと壊すと、その足だけが落ちる）
 *
 * `CONTROLS` が、守りを1つずつ外した形で回し、狙った足が落ちることを見る。**どの足にも対照がある。**
 * 「V3 のかまどの輪を島が描く」形（`v3-stoves`）では、輪を描かない守り（stoves）が落ちる（中庭を広場の北の辺へ移す前は、
 * シェフおじの絵も4台目のかまどにみな隠れた。いまの隠れの対照は `wall-nextlevel`）。
 */

import { readFileSync } from "node:fs";
import { register } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const GAME = join(SITE, "components", "game");

/* `@/…` と拡張子の無い import を site/ の .ts に向ける（`tools/sprites/gamedef.mjs` と同じ。Next の tsconfig の paths） */
register(
  "data:text/javascript," +
    encodeURIComponent(`
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
const json = (r, ctx) => (r.url.endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r);
export async function resolve(spec, ctx, next) {
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  try { return json(await next(spec, ctx), ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { return json(await next(spec + ext, ctx), ctx); } catch {} }
    throw e;
  }
}`),
);

const imp = (rel) => import(pathToFileURL(join(GAME, rel)).href);
const LAY = await imp("layout.ts");
const ARTS = await imp("art.ts");
const DIS = await imp("v4/district.ts");
const KEEP = await imp("keepers.ts");
const AIM = await imp("v4/story/aim.ts");
const SPOTS = await imp("v4/world/cook/spots.ts");
const { STOVES } = await import(pathToFileURL(join(SITE, "content", "game.ts")).href);
const MANIFEST = JSON.parse(readFileSync(join(SITE, "public", "game", "art.json"), "utf8"));
const SPRITES = JSON.parse(readFileSync(join(SITE, "content", "spritesPast.json"), "utf8"));

const TEXT = {
  "scene.ts": readFileSync(join(GAME, "scene.ts"), "utf8"),
  "Isle4.tsx": readFileSync(join(GAME, "v4", "Isle4.tsx"), "utf8"),
  "Layer4.tsx": readFileSync(join(GAME, "v4", "story", "Layer4.tsx"), "utf8"),
};

/** 絵を待っている相手（話す人 → 理由）。ここに在る相手だけ、島に描かれていなくてよい */
const WAITING = {};
/** 島の主の表（`keepers.ts`）に居ず、島の定義の飾りとして描く話し相手（話す人 → 飾りの絵の鍵）。印の点から `PROP_NEAR` の内に描く */
const AS_PROP = { kitten: "npc-kittens" };
const PROP_NEAR = 60;
/** 隠れていると見なす割合（相手の絵の芯のうち、手前の絵に覆われる割合） */
const HIDDEN = 0.5;
/** 料理する主人公・鍋に、動かない人の絵が重なってよい割合（足元の角がすこし触れるまで） */
const COOK_OVER = 0.06;
/** 道さがしの升（描き手の `CELL` と同じ物差しで、確かめは細かめに） */
const STEP = 12;

/* ---------------------------------------------------------------- 描いた絵の箱 */

/** 絵の道 → 画素の幅と背（目録とスプライトの表） */
const PX = new Map();
for (const e of Object.values(MANIFEST)) if (e?.src && e.w && e.h && !PX.has(e.src)) PX.set(e.src, [e.w, e.h]);
for (const [name, m] of Object.entries(SPRITES)) if (m?.w && m?.h) PX.set(`/sprites/past/${name}.webp`, [m.w, m.h]);

/**
 * 描いた絵の箱（ワールド単位）。描き手の `fit`（足元の割合 `foot` と縮尺 `k`）と同じ式。
 * @return {{l:number,t:number,r:number,b:number,y:number}|null}
 */
function boxOf(art, x, y, label) {
  if (!art?.src) return null;
  const px = PX.get(art.src);
  if (!px) return null;
  const w = px[0] * art.k;
  const h = px[1] * art.k;
  const l = x - art.foot[0] * w;
  const t = y - art.foot[1] * h;
  const sortY = art.sortUp ? y - art.sortUp * h : y;
  return { l, t, r: l + w, b: t + h, y: sortY, label };
}

/** 島が描くもの（建物・小物・広場の目印・飾り・主・V3 のかまど）の箱と、通れない円 */
function drawnOf(def, geo, opt) {
  const boxes = [];
  const obs = [...def.blocks];
  const houses = [
    ...Object.entries(def.town).map(([id, h]) => [`town:${id}`, h]),
    ["recipe", def.recipe],
    ...(def.wardrobe ? [["wardrobe", def.wardrobe]] : []),
    ...(def.petShop ? [["petshop", def.petShop]] : []),
    ...(def.store ? [["store", def.store]] : []),
    ...LAY.newFacilities(def).filter(([, h]) => ARTS.hasGameArt(h.art)),
  ];
  for (const [id, h] of houses) {
    const b = boxOf(ARTS.townArt(h), h.x, h.y, `house:${id}`);
    if (b) boxes.push(b);
    obs.push(...LAY.footRounds(h.x, h.y, h.footprint.w, h.footprint.d));
    if (h.prop && h.prop.sprite !== "@antenna") {
      const pb = boxOf(ARTS.spriteArt(h.prop.sprite, h.prop.h), h.x + h.prop.dx, h.y + h.prop.dy, `prop:${id}`);
      if (pb) boxes.push(pb);
      obs.push({ x: h.x + h.prop.dx, y: h.y + h.prop.dy - 2, r: 12 });
    }
  }
  const cp = def.centerpiece;
  if (cp) {
    const b = boxOf(ARTS.ART[cp.art], cp.x, cp.y, `centerpiece:${cp.art}`);
    if (b) boxes.push(b);
    if (cp.r) obs.push({ x: cp.x, y: cp.y, r: cp.r });
  }
  for (const d of def.decor) {
    if (cp && d.art === cp.art && Math.hypot(d.x - cp.x, d.y - cp.y) < 4) continue;
    if (!d.spot && ARTS.unplaced(d.art)) continue;
    const b = boxOf(ARTS.ART[d.art], d.x, d.y, `decor:${d.art}`);
    if (b) boxes.push(b);
    if (d.r) obs.push({ x: d.x, y: d.y, r: d.r });
    for (const px of def.posts[d.art] ?? []) obs.push({ x: d.x + (d.flip ? -px : px), y: d.y - 4, r: 9 });
  }
  for (const { keeper, at } of opt.keepers) {
    const b = boxOf(ARTS.ART[keeper.id], at[0], at[1], `keeper:${keeper.id}`);
    if (b) boxes.push(b);
  }
  if (opt.v3Stoves) {
    for (const st of STOVES) {
      const at = geo.stoveAt[st.id];
      if (!at) continue;
      const b = boxOf(ARTS.stoveArt(st.id, false), at.x, at.y, `v3-stove:${st.id}`);
      if (b) boxes.push(b);
      obs.push({ x: at.x, y: at.y - 4, r: 30 });
    }
  }
  obs.push(...opt.extraObs);
  if (opt.extraBox) boxes.push(opt.extraBox);
  return { boxes, obs };
}

/**
 * 相手の絵の芯（左右の 60%・頭から 85%）のうち、手前の絵の芯（左右の 70%・上から 90%）に覆われる割合。
 * 絵の縁の透けた所を数えないよう、どちらも芯で見る（箱で見ると多めに出る側に倒れる）
 */
function coverOf(target, boxes) {
  const w = target.r - target.l;
  const h = target.b - target.t;
  const core = { l: target.l + w * 0.2, r: target.r - w * 0.2, t: target.t, b: target.t + h * 0.85 };
  const front = boxes
    .filter((b) => b !== target && b.y > target.y + 0.5 && b.label !== target.label)
    .map((b) => {
      const bw = b.r - b.l;
      const bh = b.b - b.t;
      return { l: b.l + bw * 0.15, r: b.r - bw * 0.15, t: b.t + bh * 0.1, b: b.b, label: b.label };
    })
    .filter((b) => b.r > core.l && b.l < core.r && b.b > core.t && b.t < core.b);
  const N = 24;
  let hit = 0;
  const by = new Map();
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const x = core.l + ((i + 0.5) / N) * (core.r - core.l);
      const y = core.t + ((j + 0.5) / N) * (core.b - core.t);
      const f = front.find((b) => x > b.l && x < b.r && y > b.t && y < b.b);
      if (f) {
        hit++;
        by.set(f.label, (by.get(f.label) ?? 0) + 1);
      }
    }
  }
  const top = [...by].sort((a, b) => b[1] - a[1])[0];
  return { frac: hit / (N * N), by: top ? top[0] : null };
}

/* ---------------------------------------------------------------- 歩ける升 */

function gridOf(def, geo, obs) {
  const W = Math.ceil(def.world.w / STEP);
  const H = Math.ceil(def.world.h / STEP);
  const free = new Uint8Array(W * H);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const x = (i + 0.5) * STEP;
      const y = (j + 0.5) * STEP;
      free[j * W + i] = geo.walkable(x, y) && obs.every((o) => Math.hypot(x - o.x, (y - o.y) * 2) >= o.r + 8) ? 1 : 0;
    }
  }
  /* 降り立つ点のいちばん近い歩ける升から広げる */
  const seen = new Uint8Array(W * H);
  const s0 = [Math.floor(def.spawn.x / STEP), Math.floor(def.spawn.y / STEP)];
  let start = -1;
  for (let r = 0; r < 20 && start < 0; r++) {
    for (let dj = -r; dj <= r && start < 0; dj++) {
      for (let di = -r; di <= r; di++) {
        const i = s0[0] + di;
        const j = s0[1] + dj;
        if (i >= 0 && j >= 0 && i < W && j < H && free[j * W + i]) {
          start = j * W + i;
          break;
        }
      }
    }
  }
  if (start >= 0) {
    const q = [start];
    seen[start] = 1;
    while (q.length) {
      const c = q.pop();
      const i = c % W;
      const j = (c - i) / W;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const a = i + di;
        const b = j + dj;
        if (a < 0 || b < 0 || a >= W || b >= H) continue;
        const n = b * W + a;
        if (!free[n] || seen[n]) continue;
        seen[n] = 1;
        q.push(n);
      }
    }
  }
  return { W, H, seen };
}

/** 目的地から `stop` の内（縦 1.4 倍の物差し）に、降り立つ点から着ける升が在るか */
function reachable(grid, at, stop) {
  const { W, H, seen } = grid;
  const r = Math.ceil(stop / STEP) + 1;
  const ci = Math.floor(at[0] / STEP);
  const cj = Math.floor(at[1] / STEP);
  for (let j = cj - r; j <= cj + r; j++) {
    for (let i = ci - r; i <= ci + r; i++) {
      if (i < 0 || j < 0 || i >= W || j >= H || !seen[j * W + i]) continue;
      const x = (i + 0.5) * STEP;
      const y = (j + 0.5) * STEP;
      if (Math.hypot(x - at[0], (y - at[1]) * 1.4) < stop) return true;
    }
  }
  return false;
}

/* ---------------------------------------------------------------- 目的地の一覧 */

/** 物語の全手順の目的地（[章, 手順, 目的地, 話す人（話す手順だけ）, 何]） */
function targetsOf() {
  const def = DIS.ISLAND4;
  const points = Object.entries(DIS.GATHER4).flatMap(([kind, list]) => list.map((_, spot) => ({ kind, spot })));
  const districts = [...new Set(DIS.RESTS4.map((r) => r.district))];
  const out = [];
  for (const [chapter, steps] of Object.entries(AIM.CHAPTER_STEPS)) {
    for (const step of steps) {
      const variants = step === "go:rest" ? districts.map((d) => ({ district: d, done: [] })) :
        step.startsWith("k77:media2") || step.startsWith("k77:sellMedia") ? [{ district: null, done: ["c5g"] }, { district: null, done: ["c5p"] }] :
          [{ district: null, done: [] }];
      for (const v of variants) {
        const st = { chapter, step, until: null };
        const a = AIM.aimOf(st, { district: v.district, points }, v.done);
        const who = step.startsWith("talk:") ? step.slice(5).split(".")[0] : null;
        if (!a) {
          /* 話す手順は、目的地がいつも要る（ほかの手順は、行き先の無い手順がある: 思い出の場面・3択・画面を開く…） */
          if (who) out.push({ chapter, step, at: null, who, what: "talk" });
          continue;
        }
        out.push({ chapter, step, at: a.at, who, what: who ? "talk" : step.startsWith("go:") ? "place" : "spot", district: v.district });
      }
    }
  }
  return { def, out };
}

/* ---------------------------------------------------------------- 確かめ */

const LEGS = ["drawn", "hidden", "reach", "one", "stoves", "cook"];
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'])\/\/.*$/gm, "$1");

function check(opt) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  let n = 0;
  const ok = (leg, cond, what) => {
    n++;
    if (!cond) bad[leg].push(what);
  };
  const text = opt.text;
  const isle = strip(text["Isle4.tsx"]);
  const scene = strip(text["scene.ts"]);
  const layer = strip(text["Layer4.tsx"]);

  /* 5. stoves（島が V3 の輪を描くかは、島の画面の字から読む。描くなら、下の hidden・reach もその絵で数える） */
  const v3Stoves = !/stoves:\s*null\s*,/.test(isle);
  ok("stoves", !v3Stoves, "Ver.4 の島の画面が、V3 のかまどの輪を描き手に渡している（stoves: null でない）");
  ok("stoves", /if \(v\.stoves === null\) dropStoves\(\);/.test(scene) && /for \(const ob of stoveObs\)[\s\S]{0,120}obstacles\.splice/.test(scene),
    "描き手が stoves: null のとき、V3 の輪の絵と通れない円を外していない");

  /* 4. one */
  const ARRIVE = Number(/export const ARRIVE = (\d+);/.exec(scene)?.[1]);
  const cut = Number(/export const ARRIVE_STOP = ARRIVE - (\d+);/.exec(scene)?.[1]);
  const STOP = ARRIVE - cut;
  ok("one", Number.isFinite(ARRIVE) && Number.isFinite(cut) && cut > 0 && cut < ARRIVE, "描き手に ARRIVE と、ARRIVE から引く ARRIVE_STOP が無い");
  /* 島の画面は足元を縦横 8 の遊びで受け取る（測る物差しで hypot(8, 8×1.4)）。止まった所で必ず ARRIVE の内に入ること */
  ok("one", cut >= Math.hypot(8, 8 * 1.4), `止まる近さ ${STOP} が、足元の遊びを越えて ARRIVE ${ARRIVE} の内に入らない`);
  const route = scene.slice(scene.indexOf("function drawRoute("), scene.indexOf("function drawRoute(") + 1800);
  ok("one", /< ARRIVE_STOP\) \{\s*const was = [^;]+;\s*const to = goal;\s*setRoute\(null\);/.test(route) && !/REACH \* 0\.6/.test(scene), "足あとが ARRIVE_STOP で消えない（別の数で消えている）");
  ok("one", /const REACH = ARRIVE;/.test(isle) && /import \{[^}]*\bARRIVE\b[^}]*\} from "\.\.\/scene"/.test(isle), "島の画面の話す・着くの近さが、描き手の ARRIVE から引かれていない");
  /*
   * NPC へ歩くと、相手の横（KEEPER_SIDE だけ左右）に止まる。真南に止まると主人公の絵が相手を隠す（Q2 2026-12-16）。
   * 横に止まっても、足元の遊び（縦横 8）を足して ARRIVE の内（話すボタンが出る近さ）に入り、相手の絵に重ならない幅
   */
  const SIDE = Number(/export const KEEPER_SIDE = (\d+);/.exec(scene)?.[1]);
  ok("one", Number.isFinite(SIDE) && SIDE >= 36 && Math.hypot(SIDE, 2 * 1.4) + Math.hypot(8, 8 * 1.4) < ARRIVE, `NPC の横に止まる幅 ${SIDE} が、足元の遊びを足して ARRIVE ${ARRIVE} の内に入らないか、相手に重なる`);
  ok("one", /goTo\(b \? b\.x : s\.x, b \? b\.y : s\.y\)/.test(scene) && /side: besideKeeper\(/.test(scene) && /const end = route\.side \?\? route;/.test(scene),
    "行き方・足あとが、NPC の横（besideKeeper）へ引かれていない（真南に止まって相手を隠す）");
  ok("one", /hostRef\.current\.route\(a\.at, walk\)/.test(layer) && !/hostRef\.current\.route\(a\.route/.test(layer), "物語の層が、印を「着いた」を見る点へ引いていない");

  /* ほかの遊ぶ人（見本の歩く人も）は、住人と同じく NPC の立ち位置から FOLK_GAP_KEEPER 空けて描く（話す相手の前を横切って隠した） */
  ok("hidden", /\.\.\.offKeeper\(w0\.x \+ n\.x, w0\.y \+ n\.y\)/.test(scene) && /if \(d >= FOLK_GAP_KEEPER\) continue;/.test(scene),
    "ほかの遊ぶ人の描く位置が、NPC の立ち位置から空けられていない");

  /* 目的地 */
  const { def: def0, out } = targetsOf();
  const def = opt.dropDecor ? { ...def0, decor: def0.decor.filter((p) => p.art !== opt.dropDecor) } : def0;
  const geo = LAY.makeGeo(def);
  const keepers = KEEP.keepersOn(def).filter((k) => !opt.dropKeeper || k.keeper.id !== opt.dropKeeper);
  const { boxes, obs } = drawnOf(def, geo, { keepers, v3Stoves, extraObs: opt.extraObs ?? [], extraBox: opt.extraBox ?? null });
  const grid = gridOf(def, geo, obs);
  const feet = [...Object.values(def.town), def.recipe, def.wardrobe, def.petShop, def.store, ...LAY.newFacilities(def).map(([, h]) => h)]
    .filter(Boolean)
    .map((h) => LAY.footOf(h));
  const inFoot = (p) => feet.some(([l, t, r, b]) => p[0] > l + 2 && p[0] < r - 2 && p[1] > t + 2 && p[1] < b - 2);
  const seen = new Set();
  for (const tg of out) {
    const name = `${tg.chapter}/${tg.step}${tg.district ? `（${tg.district}）` : ""}`;
    /* 1. drawn */
    if (tg.who && Object.hasOwn(WAITING, tg.who)) {
      seen.add(tg.who);
      continue;
    }
    if (tg.what === "talk" && Object.hasOwn(AS_PROP, tg.who)) {
      const key = AS_PROP[tg.who];
      const d = tg.at && def.decor.find((p) => p.art === key && Math.hypot(p.x - tg.at[0], p.y - tg.at[1]) <= PROP_NEAR);
      ok("drawn", !!d && !!ARTS.ART[key]?.src && !ARTS.unplaced(key), `${name}: 話す相手（${tg.who}）が島に描かれていない（${key} が印の点の ${PROP_NEAR} の内に無い）`);
      if (!d) continue;
      /* 2. hidden */
      const me = boxOf(ARTS.ART[key], d.x, d.y, `decor:${key}`);
      const c = me ? coverOf(me, boxes) : { frac: 1, by: "絵の大きさが分からない" };
      ok("hidden", c.frac < HIDDEN, `${name}: ${tg.who} の絵の ${Math.round(c.frac * 100)}% が手前の絵（${c.by}）に隠れる`);
    } else if (tg.what === "talk") {
      const id = AIM.npcOf(tg.who);
      const k = keepers.find((x) => x.keeper.id === id);
      ok("drawn", !!tg.at && !!k && !!ARTS.ART[id]?.src, `${name}: 話す相手（${tg.who}）が島に描かれていない`);
      if (!tg.at || !k) continue;
      ok("drawn", k.at[0] === tg.at[0] && k.at[1] === tg.at[1], `${name}: 印の点 [${tg.at}] と、相手の立つ点 [${k.at}] が違う`);
      /* 2. hidden */
      const me = boxOf(ARTS.ART[id], k.at[0], k.at[1], `keeper:${id}`);
      const c = me ? coverOf(me, boxes) : { frac: 1, by: "絵の大きさが分からない" };
      ok("hidden", c.frac < HIDDEN, `${name}: ${tg.who} の絵の ${Math.round(c.frac * 100)}% が手前の絵（${c.by}）に隠れる`);
    } else {
      ok("drawn", geo.onLand(tg.at[0], tg.at[1]) && !inFoot(tg.at), `${name}: 目的地 [${tg.at}] が島の陸の外か、建物の足元の中`);
    }
    /* 3. reach */
    ok("reach", reachable(grid, tg.at, STOP), `${name}: 目的地 [${tg.at}] の ${STOP} の内に、降り立つ点から歩いて着けない`);
  }
  /* 6. cook: 台の数だけ、立つ主人公（体の芯）と鍋の箱を置き、手前に描かれる主の箱がどれだけ掛かるか */
  DIS.STOVES4.forEach((_, i) => {
    const no = i + 1;
    const me = SPOTS.standAt(no);
    const pot = SPOTS.shelfAt(no);
    const H = LAY.AVATAR_H;
    const see = { 主人公: { l: me.x - 22, r: me.x + 22, t: me.y - H, b: me.y }, 鍋: { l: pot.x - 16, r: pot.x + 16, t: pot.y - 16, b: pot.y + 6 } };
    for (const { keeper, at } of keepers) {
      const p = opt.moveKeeper?.[keeper.id] ?? at;
      const b = boxOf(ARTS.ART[keeper.id], p[0], p[1], keeper.id);
      for (const [what, box] of Object.entries(see)) {
        if (!b || (what === "主人公" && b.y <= me.y)) continue;
        const over = Math.max(0, Math.min(b.r, box.r) - Math.max(b.l, box.l)) * Math.max(0, Math.min(b.b, box.b) - Math.max(b.t, box.t));
        const part = over / ((box.r - box.l) * (box.b - box.t));
        ok("cook", part <= COOK_OVER, `${no}台目: ${keeper.name}が、${what}の ${Math.round(part * 100)}% に重なる`);
      }
    }
  });
  for (const who of Object.keys(WAITING)) ok("drawn", seen.has(who), `待ちの表の ${who} が、物語の目的地に出てこない（待ちから外す）`);
  return { bad, n, targets: out.length };
}

function show(bad) {
  for (const leg of LEGS) {
    if (!bad[leg].length) console.log(`ok  ${leg}`);
    else for (const w of bad[leg].slice(0, 6)) console.log(`✕  ${leg}: ${w}`);
  }
}

/** 字の置き換え（1か所のはず） */
function patched(file, from, to) {
  const t = { ...TEXT };
  const k = t[file].split(from).length - 1;
  if (k !== 1) throw new Error(`対照: ${file} の「${from.slice(0, 40)}」が ${k} か所（1か所のはず）`);
  t[file] = t[file].replace(from, to);
  return t;
}

/** 守りを1つずつ外した形。[名前, 落ちるはずの足（並び）, 形] */
const CONTROLS = [
  /* 島の画面が V3 のかまどの輪を描く（直す前の形）。中庭を広場の北の辺へ移してからは、輪がシェフおじの前に来ないので
     隠れの足は落ちない（隠れの対照は wall-nextlevel）。輪を渡したこと自体を stoves の足が見る */
  ["v3-stoves", ["stoves"], () => ({
    text: patched("Isle4.tsx", "stoves: null,", "stoves: Object.fromEntries(STOVES.map((s, i) => [s.id, { open: i < nStoves, slug: null, endsAt: null }])),"),
  })],
  /* 描き手が null を受けても輪を外さない */
  ["scene-keep", ["stoves"], () => ({ text: patched("scene.ts", "if (v.stoves === null) dropStoves();", "") })],
  /* 足あとが、直す前の 67.2 で消える */
  ["route-672", ["one"], () => ({ text: patched("scene.ts", "(me.y - route.y) * 1.4) < ARRIVE_STOP) {", "(me.y - route.y) * 1.4) < REACH * 0.6) {") })],
  /* 島の画面の話す近さを、別の数で持つ */
  ["isle-64", ["one"], () => ({ text: patched("Isle4.tsx", "const REACH = ARRIVE;", "const REACH = 64;") })],
  /* 物語の層が、遊び場の鍵の点へ印を引く（台所は「着いた」の点から 60 ずれていた） */
  ["layer-route", ["one"], () => ({ text: patched("Layer4.tsx", "hostRef.current.route(a.at, walk);", "hostRef.current.route(a.route, walk);") })],
  /* NPC の横に止まる幅が広すぎて、話すボタンの近さの外に出る */
  ["side-far", ["one"], () => ({ text: patched("scene.ts", "export const KEEPER_SIDE = 44;", "export const KEEPER_SIDE = 60;") })],
  /* 行き方で NPC へ歩くと、直す前の真南（相手の点そのもの）へ行く */
  ["side-south", ["one"], () => ({ text: patched("scene.ts", "const end = route.side ?? route;", "const end = route;") })],
  /* ほかの遊ぶ人を、NPC の前でもそのまま描く（直す前の形） */
  ["walker-front", ["hidden"], () => ({ text: patched("scene.ts", "...offKeeper(w0.x + n.x, w0.y + n.y)", "x: w0.x + n.x, y: w0.y + n.y") })],
  /* 宿の人を、2台目の立つ点のすぐ右（直す前の所）へ戻す */
  ["cook-front", ["cook"], () => ({ text: TEXT, moveKeeper: { "npc-nextlevel": [SPOTS.standAt(2).x + 13, SPOTS.standAt(2).y + 13] } })],
  /* シェフおじが島に描かれない */
  ["no-chef", ["drawn"], () => ({ text: TEXT, dropKeeper: "npc-chef" })],
  /* 子猫2匹の飾りが島に描かれない（料理通りの奥の店の前から外す） */
  ["no-kittens", ["drawn"], () => ({ text: TEXT, dropDecor: "npc-kittens" })],
  /* シェフおじのまわりを、通れない円で囲む */
  ["fence-chef", ["reach"], () => {
    const at = AIM.standOf("chef");
    return { text: TEXT, extraObs: Array.from({ length: 16 }, (_, i) => ({ x: at[0] + Math.cos((i / 16) * Math.PI * 2) * 70, y: at[1] + Math.sin((i / 16) * Math.PI * 2) * 40, r: 20 })) };
  }],
  /* ネクストレベルニキの真ん前に、大きな家を建てる */
  ["wall-nextlevel", ["hidden"], () => {
    const at = AIM.standOf("nextlevel");
    const h = { ...DIS.ISLAND4.recipe, x: at[0], y: at[1] + 10 };
    const box = boxOf(ARTS.townArt(h), h.x, h.y, "house:wall");
    return { text: TEXT, extraBox: box };
  }],
];

const run = (opt) => check(opt);

const only = process.env.BREAK;
if (only) {
  const ctl = CONTROLS.find((c) => c[0] === only);
  if (!ctl) throw new Error(`対照 ${only} が無い`);
  const r = run(ctl[2]());
  show(r.bad);
  process.exit(LEGS.some((l) => r.bad[l].length) ? 1 : 0);
}

const clean = run({ text: TEXT });
console.log("# 物語の目的地が描かれ・隠れず・歩いて着けるか（VU-43）");
show(clean.bad);
for (const [who, why] of Object.entries(WAITING)) console.log(`待ち ${who}: ${why}`);
let fail = LEGS.some((l) => clean.bad[l].length);
console.log(`\n目的地 ${clean.targets} 件・確かめ ${clean.n} 件`);
for (const [name, want, make] of CONTROLS) {
  const r = run(make());
  const red = LEGS.filter((l) => r.bad[l].length);
  const hit = red.length === want.length && want.every((l) => red.includes(l));
  console.log(`${hit ? "ok " : "✕ "} BREAK=${name} → 赤 ${red.join("・") || "なし"}（狙い ${want.join("・")}）`);
  if (!hit) {
    fail = true;
    show(r.bad);
  }
}
for (const l of LEGS) {
  if (!CONTROLS.some((c) => c[1].includes(l))) {
    console.log(`✕  対照の無い足: ${l}`);
    fail = true;
  }
}
console.log(fail ? "\n落ちた" : `\n通った（足 ${LEGS.length}・対照 ${CONTROLS.length}）`);
process.exit(fail ? 1 : 0);
