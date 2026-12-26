#!/usr/bin/env node
/**
 * **画面 × 状態を全部描いて、押して、漏れの形を探す。**（ブラウザは使わない）
 *
 *     node site/selftest/gamev4_screens_matrix_selftest.mjs              # 全部の足と対照
 *     node site/selftest/gamev4_screens_matrix_selftest.mjs --why        # 当たりを、出た場所つきで全部並べる
 *     node site/selftest/gamev4_screens_matrix_selftest.mjs --write      # 控えから、もう当たらないものを消す（足しはしない）
 *     BREAK=star node site/selftest/gamev4_screens_matrix_selftest.mjs   # わざと壊して赤くする（名前は下の CONTROLS）
 *
 * 総点検で見つかった漏れの多くは、1つの画面だけを直して、同じ品・同じ理由を出すほかの画面を直し忘れた形だった。画面ごとの検査は、
 * 知っている画面しか見ないので、漏れた先を見つけられない。ここは**画面の1つの表**（`_render4/screens.mjs`。母数は型の並びから引く）
 * × **状態の表**（撮影の道具と同じもの + `_render4/states.mjs`）を、口の本物の答えで描き、札を替え、品を選び、ボタンを押した
 * 1枚ごとに、下の足を当てる。
 *
 * | 足 | 見るもの |
 * | --- | --- |
 * | rows | 画面の表に、行の無い画面・板・層が無い |
 * | throw | 開いても、押しても、落ちない |
 * | ids | 番号・`undefined`・空の絵が、そのまま出ない（壊れた形の書類 `_render4/shapes.mjs` でも） |
 * | item | 品に名前・絵・星。同じ品の絵は1つ。選ぶと名前が字で出る |
 * | deadend | 押せる所が在る・空の案内に行き先・閉じた施設へ送らない・押して何も起きないボタンが無い |
 * | buy・buff | 買えない理由の字が同じ形・使っているアプリが、効く施設の全部に出る |
 * | bought | 買って物語が始まった品が、買った所と図鑑に、名前・絵・次の1手で並ぶ |
 * | words | 同じことを1通りの字で言う |
 * | locked | 押せるボタンが「まだ始めていない趣味です。」と断られない（始めていない趣味のボタンは、出さないか、始め方を言う） |
 * | said | 字が名指すボタンが在って、押せる |
 * | after | 口まで届く操作をでたらめに続けても、落ちない・売り切れた品が売り台に残らない・同じ受け取りを2回言わない |
 *
 * いま在る当たりは `_render4/known.json` に、直す担当と理由つきで控える。**新しい当たりは赤。直ったのに控えに残っていても赤**
 * （`--write` で消せる。足すのは手で、理由を書いて）。効果（`useEffect`）と大きさは見えない。それはブラウザの検査が見る
 */
import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { open4, ROOT } from "./_render4/mat.mjs";
import { load, SCREENS, stage, wanted } from "./_render4/screens.mjs";
import { EACH, isCell, isHead, isTab, words } from "./_render4/legs.mjs";
import { shapes } from "./_render4/shapes.mjs";
import { canPress, flat, isButton, nameOf, nodes } from "./_render4/tiny.mjs";

