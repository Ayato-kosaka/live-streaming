/**
 * **島の知らせが、1つずつ長く並ばず、まとまって出るか。断りの字が、口の断りの理由にすべて在るか。**（VU-45・VU-8）
 *
 *     node site/selftest/gamev4_notice_selftest.mjs
 *     BREAK=nomerge node site/selftest/gamev4_notice_selftest.mjs   # 対照を1本だけ（終了コード 1）
 *
 * 起きたこと（2026-12-22 の点検）: 売店で続けて売ると「コイン +4」が1枚ずつ 1.5 秒で出て、店を出たあとも 20 秒続いた。
 * 断りの字は、口の理由が増えても画面の表に足されず、塔の「もう終わっています」がコンロの字になっていた。
 *
 * 足:
 *  1. merge  同じ種類の「◯◯ +n」は1枚のまま足し、同じ字も1枚のまま。番号は変えず、まとめた回数（`bump`）だけ増やす
 *  2. cap    同時に見せるのは3枚まで・列は6枚まで（古い順に捨てる）。描き手が `SHOW_MAX` で切っている
 *  3. why    口（`functions/src/game/v4/`）の断りの理由が、どれも画面の字の表に在る（在庫の無い字は「うまくいきませんでした」になる）
 *  4. act    同じ理由の言い分け: コンロ・撮影・飲食店の「終わっている」と、食べるときの「いっぱい」が、別の字
 *  5. wait   物語の待つ手順の断りが、待つものの名前から作られる（漬けている間に「生地」と言わない）
 *  6. fold   報酬の1行（「コイン +25・島民経験値 +40」）が、言葉のとちゅうで折れない塊に分かれる
 *  8. tail   行の終わりに漢字1字だけが落ちない（店の看板「スフラキの／店」）
 *  9. gain   品と並んだ趣味の経験値の札は縮まない（「美… +31」になり、何が増えたのか読めなかった）
 *  7. once   増えた品の「+n」を、持ち物の前後を比べる1か所のほかが言わない（2か所が言うと、足し合わさって2倍になる。R2）
 *
 * 0=通った / 1=落ちた / 2=確かめられなかった
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, relative } from "node:path";
import { world } from "../../tools/game/sound/load.mjs";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components", "game", "v4");
const FN = join(SITE, "..", "functions", "src", "game", "v4");
const stop = (m) => {
  console.log(`確かめられません: ${m}`);
  process.exit(2);
};
let ts;
try {
  ts = createRequire(join(SITE, "package.json"))("typescript");
} catch {
  stop("typescript が無い（cd site && npm ci）");
}
const FILES = {
  queue: "ui/noticeQueue.ts",
  notice: "ui/notice.tsx",
  whys: "why4.ts",
  place: "screens/place/facility4.tsx",
  pet: "screens/place/PetHouse4.tsx",
  tower: "world/photo/play.ts",
  meal: "world/gourmet/Meal.tsx",
  kitchen: "world/cook/Layer.tsx",
  aim: "story/aim.ts",
  script: "story/script.ts",
  phrase: "ui/phrase4.tsx",
  css: "ui/ui4.css",
};
const SRC = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, readFileSync(join(V4, p), "utf8")]));

/** 口の断りの理由のうち、遊ぶ人の画面に出ないもの（理由つき） */
const HIDDEN = {
  trial: "検証用の画面だけの操作（遊ぶ人の画面には押す所が無い）",
  "no-character": "検証用の画面だけの操作（自分のキャラクターを借りる口の断り）",
  cap: "着せ替えの保存数の歯止め。画面が先に数を絞る",
  missing: "物語の材料の内訳の中の印。断りとして返さない",
};

