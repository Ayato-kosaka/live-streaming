/**
 * **品1つの見せ方（名前・絵・星・持っている数）が、どの画面でも同じか。**（`PickBar4`・`ui/item4.tsx`・知らせ・着せ替えの棚）
 *
 *     node site/selftest/gamev4_item_selftest.mjs
 *     BREAK=star node site/selftest/gamev4_item_selftest.mjs     # わざと壊して赤にする
 *
 * 同じ料理でも星が違えば値段も効き目も違うのに、選んだ品の帯に星が無い画面・持っている数が無い画面があり、受け取りの一覧は
 * 8種類で黙って切れていた。帯の値を渡し忘れるのは型検査が止める（`star`・`have` は省けない）。ここは、描いた字と絵を見る。
 *
 * | 足 | 何を見るか |
 * | --- | --- |
 * | pick | 品を選べる画面の全部で、選んだ品の帯に名前・絵・星・持っている数が、口の答えのとおりに出る |
 * | list | 受け取りの一覧の1つずつに名前・絵・星があり、入りきらない分を「ほか n 種類」と言う。`slice` で切って一覧を手で組んだ画面が無い |
 * | note | 品を手に入れた知らせに星があり、同じ名前でも星が違えば別の1枚になる（同じ星は1枚に足す） |
 * | hold | 着せ替えの「手に持つもの」の全部に名前が見える。空のときは、どうすれば並ぶかを全部言う |
 *
 * 終了コード: 0 = 通った／1 = 落ちた／2 = 見張れない。
 */
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { SCREENS, bundle4, chrome4 } from "./browser4.mjs";
import { SITE, ast, read, report, stage4, stop, ts, walk } from "./parts4.mjs";
import { views4 } from "./views4.mjs";

const V4 = "components/game/v4";
const P = `${V4}/screens/place`;
const { views } = await views4(["rich", "max", "stall", "bought"]);
const { rich, max, stall, bought } = views;
const bagN = (v, key) => v.bag.items.find((x) => x.key === key)?.n ?? 0;
const need = (x, say) => x ?? stop(`${say} が口の答えに無い`);
/** できあがりが13種類ある編集所（素材の棚をそのまま、仕上がりの欄に移す） */
const DONE = need(max.edit.media.length >= 13 ? max.edit.media.slice(0, 13) : null, "13種類の素材");
const doneView = (swept) => ({ ...max, edit: { ...max.edit, busy: [], queue: [], used: 0, done: { n: DONE.reduce((a, x) => a + x.n, 0), coins: 820, items: DONE }, tip: { ...max.edit.tip, swept } } });
/** 荷物が届いた乗り場・あげられる料理を持っている人（撮影の台の料理は、ご飯の印の無いものだけ） */
const landed = { ...stall, travel: { ...stall.travel, trips: stall.travel.trips.map((t) => ({ ...t, endsAt: stall.now - 1000, ready: true })) } };
const fed = { ...rich, pet: { ...rich.pet, dishes: rich.bag.items.filter((x) => x.tab === "dish").map((x) => ({ key: x.key, dish: x.id, star: x.star, n: x.n })) } };
const DATA = { rich, max, stall, bought, landed, fed, done: doneView(null), swept: doneView({ at: 1, n: 13 }), bare: { ...max, book: { ...max.book, parts: [], hand: [] } } };
const starred = rich.market.sell.findLast((x) => /^[dv]:/.test(x.key));
const cooked = rich.bag.items.filter((x) => x.tab === "dish");
const lot = need(stall.market.board[0], "市場に出ている品");
const buff = need(max.shop.buffs.find((b) => bagN(max, `b:${b.app}`) > 1), "2つ以上持っているアプリ");