const V = "site/components/game/v4/";
const P = `${V}screens/place/`;
/** [名前, 赤くなるはずの足, ファイル, 元の字, 置き換える字, 見る画面, 見る状態]。ファイルが null のものは、いま在る当たりを、控えから外すと赤になるかを見る */
const CONTROLS = [
  ["row", "rows", `${V}Isle4.tsx`, '| { kind: "landmark"; id: string };', '| { kind: "landmark"; id: string } | { kind: "diary" };', ["hud"], ["new"]],
  ["throw", "throw", `${P}Station4.tsx`, "export default function Station4({ view,", "export default function Station4({ view: { travel: { trips: [view] } },", ["travel"], ["new"]],
  ["id", "ids", `${P}facility4.tsx`, "      {brName4(name)}\n    </span>\n  );", "      {String(undefined)}\n    </span>\n  );", ["store"], ["new"]],
  ["star", "item", `${V}screens/Bag4.tsx`, "n={it.n} star={it.star}", "n={it.n}", ["bag"], ["max"]],
  ["dead", "deadend", `${P}Store4.tsx`, 'onClick={() => void act({ type: "buff.use", app: b.app })}', "onClick={() => undefined}", ["store"], ["life", "max"]],
  ["coins", "buy", `${P}RecipeShop4.tsx`, '<Buy4 price={sel.price} have={view.coins} cur="coin" label="買う" busy={busy} onBuy={() => void buy()} />', '<button type="button" className="u4-btn" disabled={view.coins < sel.price}>買う</button>', ["recipe"], ["poor-start"]],
  ["shut", "locked", `${P}Store4.tsx`, "shut={!b.open}", "shut={false}", ["store"], ["shut"]],
  ["buff", "buff", `${P}buffs4.tsx`, '(place === "all" || b.places?.includes(place as PlaceId4))', 'place === "all"', ["travel"], ["buffed"]],
  ["next", "bought", `${P}facility4.tsx`, "{r.go ? (", "{false ? (", ["hobby-travel-book"], ["bought"]],
  ["how", "words", `${V}ui/guide4.tsx`, "${lockLine4(road.view, shut)}", "まだ使えません", ["pet"], ["new"]],
  ["name", "said", `${P}bought4.tsx`, ': "物語を見る"', ': "くわしく"', ["hobby-gourmet-book"], ["dish-take"]],
  ["twice", "after", `${P}facility4.tsx`, "if (!r.ok) notice({ text: whyPlace4(r.why, body.type) });", "if (!r.ok) { notice({ text: whyPlace4(r.why, body.type) }); notice({ text: whyPlace4(r.why, body.type) }); }", ["market"], ["after"]],
];
const me = fileURLToPath(import.meta.url);
const only = process.env.BREAK;
const arg = new Set(process.argv.slice(2));
const die = (why) => (console.error(`見張れません: ${why}`), process.exit(2));
const wantedC = only ? (CONTROLS.find((c) => c[0] === only) ?? die(`BREAK=${only} という対照は無い`)) : null;
const swap = {};
if (wantedC?.[2]) {
  const [, , file, from, to] = wantedC;
  const text = readFileSync(`${ROOT}/${file}`, "utf8");
  if (text.split(from).length !== 2) die(`対照 ${only}: ${file} に元の字が1つだけ無い`);
  swap[file] = text.replace(from, () => to);
}
const limit = (list, i, id) => !wantedC?.[i] || wantedC[i].includes(id);

const hits = new Map();
let where = "";
const hit = (leg, screen, what, more) => {
  const k = `${leg} | ${screen} | ${what}`;
  const h = hits.get(k) ?? hits.set(k, { at: where, more: new Set() }).get(k);
  if (more) h.more.add(more);
};
const t0 = performance.now();
const sec = () => ((performance.now() - t0) / 1000).toFixed(1);
let screenNow = "";
process.on("unhandledRejection", (e) => hit("throw", screenNow, String(e?.message ?? e).slice(0, 120)));

/* ---------------------------------------------------------------- 行の無い画面 */
const rows = new Set(SCREENS.flatMap((s) => s.is));
for (const w of wanted((f, t) => swap[f] ?? t)) if (!rows.has(w)) hit("rows", w, "画面の表（_render4/screens.mjs）に行が無い");

const R = await load(await open4({ swap }), wantedC?.[5]);
const drawn = SCREENS.filter((s) => !s.none && limit(SCREENS, 5, s.id));
const said = words(hit);
let count = 0;
const buttons = (root) => [...nodes(root)].filter(isButton);
const find = (root, name) => buttons(root).find((b) => nameOf(b) === name);
/** 木をまるごと字にする（押して何かが替わったかを見る） */
const print = (n) => (typeof n === "string" ? n : `<${n.tag} ${Object.entries(n.props).map(([k, v]) => (typeof v === "string" || typeof v === "boolean" || typeof v === "number" ? `${k}=${v}` : "")).join(" ")}>${n.kids.map(print).join("")}</>`);

