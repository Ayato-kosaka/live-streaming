/**
 * **買う所の「足りない」と、効いているアプリの印が、どの施設でも同じか。**（`ui/buy4.tsx`・`screens/place/buffs4.tsx`）
 *
 *     node site/selftest/gamev4_buy_selftest.mjs
 *     BREAK=petbuy node site/selftest/gamev4_buy_selftest.mjs     # わざと壊して赤にする
 *
 * | 足 | 何を見るか |
 * | --- | --- |
 * | short | コインが0の人・ジュエルの足りない人が、買う所の全部で「◯◯が足りません・あと◯」を読める（幅 360 でボタンからはみ出さない） |
 * | use | 買う操作を出すボタンは `Buy4` だけ。残高と比べる `disabled` と、足りない字を手で書いていない |
 * | buff | 3つのアプリが効いている人に、口の言う効く施設（`shop.buffs[].places`）の全部で、名前と「あと◯回」が出る |
 *
 * 終了コード: 0 = 通った／1 = 落ちた／2 = 見張れない。
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { SCREENS, bundle4, chrome4 } from "./browser4.mjs";
import { SITE, ast, read, report, stage4, stop, textOf, ts, walk } from "./parts4.mjs";
import { views4 } from "./views4.mjs";

const V4 = "components/game/v4";
const P = `${V4}/screens/place`;
const { views } = await views4(["poor", "stall", "full", "buffs", "bought"]);
/** ジュエルを1つだけ持っていて、待ちを終えるには3つ要る人（どちらの数も口の欄） */
const thin = (v) => ({ ...v, boost: { ...v.boost, jewels: { n: 1, debt: 0, nextExpiry: null }, trips: Object.fromEntries(Object.keys(v.boost.trips).map((k) => [k, 3])), edit: v.boost.edit && 3 } });
const DATA = { poor: views.poor, stall0: { ...views.stall, coins: 0 }, bought0: { ...views.bought, coins: 0 }, jewelTrip: thin(views.stall), jewelEdit: thin(views.full) };

/** 買う所の全部: [画面, 状態, 押すもの（css か、ボタンの字）, 何が足りないか, 足りない数] */
const BUYS = [
  ["Store4", "poor", ['[aria-label="食材"] button'], "コイン"],
  ["Store4", "poor", ['[data-shelf="apps"] button'], "コイン"],
  ["RecipeShop4", "poor", ['[data-shelf="recipe"] .u4-cell'], "コイン"],
  ["RecipeShop4", "bought0", ['[data-shelf="trip"] .u4-cell'], "コイン"],
  ["RecipeShop4", "poor", ['[data-shelf="dish"] .u4-cell'], "コイン"],
  ["PetHouse4", "pet0", ["迎える"], "コイン"],
  ["MarketPlace4", "stall0", [".u4-cell"], "コイン"],
  ["Station4", "jewelTrip", [], "ジュエル"],
  ["EditRoom4", "jewelEdit", [], "ジュエル"],
];
/* 飼える枠が空いているのに、コインが無い人 */
DATA.pet0 = { ...views.poor, pet: { ...views.poor.pet, price: views.poor.pet.price ?? 1000 } };

/** ページの中で走る（字のまま渡る） */
async function drive(scenes) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const out = [];
  for (const [name, state, taps] of scenes) {
    window.put(name, state, {});
    await wait(60);
    for (const t of taps) {
      const el = /^[.[]/.test(t) ? document.querySelector(t) : [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === t);
      el?.click();
      await wait(60);
    }
    out.push(
      [...document.querySelectorAll(".u4-btn[data-spend4]")].map((b) => {
        const r = document.createRange();
        r.selectNodeContents(b);
        return { text: b.textContent, off: b.disabled, spill: r.getBoundingClientRect().width > b.getBoundingClientRect().width || b.getBoundingClientRect().right > innerWidth };
      }),
    );
  }
  return out;
}

const OPS = /"(?:shop\.buy|market\.buy|recipe\.buy|shelf\.trip|shelf\.dish|pet\.adopt|boost\.jewel)"/;
const FILES = readdirSync(join(SITE, V4), { recursive: true })
  .map((f) => String(f).replaceAll("\\", "/"))
  .filter((f) => /^(?:screens|ui)\/.*\.tsx$/.test(f) && f !== "ui/buy4.tsx" && !/Bench/.test(f))
  .sort();