/** 品を選ぶ所の全部: [画面, 状態, 押すもの, 帯に出るはずの { star, have }（null = 出ない）] */
const PICKS = [
  ["Store4", "rich", ['[aria-label="食材"] button'], { star: 0, have: rich.shop.foods[0].have }],
  ["Store4", "max", [`[data-shelf="apps"] li:nth-child(${max.shop.buffs.indexOf(buff) + 1}) button`], { star: 0, have: buff.have }],
  ["Store4", "rich", ["売る", "li:has(.u4-stars) > .u4-cell"], "any"],
  ["MarketPlace4", "stall", [".u4-grid .u4-cell"], { star: Number(/^[dv]:.*:(\d)$/.exec(lot.key)?.[1] ?? 0), have: bagN(stall, lot.key) }],
  ["MarketPlace4", "rich", ["売りに出す", `.u4-grid li:nth-child(${rich.market.sell.indexOf(starred) + 1}) .u4-cell`], { star: Number(starred.key.at(-1)), have: starred.n }],
  ["PetHouse4", "fed", [".pt5-dishes .u4-cell"], { star: cooked[0].star, have: cooked[0].n }],
  ["PetHouse4", "bought", ["迎える", ".pt5-cand:not(.is-home)"], { star: 0, have: null }],
  ["EditRoom4", "rich", [".er4-media .u4-cell, .u4-grid .u4-cell"], { star: rich.edit.media[0].star, have: rich.edit.media[0].n }],
  ["RecipeShop4", "rich", ['[data-shelf="recipe"] .u4-cell'], { star: 0, have: null, uses: true }],
  ["RecipeShop4", "rich", ['[data-shelf="dish"] .u4-cell'], { star: 0, have: null }],
];

/** ページの中で走る（字のまま渡る） */
async function drive({ picks, trip }) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const tap = async (t) => {
    const el = /^[.[a-z]/.test(t) ? document.querySelector(t) : [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === t);
    el?.click();
    await wait(60);
    return !!el;
  };
  const open = async (name, state, taps, more = {}) => {
    window.put(name, state, more);
    await wait(80);
    const miss = [];
    for (const t of taps) if (!(await tap(t))) miss.push(t);
    return miss;
  };
  const stars = (el) => el?.querySelectorAll(".u4-stars svg").length ?? 0;
  const lists = () =>
    [...document.querySelectorAll(".u4-gotlist")].map((ul) => ({
      more: ul.querySelector(".u4-gotlist-more")?.textContent ?? "",
      rows: [...ul.children].filter((li) => li.querySelector(".u4-cell")).map((li) => ({ name: li.querySelector("small")?.textContent.replace(/\s/g, "") ?? "", art: li.querySelector("img")?.getAttribute("src") ?? "", stars: stars(li), n: li.querySelector(".u4-count")?.textContent ?? "" })),
    }));
  const out = { picks: [], lists: {}, note: [], hold: null, bare: "" };
  for (const [name, state, taps] of picks) {
    const miss = await open(name, state, taps);
    const bar = document.querySelector(".pl4-pick");
    const on = document.querySelector('.u4-cell[aria-pressed="true"], .u4-cell.is-on');
    out.picks.push({ miss, name: bar?.querySelector(".pl4-pick-t > b")?.textContent.trim() ?? "", art: bar?.querySelector(".pl4-pick-art img")?.getAttribute("src") ?? "", stars: stars(bar), have: /^持っている\s*([\d,]+)$/.exec([...(bar?.querySelectorAll(".pl4-pick-sub > .u4-ph") ?? [])].map((x) => x.textContent).find((x) => x.startsWith("持っている")) ?? "")?.[1] ?? null, cell: stars(on), uses: [...(bar?.querySelectorAll(".pl4-uses > span") ?? [])].map((x) => x.textContent.trim()) });
  }
  await open("EditRoom4", "done", []);
  out.lists.できあがり = lists();
  window.NEXT = () => ({ ok: true, me: window.DATA.rich, got: { edit: { taken: { n: 13, coins: 820 } } } });
  await tap("仕上がったショートを受け取る");
  await wait(80);
  out.lists.編集所の受け取り = lists().slice(-1);
  localStorage.clear();
  window.NEXT = () => ({ ok: true, me: window.DATA.rich, got: { trip } });
  await open("Station4", "landed", [".pl4-foot .u4-btn"]);
  await wait(80);
  out.lists.乗り場の荷物 = lists();
  await open("Store4", "rich", []);
  for (const [star, n] of [[5, 2], [3, 1], [3, 1]]) window.push({ text: `チキンカレー +${n}`, art: "/x.webp", item: `d:x:${star}`, star });
  await wait(60);
  out.note = [...document.querySelectorAll(".u4-notice")].map((x) => `${stars(x)}/${x.textContent.trim()}`);
  const wear = { who: "in", game: "ok", shelf: null, self: "ayato", selfWait: false };
  await open("WearPanel", "max", ["手に持つもの"], wear);
  out.hold = [...document.querySelectorAll(".u4-grid > li, .wd-grid > li")].slice(1).map((li) => ({ aria: li.querySelector("button")?.getAttribute("aria-label") ?? "", name: li.querySelector(".wd-name")?.textContent.trim() ?? "" }));
  await open("WearPanel", "bare", ["手に持つもの"], wear);
  out.bare = document.querySelector(".wd-line")?.textContent ?? "";
  return out;
}