function snap(s, S, state, path, legs = Object.keys(EACH)) {
  count++;
  const x = { s, S, root: S.M.root, me: S.me, state, path, names: R.names };
  where = `${state}${path.length ? `・${path.join(" → ").replace(/\n/g, " ")}` : ""}`;
  for (const leg of legs) EACH[leg](x, (what, more) => hit(leg, s.id, what, more));
  if (legs.length > 1) said.add(x);
}
/** 押せたボタンの操作を口に聞き、まだ始めていない趣味だと断られないかを見る（趣味を全部は始めていない人だけ。同じ中身は1回） */
const asked = new Set();
async function shut(s, state, me, body) {
  const k = `${state} ${s.id} ${JSON.stringify(body)}`;
  if (me.hobbies.every((h) => h.open) || asked.has(k)) return;
  asked.add(k);
  const r = await (await R.view(state)).call(body);
  if (r.why === "locked") hit("locked", s.id, `押せるボタンが、まだ始めていない趣味だと断られる（${body.type}）`);
}
/** 画面の全部の札を開き、押せるものを1つずつ押す */
async function walk(s, who, state) {
  const fresh = async (path) => {
    const S = stage(R, s, who);
    for (const p of path) {
      const n = find(S.M.root, p);
      if (!n) return null;
      await S.M.press(n);
    }
    return S;
  };
  const go = async (path, used) => {
    const S = await fresh(path);
    if (!S) return;
    snap(s, S, state, path);
    const lists = [...new Set([...nodes(S.M.root)].filter(isTab).map((t) => t.up))];
    if (lists[used]) {
      for (const n of [...nodes(lists[used])].filter(isTab).map(nameOf)) await go([...path, n], used + 1);
      return;
    }
    const live = buttons(S.M.root).filter((n) => canPress(n) && !isTab(n) && !isHead(n));
    const cells = new Set(live.filter(isCell).map(nameOf));
    /* 品が何十も並ぶ所は、頭・末・あいだを等しく選んで押す（描くのは全部。押して替わるのは下の帯だけ） */
    const step = Math.max(1, cells.size / (state === "max" ? 24 : 6));
    const pick = new Set([...cells].filter((_, i, a) => i === a.length - 1 || Math.floor(i / step) !== Math.floor((i - 1) / step)));
    /** 選んだ品の帯のボタンも押す（頭の3つと末の品だけ。帯の形は品ごとに変わらない） */
    const deep = new Set([...pick].filter((_, i, a) => i < 3 || i === a.length - 1));
    const jobs = [...new Set(live.map(nameOf))].filter((n) => !cells.has(n) || pick.has(n)).map((n) => [...path, n]);
    for (const at of jobs) {
      const name = at.at(-1);
      const T = cells.has(name) ? S : await fresh(at.slice(0, -1));
      /* 札と同じ字のボタン（売店の「買う」）は、札でないほうを押す（前は札を押し直すだけで、買うボタンを1度も押していなかった） */
      const n = T && buttons(T.M.root).find((b) => nameOf(b) === name && !isTab(b));
      if (!n || !canPress(n)) continue;
      const was = cells.has(name) ? null : print(T.M.root);
      await T.M.press(n);
      snap(s, T, state, at);
      for (const { body } of T.sent) await shut(s, state, who.me, body);
      if (deep.has(name) && at.length === path.length + 1) for (const m of new Set(buttons(T.M.root).filter((x) => canPress(x) && !isCell(x) && !isTab(x) && !isHead(x)).map(nameOf))) if (!live.some((x) => nameOf(x) === m)) jobs.push([...at, m]);
      where = `${state}・${at.join(" → ")}`;
      if (was && n.tag !== "a" && was === print(T.M.root) && !T.sent.length && !T.went.length && !T.said.length) hit("deadend", s.id, `押しても何も起きない「${name.replace(/\s+/g, " ").replace(/[\d,]+/g, "N")}」`);
    }
  };
  await go([], s.tabbed ? 1 : 0);
}
const safe = async (s, f) => {
  screenNow = s.id;
  try {
    await f();
  } catch (e) {
    hit("throw", s.id, String(e?.message ?? e).slice(0, 120), String(e?.stack).split("\n")[1]?.trim());
  }
};

