/**
 * **趣味の画面が読む口の答えを、描ける形にそろえる。**（VU-20〜VU-24・決定の記録 0113）
 *
 * 口（サーバー）と画面は別々に配るので、開きっぱなしの古い画面は、自分の知らない種類・欠けた欄を受け取る。
 * 2026-12-22 の端末の記録で、前の日から開いていた画面が、増えるものの新しい種類（料理）を受け取って2度落ちていた。
 * 描く部品の1つ1つで欄を疑うと、足した所が必ず漏れる。**入口の1か所で**、描けないものを落とし、欠けた欄を埋める。
 *
 * - 知らない種類の「増えるもの」は落とさない（`gainLook4` が「？？？」で描く。数が合わなくなるため）
 * - 知らない島クエストの行は落とす（絵も言葉も持っていない）
 * - 数は数でなければ 0、並びは並びでなければ空
 *
 * React も `@/` も読まない（見張り `site/selftest/hobby_tidy_selftest.mjs` がこの1枚を読む）。
 */

import type { BookItem4, BookView4, CoopRow4, HobbyGain4, HobbyRow4, HobbyView4, PetOne4, PetView4 } from "./hobby4";

type Any = Record<string, unknown>;
const isObj = (x: unknown): x is Any => !!x && typeof x === "object" && !Array.isArray(x);
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const objs = (x: unknown): Any[] => arr(x).filter(isObj);
const strs = (x: unknown): string[] => arr(x).filter((s): s is string => typeof s === "string");
const num = (x: unknown, d = 0): number => (typeof x === "number" && Number.isFinite(x) ? x : d);
const maybe = (x: unknown): number | undefined => (typeof x === "number" && Number.isFinite(x) ? x : undefined);
const str = (x: unknown): string | undefined => (typeof x === "string" && x ? x : undefined);

/**
 * 趣味の1行。
 * @param r 口の行
 * @return 描ける行（梯子が無ければ空の梯子）
 */
export function tidyRow4(r: unknown): HobbyRow4 | null {
  if (!isObj(r) || !str(r.id)) return null;
  return {
    ...(r as unknown as HobbyRow4),
    open: r.open === true,
    level: num(r.level),
    xp: maybe(r.xp),
    into: maybe(r.into),
    need: maybe(r.need),
    ladder: objs(r.ladder)
      .filter((s) => typeof s.level === "number")
      .map((s) => ({ level: num(s.level), gains: objs(s.gains).filter((g) => !!str(g.kind)) as unknown as HobbyGain4[] })),
  };
}

/** 図鑑の1項目（鍵の無いものは影絵）。中に項目を持つもの（都市・ペット）は中もそろえる */
function item(x: Any): BookItem4 {
  const src = isObj(x.src) && str(x.src.date) && str(x.src.v) ? { src: { date: str(x.src.date)!, v: str(x.src.v)!, t: maybe(x.src.t) } } : {};
  const art = isObj(x.art) && str(x.art.photo) ? { art: x.art as unknown as NonNullable<BookItem4["art"]> } : {};
  const { src: _s, art: _a, items: _i, ...rest } = x;
  return {
    ...(rest as unknown as BookItem4),
    key: str(x.key) ?? null,
    at: maybe(x.at) ?? null,
    name: str(x.name),
    best: maybe(x.best),
    n: maybe(x.n),
    ...src,
    ...art,
    ...(Array.isArray(x.items) ? { items: objs(x.items).map(item) } : {}),
  };
}

function book(b: unknown): BookView4 | undefined {
  if (!isObj(b)) return undefined;
  return {
    parts: objs(b.parts).map((p) => ({ id: p.id as BookView4["parts"][number]["id"], got: num(p.got), of: num(p.of), items: objs(p.items).map(item) })),
  };
}

function coopRow(r: Any): CoopRow4 {
  const plot = isObj(r.plot) && str(r.plot.id) && str(r.plot.name) ? (r.plot as unknown as NonNullable<CoopRow4["plot"]>) : null;
  return { ...(r as unknown as CoopRow4), now: num(r.now), next: maybe(r.next) ?? null, max: maybe(r.max), have: maybe(r.have), need: maybe(r.need), by: strs(r.by), plot };
}

const gauge = (g: unknown) => (isObj(g) ? { ...g, v: num(g.v), max: num(g.max) } : { v: 0, max: 0 });

function pet(p: unknown): PetView4 | undefined {
  if (!isObj(p)) return undefined;
  const pets = objs(p.pets)
    .filter((x) => !!str(x.id))
    .map((x) => {
      const t = isObj(x.tricks) ? x.tricks : {};
      const next = isObj(t.next) && str(t.next.id) ? { id: str(t.next.id)!, n: num(t.next.n), need: num(t.next.need) } : null;
      return {
        ...(x as unknown as PetOne4),
        name: str(x.name) ?? "",
        art: str(x.art) ?? null,
        bond: num(x.bond),
        energy: gauge(x.energy) as PetOne4["energy"],
        full: { low: false, ...gauge(x.full) } as PetOne4["full"],
        tricks: { learned: strs(t.learned), next },
      };
    });
  return { cap: num(p.cap, pets.length), have: num(p.have, pets.length), pets, trickNames: objs(p.trickNames) as PetView4["trickNames"], shop: objs(p.shop).filter((x) => !!str(x.id) && !!str(x.name)) as PetView4["shop"] };
}

/**
 * 口の答えを、趣味の画面が描ける形にそろえる。
 * @param view 口の答え（`me`）
 * @param known 画面が絵と言葉を持っている島クエストの行（`hobby4.ts` の `QUEST4` の鍵）
 * @return 並びも数も必ず在る形
 */
export function tidyHobby4(view: unknown, known: readonly string[]): HobbyView4 {
  const v = isObj(view) ? view : {};
  const st = isObj(v.story) ? { ...v.story, open: objs(v.story.open), done: strs(v.story.done), items: strs(v.story.items) } : v.story;
  const tr = isObj(v.travel) ? { ...v.travel, cities: objs(v.travel.cities) } : v.travel;
  return {
    ...(v as unknown as HobbyView4),
    story: st as HobbyView4["story"],
    travel: tr as HobbyView4["travel"],
    hobbies: arr(v.hobbies)
      .map(tidyRow4)
      .filter((r): r is HobbyRow4 => !!r),
    book: book(v.book),
    coop: isObj(v.coop) ? { rows: objs(v.coop.rows).filter((r) => known.includes(String(r.kind))).map(coopRow) } : undefined,
    pet: pet(v.pet),
  };
}