const parse = (src) => ts.createSourceFile("x.tsx", src, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
const walk = (n, f) => (f(n), ts.forEachChild(n, (c) => walk(c, f)));
const textOf = (n) => (n && (ts.isStringLiteralLike(n) ? n.text : ts.isIdentifier(n) ? n.text : null)) ?? null;

/** 口の理由（`why: "…"` の字）と、その在りか */
function serverWhys() {
  const out = new Map();
  const dirs = [FN];
  while (dirs.length) {
    const d = dirs.pop();
    for (const f of readdirSync(d)) {
      const p = join(d, f);
      if (statSync(p).isDirectory()) dirs.push(p);
      else if (f.endsWith(".ts") && f !== "migrate.ts") {
        walk(parse(readFileSync(p, "utf8")), (n) => {
          if (ts.isPropertyAssignment(n) && textOf(n.name) === "why" && ts.isStringLiteralLike(n.initializer) && /^[a-z-]+$/.test(n.initializer.text)) {
            out.set(n.initializer.text, relative(FN, p));
          }
        });
      }
    }
  }
  return out;
}
/** `const 名前 = { … }` の、鍵と字（入れ子は1段） */
function tableOf(src, name) {
  let got = null;
  walk(parse(src), (n) => {
    if (ts.isVariableDeclaration(n) && textOf(n.name) === name && n.initializer && ts.isObjectLiteralExpression(n.initializer)) {
      got = Object.fromEntries(
        n.initializer.properties.filter(ts.isPropertyAssignment).map((p) => [
          textOf(p.name),
          ts.isObjectLiteralExpression(p.initializer)
            ? Object.fromEntries(p.initializer.properties.filter(ts.isPropertyAssignment).map((q) => [textOf(q.name), textOf(q.initializer)]))
            : ts.isIdentifier(p.initializer)
              ? { ref: p.initializer.text }
              : textOf(p.initializer),
        ]),
      );
    }
  });
  return got ?? stop(`表 ${name} が読めない`);
}
async function load(src) {
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.ES2022, target: ts.ScriptTarget.ES2022 } }).outputText;
  return import(`data:text/javascript;base64,${Buffer.from(js).toString("base64")}`);
}
/** 断りの字の表（`why4.ts`）を、読んだ字のまま動かす */
const whyMod = (s, file = join(V4, "why4.ts")) => world({ edit: (f, src) => (f === join(V4, "why4.ts") ? s.whys : src) })(file);
const need = (ok, m) => {
  if (!ok) throw new Error(m);
};

