"use client";

import type { ReactNode } from "react";
import * as G from "@/content/game";
import {
  ORDERS,
  CARD_VALUE,
  DECK_SIZE,
  DISH_MARKUP,
  ERRAND_TIERS,
  GAME_RECIPES,
  MARKET,
  MARKET_MARGIN,
  MASTERY_SPEEDUP,
  MASTERY_STEPS,
  MATERIALS,
  QUEST,
  RECIPE_PRICE_FACTOR,
  RECIPE_STARS_TO_UNLOCK,
  SKIP,
  STARTER,
  STOVES,
  TUTORIAL_ERRAND,
  TUTORIAL_JEWELS,
  orderPrice,
  cheapestInputs,
  dishKey,
  dishValue,
  inputValue,
  jewelsForTip,
  marketMargin,
  materialKey,
  materialValue,
  plotOrder,
  priceSteps,
  questDishes,
  questGoal,
  questScale,
  recipeGate,
  recipeOrder,
  recipePrice,
  type MaterialId,
  type Plot,
  type QuestNeed,
} from "@/content/game";
import { recipeBySlug } from "@/content/recipes";
import { countryNameBySlug } from "@/content/countries";
import { dishArt, gameSize, hasGameArt, materialArt } from "@/components/game/art";
import { WALK } from "@/components/game/walkers";
import "./gamerules.css";

/**
 * **島のくらしの決まりの表**（管理者だけ。決定の記録 0062）。
 *
 * ## 写しを持たない
 *
 * どの数も `content/game.ts` の定数と式を**その場で**読んで組む。字に数を書き写さない——数が変われば、
 * 次の書き出しで表も変わる。表の下の「出所」は、その表を組んだ定数と式の名前（`game.ts` で探せる名前）。
 *
 * ## 型から表を組む（足した定数も出る）
 *
 * 決まった表（1〜9）に載せた定数は `SHOWN` に名前を持つ。**`game.ts` が書き出す値のうち、`SHOWN` に無いもの**
 * （ペット・畑など、あとから足された定数）は、最後の「そのほかの定数」に、値の形から組んだ表で出る
 * （行の並び → 欄つきの表、組 → 名前と値の表、数・字 → 1行）。表を足し忘れても、面から消えない。
 */