/* ---------------------------------------------------------------- 人 × 画面 */
const people = [...R.states.keys()].filter((id) => id !== "guest" && limit(null, 6, id));
for (const id of people) {
  const v = await R.view(id);
  for (const s of drawn) if (s.person !== false) await safe(s, () => walk(s, { me: v.me }, id));
}
/* 人に関わらない画面（会話・思い出・祝い）は、中身の全部を1回ずつ */
for (const s of drawn) if (s.person === false) for (const k of s.all?.(R) ?? [null]) await safe(s, async () => snap(s, stage(R, s, { me: null }, k), k ?? "-", [], ["ids", "said"]));
where = "全部";
said.end();
const tWalk = sec();

/* ---------------------------------------------------------------- 壊れた形の書類 × 画面 */
let bent = 0;
if (limit(null, 6, "shapes")) {
  const base = (await R.view("rich")).doc;
  for (const [name, edit] of shapes(base, R.now)) {
    let v;
    screenNow = "口";
    try {
      v = await R.view("rich", (d) => void edit(d));
    } catch (e) {
      where = name;
      hit("throw", "口", String(e?.message ?? e).slice(0, 120));
      continue;
    }
    bent++;
    for (const s of drawn) if (s.person !== false) await safe(s, async () => ((where = name), snap(s, stage(R, s, { me: v.me }), name, [], ["ids"])));
  }
}
const tBent = sec();

/* ---------------------------------------------------------------- 口まで届く操作を続ける */
async function after(n, len) {
  /* 市場: 2人が同じ品を取り合い、遅れたほうが断られる。断られたあとの売り台に、その品が残らない */
  const twice = (s, S, told) => {
    const lines = S.said.slice(told).map((n) => (typeof n.text === "string" ? n.text : "")).filter(Boolean);
    if (new Set(lines).size < lines.length) hit("after", s.id, "1回押しただけで、同じ知らせが2回出る");
  };
  const market = SCREENS.find((s) => s.id === "market");
  if (drawn.includes(market)) await safe(market, async () => {
    const v = await R.view("life");
    const [a, b] = [await v.other("someone-a"), await v.other("someone-b")];
    const key = v.me.bag.items.find((x) => x.key.startsWith("d:") && x.n >= 1).key;
    const put = await a({ type: "market.list", key, lot: 1, step: 0 });
    if (!put.ok) return hit("after", "market", `市場に並べられない（${put.why}）`);
    v.at(R.now + 60_000);
    const seen = await v.call(null);
    const S = stage(R, market, { ...v, me: JSON.parse(JSON.stringify(seen.me)) });
    const cell = () => buttons(S.M.root).find((x) => isCell(x) && /コイン/.test(nameOf(x)));
    if (!cell()) return hit("after", "market", "並べた品が、ほかの人の売り台に出ない");
    if (!(await b({ type: "market.buy", key, qty: 1, maxStep: 0 })).ok) return hit("after", "market", "ほかの人が買えない");
    await S.M.press(cell());
    const go = buttons(S.M.root).filter((x) => canPress(x) && !isCell(x) && /買う$/.test(nameOf(x)) && !isTab(x)).at(-1);
    await S.M.press(go);
    where = "同じ品を、ほかの人が先に買った";
    twice(market, S, 0);
    if (!S.sent.some((x) => x.r.why === "sold-out")) hit("after", "market", "売り切れの断りにならない（場面が作れていない）", JSON.stringify(S.sent.map((x) => [x.body, x.r.why])) + (go && nameOf(go)));
    else if (cell()) hit("after", "market", "売り切れと断られた品が、売り台に残る");
  });
  const ids = ["life", "rich", "max", "new", "poor", "bought", "trip-more", "existing"];
  const list = drawn.filter((s) => s.person !== false && s.id !== "hud" && s.id !== "menu" && s.id !== "album");
  for (let i = 0; i < n; i++) {
    let x = (i + 1) * 2654435761;
    const rnd = (m) => ((x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0), x % m);
    const id = ids[i % ids.length];
    const v = await R.view(id);
    let me = v.me;
    const did = [];
    for (let j = 0; j < len; ) {
      const s = list[rnd(list.length)];
      let S;
      await safe(s, async () => {
        S = stage(R, s, { ...v, me });
        for (let k = 0; k < 4; k++, j++) {
          const can = buttons(S.M.root).filter((b) => canPress(b) && !isHead(b) && b.tag !== "a");
          if (!can.length) break;
          /* 品を選ぶのと、選んだ品で何かをするのを、半分ずつ（品のマスは数が多く、そればかりになる） */
          const act = can.filter((b) => !isCell(b) && !isTab(b));
          const from = act.length && rnd(2) ? act : can;
          const b = from[rnd(from.length)];
          const [sent, told] = [S.sent.length, S.said.length];
          did.push(`${s.id}:${nameOf(b).replace(/\s+/g, " ").slice(0, 16)}`);
          where = `${id}・${did.slice(-5).join(" → ")}`;
          await S.M.press(b);
          EACH.ids({ root: S.M.root }, (what) => hit("ids", s.id, what));
          twice(s, S, told);
          for (const { body, r } of S.sent.slice(sent)) {
            ops.add(body.type);
            if (r.why === "bad-request" || r.why === "error") hit("after", s.id, `画面が送った操作（${body.type}）を、口が受け取れない（${r.why}）`);
          }
        }
      });
      if (S) me = S.me;
      j++;
    }
  }
}
const ops = new Set();
if (limit(null, 6, "after")) await after(wantedC ? 8 : 300, 12);

