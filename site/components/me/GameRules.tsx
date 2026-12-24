"use client";

import type { ReactNode } from "react";
import * as G from "@/content/game";
import {
  CARD_VALUE,
  COOK_LEVELS,
  CROPS,
  DECK_SIZE,
  DISCOVERY_XP,
  DISH_MARKUP,
  ERRAND_LEVELS,
  ERRAND_TIERS,
  FACILITY_KINDS,
  FARM,
  GAME_RECIPES,
  HOBBIES,
  LEVEL_SPEEDUP_MAX,
  LEVEL_XP,
  MARKET,
  MATERIALS,
  PET,
  PETS,
  PET_LEVELS,
  QUEST,
  RARE_CHANCE,
  RARE_ITEMS,
  RECIPE_PRICE_FACTOR,
  SEED_PRICE_FACTOR,
  SKIP,
  STALL,
  STARTER,
  TUTORIAL_ERRAND,
  TUTORIAL_JEWELS,
  WALK_SPEED,
  XP,
  cheapestInputs,
  cookXp,
  cropLevel,
  cropMinutes,
  cropOrder,
  dishKey,
  dishValue,
  errandLevel,
  errandXp,
  facilitiesOf,
  farmXp,
  fertilizerPrice,
  healPrice,
  inputValue,
  jewelsForTip,
  levelGains,
  materialKey,
  materialValue,
  petFeedXp,
  petLevel,
  plotOrder,
  priceSteps,
  questGoal,
  questScale,
  recipeLevel,
  recipeOrder,
  recipePrice,
  seedPrice,
  speedupAt,
  stallLoop,
  stallPrice,
  stallSellPrice,
  type FacilityKind,
  type HobbyId,
  type MaterialId,
  type Plot,
  type QuestNeed,
} from "@/content/game";
import { recipeBySlug } from "@/content/recipes";
import { countryNameBySlug } from "@/content/countries";
import { dishArt, gameSize, hasGameArt, materialArt, smallSrc } from "@/components/game/art";
import { WALK } from "@/components/game/walkers";
import * as L from "@/components/game/layout";
import "./gamerules.css";

/**
 * **島のくらしの決まりの表**（管理者だけ。決定の記録 0062）。
 *
 * ## 写しを持たない
 *
 * どの数も `content/game.ts` の定数と式を**その場で**読んで組む。字に数を書き写さない——数が変われば、
 * 次の書き出しで表も変わる。表の下の「出所」は、その表を組んだ定数と式の名前（`game.ts` で探せる名前）。
 *
 * ## 章立ては趣味と仕組みごと（G-143）
 *
 * 共通 → 野鳥冒険 → 園芸 → クッキング → ペット → 名所の共同クエスト → 島クエスト → 売り買い → 時短・ジュエル・広告 →
 * 島と歩き → そのほかの定数 の11章。趣味の章は「レベルの表 → 解放 → 経験値 → 値段と時間の式」の順に並べる。
 *
 * ## 型から表を組む（足した定数も出る）
 *
 * 決まった章（1〜10）に載せた定数は `SHOWN` に名前を持つ。**`game.ts` が書き出す値のうち、`SHOWN` に無いもの**
 * （あとから足された定数）は、最後の「そのほかの定数」に、値の形から組んだ表で出る
 * （行の並び → 欄つきの表、組 → 名前と値の表、数・字 → 1行）。表を足し忘れても、面から消えない。
 */

/** 決まった章に載せた定数の名前。ここに無い書き出しの値は「そのほかの定数」に出る */
const SHOWN = new Set([
  "GAME_ISLAND",
  "GAME_PUBLIC",
  "MATERIALS",
  "DECK_SIZE",
  "GAME_RECIPES",
  "CARD_VALUE",
  "DISH_MARKUP",
  "RECIPE_PRICE_FACTOR",
  "ERRAND_TIERS",
  "HOBBIES",
  "LEVEL_XP",
  "STOVES",
  "QUEST",
  "PLOTS",
  "MARKET",
  "TUTORIAL_JEWELS",
  "SKIP",
  "TUTORIAL_ERRAND",
  "STARTER",
  "DISCOVERY_XP",
  "XP",
  "ERRAND_LEVELS",
  "FARM_SPEEDUP",
  "COOK_LEVELS",
  "PET_LEVELS",
  "LEVEL_SPEEDUP_MAX",
  "SEED_PRICE_FACTOR",
  "RARE_ITEMS",
  "RARE_CHANCE",
  "PETS",
  "PET",
  "WALK_SPEED",
  "FIELDS",
  "HENS",
  "FACILITY_KINDS",
  "STALL",
  "CROPS",
  "FARM",
]);