/** 決まった表に載せた定数の名前。ここに無い書き出しの値は「そのほかの定数」に出る */
const SHOWN = new Set([
  "GAME_ISLAND",
  "GAME_PUBLIC",
  "MATERIALS",
  "DECK_SIZE",
  "GAME_RECIPES",
  "CARD_VALUE",
  "DISH_MARKUP",
  "MARKET_MARGIN",
  "RECIPE_PRICE_FACTOR",
  "ORDERS",
  "RECIPE_STARS_TO_UNLOCK",
  "ERRAND_TIERS",
  "MASTERY_STEPS",
  "MASTERY_SPEEDUP",
  "STOVES",
  "QUEST",
  "PLOTS",
  "MARKET",
  "TUTORIAL_JEWELS",
  "SKIP",
  "TUTORIAL_ERRAND",
  "STARTER",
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
      <h2 className="gr-h">
        <span className="gr-no">表{no}</span>
        {title}
      </h2>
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

function needWord(n: QuestNeed): ReactNode {
  return n.kind === "dish" ? (
    <span className="gr-use">
      {dishArt(n.slug) && <img src={dishArt(n.slug)} width={22} height={22} alt="" />}
      {dishName(n.slug)}×{n.count}皿
    </span>
  ) : (
    <span className="gr-use">{tierName(n.tier)}×{n.count}回</span>
  );
}

/** 絵の目録の1枚（無ければ null）。**無い絵を、似た絵で埋めて見せない**（どの絵が足りないかを、この面で見る） */
const artOf = (key: string) => (hasGameArt(key) ? (gameSize(key)?.src ?? null) : null);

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
 * 表10 の定数の、日本語の名前・単位・意味（レビュー r3 requests「内部の名前のまま生の表で並ぶ」）。
 * 載っていない定数は、これまでどおり形のまま出る（足したら、ここに1行足す）
 */
const REST_LABEL: Record<string, { name: string; note: string; pct?: boolean }> = {
  RARE_ITEMS: { name: "めずらしい品", note: "おつかいで、まれに持ち帰る品。売れない。きせかえ小屋で手に持つか頭にのせる。" },
  RARE_CHANCE: { name: "めずらしい品の出る確率（おつかい1回）", note: "長く出かけるほど出やすい。まだ持っていない品から選ぶ。", pct: true },
  PETS: { name: "ペット屋の子", note: "コインで迎える。値段は一度きり。きせかえ小屋で選ぶと、いっしょに歩く。" },
  PLOTS_DRAWN: { name: "絵のある建物（置く順に入るもの）", note: "建った絵がある建物だけが、島に置かれる。" },
  DISH_CAP: { name: "料理ごとに持てる数（皿）", note: "これに届いた料理は、かまどで作れない（「もう持ちきれないよ」）。注文に納めるか、市場で売ると、また作れる。" },
  WALK: { name: "リアルタイム（ほかの人が近景を歩く）", note: "キャラクターを持つ人の位置を書く間と読む間。時間はミリ秒。" },
  STALL: { name: "売店（素材を売る）", note: "めやすに掛ける値段と、1人が1日に買える素材の数。" },
  CROPS: { name: "畑で育つ作物", note: "植えた材料が、しばらくして増えて返る。" },
  FARM: { name: "畑の決まり", note: "待ち時間の値打ち・返る数・豊作・肥料。" },
  FIELDS: { name: "畑の区画と、開く条件", note: "島のみんなの収穫の回数で、次の区画が開く。" },
  WEAR_RANGE: { name: "手に持つ品の、置ける範囲", note: "姿の枠に対する割合（横・縦・大きさ）。" },
  WEAR_DEFAULT: { name: "手に持つ品の、はじめの位置", note: "姿の枠に対する割合。" },
  WEAR_HEAD: { name: "頭にのせる品の、はじめの位置", note: "姿の枠に対する割合。" },
};

/** 遊ぶ人に関わらない、内部の値（数えの欄の名前など）。表10 に出さない（レビュー r6 requests） */
const HIDE = new Set(["PLACED_KEY"]);

/**
 * 表ごとの欄の名前。同じ欄の名前でも、表によって意味が違うもの（手に持つ品の `s` は大きさ。おつかいの `s` は小冒険）。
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
  if (plot) return { name: plot.name, src: gameSize(`${id}:built`)?.src ?? "" };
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

export default function GameRules() {
  const order = recipeOrder();
  const quest = questDishes();
  const plots = plotOrder();
  const PEOPLE = [1, 3, 10, 25];
  const SCALE_AT = [1, 2, 3, 5, 7, 10, 25, 40, QUEST.scale.maxPeople];
  const rest = [
    ...Object.entries(G as unknown as Record<string, unknown>).filter(([k, v]) => !SHOWN.has(k) && !HIDE.has(k) && typeof v !== "function"),
    /* リアルタイムの歩く人の定数は `game.ts` ではなく `walkers.ts` が持つ（ここにも載せる。レビュー r6 requests） */
    ["WALK", WALK],
  ] as [string, Json][];

  return (
    <div className="gr">
      <nav className="gr-toc" aria-label="表の一覧">
        <ol>
          <li><a href="#t1">材料</a></li>
          <li><a href="#t2">おつかいと出やすさ</a></li>
          <li><a href="#t3">料理とレシピ</a></li>
          <li><a href="#t4">熟練</a></li>
          <li><a href="#t5">かまど</a></li>
          <li><a href="#t6">建設クエスト</a></li>
          <li><a href="#t7">値段の式</a></li>
          <li><a href="#t8">市場</a></li>
          <li><a href="#t9">ジュエル・時短・はじめ</a></li>
          <li><a href="#t10">そのほかの定数</a></li>
        </ol>
      </nav>

      <Table
        no="1"
        title="材料"
        claim={`${MATERIALS.length}種。出にくい材料ほど、めやすの値段が高い（山札の1周ぶんの値打ちは、どの材料も同じ）。レア度は、山札の枚数の少ない順に付けた目印。`}
        from="MATERIALS・DECK_SIZE・materialValue()・priceSteps()・STARTER.bag"
      >
        <table className="gr-t">
          <thead>
            <tr>
              <th scope="col">材料</th>
              <th scope="col" className="gr-l">まとめた材料</th>
              <th scope="col" className="gr-l">出どころ</th>
              <th scope="col">レア度</th>
              <th scope="col">1枚の確率</th>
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
                  小鳥のおつかい<small>山札{m.cards}枚</small>
                  {STARTER.bag[materialKey(m.id)] ? (
                    <>
                      <br />
                      はじめの配りもの<small>{STARTER.bag[materialKey(m.id)]}つ</small>
                    </>
                  ) : null}
                </td>
                <td>{"★".repeat(rarity(m.cards))}</td>
                <td>
                  {pct(m.cards / DECK_SIZE)}
                  <small>（{m.cards}/{DECK_SIZE}）</small>
                </td>
                <td>{num(materialValue(m.id))}</td>
                <td>{priceSteps(materialKey(m.id)).map(num).join("・")}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Table>

      <Table
        no="2"
        title="おつかいと出やすさ"
        claim={`持ち帰る材料は運ではなく、${DECK_SIZE}枚の山札を順にめくる。どの材料も1周ごとに決まった枚数が必ず出る。`}
        from="ERRAND_TIERS・MATERIALS.cards・DECK_SIZE・errandHaul()・cardAt()"
      >
        <table className="gr-t">
          <thead>
            <tr>
              <th scope="col">長さ</th>
              <th scope="col">かかる時間</th>
              <th scope="col">持ち帰る枚数</th>
              <th scope="col">お礼のコイン</th>
              <th scope="col">1時間あたりの枚数</th>
              <th scope="col">1回の材料のめやすの値打ち</th>
            </tr>
          </thead>
          <tbody>
            {ERRAND_TIERS.map((t) => (
              <tr key={t.id}>
                <th scope="row"><b>{t.name}</b></th>
                <td>{minutes(t.minutes)}</td>
                <td>{t.cards}枚</td>
                <td>{t.coins[0] === t.coins[1] ? t.coins[0] : `${t.coins[0]}〜${t.coins[1]}`}</td>
                <td>{(t.cards / (t.minutes / 60)).toFixed(1)}</td>
                <td>{num(t.cards * CARD_VALUE)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table className="gr-t gr-matrix">
          <caption>1回のおつかいで持ち帰る、材料ごとのめやすの数（枚数 × 1枚の確率）</caption>
          <thead>
            <tr>
              <th scope="col">材料</th>
              <th scope="col">レア度</th>
              <th scope="col">1枚の確率</th>
              {ERRAND_TIERS.map((t) => (
                <th key={t.id} scope="col">{t.name}（{t.cards}枚）</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[...MATERIALS].sort((a, b) => a.cards - b.cards).map((m) => (
              <tr key={m.id}>
                <th scope="row">
                  <span className="gr-name">
                    <img src={materialArt(m.id)} width={28} height={28} alt="" />
                    {m.name}
                  </span>
                </th>
                <td>{"★".repeat(rarity(m.cards))}</td>
                <td>{pct(m.cards / DECK_SIZE)}</td>
                {ERRAND_TIERS.map((t) => (
                  <td key={t.id}>{((t.cards * m.cards) / DECK_SIZE).toFixed(2)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Table>

      <Table
        no="3"
        title="料理とレシピ"
        claim={`料理のめやすは材料のめやすから決まる。市場で材料をいちばん安く買って作り、住人の注文にとどけると ${pct(MARKET_MARGIN[0], 0)}〜${pct(MARKET_MARGIN[1], 0)} の儲け。`}
        from="GAME_RECIPES・recipeOrder()・inputValue()・dishValue()・orderPrice()・cheapestInputs()・marketMargin()・recipePrice()・recipeGate()・questDishes()"
      >
        <table className="gr-t gr-t3">
          <thead>
            <tr>
              <th scope="col">並び</th>
              <th scope="col" className="gr-l">料理</th>
              <th scope="col" className="gr-l">材料</th>
              <th scope="col">調理時間</th>
              {/* 材料のめやすは料理のめやすの下に小さく（欄を1つ減らし、1280 で横に送らずに収める。レビュー carry admin） */}
              <th scope="col">料理のめやす</th>
              <th scope="col">注文のお礼</th>
              <th scope="col">市場で買って作る儲け</th>
              <th scope="col">レシピの値段</th>
              <th scope="col" className="gr-l">レシピ屋に並ぶ条件</th>
            </tr>
          </thead>
          <tbody>
            {order.map((slug, i) => {
              const r = GAME_RECIPES.find((x) => x.slug === slug)!;
              const gate = recipeGate(slug);
              const m = marketMargin(slug);
              const ok = m >= MARKET_MARGIN[0] && m <= MARKET_MARGIN[1];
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
                    <small>（材料 {num(inputValue(slug))}）</small>
                  </td>
                  <td>{num(orderPrice(slug))}</td>
                  <td className={ok ? undefined : "gr-bad"}>
                    {pct(m)}
                    <small>（材料 {num(cheapestInputs(slug))}）</small>
                  </td>
                  <td>{r.starter ? "0（はじめから）" : num(recipePrice(slug))}</td>
                  <td className="gr-wrap">
                    {r.starter
                      ? "はじめから持っている"
                      : quest.has(slug)
                        ? "なし（建設クエストの料理）"
                        : gate
                          ? `${dishName(gate)}を★${RECIPE_STARS_TO_UNLOCK}（${MASTERY_STEPS[RECIPE_STARS_TO_UNLOCK - 1]}回）まで作る`
                          : "条件なし"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </Table>

      <Table
        no="4"
        title="熟練"
        claim={`作った回数で★が増え、調理時間が縮む。材料の数とできる皿は変わらない。次のレシピが並ぶのは、前の料理が★${RECIPE_STARS_TO_UNLOCK}のとき。`}
        from="MASTERY_STEPS・MASTERY_SPEEDUP・RECIPE_STARS_TO_UNLOCK・masteryStars()・cookMinutes()"
      >
        <table className="gr-t">
          <thead>
            <tr>
              <th scope="col">★</th>
              <th scope="col">作った回数</th>
              <th scope="col">調理時間の縮み</th>
            </tr>
          </thead>
          <tbody>
            {MASTERY_STEPS.map((n, i) => (
              <tr key={n} className={i + 1 === RECIPE_STARS_TO_UNLOCK ? "gr-mark" : undefined}>
                <th scope="row">{"★".repeat(i + 1)}</th>
                <td>{n}回</td>
                <td>{pct(MASTERY_SPEEDUP[i + 1], 0)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Table>

      <Table
        no="5"
        title="かまど"
        claim="島ぜんぶで受け取った料理（どの料理でも）の累計で開く。開いたかまどは、だれでも自分の1口として使える。"
        from="STOVES・metricCount()・isOpen()"
      >
        <table className="gr-t">
          <thead>
            <tr>
              <th scope="col">#</th>
              <th scope="col" className="gr-l">かまど</th>
              <th scope="col">絵（目録）</th>
              <th scope="col">開く条件（島ぜんぶの料理）</th>
              <th scope="col">鍵</th>
            </tr>
          </thead>
          <tbody>
            {STOVES.map((s, i) => (
              <tr key={s.id}>
                <td>{i + 1}</td>
                <th scope="row">
                  <b>{s.name}</b>
                </th>
                <td>
                  <span className="gr-arts">
                    <Art src={artOf(`${s.id}:closed`)} label="開く前" />
                    <Art src={artOf(`${s.id}:open`)} label="開いた" />
                  </span>
                </td>
                <td>{s.goal ? `${num(s.goal.count)}皿` : "はじめから"}</td>
                <td className="gr-src">{s.id}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Table>

      <Table
        no="6"
        title="建設クエスト"
        claim={`見た順に、最初の受け取りの日から${QUEST.placeEveryDays}日ごとに1つ島に置く。要る数は「基準の数 × 置いたときの人数の係数」。料理は届けて使い切る。`}
        from="PLOTS・plotOrder()・plotDueAt()・QuestNeed・questNeeds()・questScale()・questGoal()・QUEST・public/game/art.json（絵）"
      >
        <p className="gr-tally">
          置く日は、島で最初に料理かおつかいを受け取った日から。「◯人の島」は、置いたときの人数で要る数（条件と同じ並び）。
          <br />
          絵: 建つ前 {plots.filter((p) => plotArts(p).before).length}/{plots.length}・建った{" "}
          {plots.filter((p) => plotArts(p).built).length}/{plots.length}。「絵がまだ」の建物は、島では足場の絵で出る
        </p>
        <table className="gr-t">
          <thead>
            <tr>
              <th scope="col">置く順</th>
              <th scope="col" className="gr-l">建物・見た配信・絵</th>
              <th scope="col">置く日</th>
              <th scope="col" className="gr-l">条件（基準の数）</th>
              {PEOPLE.map((n) => (
                <th key={n} scope="col">{n}人の島</th>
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
        <table className="gr-t">
          <caption>人数の係数（置いたときの直近{QUEST.activeDays}日に遊んだ人数。あとで人が増減しても変わらない）</caption>
          <thead>
            <tr>
              <th scope="col">人数</th>
              {SCALE_AT.map((n) => (
                <th key={n} scope="col">{n}人</th>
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
            ["料理の条件の基準の量（1軒ぶんの料理のめやすの合計）", `${num(QUEST.dishCoins)}コイン`, "QUEST.dishCoins"],
            ["おつかいの条件の基準の回数", ERRAND_TIERS.map((t) => `${t.name} ${QUEST.errands[t.id]}回`).join("・"), "QUEST.errands"],
            ["1品目に置く早い料理", `並びの頭から${QUEST.early}品（${order.slice(0, QUEST.early).map(dishName).join("・")}）`, "QUEST.early"],
            ["人数の係数の指数・上の端", `${QUEST.scale.exp}・${QUEST.scale.maxPeople}人`, "QUEST.scale"],
            ["遊んだ人を数える窓", `${QUEST.activeDays}日`, "QUEST.activeDays"],
            ["1回に届けられる皿", `${QUEST.maxDeliver}皿`, "QUEST.maxDeliver"],
            ["予定地を置く間隔", `${QUEST.placeEveryDays}日`, "QUEST.placeEveryDays"],
          ]}
        />
      </Table>

      <Table
        no="7"
        title="値段の式"
        claim="値段はすべて材料1枚のめやすから機械で出る。1軒ずつ・1品ずつ手で決めた値段は無い。"
        from="CARD_VALUE・DISH_MARKUP・RECIPE_PRICE_FACTOR・MARKET.fee・QUEST・materialValue()・dishValue()・recipePrice()・orderPrice()・questNeeds()・questGoal()"
      >
        <KV
          rows={[
            ["材料のめやす", `${CARD_VALUE} × ${DECK_SIZE} ÷（${MATERIALS.length}種 × 山札の枚数）を丸める`, "materialValue()"],
            [
              "料理のめやす",
              `材料のめやすの合計 ×（${DISH_MARKUP.base} + ${DISH_MARKUP.perMinute} × 調理時間の分。上限${DISH_MARKUP.maxMinutes}分）を丸める`,
              "dishValue()",
            ],
            ["注文のお礼（1皿）", `料理のめやす − 手数料（${pct(MARKET.fee, 0)}、切り捨て、最低1）`, "orderPrice()"],
            ["作物の注文のお礼", `作物のめやす × 個数 × ${ORDERS.crops.markup} を丸め − 手数料（${pct(MARKET.fee, 0)}、切り捨て、最低1）`, "cropOrderCoins()"],
            ["レシピの値段", `料理のめやす × ${RECIPE_PRICE_FACTOR} を10コイン単位に丸める。はじめの1品は0`, "recipePrice()"],
            ["建設クエストの料理の皿数（基準）", `${QUEST.dishCoins} ÷ 条件の料理の数 ÷ 料理のめやす を切り上げ（1皿以上）`, "questNeeds()"],
            ["人数の係数", `min(max(人数, 1), ${QUEST.scale.maxPeople}) の ${QUEST.scale.exp} 乗`, "questScale()"],
            ["その島で要る数", "基準の数 × 人数の係数 を切り上げ（1以上）", "questGoal()"],
            ["かまどの進み", "島ぜんぶで受け取った料理の累計（どの料理でも）", "metricCount()"],
          ]}
        />
      </Table>

      <Table
        no="8"
        title="市場"
        claim={`ほかの人が売りに出したものを買い、自分のものを売りに出せる。料理と作物は住人の注文の板（1日 料理${ORDERS.board}枚・作物${ORDERS.crops.cards}枚）にとどけると、お礼のコインが入る（1人1日${ORDERS.perDay}枚まで）。`}
        from="MARKET・ORDERS・MARKET_MARGIN・marketFee()・priceSteps()・cropOrderCoins()"
      >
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
            ["注文の板", `1日${ORDERS.board}枚・1人1日${ORDERS.perDay}枚までとどけられる（日本時間の朝4時で変わる）`, "ORDERS.board・ORDERS.perDay"],
            [
              "作物の注文",
              `料理の札の後ろに${ORDERS.crops.cards}枚。育てられる作物（手持ち1つ以上）のうち、手持ちが${ORDERS.crops.n[1]}個に届かないものを、手持ちより多く${ORDERS.crops.n[0]}〜${ORDERS.crops.n[1]}個`,
              "ORDERS.crops",
            ],
            ["買って作って売る儲けの幅", `${pct(MARKET_MARGIN[0], 0)}〜${pct(MARKET_MARGIN[1], 0)}`, "MARKET_MARGIN"],
          ]}
        />
        <table className="gr-t">
          <caption>料理の値段の段（1皿。コイン）</caption>
          <thead>
            <tr>
              <th scope="col">料理</th>
              {MARKET.steps.map((s) => (
                <th key={s} scope="col">×{s}</th>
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
        no="9"
        title="ジュエル・時短・はじめ"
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

      <section className="gr-sec" id="t10">
        <h2 className="gr-h">
          <span className="gr-no">表10</span>
          そのほかの定数
        </h2>
        <p className="gr-claim">
          {rest.length
            ? "上の表に載っていない定数。足された定数は、ここに形のまま出る。"
            : "上の表に載っていない定数は、いまは無い。"}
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
        <p className="gr-from">出所: content/game.ts の書き出しのうち、表1〜9に載っていないもの</p>
      </section>
    </div>
  );
}