const found = new Map();
/** 手で書いた「買うボタン」 */
function hands(rel, src) {
  const key = `${rel}\0${src}`;
  if (!found.has(key)) {
    const out = [];
    let ops = 0;
    let buy = 0;
    walk(ast(rel, src), (x) => {
      if (ts.isStringLiteral(x) && OPS.test(`"${x.text}"`)) ops++;
      if ((ts.isStringLiteralLike(x) || ts.isJsxText(x)) && /コイン不足|ジュエル不足|(?:コイン|ジュエル)が足りません/.test(x.text)) out.push(`足りない字「${x.text.trim()}」`);
      if (!ts.isJsxOpeningElement(x) && !ts.isJsxSelfClosingElement(x)) return;
      const tag = x.tagName.getText();
      if (tag === "Buy4") buy++;
      if (tag !== "button") return;
      for (const a of x.attributes.properties.filter(ts.isJsxAttribute)) {
        const s = a.initializer?.getText() ?? "";
        if (a.name.getText() === "onClick" && OPS.test(s)) out.push("買う操作を、ただの button から送る");
        if (a.name.getText() === "disabled" && /\b(?:coins|jewels)\b/.test(s)) out.push(`残高と比べる disabled（${s}）`);
      }
    });
    if (ops && !buy) out.push("買う操作があるのに Buy4 が無い");
    found.set(key, out);
  }
  return found.get(key);
}

await report({
  title: "買う所の「足りない」と、効いているアプリの印",
  legs: ["short", "use", "buff"],
  run: async (swap) => {
    const bad = { short: [], use: [], buff: [] };
    let n = 0;
    const [got] = await chrome4(bundle4(SCREENS, { swap }), [[360, 740]], drive, { data: DATA, arg: BUYS });
    BUYS.forEach(([name, state, taps, what], i) => {
      const where = `${name}・${taps.join() || state}`;
      const lack = got[i].filter((b) => new RegExp(`^${what}が足りませんあと[\\d,]+$`).test(b.text));
      n += 2;
      if (!lack.length || lack.some((b) => !b.off)) bad.short.push(`${where}: 「${what}が足りません・あと◯」が無い（${got[i].map((b) => b.text).join("・") || "買うボタンが無い"}）`);
      for (const b of lack) if (b.spill) bad.short.push(`${where}: 字がボタンか画面からはみ出す`);
    });
    for (const f of FILES) {
      const rel = `${V4}/${f}`;
      n++;
      for (const w of hands(rel, swap.get(rel) ?? read(rel))) bad.use.push(`${f}: ${w}`);
    }
    /* 効く施設の全部に印 */
    const S = stage4({ swap, stub: { "@/lib/auth": { useAuth: () => ({ user: null, token: async () => null }) } } });
    const { BoardView4 } = S.load(`${P}/buffs4.tsx`);
    const { appBySlug } = S.load("content/apps.ts");
    const AT = { busstop: "Station4" };
    /* 店と塔は、島の中の遊び（枠の頭が無い）。印の部品を自分で置いているかと、その印の字を見る */
    const PLAY = { tower: `${V4}/world/photo/Photo4.tsx`, diner: `${V4}/world/gourmet/Layer.tsx` };
    const { Buffs4 } = S.load(`${P}/buffs4.tsx`);
    const no = () => {};
    for (const b of views.buffs.shop.buffs) {
      if (!b.active || !b.places?.length) stop(`${b.app} が効いていない（状態 buffs）`);
      for (const place of [...b.places, "store"]) {
        const play = PLAY[place];
        if (play && !(swap.get(play) ?? read(play)).includes(`<Buffs4 place="${place}" view={view} />`)) bad.buff.push(`${place}: 島の中の遊びが、効いているアプリの印を置いていない`);
        const file = place === "store" ? "Store4" : (AT[place] ?? (play ? null : stop(`${place} の画面をこの検査が知らない`)));
        const el = play ? S.h(Buffs4, { place, view: views.buffs }) : S.h(S.load(`${P}/${file}.tsx`).default, { view: views.buffs, street: null, busy: false, send: no, api: {}, notice: no, onBack: no, onRoute: no, onEat: no, depart: no });
        const text = textOf(S.html(S.h(BoardView4.Provider, { value: views.buffs }, el)));
        n++;
        const name = appBySlug(b.app).name;
        if (!new RegExp(`${name}\\s*あと${b.active.left}回`).test(text)) bad.buff.push(`${place}: ${name} が効いているのに、名前と「あと${b.active.left}回」が無い`);
      }
    }
    return { ...bad, n };
  },
  least: 60,
  controls: [
    ["petbuy", "short", `${P}/PetHouse4.tsx`, 'cur="coin" label="迎える" busy={busy} onBuy={() => setAsking(true)}', 'cur="coin" label="迎える" busy={busy} shut onBuy={() => setAsking(true)}'],
    ["byhand", "use", `${P}/PetHouse4.tsx`, '<Buy4 price={price} have={view.coins} cur="coin" label="迎える" busy={busy} focus onBuy=', '<button type="button" className="u4-btn" data-spend4="" disabled={busy} onClick='],
    ["toweronly", "buff", `${P}/facility4.tsx`, "<Buffs4 place={place} />", '{place === "tower" ? <Buffs4 place={place} /> : null}'],
    ["notower", "buff", `${V4}/world/photo/Photo4.tsx`, '<Buffs4 place="tower" view={view} />', "null"],
    ["noshop", "buff", `${V4}/world/gourmet/Layer.tsx`, '<Buffs4 place="diner" view={view} />', "null"],
  ],
});