const FILES = readdirSync(join(SITE, V4), { recursive: true })
  .map((f) => String(f).replaceAll("\\", "/"))
  .filter((f) => /^(?:screens|ui)\/.*\.tsx$/.test(f) && f !== "ui/item4.tsx" && !/Bench/.test(f))
  .sort();
const found = new Map();
/** `〜.slice(0, n).map(… <li …)`: 残りを言わずに切って並べる一覧 */
function cuts(rel, src) {
  const key = `${rel}\0${src}`;
  if (!found.has(key)) {
    const out = [];
    walk(ast(rel, src), (x) => {
      if (!ts.isCallExpression(x) || !ts.isPropertyAccessExpression(x.expression) || x.expression.name.text !== "map") return;
      const cut = x.expression.expression;
      if (ts.isCallExpression(cut) && ts.isPropertyAccessExpression(cut.expression) && cut.expression.name.text === "slice" && cut.arguments[0]?.getText() === "0" && /<li\b/.test(x.arguments[0]?.getText() ?? "") && !/ほか/.test(src)) out.push(cut.getText().replace(/\s+/g, " "));
    });
    found.set(key, out);
  }
  return found.get(key);
}

await report({
  title: "品1つの見せ方（名前・絵・星・持っている数）",
  legs: ["pick", "list", "note", "hold"],
  run: async (swap) => {
    const bad = { pick: [], list: [], note: [], hold: [] };
    let n = 0;
    const trip = { city: need(stall.travel.trips[0]?.city, "出ている旅"), ride: "bus", coins: 40, xp: 5, rare: null, items: Object.fromEntries(rich.bag.items.filter((x) => /^[md]:/.test(x.key)).map((x) => [x.key, 1])) };
    const [got] = await chrome4(bundle4(SCREENS, { swap }), [[390, 844]], drive, { data: DATA, arg: { picks: PICKS, trip } });
    PICKS.forEach(([name, state, taps, want], i) => {
      const g = got.picks[i];
      const at = `${name}/${state} ${taps.join(" → ")}`;
      n += 4;
      if (g.miss.length) return bad.pick.push(`${at}: ${g.miss.join()} を押せない`);
      if (!g.name) bad.pick.push(`${at}: 帯に名前が無い`);
      if (!g.art) bad.pick.push(`${at}: 帯に絵が無い`);
      if (g.stars !== (want === "any" ? g.cell : want.star) || (want === "any" && !g.stars)) bad.pick.push(`${at}: 帯の星が ${g.stars}（棚は ${want === "any" ? g.cell : want.star}）`);
      if (want === "any" ? g.have === null : g.have !== (want.have === null ? null : want.have.toLocaleString("ja-JP"))) bad.pick.push(`${at}: 持っている数が ${g.have}（口は ${want.have}）`);
      if (want.uses && (!g.uses.length || g.uses.some((x) => !/^\d+\/\d+$/.test(x)))) bad.pick.push(`${at}: 材料が「持っている数/要る数」でない（${g.uses.join("・")}）`);
    });
    const WANT = { できあがり: DONE, 編集所の受け取り: DONE, 乗り場の荷物: Object.keys(trip.items).map((k) => rich.bag.items.find((x) => x.key === k)) };
    for (const [k, all] of Object.entries(WANT)) {
      const l = got.lists[k]?.[0];
      n += 2;
      if (!l) {
        bad.list.push(`${k}: 一覧が無い`);
        continue;
      }
      const rest = all.length - l.rows.length;
      if (rest > 0 && !l.more.includes(`ほか ${rest} 種類`)) bad.list.push(`${k}: ${all.length}種類のうち${l.rows.length}つだけで、残りを言わない`);
      l.rows.forEach((r, i) => {
        n++;
        if (!r.name || !r.art || r.stars !== (all[i].star || 0)) bad.list.push(`${k} ${i + 1}つ目: 名前「${r.name}」・絵${r.art ? "あり" : "なし"}・星${r.stars}（口は ${all[i].star || 0}）`);
        if (k !== "乗り場の荷物" && r.n !== (all[i].n > 1 ? String(all[i].n) : "")) bad.list.push(`${k} ${i + 1}つ目: 数が「${r.n}」（口は ${all[i].n}）`);
      });
    }
    for (const f of FILES) {
      const rel = `${V4}/${f}`;
      n++;
      for (const c of cuts(rel, swap.get(rel) ?? read(rel))) bad.list.push(`${f}: ${c} で切って、残りを言わない`);
    }
    /* 知らせ: 口の答えの差から作る字と、並んだ画 */
    n += 2;
    if (got.note.join() !== "5/チキンカレー +2,3/チキンカレー +2") bad.note.push(`星5が2つ・星3が1つずつ2回の知らせが ${got.note.join("｜")}`);
    const S = stage4({ swap });
    const { replyOf4 } = S.load(`${V4}/screens/reply4.ts`);
    const two = need(max.bag.items.filter((x) => x.star && x.tab === "dish").slice(0, 1)[0] ?? cooked[0], "料理");
    const after = { ...rich, bag: { ...rich.bag, items: [{ ...two, key: `${two.key}:a`, star: 5 }, { ...two, key: `${two.key}:b`, star: 2 }] } };
    const notes = replyOf4({ ...rich, bag: { ...rich.bag, items: [] } }, after, undefined).notices;
    if (notes.map((x) => x.star).join() !== "5,2" || new Set(notes.map((x) => x.item)).size !== 2) bad.note.push("品の知らせが、星と品の鍵を渡さない");
    n += got.hold.length + 1;
    if (!got.hold.length) bad.hold.push("手に持つものの一覧が無い");
    for (const h of got.hold) if (!h.name) bad.hold.push(`「${h.aria}」の名前が見えない`);
    for (const w of ["料理", "お店", "名所", "旅", "市場"]) if (!got.bare.includes(w)) bad.hold.push(`空のときに「${w}」の道を言わない（${got.bare}）`);
    return { ...bad, n };
  },
  least: 90,
  controls: [
    ["star", "pick", `${P}/EditRoom4.tsx`, "star={cur.star}", "star={null}"],
    ["have", "pick", `${P}/MarketPlace4.tsx`, "have={bagN(x.b.key)}", "have={null}"],
    ["cut", "list", `${V4}/ui/item4.tsx`, "{rest > 0 ?", "{rest > 99 ?"],
    ["merge", "note", `${V4}/ui/noticeQueue.ts`, "x.item === n.item && ", ""],
    ["noname", "hold", "components/wardrobe/WearPanel.tsx", '<span className="wd-name">{brName4(h.name.split("（")[0])}</span>', ""],
  ],
});