const num = (n: number) => n.toLocaleString("ja-JP");
const pct = (r: number, d = 1) => `${(r * 100).toFixed(d)}%`;
const dishName = (slug: string) => recipeBySlug(slug)?.name ?? slug;
const matName = (id: string) => MATERIALS.find((m) => m.id === id)?.name ?? id;
const tierName = (id: string) => ERRAND_TIERS.find((t) => t.id === id)?.name ?? id;
const minutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)}時間${m % 60 ? `${m % 60}分` : ""}` : `${m}分`);

/** レア度の目印: 山札の枚数の少ない順に★を増やす（決まりの数ではなく、枚数から付けた目印） */
const CARD_LEVELS = [...new Set(MATERIALS.map((m) => m.cards))].sort((a, b) => b - a);
const rarity = (cards: number) => CARD_LEVELS.indexOf(cards) + 1;

/** 料理を作る材料（材料と、添える料理） */
function Inputs({ slug }: { slug: string }) {
  const r = GAME_RECIPES.find((x) => x.slug === slug);
  if (!r) return null;
  return (
    <span className="gr-uses">
      {Object.entries(r.uses).map(([id, n]) => (
        <span key={id} className="gr-use" title={matName(id)}>
          <img src={materialArt(id as MaterialId)} width={22} height={22} alt="" />
          {matName(id)}×{n}
        </span>
      ))}
      {Object.entries(r.dishes ?? {}).map(([d, n]) => (
        <span key={d} className="gr-use">
          {dishArt(d) && <img src={dishArt(d)} width={22} height={22} alt="" />}
          {dishName(d)}×{n}
        </span>
      ))}
    </span>
  );
}

/** 表1つの器: 番号つきの見出し（主張）・横に送れる表・出所 */
function Table({ no, title, claim, from, children }: { no: string; title: string; claim?: string; from: string; children: ReactNode }) {
  return (
    <section className="gr-sec" id={`t${no}`}>
      <h3 className="gr-h">
        <span className="gr-no">表{no}</span>
        {title}
      </h3>
      {claim && <p className="gr-claim">{claim}</p>}
      <div className="gr-scroll">{children}</div>
      <p className="gr-from">出所: {from}</p>
    </section>
  );
}

/** 名前と値の2列の表 */
function KV({ rows }: { rows: [ReactNode, ReactNode, string?][] }) {
  return (
    <table className="gr-t gr-kv">
      <tbody>
        {rows.map(([k, v, src], i) => (
          <tr key={i}>
            <th scope="row">{k}</th>
            <td>{v}</td>
            {src !== undefined && <td className="gr-src">{src}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** 島クエストの中身1つ（料理の皿数・冒険の回数・作物の個数。名前の無いものは「どれでも」。G-117） */
function needWord(n: QuestNeed): ReactNode {
  if (n.kind === "dish") {
    return (
      <span className="gr-use">
        {n.slug && dishArt(n.slug) && <img src={dishArt(n.slug)} width={22} height={22} alt="" />}
        {n.slug ? dishName(n.slug) : "どの料理でも"}×{n.count}皿
      </span>
    );
  }
  if (n.kind === "crop") return <span className="gr-use">{n.crop ? matName(n.crop) : "どの作物でも"}×{n.count}個</span>;
  return <span className="gr-use">{n.tier ? tierName(n.tier) : "どの冒険でも"}×{n.count}回</span>;
}

/**
 * 絵の目録の1枚（無ければ null）。**無い絵を、似た絵で埋めて見せない**（どの絵が足りないかを、この面で見る）。
 * 建物の絵は小さい写し（表の絵は背 40px ほど。元の絵は1枚 400〜900KB）
 */
const artOf = (key: string) => (hasGameArt(key) ? (gameSize(key)?.src ? smallSrc(gameSize(key)!.src) : null) : null);

/** 絵1枚。無ければ「絵がまだ」の札 */
function Art({ src, h = 40, label }: { src: string | null | undefined; h?: number; label?: string }) {
  return src ? (
    <span className="gr-art">
      <img src={src} height={h} alt="" decoding="async" />
      {label && <small>{label}</small>}
    </span>
  ) : (
    <span className="gr-none">{label ? `${label}の絵がまだ` : "絵がまだ"}</span>
  );
}

/** 予定地の絵の状態: 建つ前・建った */
const plotArts = (p: Plot) => ({ before: artOf(`${p.id}:before`), built: artOf(`${p.id}:built`) });

/* ------------------------------------------------------------ そのほかの定数（形から組む） */

type Json = string | number | boolean | null | undefined | Json[] | { [k: string]: Json };
const isObj = (v: unknown): v is Record<string, Json> => !!v && typeof v === "object" && !Array.isArray(v);

/**
 * 11章（そのほかの定数）の、日本語の名前・単位・意味（レビュー r3 requests「内部の名前のまま生の表で並ぶ」）。
 * 載っていない定数は、これまでどおり形のまま出る（足したら、ここに1行足す）
 */
const REST_LABEL: Record<string, { name: string; note: string; pct?: boolean }> = {
  PLOTS_DRAWN: { name: "絵のある建物（置く順に入るもの）", note: "建った絵がある建物だけが、島に置かれる。" },
  WEAR_RANGE: { name: "手に持つ品の、置ける範囲", note: "姿の枠に対する割合（横・縦・大きさ）。" },
  WEAR_TILT: { name: "手に持つ品の、傾けられる範囲", note: "度。右まわりが正。" },
  WEAR_DEFAULT: { name: "手に持つ品の、はじめの位置", note: "姿の枠に対する割合。" },
  WEAR_HEAD: { name: "頭にのせる品の、はじめの位置", note: "姿の枠に対する割合。" },
};

/** 遊ぶ人に関わらない、内部の値（数えの欄の名前など）。11章に出さない（レビュー r6 requests） */
const HIDE = new Set(["PLACED_KEY"]);

/**
 * 表ごとの欄の名前。同じ欄の名前でも、表によって意味が違うもの（手に持つ品の `s` は大きさ。冒険の `s` は小冒険）。
 * ここに無い欄は `COL` の名前（レビュー r6 requests「大きさの欄が『小冒険 0.32』と出る」）
 */
const COL_BY: Record<string, Record<string, string>> = {
  WEAR_RANGE: { s: "大きさ" },
  WEAR_DEFAULT: { s: "大きさ" },
  WEAR_HEAD: { s: "大きさ" },
  WALK: {
    writeMs: "動いているあいだ、位置を書く間",
    beatMs: "止まっているあいだの「まだ居る」の間",
    staleMs: "これより古い印の人は出さない",
    walkStaleMs: "歩いている印がこれより古い人は出さない",
    walkBeatMs: "壁に向かって歩くあいだの「まだ居る」の間",
    pollMs: "誰か居るときに読む間",
    pollBusyMs: "10人より多く居るときに読む間",
    pollIdleMs: "誰も居ないときに読む間",
    minMove: "これより動いたら書く（島の単位）",
    showMax: "一度に描く人数（近い順）",
    readMax: "1回に読む印の上限",
    margin: "読む下限を戻す幅",
  },
};

/** 品の id から、名前と絵（作物・めずらしい品・ペット・建物）。わからなければ null */
function itemOf(id: string, art?: string): { name: string; src: string } | null {
  const plot = G.PLOTS.find((x) => x.id === id);
  if (plot) return { name: plot.name, src: smallSrc(gameSize(`${id}:built`)?.src ?? "") };
  const mat = MATERIALS.find((m) => m.id === id);
  if (mat) return { name: mat.name, src: gameSize(art ?? id)?.src ?? materialArt(id as MaterialId) ?? "" };
  return null;
}

/** 表10 の欄の名前（知らない欄は、そのまま出す） */
const COL: Record<string, string> = {
  id: "鍵",
  name: "名前",
  art: "絵の鍵",
  place: "持つ所",
  price: "値段（コイン）",
  from: "出どころ",
  walk: "歩く絵",
  goal: "開く条件",
  metric: "数えるもの",
  kind: "種類",
  count: "回数",
  priceRate: "めやすに掛ける値段",
  perDay: "1人1日の上限",
  coinsPerPlotHour: "区画1時間の値打ち（コイン）",
  yield: "ふつうに返る数",
  bumper: "豊作で返る数",
  roundMinutes: "待ち時間の丸め（分）",
  fertilizer: "肥料",
  chance: "豊作の確率",
  maxBuy: "1日に買える数",
  maxHold: "持てる数",
  harvests: "収穫",
  hand: "手",
  head: "頭",
  s: "小冒険",
  m: "中冒険",
  l: "大冒険",
  x: "横",
  y: "縦",
  dish: "品",
  pet: "ペット",
};
const col = (k: string, table?: string) => (table && COL_BY[table]?.[k]) ?? COL[k] ?? k;

function cell(v: Json, asPct = false, table?: string): string {
  if (v === null || v === undefined) return "—";
  if (typeof v === "number") return asPct ? pct(v) : num(v);
  if (typeof v === "boolean") return v ? "はい" : "いいえ";
  if (typeof v === "string") return itemOf(v)?.name ?? (COL[v] && v.length <= 8 && /^[a-z]+$/.test(v) ? COL[v] : v);
  if (Array.isArray(v)) return v.map((x) => cell(x, asPct, table)).join("・");
  return Object.entries(v)
    .map(([k, x]) => `${col(k, table)}: ${cell(x, asPct || k === "chance", table)}`)
    .join(" / ");
}

/** 行の頭に出す絵と名前の欄（id・絵の鍵・歩く絵の鍵は、内部の名前なので欄にしない） */
const FOLDED = new Set(["id", "art", "walk", "name"]);

function Auto({ name, value }: { name: string; value: Json }) {
  const asPct = !!REST_LABEL[name]?.pct;
  if (Array.isArray(value) && value.length && value.every(isObj)) {
    const rows = value as Record<string, Json>[];
    const named = rows.every((r) => typeof r.id === "string");
    /* 絵の欄は、絵を持つ品の表だけ（畑の区画のように絵の無い表に「絵がまだ」を並べない） */
    const pics = named && rows.some((r) => typeof r.art === "string" || !!itemOf(r.id as string));
    const cols = [...new Set(rows.flatMap((r) => Object.keys(r)))].filter((c) => !named || !FOLDED.has(c));
    return (
      <table className="gr-t">
        <thead>
          <tr>
            <th scope="col" className="gr-l">{named ? "名前" : "#"}</th>
            {cols.map((c) => (
              <th key={c} scope="col">{col(c, name)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => {
            const id = typeof r.id === "string" ? r.id : "";
            const art = typeof r.art === "string" ? r.art : undefined;
            const item = named ? itemOf(id, art) : null;
            const label = typeof r.name === "string" ? r.name : item?.name ?? id;
            const src = (art && gameSize(art)?.src) || item?.src || "";
            return (
              <tr key={i}>
                {named ? (
                  <th scope="row">
                    <span className="gr-name">
                      {pics && (src ? <img src={src} alt="" loading="lazy" decoding="async" /> : <span className="gr-none">絵がまだ</span>)}
                      <b>{label}</b>
                    </span>
                  </th>
                ) : (
                  <td>{i + 1}</td>
                )}
                {cols.map((c) => (
                  <td key={c}>{cell(r[c], asPct, name)}</td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    );
  }
  if (isObj(value)) return <KV rows={Object.entries(value).map(([k, v]) => [col(k, name), cell(v, asPct || k === "chance", name)])} />;
  return <KV rows={[[REST_LABEL[name]?.name ?? name, cell(value, asPct, name)]]} />;
}

/* ------------------------------------------------------------ 面 */

/** 章1つ（G-143 の11章）。中に表を並べる */
function Chapter({ no, title, children }: { no: number; title: string; children: ReactNode }) {
  return (
    <section className="gr-ch" id={`c${no}`}>
      <h2 className="gr-ch-h">
        <span className="gr-ch-no">{no}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

/** 趣味のレベルの表（Lv・累計の経験値・その趣味で増えるもの）。どの趣味も同じ形で、欄だけ替える */
function Levels({ id, cols }: { id: HobbyId; cols: [string, (lv: number) => ReactNode][] }) {
  const max = HOBBIES.find((h) => h.id === id)?.max ?? 1;
  return (
    <table className="gr-t">
      <thead>
        <tr>
          <th scope="col">Lv</th>
          <th scope="col">累計の経験値</th>
          {cols.map(([h]) => (
            <th key={h} scope="col" className="gr-l">
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {Array.from({ length: max }, (_, i) => i + 1).map((lv) => (
          <tr key={lv}>
            <th scope="row">{lv}</th>
            <td>{num(LEVEL_XP[lv - 1])}</td>
            {cols.map(([h, f]) => (
              <td key={h} className="gr-wrap">
                {f(lv)}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** 名前の並び（無ければ —） */
const list = (xs: string[]) => (xs.length ? xs.join("・") : "—");
/** 時短の割合（0 は —） */
const cut = (r: number) => (r > 0 ? pct(r, 0) : "—");
const petName = (id: string) => PETS.find((x) => x.id === id)?.name ?? id;

/** 島クエストの施設の表（かまど・畑の区画・野鳥。G-120） */
function Facilities({ kind }: { kind: FacilityKind }) {
  const rows = facilitiesOf(kind);
  return (
    <table className="gr-t">
      <thead>
        <tr>
          <th scope="col">#</th>
          <th scope="col" className="gr-l">施設</th>
          {kind === "stove" && <th scope="col">絵（目録）</th>}
          <th scope="col">開く条件（基準の数）</th>
          <th scope="col">鍵</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((s, i) => (
          <tr key={s.id}>
            <td>{i + 1}</td>
            <th scope="row">
              <b>{s.name}</b>
            </th>
            {kind === "stove" && (
              <td>
                <span className="gr-arts">
                  <Art src={artOf(`${s.id}:closed`)} label="開く前" />
                  <Art src={artOf(`${s.id}:open`)} label="開いた" />
                </span>
              </td>
            )}
            <td className="gr-left">
              {s.needs ? (
                <span className="gr-lines">
                  {s.needs.map((n, j) => (
                    <span key={j}>{needWord(n)}</span>
                  ))}
                </span>
              ) : (
                "はじめから"
              )}
            </td>
            <td className="gr-src">{s.id}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** 章の一覧（目次と見出しが同じ字を読む） */
const CHAPTERS = [
  "共通",
  "野鳥冒険",
  "園芸",
  "クッキング",
  "ペット",
  "名所の共同クエスト",
  "島クエスト",
  "売り買い",
  "時短・ジュエル・広告",
  "島と歩き",
  "そのほかの定数",
] as const;

export default function GameRules() {
  const order = recipeOrder();
  const plots = plotOrder();
  const PEOPLE = [1, 3, 10, 25];
  const SCALE_AT = [1, 2, 3, 5, 7, 10, 25, 40, QUEST.scale.maxPeople];
  const rest = Object.entries(G as unknown as Record<string, unknown>).filter(
    ([k, v]) => !SHOWN.has(k) && !HIDE.has(k) && typeof v !== "function",
  ) as [string, Json][];
  const maxLv = Math.max(...HOBBIES.map((h) => h.max));
  const sellKeys = [...MATERIALS.map((m) => materialKey(m.id)), ...order.map((s) => dishKey(s))];

  return (
    <div className="gr">
      <nav className="gr-toc" aria-label="章の一覧">
        <ol>
          {CHAPTERS.map((c, i) => (
            <li key={c}>
              <a href={`#c${i + 1}`}>{c}</a>
            </li>
          ))}
        </ol>
      </nav>

      {/* ---------------------------------------------------------------- 1 共通 */}
      <Chapter no={1} title={CHAPTERS[0]}>
        <Table
          no="1-1"
          title="必要経験値"
          claim="どの趣味も同じ表で上がる。レベルは趣味ごとの上限で止まり、経験値は上限のあとも数え続ける（G-108）。"
          from="LEVEL_XP・HOBBIES.max・hobbyLevel()・levelOf()"
        >
          <table className="gr-t">
            <thead>
              <tr>
                <th scope="col">Lv</th>
                <th scope="col">累計の経験値</th>
                <th scope="col">次の Lv まで</th>
                <th scope="col" className="gr-l">この Lv がある趣味</th>
              </tr>
            </thead>
            <tbody>
              {LEVEL_XP.slice(0, maxLv).map((xp, i) => (
                <tr key={i}>
                  <th scope="row">{i + 1}</th>
                  <td>{num(xp)}</td>
                  <td>{i + 1 < maxLv ? num(LEVEL_XP[i + 1] - xp) : "—"}</td>
                  <td className="gr-wrap">{list(HOBBIES.filter((h) => h.max >= i + 1).map((h) => h.name))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Table>
        <Table no="1-2" title="趣味と、共通の決まり" from="HOBBIES・DISCOVERY_XP・LEVEL_SPEEDUP_MAX">
          <KV
            rows={[
              ...HOBBIES.map((h): [ReactNode, ReactNode, string] => [h.name, `上限 Lv.${h.max}`, `HOBBIES.${h.id}`]),
              ["図鑑に新しく載ったとき", `その趣味に +${DISCOVERY_XP}`, "DISCOVERY_XP"],
              ["時短の上限（どの趣味も）", pct(LEVEL_SPEEDUP_MAX, 0), "LEVEL_SPEEDUP_MAX"],
            ]}
          />
        </Table>
      </Chapter>

      {/* ---------------------------------------------------------------- 2 野鳥冒険 */}
      <Chapter no={2} title={CHAPTERS[1]}>
        <Table no="2-1" title="レベルの表" claim="レベルで行ける冒険が増え、待ち時間が縮み、持ち帰りが増える（G-111）。" from="ERRAND_LEVELS・levelGains()・speedupAt()">
          <Levels
            id="errand"
            cols={[
              ["行ける冒険", (lv) => list(levelGains("errand", lv).tiers.map(tierName))],
              ["待ち時間の縮み（累計）", (lv) => cut(speedupAt("errand", lv))],
              ["持ち帰りの上乗せ", (lv) => (ERRAND_LEVELS[lv - 1]?.bonus ? `+${ERRAND_LEVELS[lv - 1].bonus}枚` : "—")],
            ]}
          />
        </Table>
        <Table
          no="2-2"
          title="冒険の長さ"
          claim={`持ち帰る材料は運ではなく、${DECK_SIZE}枚の山札を順にめくる。めずらしい品は、まだ持っていない品から選ぶ。`}
          from="ERRAND_TIERS・errandLevel()・errandXp()・RARE_CHANCE・CARD_VALUE"
        >
          <table className="gr-t">
            <thead>
              <tr>
                <th scope="col">長さ</th>
                <th scope="col">行ける Lv</th>
                <th scope="col">かかる時間</th>
                <th scope="col">持ち帰る枚数</th>
                <th scope="col">お礼のコイン</th>
                <th scope="col">経験値</th>
                <th scope="col">めずらしい品</th>
                <th scope="col">1回の材料のめやすの値打ち</th>
              </tr>
            </thead>
            <tbody>
              {ERRAND_TIERS.map((t) => (
                <tr key={t.id}>
                  <th scope="row">
                    <b>{t.name}</b>
                  </th>
                  <td>{errandLevel(t.id)}</td>
                  <td>{minutes(t.minutes)}</td>
                  <td>{t.cards}枚</td>
                  <td>{t.coins[0] === t.coins[1] ? t.coins[0] : `${t.coins[0]}〜${t.coins[1]}`}</td>
                  <td>{errandXp(t.id)}</td>
                  <td>{pct(RARE_CHANCE[t.id], 1)}</td>
                  <td>{num(t.cards * CARD_VALUE)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Table>
        <Table no="2-3" title="山札（材料ごとの出やすさ）" claim="どの材料も1周ごとに決まった枚数が必ず出る。レア度は、山札の枚数の少ない順に付けた目印。" from="MATERIALS.cards・DECK_SIZE・errandHaul()・cardAt()">
          <table className="gr-t gr-matrix">
            <caption>1回の冒険で持ち帰る、材料ごとのめやすの数（枚数 × 1枚の確率）</caption>
            <thead>
              <tr>
                <th scope="col">材料</th>
                <th scope="col">レア度</th>
                <th scope="col">1枚の確率</th>
                {ERRAND_TIERS.map((t) => (
                  <th key={t.id} scope="col">
                    {t.name}（{t.cards}枚）
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...MATERIALS]
                .sort((a, b) => a.cards - b.cards)
                .map((m) => (
                  <tr key={m.id}>
                    <th scope="row">
                      <span className="gr-name">
                        <img src={materialArt(m.id)} width={28} height={28} alt="" />
                        {m.name}
                      </span>
                    </th>
                    <td>{"★".repeat(rarity(m.cards))}</td>
                    <td>
                      {pct(m.cards / DECK_SIZE)}
                      <small>
                        （{m.cards}/{DECK_SIZE}）
                      </small>
                    </td>
                    {ERRAND_TIERS.map((t) => (
                      <td key={t.id}>{((t.cards * m.cards) / DECK_SIZE).toFixed(2)}</td>
                    ))}
                  </tr>
                ))}
            </tbody>
          </table>
        </Table>
        <Table no="2-4" title="めずらしい品" claim="売れない・市場に出せない。きせかえ小屋で手に持つか、頭にのせる。" from="RARE_ITEMS">
          <table className="gr-t">
            <thead>
              <tr>
                <th scope="col" className="gr-l">品</th>
                <th scope="col">絵</th>
                <th scope="col">置き場</th>
              </tr>
            </thead>
            <tbody>
              {RARE_ITEMS.map((x) => (
                <tr key={x.id}>
                  <th scope="row">
                    <b>{x.name}</b>
                  </th>
                  <td>
                    <Art src={artOf(x.art)} h={32} />
                  </td>
                  <td>{x.place === "head" ? "頭" : "手"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Table>
      </Chapter>

      {/* ---------------------------------------------------------------- 3 園芸 */}
      <Chapter no={3} title={CHAPTERS[2]}>
        <Table no="3-1" title="レベルの表" claim="レベルで植えられる作物（種の袋を買える作物）が増え、待ち時間が縮む（G-112）。" from="cropLevel()・levelGains()・FARM_SPEEDUP・speedupAt()">
          <Levels
            id="farm"
            cols={[
              ["植えられる作物", (lv) => list(levelGains("farm", lv).crops.map(matName))],
              ["待ち時間の縮み（累計）", (lv) => cut(speedupAt("farm", lv))],
            ]}
          />
        </Table>
        <Table
          no="3-2"
          title="作物と種の袋"
          claim="種の袋は一度買えばずっと植えられる。待ち時間は、増えて返る分のめやすを畑の値打ちで割って決まる。"
          from="CROPS・cropOrder()・cropLevel()・seedPrice()・cropMinutes()・farmXp()・materialValue()"
        >
          <table className="gr-t">
            <thead>
              <tr>
                <th scope="col" className="gr-l">作物</th>
                <th scope="col">植えられる Lv</th>
                <th scope="col">種の袋</th>
                <th scope="col">待ち時間</th>
                <th scope="col">経験値</th>
                <th scope="col">めやす（1個）</th>
              </tr>
            </thead>
            <tbody>
              {cropOrder().map((c) => (
                <tr key={c}>
                  <th scope="row">
                    <span className="gr-name">
                      <img src={materialArt(c)} width={28} height={28} alt="" />
                      <b>{matName(c)}</b>
                    </span>
                  </th>
                  <td>{cropLevel(c)}</td>
                  <td>{seedPrice(c) ? num(seedPrice(c)) : "はじめから"}</td>
                  <td>{minutes(cropMinutes(c))}</td>
                  <td>{farmXp(c)}</td>
                  <td>{num(materialValue(c))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Table>
        <Table no="3-3" title="畑の式と肥料" from="FARM・XP.farmMinutes・SEED_PRICE_FACTOR・fertilizerPrice()・harvestYield()">
          <KV
            rows={[
              ["待ち時間", `（返る数 − 1）× めやす ÷ ${FARM.coinsPerPlotHour}コイン/時 を ${FARM.roundMinutes}分単位に切り上げ`, "cropMinutes()"],
              ["返る数・豊作", `${FARM.yield}個・豊作は${FARM.bumper}個`, "FARM.yield・FARM.bumper"],
              ["肥料", `豊作の確率 ${pct(FARM.fertilizer.chance, 0)}・1回に買える ${FARM.fertilizer.maxBuy}・持てる ${FARM.fertilizer.maxHold}`, "FARM.fertilizer"],
              ["肥料の値段", `${num(fertilizerPrice())}コイン（豊作で増える分のめやすの期待値）`, "fertilizerPrice()"],
              ["種の袋の値段", `作物のめやす × ${SEED_PRICE_FACTOR} を10コイン単位に切り上げ。はじめの作物は0`, "seedPrice()"],
              ["経験値", `基準の待ち時間 ÷ ${XP.farmMinutes}分 を切り上げ（豊作でも同じ）`, "farmXp()"],
            ]}
          />
        </Table>
      </Chapter>

      {/* ---------------------------------------------------------------- 4 クッキング */}
      <Chapter no={4} title={CHAPTERS[3]}>
        <Table no="4-1" title="レベルの表" claim="レベルで買えるレシピの値段の上限が上がり、待ち時間が縮む（G-113）。" from="COOK_LEVELS・recipeLevel()・levelGains()・speedupAt()">
          <Levels
            id="cook"
            cols={[
              ["レシピの値段の上限", (lv) => num(COOK_LEVELS[lv - 1]?.cap ?? 0)],
              ["買えるようになるレシピ", (lv) => list(levelGains("cook", lv).recipes.map(dishName))],
              ["待ち時間の縮み（累計）", (lv) => cut(speedupAt("cook", lv))],
            ]}
          />
        </Table>
        <Table
          no="4-2"
          title="料理とレシピ"
          claim="料理のめやすは材料のめやすから決まる。レシピ屋に並ぶのは、クッキングのレベルが届いたレシピ。"
          from="GAME_RECIPES・recipeOrder()・inputValue()・dishValue()・cheapestInputs()・recipePrice()・recipeLevel()・cookXp()・petFeedXp()"
        >
          <table className="gr-t gr-t3">
            <thead>
              <tr>
                <th scope="col">並び</th>
                <th scope="col" className="gr-l">料理</th>
                <th scope="col" className="gr-l">材料</th>
                <th scope="col">調理時間</th>
                <th scope="col">料理のめやす</th>
                <th scope="col">レシピの値段</th>
                <th scope="col">買える Lv</th>
                <th scope="col">経験値（作る・ご飯）</th>
              </tr>
            </thead>
            <tbody>
              {order.map((slug, i) => {
                const r = GAME_RECIPES.find((x) => x.slug === slug)!;
                return (
                  <tr key={slug}>
                    <td>{i + 1}</td>
                    <th scope="row">
                      <span className="gr-name">
                        {dishArt(slug) ? <img src={dishArt(slug)} width={36} height={36} alt="" /> : <span className="gr-none">絵がまだ</span>}
                        <b>{dishName(slug)}</b>
                      </span>
                    </th>
                    <td className="gr-wrap">
                      <Inputs slug={slug} />
                    </td>
                    <td>{minutes(r.minutes)}</td>
                    <td>
                      {num(dishValue(slug))}
                      <small>
                        （材料 {num(inputValue(slug))}・いちばん安い {num(cheapestInputs(slug))}）
                      </small>
                    </td>
                    <td>{r.starter ? "0（はじめから）" : num(recipePrice(slug))}</td>
                    <td>{r.starter ? "—" : recipeLevel(slug)}</td>
                    <td>
                      {cookXp(slug)}・{petFeedXp(slug)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Table>
        <Table no="4-3" title="料理の式" from="CARD_VALUE・DISH_MARKUP・RECIPE_PRICE_FACTOR・XP.cookMinutes・cookMinutes()">
          <KV
            rows={[
              ["料理のめやす", `材料のめやすの合計 ×（${DISH_MARKUP.base} + ${DISH_MARKUP.perMinute} × 調理時間の分。上限${DISH_MARKUP.maxMinutes}分）を丸める`, "dishValue()"],
              ["レシピの値段", `料理のめやす × ${RECIPE_PRICE_FACTOR} を10コイン単位に丸める。はじめの1品は0`, "recipePrice()"],
              ["調理時間", "基準の調理時間 ×（1 − そのレベルの時短）", "cookMinutes()"],
              ["経験値（作る）", `基準の調理時間 ÷ ${XP.cookMinutes}分 を切り上げ`, "cookXp()"],
            ]}
          />
        </Table>
      </Chapter>

      {/* ---------------------------------------------------------------- 5 ペット */}
      <Chapter no={5} title={CHAPTERS[4]}>
        <Table no="5-1" title="レベルの表" claim="レベルで迎えられるペット（値段の上限）が上がる。ペットは時短を持たない（G-114）。" from="PET_LEVELS・petLevel()・levelGains()">
          <Levels
            id="pet"
            cols={[
              ["迎えられる値段の上限", (lv) => (Number.isFinite(PET_LEVELS[lv - 1]) ? num(PET_LEVELS[lv - 1]) : "上限なし")],
              ["迎えられるようになる子", (lv) => list(levelGains("pet", lv).pets.map(petName))],
            ]}
          />
        </Table>
        <Table no="5-2" title="ペットと値段" claim="1匹ずつ1度だけ。手放せない。" from="PETS・petLevel()・healPrice()">
          <table className="gr-t">
            <thead>
              <tr>
                <th scope="col" className="gr-l">子</th>
                <th scope="col">絵</th>
                <th scope="col">値段</th>
                <th scope="col">迎えられる Lv</th>
                <th scope="col">病院代</th>
              </tr>
            </thead>
            <tbody>
              {PETS.map((p) => (
                <tr key={p.id}>
                  <th scope="row">
                    <span className="gr-stack">
                      <b>{p.name}</b>
                      <small className="gr-seen">{p.from}</small>
                    </span>
                  </th>
                  <td>
                    <Art src={artOf(`${p.art}-sit`) ?? artOf(p.art)} h={40} />
                  </td>
                  <td>{num(p.price)}</td>
                  <td>{petLevel(p.id)}</td>
                  <td>{num(healPrice(p.id))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Table>
        <Table no="5-3" title="満腹度・ご飯・病院" from="PET・WALK_SPEED・fullAfterWalk()・fullAfterFeed()・healPrice()・petFeedXp()">
          <KV
            rows={[
              ["迎えたとき", `${PET.full}%`, "PET.full"],
              ["減りかた", `近景で連れて歩いた ${num(PET.perUnits)} 単位ごとに 1%（歩く速さ ${WALK_SPEED} 単位/秒）`, "PET.perUnits・WALK_SPEED"],
              ["知らせる", PET.warn.map((w) => `${w}%`).join("・") + " を切ったとき1回", "PET.warn"],
              ["ご飯", `満腹度が ${PET.feedAt}% 以下のとき、1皿で +${PET.feedGain}%（自分のかまどで作った料理）`, "PET.feedAt・PET.feedGain"],
              ["病気", `0% で病気になり、着せ替えから外れる。病院代は値段 × ${PET.healRate}・治ると ${PET.healFull}%`, "PET.healRate・PET.healFull"],
              ["歩いた距離を送る間", `前の報告から ${PET.walkMaxGapSec} 秒ぶんまで（その間の時間 × 歩く速さで頭を打つ）`, "PET.walkMaxGapSec"],
              ["経験値（ご飯）", `その料理の基準の調理時間（上限${DISH_MARKUP.maxMinutes}分）÷ ${XP.cookMinutes}分 を切り上げ`, "petFeedXp()"],
            ]}
          />
        </Table>
      </Chapter>

      {/* ---------------------------------------------------------------- 6 名所の共同クエスト */}
      <Chapter no={6} title={CHAPTERS[5]}>
        <Table
          no="6-1"
          title="名所ごとの中身と難度"
          claim={`見た順に、最初の受け取りの日から${QUEST.placeEveryDays}日ごとに1つ島に置く（建設中は${QUEST.maxBuilding}軒まで）。要る数は「基準の数 × 置いたときの人数の係数」。島のみんなが作って受け取るだけで進む（G-117）。`}
          from="PLOTS・plotOrder()・nextPlot()・QuestNeed・questScale()・questGoal()・QUEST・public/game/art.json（絵）"
        >
          <p className="gr-tally">
            置く日は、島で最初に料理か冒険を受け取った日から。「◯人の島」は、置いたときの人数で要る数（条件と同じ並び）。
            <br />
            絵: 建つ前 {plots.filter((p) => plotArts(p).before).length}/{plots.length}・建った {plots.filter((p) => plotArts(p).built).length}/{plots.length}
          </p>
          <table className="gr-t">
            <thead>
              <tr>
                <th scope="col">置く順</th>
                <th scope="col" className="gr-l">建物・見た配信・絵</th>
                <th scope="col">難度</th>
                <th scope="col">置く日</th>
                <th scope="col" className="gr-l">条件（基準の数）</th>
                {PEOPLE.map((n) => (
                  <th key={n} scope="col">
                    {n}人の島
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {plots.map((p, k) => (
                <tr key={p.id}>
                  <td>{k + 1}</td>
                  <th scope="row">
                    <span className="gr-stack">
                      <b>{p.name}</b>
                      <small className="gr-seen">
                        {countryNameBySlug(p.country)?.name ?? p.country}で見た・{p.seen.date}
                      </small>
                      <span className="gr-arts">
                        <Art src={plotArts(p).before} h={36} label="建つ前" />
                        <Art src={plotArts(p).built} h={36} label="建った" />
                      </span>
                    </span>
                  </th>
                  <td>{"★".repeat(p.stars)}</td>
                  <td>{k === 0 ? "当日" : `${k * QUEST.placeEveryDays}日後`}</td>
                  <td className="gr-left">
                    <span className="gr-lines">
                      {p.needs.map((n, i) => (
                        <span key={i}>{needWord(n)}</span>
                      ))}
                    </span>
                  </td>
                  {PEOPLE.map((ppl) => (
                    <td key={ppl}>
                      <span className="gr-lines">
                        {p.needs.map((n, i) => (
                          <span key={i}>{questGoal(n, ppl)}</span>
                        ))}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Table>
        <Table no="6-2" title="人数の係数と置く順" from="QUEST・questScale()">
          <table className="gr-t">
            <caption>人数の係数（置いたときの直近{QUEST.activeDays}日に遊んだ人数。あとで人が増減しても変わらない）</caption>
            <thead>
              <tr>
                <th scope="col">人数</th>
                {SCALE_AT.map((n) => (
                  <th key={n} scope="col">
                    {n}人
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">係数</th>
                {SCALE_AT.map((n) => (
                  <td key={n}>{questScale(n).toFixed(2)}</td>
                ))}
              </tr>
            </tbody>
          </table>
          <KV
            rows={[
              ["人数の係数", `min(max(人数, 1), ${QUEST.scale.maxPeople}) の ${QUEST.scale.exp} 乗（${QUEST.scale.small.below}人未満は ×${QUEST.scale.small.rate}）`, "questScale()"],
              ["その島で要る数", "基準の数 × 人数の係数 を切り上げ（1以上）", "questGoal()"],
              ["進み", "置かれたまとめからの、島ぜんぶの数（料理の皿数・冒険の回数・作物の個数）", "questProgress()"],
              ["遊んだ人を数える窓", `${QUEST.activeDays}日`, "QUEST.activeDays"],
              ["予定地を置く間隔", `${QUEST.placeEveryDays}日`, "QUEST.placeEveryDays"],
              ["同時に建設中にできる軒数", `${QUEST.maxBuilding}軒`, "QUEST.maxBuilding"],
            ]}
          />
        </Table>
      </Chapter>

      {/* ---------------------------------------------------------------- 7 島クエスト */}
      <Chapter no={7} title={CHAPTERS[6]}>
        {FACILITY_KINDS.map((kind, i) => (
          <Table
            key={kind}
            no={`7-${i + 1}`}
            title={`${kind === "stove" ? "かまど" : kind === "field" ? "畑の区画" : "野鳥"}（最大 ${facilitiesOf(kind).length}）`}
            claim={i === 0 ? "種類ごとに、表の順に1つずつ開く（始まってからの島ぜんぶの数）。開いた施設は、だれでも自分の1口として使える（G-120）。" : undefined}
            from={`${kind === "stove" ? "STOVES" : kind === "field" ? "FIELDS" : "HENS"}・questGoal()・isOpen()・nextFacility()`}
          >
            <Facilities kind={kind} />
          </Table>
        ))}
      </Chapter>

      {/* ---------------------------------------------------------------- 8 売り買い */}
      <Chapter no={8} title={CHAPTERS[7]}>
        <Table
          no="8-1"
          title="素材のめやす"
          claim={`${MATERIALS.length}種。出にくい材料ほど、めやすの値段が高い（山札の1周ぶんの値打ちは、どの材料も同じ）。`}
          from="MATERIALS・DECK_SIZE・materialValue()・priceSteps()・STARTER.bag"
        >
          <table className="gr-t">
            <thead>
              <tr>
                <th scope="col">材料</th>
                <th scope="col" className="gr-l">まとめた材料</th>
                <th scope="col" className="gr-l">出どころ</th>
                <th scope="col">めやす</th>
                <th scope="col">市場の値段の段</th>
              </tr>
            </thead>
            <tbody>
              {MATERIALS.map((m) => (
                <tr key={m.id}>
                  <th scope="row">
                    <span className="gr-name">
                      <img src={materialArt(m.id)} width={36} height={36} alt="" />
                      <b>{m.name}</b>
                    </span>
                  </th>
                  <td className="gr-wrap">{m.holds}</td>
                  <td className="gr-left">
                    野鳥<small>山札{m.cards}枚</small>
                    {CROPS.some((c) => c.id === m.id) && (
                      <>
                        <br />畑
                      </>
                    )}
                    {STARTER.bag[materialKey(m.id)] ? (
                      <>
                        <br />
                        はじめの配りもの<small>{STARTER.bag[materialKey(m.id)]}つ</small>
                      </>
                    ) : null}
                  </td>
                  <td>{num(materialValue(m.id))}</td>
                  <td>{priceSteps(materialKey(m.id)).map(num).join("・")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Table>
        <Table no="8-2" title="市場" claim="ほかの人が売りに出したものを買い、自分のものを売りに出せる。" from="MARKET・marketFee()・priceSteps()">
          <KV
            rows={[
              ["値段の段（めやすに掛ける）", MARKET.steps.map((s) => `×${s}`).join("・"), "MARKET.steps"],
              ["手数料（売れたとき）", `${pct(MARKET.fee, 0)}（切り捨て、最低1コイン）`, "MARKET.fee"],
              ["同時に売りに出せる数", `${MARKET.maxListings}件`, "MARKET.maxListings"],
              ["受け取らずに持てる出品", `${MARKET.maxUnclaimed}件`, "MARKET.maxUnclaimed"],
              ["1回に出せる個数", MARKET.lots.map(String).join("・"), "MARKET.lots"],
              ["1回に出せる個数の上限", `${MARKET.maxQty}個`, "MARKET.maxQty"],
              ["売れずに戻るまで", `${MARKET.hours}時間`, "MARKET.hours"],
              ["1回に買える個数", `${MARKET.maxBuy}個`, "MARKET.maxBuy"],
            ]}
          />
          <table className="gr-t">
            <caption>料理の値段の段（1皿。コイン）</caption>
            <thead>
              <tr>
                <th scope="col">料理</th>
                {MARKET.steps.map((s) => (
                  <th key={s} scope="col">
                    ×{s}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {order.map((slug) => (
                <tr key={slug}>
                  <th scope="row">{dishName(slug)}</th>
                  {priceSteps(dishKey(slug)).map((p, i) => (
                    <td key={i}>{num(p)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Table>
        <Table
          no="8-3"
          title="売店（買う・売る）"
          claim="買うのは素材だけ。売る（買い取り）は素材・作物・料理で、めずらしい品は売れない。材料を買って作って売ると、どの料理でも損をする（G-123）。"
          from="STALL・stallPrice()・stallSellPrice()・stallLoop()"
        >
          <KV
            rows={[
              ["買う値段", `めやす × ${STALL.priceRate}`, "STALL.priceRate"],
              ["1人1日に買える数", `${STALL.perDay}個`, "STALL.perDay"],
              ["売る（買い取り）の値段", `めやす × ${STALL.sellRate}（切り捨て、最低1）`, "STALL.sellRate"],
              ["1人1日に売れる数", `${STALL.sellPerDay}個・受け取るコインは ${num(STALL.sellCoins)} まで`, "STALL.sellPerDay・STALL.sellCoins"],
            ]}
          />
          <table className="gr-t">
            <thead>
              <tr>
                <th scope="col" className="gr-l">品</th>
                <th scope="col">買う</th>
                <th scope="col">売る</th>
                <th scope="col">材料を買って作ったとき（材料・売る）</th>
              </tr>
            </thead>
            <tbody>
              {sellKeys.map((k) => {
                const dish = k.startsWith("d:");
                const loop = dish ? stallLoop(k.slice(2)) : null;
                return (
                  <tr key={k}>
                    <th scope="row">{dish ? dishName(k.slice(2)) : matName(k.slice(2))}</th>
                    <td>{dish ? "—" : num(stallPrice(k))}</td>
                    <td>{num(stallSellPrice(k))}</td>
                    <td>{loop ? `${num(loop.cost)}・${num(loop.sell)}` : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Table>
        <Table no="8-4" title="値段の式" claim="値段はすべて材料1枚のめやすから機械で出る。1品ずつ手で決めた値段は無い。" from="CARD_VALUE・DECK_SIZE・materialValue()・itemValue()">
          <KV
            rows={[
              ["材料のめやす", `${CARD_VALUE} × ${DECK_SIZE} ÷（${MATERIALS.length}種 × 山札の枚数）を丸める`, "materialValue()"],
              ["品のめやす", "素材・作物は材料のめやす、料理は料理のめやす（4-3）", "itemValue()"],
            ]}
          />
        </Table>
      </Chapter>

      {/* ---------------------------------------------------------------- 9 時短・ジュエル・広告 */}
      <Chapter no={9} title={CHAPTERS[8]}>
        <Table
          no="9-1"
          title="時短・ジュエル・広告"
          claim={`はじめのジュエル${TUTORIAL_JEWELS}つは、案内で全部使い切る数ちょうど。ジュエルの使い道は時短だけ。`}
          from="TUTORIAL_JEWELS・TUTORIAL_ERRAND・SKIP・jewelsForTip()・jewelsToFinish()・STARTER"
        >
          <KV
            rows={[
              ["はじめに配るジュエル", `${SKIP.starterJewels}つ（案内のはじめの1品と${TUTORIAL_ERRAND.name}を1回ずつ時短）`, "SKIP.starterJewels"],
              ["使い道", `時短: ジュエル1つで${SKIP.jewelMinutes}分すすむ（残りを切り上げ）`, "SKIP.jewelMinutes"],
              ["広告の時短", `1回${SKIP.adMinutes}分・1日${SKIP.adPerDay}回・見はじめて${SKIP.adMinMs / 1000}秒から`, "SKIP.adMinutes・adPerDay・adMinMs"],
              ["ジュエルの期限", `付いた日から${SKIP.jewelDays}日`, "SKIP.jewelDays"],
              ["投げ銭で付くジュエル", [100, 500, 1000, 10000].map((y) => `¥${num(y)}→${jewelsForTip(y)}`).join("・"), "jewelsForTip()"],
              ["はじめの配りもの", `${STARTER.coins}コイン・${Object.entries(STARTER.bag).map(([k, n]) => `${matName(k.slice(2))}${n}`).join("・")}`, "STARTER"],
              ["遊べる島", G.GAME_ISLAND, "GAME_ISLAND"],
              ["公開", G.GAME_PUBLIC ? "公開中" : "公開前", "GAME_PUBLIC"],
            ]}
          />
        </Table>
      </Chapter>

      {/* ---------------------------------------------------------------- 10 島と歩き */}
      <Chapter no={10} title={CHAPTERS[9]}>
        <Table no="10-1" title="縮尺・カメラ・歩く" claim="島の大きさと歩く速さは、島の定義（layout.ts）の定数から（G-130〜G-133）。" from="components/game/layout.ts">
          <KV
            rows={[
              ["主人公の背", `${L.AVATAR_H} 単位`, "AVATAR_H"],
              ["建物の背の帯", `家 ${L.BUILD_H.house.join("〜")}・名所 ${L.BUILD_H.landmark.join("〜")} 単位`, "BUILD_H"],
              ["木と街灯の背（主人公の背の倍）", `木 ${L.PROP_H.tree.join("〜")}・街灯 ${L.PROP_H.lamp.join("〜")}`, "PROP_H"],
              ["絵の細かさの下限", `${L.ART_PX_PER_UNIT} px/単位`, "ART_PX_PER_UNIT"],
              ["寄りの横幅（スマホ）", `主人公 ${L.ACROSS} 人ぶん`, "ACROSS"],
              ["寄りの縦（広い画面）", `${L.SPAN_H_NEAR} 単位`, "SPAN_H_NEAR"],
              ["スマホとみなす幅", `${L.PHONE_MAX}px 未満`, "PHONE_MAX"],
              ["引きの倍率の下限", `${L.FAR_MIN} px/単位`, "FAR_MIN"],
              ["歩く速さ", `${L.WALK_SPEED} 単位/秒`, "WALK_SPEED"],
              ["遊び場の札が出る近さ", `${L.REACH}・かまどの広場 ${L.REACH_KITCHEN}・畑 ${L.REACH_FARM} 単位`, "REACH・REACH_KITCHEN・REACH_FARM"],
              ["住人と話せる近さ", `${L.TALK_REACH} 単位`, "TALK_REACH"],
              ["引き↔寄りの切り替え", `${L.TRANSITION_MS} ミリ秒`, "TRANSITION_MS"],
            ]}
          />
        </Table>
        <Table no="10-2" title="歩く時間と街並み" from="WALK_SEC・STREET">
          <div className="gr-auto">
            <h3 className="gr-h3">
              歩く時間（秒）<small className="gr-code">WALK_SEC</small>
            </h3>
            <Auto name="WALK_SEC" value={L.WALK_SEC as unknown as Json} />
          </div>
          <div className="gr-auto">
            <h3 className="gr-h3">
              街並み<small className="gr-code">STREET</small>
            </h3>
            <Auto name="STREET" value={L.STREET as unknown as Json} />
          </div>
        </Table>
        <Table no="10-3" title="ほかの人が近景を歩く（リアルタイム）" claim="キャラクターを持つ人の位置を書く間と読む間。時間はミリ秒。" from="components/game/walkers.ts の WALK">
          <Auto name="WALK" value={WALK as unknown as Json} />
        </Table>
      </Chapter>

      {/* ---------------------------------------------------------------- 11 そのほかの定数 */}
      <Chapter no={11} title={CHAPTERS[10]}>
        <p className="gr-claim">
          {rest.length ? "上の章に載っていない定数。足された定数は、ここに形のまま出る。" : "上の章に載っていない定数は、いまは無い。"}
        </p>
        {rest.map(([k, v]) => (
          <div key={k} className="gr-auto">
            <h3 className="gr-h3">
              {REST_LABEL[k]?.name ?? k}
              {REST_LABEL[k] && <small className="gr-code">{k}</small>}
            </h3>
            {REST_LABEL[k] && <p className="gr-claim">{REST_LABEL[k].note}</p>}
            <div className="gr-scroll">
              <Auto name={k} value={v} />
            </div>
          </div>
        ))}
        <p className="gr-from">出所: content/game.ts の書き出しのうち、1〜10章に載っていないもの</p>
      </Chapter>
    </div>
  );
}