const LEGS = {
  async merge(s) {
    const m = await load(s.queue);
    let q = [];
    let id = 0;
    const add = (text) => (q = m.addNotice4(q, { text }, ++id));
    for (let i = 0; i < 14; i++) add("コイン +4");
    need(q.length === 1 && q[0].text === "コイン +56" && q[0].id === 1 && q[0].bump === 13, `14回売った知らせが ${q.length} 枚（${q.map((x) => x.text).join("・")}）`);
    add("経験値 +10");
    add("コイン +1,000");
    need(q.length === 2 && q[0].text === "コイン +1,056", `まとめた数が違う（${q.map((x) => x.text).join("・")}）`);
    add("材料が足りません。");
    add("材料が足りません。");
    need(q.length === 3 && q[2].bump === 1, "同じ字の知らせが2枚になる");
    add("トマト +2 と たまご +1");
    need(q.length === 4 && q[3].text === "トマト +2 と たまご +1", "数が2つ在る字を、まとめて壊した");
  },
  /* 名所の進み（VU-31-1）: 続けて採っても1枚のまま、軒ごとに数を足し、効いた名所を先に出す。動いていない軒は出さない */
  async quest(s) {
    const m = await load(s.queue);
    let q = [];
    let id = 0;
    const add = (quest) => (q = m.addNotice4(q, { text: "", quest }, ++id));
    const one = [{ id: "a", add: 10, hot: false }, { id: "b", add: 25, hot: true }, { id: "c", add: 0, hot: false }];
    for (let i = 0; i < 6; i++) add(one);
    need(q.length === 1 && q[0].bump === 5, `6回採った名所の知らせが ${q.length} 枚になる`);
    need(JSON.stringify(q[0].quest) === JSON.stringify([{ id: "b", add: 150, hot: true }, { id: "a", add: 60, hot: false }]), `軒ごとの数・並びが違う（${JSON.stringify(q[0].quest)}）`);
    q = m.addNotice4(q, { text: "トマト +1" }, ++id);
    need(q.length === 2, "品の知らせが、名所の知らせに混ざる");
    need(m.shownNotices4(q, true).length === 2, "島の上で、品の知らせと名所の知らせが横に並ばない");
  },
  async cap(s) {
    const m = await load(s.queue);
    let q = [];
    for (let i = 1; i <= 20; i++) q = m.addNotice4(q, { text: `知らせ${"あ".repeat(i)}` }, i);
    need(m.SHOW_MAX === 3 && m.KEEP_MAX === 6 && q.length === 6 && q[5].id === 20, `列が ${q.length} 枚（見せる ${m.SHOW_MAX}）`);
    need(s.notice.includes("shownNotices4(queue, !board || full)"), "描き手が shownNotices4 で切っていない");
    const mix = [{text: "トマト +1"}, {text: "旅歩き +30"}, {text: "いまは、電波が弱いようです"}, {text: "コイン +4"}].map((x, i) => ({...x, id: i, bump: 0}));
    need(m.shownNotices4(mix, false).length === 3, "板の上で3枚まで見せない");
    /* 島の上は1段だけ: 短いもの2つまで。長い1行はそれだけ（積むと、まん中に立つ主人公が隠れる。記録 #425） */
    need(m.shownNotices4(mix, true).map((x) => x.id).join() === "0,1" && m.shownNotices4(mix.slice(2), true).map((x) => x.id).join() === "2", "島の上の知らせが1段に収まらない");
  },
  async why(s) {
    /* 字の表は `why4.ts` の1枚。操作の名前つきで引き、いつもの1行に落ちない理由だけを「字が在る」と数える（操作×理由の
       全部のマスは `gamev4_why_selftest.mjs`） */
    const { why4, whyLines4 } = whyMod(s);
    const { OPS4 } = whyMod(s, join(FN, "why4.ts"));
    const known = new Set(Object.keys(OPS4).flatMap((op) => Object.keys(whyLines4(op)).filter((w) => w === "bad-request" || why4(op, w) !== why4(op, "bad-request"))));
    known.add("stamina-guard"); // いつもの1行と同じ字（わざと。元気の書きかけを直したあと、もう一度押せば通る）
    const all = serverWhys();
    need(all.size > 30, `口の理由が ${all.size} しか読めない`);
    const lost = [...all].filter(([w]) => !known.has(w) && !Object.hasOwn(HIDDEN, w)).map(([w, f]) => `${w}（${f}）`);
    need(!lost.length, `画面の字の無い断り: ${lost.join("・")}`);
  },
  async act(s) {
    const say = whyMod(s).why4;
    const a = [say("cook.step", "no-play"), say("photo.shoot", "no-play"), say("gourmet.answer", "no-play")];
    need(a.every(Boolean) && new Set(a).size === 3 && /コンロ/.test(a[0]) && !/コンロ/.test(a[1] + a[2]), `「終わっている」の言い分けが無い（${a.join("／")}）`);
    need(/おなか/.test(say("dish.eat", "full") ?? "") && !/おなか/.test(say("trip.go", "full")), "食べるときの「いっぱい」が、旅の字と同じ");
    need(!/"no-play":/.test(s.place), "施設の共通の字が、終わった1回をコンロの字で言う");
    need(s.kitchen.includes("tell(why4(op, why))") && s.tower.includes("why4(op, why)") && s.tower.includes('"photo.shoot")') && s.meal.includes('whyPlace4(r.why, "gourmet.finish")') && s.meal.includes("whyPlace4(r.why, b.type)"), "台所・塔・飲食店が、操作の種類を渡していない");
  },
  async wait(s) {
    const at = s.aim.indexOf("export function waitingLine(");
    if (at < 0) throw new Error("waitingLine が無い");
    const fn = s.aim.slice(at, s.aim.indexOf("\n}\n", at) + 3);
    const m = await load(`const STORY_WHY: Record<string, string> = ${JSON.stringify(tableOf(s.script, "STORY_WHY"))};\n${fn}`);
    const want = { 一次発酵: "まだ、一次発酵の途中です。", 冷やす: "まだ、冷やしているところです。", 豆を浸す: "まだ、豆を浸しているところです。", 漬ける: "まだ、漬けているところです。", 蒸らす: "まだ、蒸らしているところです。", ねかせる: "まだ、ねかせているところです。" };
    for (const [k, v] of Object.entries(want)) need(m.waitingLine(k) === v, `${k} → ${m.waitingLine(k)}`);
    need(!/生地/.test(m.waitingLine(undefined)), "名前の無い待ちを、生地と言う");
    need(s.aim.includes('waitingLine(scriptOf(st.step, "wait")?.label)'), "whyLine が、待つものの名前を渡していない");
  },
  async fold(s) {
    const file = join(V4, "ui", "phrase4.tsx");
    const m = world({ globals: { window: {}, document: {}, Intl, process }, stub: { react: {}, "react/jsx-runtime": {} }, edit: (f, src) => (f === file ? s.phrase : src) })(file);
    for (const [t, want] of [["デイリー依頼 達成　コイン +25・島民経験値 +40", ["デイリー依頼", "島民経験値 +40"]], ["第8話のお礼　コイン +200・島民経験値 +100", ["第8話の", "島民経験値 +100"]], ["第2話 結構好きかもしれん、おしまい。", ["結構好きかもしれん、"]], ["火力の弱いコンロで、約1か月ぶりのクッキング", ["約1か月ぶりの"]]]) {
      const ps = [...m.phrases4(t)];
      need(ps.join("") === t && want.every((w) => ps.includes(w)) && ps.every((p) => [...p].length <= 13), `「${t}」の塊: ${ps.join("｜")}`);
    }
    /* 渡した改行は、折らない塊（`.u4-ph`）の外に残る（塊の中に入ると、改行が消えて「コイン +25・」で行が終わる） */
    const el = (type, p, key) => ({ type, props: p ?? {}, key });
    const r = world({ globals: { window: {}, document: {}, Intl, process }, stub: { react: { Fragment: "f" }, "react/jsx-runtime": { jsx: el, jsxs: el, Fragment: "f" } }, edit: (f, src) => (f === file ? s.phrase : src) })(file);
    const flat = (n, inBox) => (n === null || n === undefined || n === false ? [] : typeof n === "string" ? [[n, inBox]] : Array.isArray(n) ? n.flatMap((x) => flat(x, inBox)) : flat(n.props.children, inBox || n.props.className === "u4-ph"));
    const got = flat(r.Ph4({ t: "スパイスを拾う　達成\nコイン +25・島民経験値 +40" }), false);
    need(got.filter(([t]) => t.includes("\n")).length === 1 && got.every(([t, box]) => !t.includes("\n") || (t === "\n" && !box)), `知らせの改行が、折らない塊の中で消える（${JSON.stringify(got)}）`);
  },
  async tail(s) {
    const file = join(V4, "ui", "phrase4.tsx");
    const m = world({ globals: { window: {}, document: {}, Intl, process }, stub: { react: {}, "react/jsx-runtime": {} }, edit: (f, src) => (f === file ? s.phrase : src) })(file);
    for (const t of ["料理通りのスフラキの店", "旧市街でいちばん安いと言われる店"]) {
      const ps = [...m.phrases4(t)];
      need(ps.join("") === t && [...ps[ps.length - 1]].length > 1, `「${t}」の終わりに1字だけ落ちる: ${ps.join("｜")}`);
    }
  },
  async gain(s) {
    need(s.notice.includes('sum && !n.item && !n.fly ? "is-gain" : ""'), "経験値の札に印が付かない");
    need(/\.u4-notices:not\(\.is-head\) > \.u4-notice\.u4-notice\.is-gain \{ flex: none; \}/.test(s.css), "経験値の札が縮む");
  },
  async once(s) {
    const own = /(?:notice\(\{ text: |tell\()`[^`]*\+\$\{/;
    for (const k of ["kitchen", "tower", "meal", "pet"]) need(!own.test(s[k]), `${FILES[k]} が、増えた数を自分でも言う`);
  },
};

const BREAKS = {
  nomerge: ["同じ種類をまとめない（直す前）", "merge", "queue", "if (at >= 0) {", "if (at >= 0 && false) {"],
  pile: ["島の上でも3枚積む（直す前）", "cap", "queue", "if (!isle) return", "if (true) return"],
  questpile: ["名所の進みを、採るたびに1枚積む", "quest", "queue", "if (was >= 0) return", "if (was >= 0 && false) return"],
  questzero: ["動いていない名所も並べる", "quest", "queue", ".filter((q) => q.add > 0)", ".filter(() => true)"],
  nocap: ["列に限りを置かない（直す前）", "cap", "queue", "out.length > KEEP_MAX ?", "false ?"],
  nowhy: ["口の理由の字を1つ落とす", "why", "whys", '  jewels: "ジュエルが足りません。",\n', ""],
  stovefall: ["終わった1回を、施設の共通の字でコンロと言う（直す前）", "act", "place", 'export const whyPlace4 =', 'const WHY_PLACE: Record<string, string> = { "no-play": "そのコンロは空いています。" };\nexport const whyPlace4 ='],
  dough: ["待つ手順の断りを、いつも同じ字にする（直す前）", "wait", "aim", "const line = waitingLine(scriptOf(st.step, \"wait\")?.label);", 'const line = STORY_WHY["not-yet"];'],
  /* 「・」を語に含めても、いまは長い塊を分ける段が「・」のあとで切るので、対照は「1語に固める」の段そのものを外す（2026-12-23） */
  boxbreak: ["渡した改行を、折らない塊の中へ入れたまま描く（直す前）", "fold", "phrase", 't.split("\\n").map(', "[t].map("],
  longfold: ["決まった言葉（島民経験値 +40）を、1つに固めない（直す前）", "fold", "phrase", "for (let i = from + 1; i < from + m[0].length; i++) cuts.delete(i);", ""],
  lonely: ["終わりの漢字1字を、前の塊に付けない（直す前）", "tail", "phrase", "a[a.length - 1] = last + p;\n      return a;\n    }\n", "}\n"],
  shrink: ["経験値の札も縮める（直す前）", "gain", "css", ".is-gain { flex: none; }", ".is-gain { flex: 0 1 auto; }"],
  twice: ["台所でも、もらった材料の数を言う（直す前）", "once", "kitchen", "    tell(line, { art, ms: 3600 });", "    tell(`${line} +${1}`);\n    tell(line, { art, ms: 3600 });"],
};
async function run(s) {
  const red = [];
  for (const [k, f] of Object.entries(LEGS)) {
    try {
      await f(s);
    } catch (e) {
      red.push([k, e.message]);
    }
  }
  return red;
}
const broken = ([, , file, a, b]) => {
  if (SRC[file].split(a).length !== 2) stop(`対照の当て先が1つでない: ${a}`);
  return { ...SRC, [file]: SRC[file].replace(a, () => b) };
};
const one = process.env.BREAK;
if (one) {
  if (!BREAKS[one]) stop(`BREAK=${one} は無い（${Object.keys(BREAKS).join("・")}）`);
  const red = await run(broken(BREAKS[one]));
  for (const [k, m] of red) console.log(`落ちた ${k}: ${m}`);
  process.exit(red.length ? 1 : 0);
}
let bad = 0;
const red = await run(SRC);
for (const k of Object.keys(LEGS)) {
  const m = red.find((x) => x[0] === k)?.[1];
  console.log(m ? `落ちた ${k}: ${m}` : `ok     ${k}`);
  if (m) bad++;
}
for (const [k, b] of Object.entries(BREAKS)) {
  const got = (await run(broken(b))).map((x) => x[0]);
  const ok = got.join() === b[1];
  console.log(`${ok ? "ok    " : "落ちた"} 対照 ${k}（${b[0]}）→ 赤 ${got.join("・") || "なし"}`);
  if (!ok) bad++;
}
process.exit(bad ? 1 : 0);