/* ---------------------------------------------------------------- 控えと比べる */
const BOOK = `${ROOT}/site/selftest/_render4/known.json`;
const known = JSON.parse(readFileSync(BOOK, "utf8"));
const kept = (k) => (known[k] && !(wantedC && !wantedC[2] && k.split(" | ")[0] === wantedC[1]) ? "known" : null);
const fresh = [...hits].filter(([k]) => !kept(k));
const gone = wantedC ? [] : Object.keys(known).filter((k) => !hits.has(k));
if (arg.has("--why")) for (const [k, h] of [...hits].sort()) console.log(`${kept(k) ?? "新"} ${k}   （${h.at}${h.more.size ? ` / ${[...h.more].slice(0, 4).join("・")}` : ""}）`);
if (arg.has("--write") && gone.length) {
  for (const k of gone) delete known[k];
  writeFileSync(BOOK, `${JSON.stringify(known, null, 2)}\n`);
  console.log(`控えから ${gone.length} 件を消した`);
  gone.length = 0;
}
for (const [k, h] of fresh) console.error(`✗ ${k}   （${h.at}${h.more.size ? ` / ${[...h.more].slice(0, 3).join("・")}` : ""}）`);
for (const k of gone) console.error(`✗ 直っているのに、控えに残っている: ${k}（--write で消せる）`);
let bad = fresh.length + gone.length > 0;
const tMain = sec();

if (!only && !bad && !arg.has("--main")) {
  const queue = [...CONTROLS];
  const run = async () => {
    for (let c; (c = queue.shift()); ) {
      const out = await new Promise((done) => {
        let s = "";
        const p = spawn(process.execPath, [me], { env: { ...process.env, BREAK: c[0] } });
        p.stdout.on("data", (d) => (s += d));
        p.stderr.on("data", (d) => (s += d));
        p.on("close", (code) => done({ code, s }));
      });
      const legs = new Set([...out.s.matchAll(/^✗ (\w+) \|/gm)].map((m) => m[1]));
      const ok = out.code === 1 && legs.has(c[1]);
      if (!ok) (bad = true), console.error(out.s.slice(0, 600));
      console.log(`  対照 ${c[0].padEnd(9)}${ok ? "○" : "✗"} ${[...legs].join("・") || `赤にならない（${out.code}）`}`);
    }
  };
  await Promise.all([run(), run()]);
}
if (!only) {
  if (arg.has("--why")) console.log([...ops].sort().join(" "));
  const n = Object.keys(known).length;
  console.log(`  画面 ${drawn.length}・人 ${people.length}・描いて押した ${count} 枚・壊れた形の書類 ${bent}・口に聞いた操作 ${asked.size}・続けて送った操作 ${ops.size} 種類`);
  console.log(`  控え ${n} 件・秒: 歩く ${tWalk}・書類 ${tBent}・操作 ${tMain}・対照まで ${sec()}`);
}
console.log(bad ? "✗ 画面 × 状態に漏れが在る" : "○ 画面 × 状態に、控えのほかの漏れは無い");
process.exit(bad ? 1 : 0);
