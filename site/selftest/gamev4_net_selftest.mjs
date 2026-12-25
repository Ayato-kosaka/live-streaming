/**
 * **島の操作を、遅い通信・途切れ・端末の戻る・2本目の指で確かめる見張り。**（VU-90〜VU-92・V-D03-4）
 *
 *     node site/selftest/gamev4_net_selftest.mjs
 *     BREAK=stale node site/selftest/gamev4_net_selftest.mjs   # 守りを1つ外した写しで回す → 1
 *
 * 足: order（答えの新旧）・rest（休む）・clock（島の時計）・back（戻るの段）・press（指とマウスの押し方）・again（送り直す断り）・
 *     talk（案内役の3人が話せる）・hud（島の上のボタンは全部、2本目の指で押せる）・notice（読み終わるまで残す知らせ）・
 *     day（日の切れ目で読み直す。0時を越えて前の日の依頼が残らない）・lost（返事が消えた操作の押し直しで、2回買わない。
 *     済んだかを読むときに確かめて、済んでいれば成功の返事を出す）・seek（返事だけが消えた受け取りは、待っているうちに
 *     確かめて、受け取った中身を画面へ返す。届いていなかったときは同じ番号の1回で受け取る）・mem（思い出の板は、通信を待たずに閉じる）・tower（塔は、答えが来るまで止めた枠を残す）
 *
 * 部品は TS をその場で JS に直して動かす（写しを置かない）。`BREAK` なしで回すと、対照が狙った足だけを赤くすることも見る。
 */

import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { emitProject } from "./tsout.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const GAME = join(SITE, "components", "game");
const FILES = {
  "backStack.ts": "backStack.ts",
  "order4.ts": "v4/order4.ts",
  "rest4.ts": "v4/rest4.ts",
  "clock4.ts": "v4/clock4.ts",
  "lost4.ts": "v4/lost4.ts",
  "api4.ts": "v4/api4.ts",
  "next4.ts": "v4/next4.ts",
  "press4.ts": "v4/ui/press4.ts",
  "again4.ts": "v4/story/again4.ts",
  "gate4.ts": "v4/gate4.ts",
  "noticeMs.ts": "v4/ui/noticeMs.ts",
};
/** 近景で歩いているあいだに出るボタンを持つ部品（字のまま読む） */
const HUD = ["GameLive.tsx", "v4/Isle4.tsx", "v4/screens/Hud4.tsx", "v4/story/Layer4.tsx"];
const SRC = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, readFileSync(join(GAME, p), "utf8")]));
for (const p of ["Tower4.tsx", "tower4.css"]) SRC[p] = readFileSync(join(GAME, "v4/screens/place", p), "utf8");
SRC["keepers.ts"] = readFileSync(join(GAME, "keepers.ts"), "utf8");
for (const p of HUD) SRC[p] = readFileSync(join(GAME, p), "utf8");
const LEGS = ["order", "rest", "clock", "back", "press", "again", "talk", "hud", "notice", "mem", "tower", "day", "lost", "seek"];
const ts = createRequire(join(SITE, "package.json"))("typescript");

/** [名前, 落ちるはずの足, ファイル, 元の字, 置き換える字] */
const CONTROLS = [
  ["stale", "order", "order4.ts", "if (going.size || n < actGot || n < meStart) return false;", "if (going.size) return false;"],
  ["passing", "rest", "rest4.ts", 's.want === "rest.stop" || s.still >= REST_STILL_MS', "true"],
  ["hammer", "rest", "rest4.ts", "if (s.miss > 0 && s.since < REST_AGAIN_MS[Math.min(s.miss, REST_AGAIN_MS.length) - 1]) return null;", ""],
  ["ownclock", "clock", "clock4.ts", "Date.now() + skew;", "Date.now();"],
  ["firstclock", "clock", "gate4.ts", "    syncClock4(body?.me?.now, sent, Date.now());\n", ""],
  ["share", "back", "backStack.ts", "top.name === name || top.holders.size === 0", "true"],
  ["refuse", "back", "backStack.ts", "h.onPop() === false", "(h.onPop(), false)"],
  ["clickonly", "press", "press4.ts", "      did.current = performance.now();\n      live.current.run();\n", ""],
  ["twice", "press", "press4.ts", "if (e.detail !== 0 && performance.now() - did.current < GHOST_MS) return;", ""],
  ["giveup", "again", "again4.ts", 'new Set(["down", ', "new Set(["],
  ["mute", "talk", "keepers.ts", '      "わしは乗り場が好きだ。帰ってくる顔が見えるからな",', '      "わしは乗り場が好きだ。帰ってくる顔が見えるからな。どこへ行ってきたかは、聞かんでも足取りで分かるもんだ。遠い街ほど、荷物は小さくなっとる",'],
  ["lookclick", "hud", "GameLive.tsx", '        className="gi-look"\n        {...lookPress}', '        className="gi-look"\n        onClick={() => setWant("far")}'],
  ["blink", "notice", "noticeMs.ts", "const PER_CHAR = 110;", "const PER_CHAR = 0;"],
  ["memwait", "mem", "v4/story/Layer4.tsx", 'if (shown?.kind === "memory") memRead(shown.st);', 'if (shown?.kind === "memory") void step(shown.st);'],
  ["yesterday", "day", "next4.ts", "? v.nextAt : null", "? null : null"],
  ["onceonly", "day", "next4.ts", "}, [view, due]);", "}, [due]);"],
  ["twobuy", "lost", "lost4.ts", "? x.op : fresh();", "? fresh() : fresh();"],
  ["hasty", "lost", "lost4.ts", "now - x.done < LANDED_HOLD_MS", "false"],
  ["plustwo", "lost", "v4/Isle4.tsx", "settledRef.current(fresh ? prev : r.me, r.me, x)", "settledRef.current(prev, r.me, x)"],
  ["noask", "lost", "api4.ts", "const ops = LOST.ask(id);", "const ops: string[] = [];"],
  ["swallow", "seek", "api4.ts", 'r.why === "down" && seeks4(body.type)', 'r.why === "down" && !body'],
  ["newnumber", "seek", "api4.ts", "got: m.landed[op] } : await send();", "got: m.landed[op] } : await withRetry(() => call(\"/act\", { method: \"POST\", body: JSON.stringify({ ...body, op: newOp() }) }, token));"],
  ["allcook", "seek", "lost4.ts", "/^(?:cook\\.(?!end$)|", "/^(?:cook\\.|"],
  ["crossed", "lost", "lost4.ts", "const keyOf = (who: string, body: Sent) => `${who} ", "const keyOf = (_who: string, body: Sent) => `u1 "],
  ["ghostfade", "tower", "tower4.css", ".tw4-frame.is-ghost.is-held { animation: none; }", ""],
];

function compile(src) {
  const work = mkdtempSync(join(tmpdir(), "gv4net-"));
  mkdirSync(join(work, "src"));
  const files = Object.keys(FILES).map((n) => join(work, "src", n));
  for (const n of Object.keys(FILES)) writeFileSync(join(work, "src", n), src[n]);
  symlinkSync(join(SITE, "node_modules"), join(work, "node_modules"));
  writeFileSync(join(work, "tsconfig.json"), JSON.stringify({
    compilerOptions: { target: "ES2022", lib: ["dom", "ES2022"], module: "commonjs", moduleResolution: "node", esModuleInterop: true, skipLibCheck: true, outDir: join(work, "out"), rootDir: join(work, "src") },
    files,
  }));
  /* 型の文句は tsc 本体が見る */
  emitProject(join(work, "tsconfig.json"));
  /* フックは部品の外で呼べないので、`useRef` だけの偽の React を渡す */
  mkdirSync(join(work, "out"), { recursive: true });
  writeFileSync(join(work, "out", "react-stub.js"), "exports.useRef=(v)=>({current:v});exports.useEffect=()=>{};exports.useState=(v)=>[v,()=>{}];");
  for (const n of ["press4.js", "again4.js", "next4.js"]) {
    const p = join(work, "out", n);
    writeFileSync(p, readFileSync(p, "utf8").replace('require("react")', 'require("./react-stub.js")'));
  }
  /* 口（`api4.ts`）は、送り先と番号だけを借りている。通信は足が偽物を渡す */
  writeFileSync(join(work, "out", "api-stub.js"), 'let n=0;exports.API_BASE="http://x";exports.newOp=()=>"op-"+(++n);');
  const apiJs = join(work, "out", "api4.js");
  writeFileSync(apiJs, readFileSync(apiJs, "utf8").replace('require("@/lib/api")', 'require("./api-stub.js")').replace('require("../api")', 'require("./api-stub.js")'));
  const req = createRequire(join(work, "x.js"));
  return { m: (n) => req(join(work, "out", n)), done: () => rmSync(work, { recursive: true, force: true }) };
}

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** 履歴の偽物（`go` の popstate はあとから届く） */
function fakeWindow() {
  const on = {};
  const list = [{}];
  let at = 0;
  const w = {
    addEventListener: (n, f) => void (on[n] = f),
    removeEventListener: () => {},
    location: { pathname: "/" },
    history: {
      get state() { return list[at]; },
      pushState: (s) => { list.splice(at + 1); list.push(s); at++; },
      replaceState: (s) => void (list[at] = s),
      go: (n) => setTimeout(() => { at = Math.max(0, at + n); on.popstate?.(); }, 0),
    },
  };
  /* 端末の戻る。いちばん下の段で押したら、島の外へ出たことにする */
  return { w, press: () => { if (at === 0) return "out"; at--; on.popstate?.(); return at; }, at: () => at };
}

/**
 * 島の上に出るボタン（class の頭が `play-`・`gi-`・`h4-`。物語の帯は `play-band`）と、その押し方。TS の木で読む
 * @return [class, 受け手をまとめて渡しているか, onClick を直に持つか]
 */
function hudButtons(name, src) {
  const out = [];
  const walk = (n) => {
    if ((ts.isJsxOpeningElement(n) || ts.isJsxSelfClosingElement(n)) && n.tagName.getText() === "button") {
      const at = n.attributes.properties;
      const cls = at.find((a) => ts.isJsxAttribute(a) && a.name.getText() === "className")?.getText() ?? "";
      const c = cls.match(/\b(?:play|gi|h4)-[a-z]+/)?.[0];
      /* 表紙の「島を歩く」は、歩いているあいだは出ない。時計（`gm-watch`）はいまの版の島だけ */
      if (c && c !== "gi-walk") out.push([c, at.some((a) => ts.isJsxSpreadAttribute(a) && /press/i.test(a.getText())), at.some((a) => ts.isJsxAttribute(a) && a.name.getText() === "onClick")]);
    }
    ts.forEachChild(n, walk);
  };
  walk(ts.createSourceFile(name, src, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX));
  return out;
}

async function run(src) {
  const c = compile(src);
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  const ok = (leg, cond, what) => void (cond || bad[leg].push(what));
  try {
    {
      const o = c.m("order4.js").makeOrder4();
      const me1 = o.start("me");
      const a1 = o.start("act");
      ok("order", !o.me(me1), "操作を送っている途中の読み出しを映す（+1 の知らせが消える）");
      ok("order", o.act(a1), "操作の答えを映さない");
      ok("order", !o.me(me1), "操作より前に読み始めた答えで、操作のあとのくらしを上書きする");
      const me2 = o.start("me");
      ok("order", o.me(me2), "操作のあとに読み始めた答えを映さない");
      const a2 = o.start("act");
      const a3 = o.start("act");
      ok("order", o.act(a3) && !o.act(a2), "あとから始めた操作の答えを、前の操作の答えで上書きする");
      const a4 = o.start("act");
      o.miss(a4);
      ok("order", !o.sending() && o.me(o.start("me")), "届かなかった操作のあと、読み直しを映さない");
    }
    {
      const { restNext4 } = c.m("rest4.js");
      const s = { want: "rest.start", still: 0, sending: false, miss: 0, since: 0 };
      ok("rest", restNext4(s) === null, "通り抜けただけで休む");
      ok("rest", restNext4({ ...s, still: 1200 }) === "rest.start", "立ち止まっても休まない");
      ok("rest", restNext4({ ...s, still: 9e4, miss: 1, since: 100 }) === null, "断られた直後に、続けて送る");
      ok("rest", restNext4({ ...s, still: 9e4, miss: 1, since: 6000 }) === "rest.start", "届かなかったあと、送り直さない");
      ok("rest", restNext4({ ...s, want: "rest.stop" }) === "rest.stop", "出たのに、すぐ立たない");
      ok("rest", restNext4({ ...s, still: 9e4, sending: true }) === null, "送っている途中に重ねて送る");
    }
    {
      const { now4, syncClock4 } = c.m("clock4.js");
      const t = Date.now();
      syncClock4(t + 300_050, t, t + 100);
      ok("clock", Math.abs(now4() - Date.now() - 300_000) < 50, `5分遅れた端末の時計を、口の時計に合わせない（${now4() - Date.now()}）`);
      syncClock4(undefined, t, t);
      ok("clock", Math.abs(now4() - Date.now() - 300_000) < 50, "時刻の無い答えで、ずれを忘れる");
      /* 島を開いた最初の答え（`gate4.ts` の `probe4`）だけで、時計が合う */
      const real = globalThis.fetch;
      globalThis.fetch = async () => ({ json: async () => ({ ok: true, me: { now: Date.now() + 900_000 } }) });
      await c.m("gate4.js").probe4("", "x");
      globalThis.fetch = real;
      ok("clock", Math.abs(now4() - Date.now() - 900_000) < 50, `島を開いた直後は、端末の時計のまま（ずれ ${now4() - Date.now()}）`);
    }
    {
      const f = fakeWindow();
      globalThis.window = f.w;
      const { holdBack, rootBack, backLayers } = c.m("backStack.js");
      const shut = [];
      const near = holdBack(() => void shut.push("near"), "near");
      const board = holdBack(() => void shut.push("board"));
      let stay = true;
      const inner = holdBack(() => (stay ? false : void shut.push("inner")), "inner:1");
      ok("back", backLayers().join() === "near,overlay,inner:1", `段の重なりが違う（${backLayers().join()}）`);
      f.press();
      await wait(20);
      ok("back", backLayers().at(-1) === "inner:1" && f.at() === 3 && !shut.length, `閉じるのを断った板が、段を失う（${shut.join()}・深さ ${f.at()}）`);
      stay = false;
      f.press();
      await wait(20);
      f.press();
      await wait(20);
      ok("back", shut.join() === "inner,board", `戻る2回で閉じたのは ${shut.join()}（中の板、施設の順のはず）`);
      near();
      await wait(30);
      ok("back", f.at() === 0, `島から出たのに、履歴の段が ${f.at()} 段残る`);
      inner();
      board();
      f.w.history.pushState({ gameOverlay: 1 });
      f.w.history.pushState({ gameOverlay: 2 });
      rootBack();
      await wait(30);
      ok("back", f.at() === 0, "読み直したあとの表紙で、戻るが空振りする");
      delete globalThis.window;
    }
    {
      const { usePress4 } = c.m("press4.js");
      const target = (disabled = false) => ({ disabled, setAttribute() {}, removeAttribute() {}, addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, right: 100, bottom: 50 }) });
      const ev = (o) => ({ pointerType: "touch", pointerId: 2, clientX: 50, clientY: 20, currentTarget: target(), detail: 1, ...o });
      let n = 0;
      const p = usePress4(() => n++);
      p.onPointerDown(ev());
      p.onPointerUp(ev());
      ok("press", n === 1, `2本目の指（click が来ない）で押して ${n} 回`);
      p.onClick(ev());
      ok("press", n === 1 || n === 0, `1本の指で押して ${n} 回（あとの click を数える）`);
      const was = n;
      p.onPointerDown(ev({ pointerId: 3 }));
      p.onPointerUp(ev({ pointerId: 3, clientX: 400 }));
      ok("press", n === was, "ボタンの外で離しても押したことになる");
      p.onClick(ev({ detail: 0 }));
      ok("press", n === was + 1, "キーボードと読み上げで押せない");
      let k = 0;
      const mouse = usePress4(() => k++);
      mouse.onPointerDown(ev({ pointerType: "mouse" }));
      mouse.onPointerUp(ev({ pointerType: "mouse" }));
      mouse.onClick(ev({ pointerType: "mouse" }));
      ok("press", k === 1, `マウスで押して ${k} 回`);
    }
    {
      const { again4 } = c.m("again4.js");
      ok("again", again4("down") && again4("maintenance") && again4("quota"), "待てば通る断りで、送り直さない");
      ok("again", !again4("own") && !again4("signin"), "待っても通らない断りで、送り直し続ける");
    }
    {
      const at = src["keepers.ts"].indexOf("export const KEEPERS");
      for (const id of ["npc-takashi", "npc-chef", "npc-guide"]) {
        const head = src["keepers.ts"].indexOf(`id: "${id}"`, at);
        const row = src["keepers.ts"].slice(head, src["keepers.ts"].indexOf("],", head));
        const lines = [...row.matchAll(/^ {6}"(.+)",$/gm)].map((x) => x[1]);
        ok("talk", head > 0 && lines.length >= 3 && row.includes("yields: true"), `${id}: そばに寄っても話せないか、遊び場をふさぐ`);
        for (const l of lines) ok("talk", [...l].length <= 60, `${id}: ひとことが3行に入らない`);
      }
    }
    {
      const all = HUD.flatMap((p) => hudButtons(p, src[p]));
      ok("hud", all.length >= 8, `島の上のボタンが ${all.length} 個しか読めない`);
      for (const [cls, press, click] of all) ok("hud", press && !click, `${cls}: 歩きながら2本目の指で押せない（\`usePress4\` を通っていない）`);
    }
    {
      const { noticeMs4 } = c.m("noticeMs.js");
      ok("notice", noticeMs4("トマト +1") === 1500, "品を手に入れた知らせが1.5秒でない");
      ok("notice", noticeMs4("さっきの分は、届いていませんでした。もう一度押してください。") >= 3000, "届かなかった知らせが、読み終わる前に消える");
    }
    {
      const l = src["v4/story/Layer4.tsx"];
      ok("mem", l.includes('if (shown?.kind === "memory") memRead(shown.st);') && l.includes('kindOf(st.step) === "memory" ? memRead(st)'), "思い出の「とじる」か戻るが、答えが来るまで閉じない");
    }
    {
      ok("tower", /\.tw4-frame\.is-ghost\.is-held \{ animation: none; \}/.test(src["tower4.css"]) && src["Tower4.tsx"].includes('snap.star === undefined ? "tw4-frame is-ghost is-held"'), "答えを待つあいだに止めた枠が薄れて、枠が1つも無くなる");
    }
    {
      const { nextChange4, waitChange4 } = c.m("next4.js");
      const kv = (await import("../../tools/game/v4sim/k.mjs")).cloneK()["K-76"].value.hourJst;
      const end = Date.UTC(2026, 11, 14, 15 + kv, 0, 0);
      const full = { day: "2026-12-14", stamina: { v: 5, max: 5, nextAt: null }, gather: { waiting: { pick: { n: 0, nextAt: null }, shake: { n: 0, nextAt: null } } } };
      /* 日の切れ目・スタミナ・採集などのいちばん早い時刻は、口が `nextAt` で言う（`functions/selftest/game_v4_next_selftest.mjs`） */
      ok("day", nextChange4({ ...full, nextAt: end }) === end, "口が言った次の時刻（日の切れ目）で読み直さない");
      ok("day", nextChange4({ ...full, nextAt: end - 60_000 }) === end - 60_000, "先に戻るスタミナの時刻で読み直さない");
      ok("day", nextChange4({}) === null && nextChange4(null) === null && waitChange4(null, end) === 1_800_000, "次の時刻の無い答えで投げるか、30分で読み直さない");
      ok("day", waitChange4(end, end - 7_200_000) === 1_800_000 && waitChange4(end, end - 200) >= 700 && waitChange4(end, end + 60_000) >= 10_000, "待つ長さが、30分より長いか、替わったあとに続けて叩く");
      const isle = src["v4/Isle4.tsx"];
      ok("day", src["next4.ts"].includes("[view, due]") && isle.includes("useNext4(view, reload, sheet)"), "読み直しても次の時刻が同じだと、時計を掛け直さない（30分で1度読んで終わる）");
      ok("day", isle.includes("dayWas.current !== view.day") && isle.includes("text: NEW_DAY4"), "日が替わったことを知らせない");
    }
    {
      /* 偽のサーバー: 番号ごとに1回だけ買う。`lose` のあいだは、済んだあとの返事が消える */
      const was = { fetch: globalThis.fetch, setTimeout: globalThis.setTimeout };
      const s = { coins: 100, ops: {}, seen: [], lose: true, reach: true, asks: true };
      globalThis.setTimeout = (f, ms, ...a) => was.setTimeout(f, Math.min(ms, ms >= 12_000 ? ms : 1), ...a);
      globalThis.fetch = async (url, init) => {
        if (!s.reach) throw new TypeError("offline");
        const u = new URL(url);
        const out = { ok: true, me: { coins: s.coins } };
        if (init.method === "POST") {
          const b = JSON.parse(init.body);
          s.seen.push(b.op);
          if (!s.ops[b.op]) s.coins -= 10;
          s.ops[b.op] = { bought: b.key };
          if (s.lose) throw new TypeError("lost");
          return { status: 200, json: async () => ({ ok: true, got: s.ops[b.op], me: { coins: s.coins } }) };
        }
        if (s.lose) throw new TypeError("lost");
        const asked = (u.searchParams.get("ops") ?? "").split(",").filter(Boolean);
        if (asked.length && s.asks) out.landed = Object.fromEntries(asked.filter((x) => s.ops[x]).map((x) => [x, s.ops[x]]));
        return { status: 200, json: async () => out };
      };
      try {
        const { realApi4 } = c.m("api4.js");
        let who = "u1";
        const api = realApi4(async () => "t", () => who);
        const buy = { type: "shop.buy", key: "m:flour", n: 1 };
        const a = await api.act(buy);
        ok("lost", !a.ok && a.why === "down" && s.coins === 90, `返事の消えた買い物の前提が崩れた（${s.coins}）`);
        s.lose = false;
        const b = await api.act(buy);
        ok("lost", b.ok && s.coins === 90, `「もう一度」で ${(100 - s.coins) / 10} 回買った`);
        const b2 = await api.act(buy);
        ok("lost", b2.ok && s.coins === 80, "返事が来たあとの、次の1つが買えない（同じ番号を使い続けた）");
        /* 押し直さなくても、つながって読んだときに分かる */
        s.lose = true;
        await api.act(buy);
        s.lose = false;
        const m = await api.me();
        ok("lost", m.settled?.length === 1 && m.settled[0].got?.bought === "m:flour" && m.settled[0].body.key === "m:flour", `済んでいた買い物を、読んだときに確かめない（${JSON.stringify(m.settled)}）`);
        ok("lost", !(await api.me()).settled?.length, "同じことを2度知らせる");
        /* 済んでいたと分かった直後（知らせを読む前）の押し直しは、2つめを買わない。読み終わったあとの1回は買う */
        const had = s.coins;
        const b3 = await api.act(buy);
        ok("lost", b3.ok && s.coins === had, "知らせと同時に押した「もう一度」で、2つめを買った");
        const clock = Date.now;
        await (async () => { s.lose = true; await api.act(buy); s.lose = false; await api.me(); })();
        Date.now = () => clock() + 5_000;
        const had2 = s.coins;
        await api.act(buy);
        Date.now = clock;
        ok("lost", s.coins === had2 - 10, "読み終わったあとの、次の1つが買えない");
        /* 本当に届いていなかった: 1度だけ知らせ、番号は控えたまま */
        s.reach = false;
        await api.act(buy);
        s.reach = true;
        const m2 = await api.me();
        ok("lost", m2.settled?.length === 1 && m2.settled[0].got === null && !(await api.me()).settled?.length, "届いていなかったことを、1度だけ知らせない");
        /* 画面だけ先に配られた数分: 済んだかを答えない前の口（`landed` が無い）には、「買えていなかった」と言わない。口がそろえば、済んでいたと言う */
        who = "u3";
        s.asks = false;
        s.lose = true;
        await api.act(buy);
        s.lose = false;
        const paid = s.coins;
        ok("lost", !(await api.me()).settled?.length, "前の口の答えで、済んだ買い物を「買えていなかった」と言う");
        s.asks = true;
        ok("lost", (await api.me()).settled?.[0]?.got?.bought === "m:flour" && s.coins === paid, "口がそろったあとに、済んでいた買い物を言わない");
        who = "u1";
        /* ほかの人の番号を送らない・コンロの操作は控えない */
        s.lose = true;
        await api.act(buy);
        const mine = s.seen.at(-1);
        who = "u2";
        await api.act(buy);
        ok("lost", s.seen.at(-1) !== mine, "別の人の番号で送った");
        who = "u1";
        s.lose = false;
        await api.act(buy);
        ok("lost", s.seen.at(-1) === mine, "本人の押し直しが、同じ番号でない");
        s.lose = true;
        await api.act({ type: "cook.start", stove: 0 });
        s.lose = false;
        ok("lost", !(await api.me()).settled?.length, "コンロの操作を控えた（古い答えで、鍋の時計がずれる）");
        ok("lost", src["v4/Isle4.tsx"].includes("settledRef.current(fresh ? prev : r.me, r.me, x)"), "押し直しと読み出しの両方が、増えた数を言う（1つ買って「+2」）");
      } finally {
        Object.assign(globalThis, was);
      }
    }
    {
      /* 受け取り: 送った `lose` 回ぶんの返事だけが消える（`reach` が偽なら、そもそも届いていない）。くらしは読める */
      const was = { fetch: globalThis.fetch, setTimeout: globalThis.setTimeout };
      globalThis.setTimeout = (f, ms, ...a) => was.setTimeout(f, Math.min(ms, ms >= 12_000 ? ms : 1), ...a);
      const srv = (o) => {
        const s = { did: {}, seen: [], gets: 0, lose: 3, reach: true, me: true, ...o };
        globalThis.fetch = async (url, init) => {
          if (init.method !== "POST") {
            s.gets++;
            if (!s.me) throw new TypeError("offline");
            const asked = (new URL(url).searchParams.get("ops") ?? "").split(",").filter(Boolean);
            return { status: 200, json: async () => ({ ok: true, me: {}, landed: Object.fromEntries(asked.filter((x) => s.did[x]).map((x) => [x, s.did[x]])) }) };
          }
          const b = JSON.parse(init.body);
          s.seen.push(b.op);
          const lost = s.seen.length <= s.lose;
          if (!lost || s.reach) s.did[b.op] ??= { n: Object.keys(s.did).length + 1 };
          if (lost) throw new TypeError("lost");
          return { status: 200, json: async () => ({ ok: true, got: s.did[b.op], me: {} }) };
        };
        return s;
      };
      try {
        const { realApi4 } = c.m("api4.js");
        const api = realApi4(async () => "t", () => "seek");
        for (const type of ["trip.take", "cook.end", "gourmet.finish", "photo.finish", "market.claim"]) {
          for (const reach of [true, false]) {
            const s = srv({ reach });
            const r = await api.act({ type, reach });
            ok("seek", r.ok && r.got?.n === 1 && Object.keys(s.did).length === 1 && new Set(s.seen).size === 1, `${type}: ${reach ? "返事が消える" : "届いていない"}と、受け取った中身を見せない（受け取り ${Object.keys(s.did).length} 回・番号 ${new Set(s.seen).size} 個）`);
          }
        }
        const off = srv({ me: false, lose: 99 });
        ok("seek", !(await api.act({ type: "trip.take", off: 1 })).ok && off.seen.length === 3, `電波が戻っていないのに送り直す（${off.seen.length} 回）`);
        const own = srv();
        ok("seek", !(await api.act({ type: "cook.step" })).ok && own.gets === 0, "自分で送り直す鍋の合図を、ここでも待たせる");
      } finally {
        Object.assign(globalThis, was);
      }
    }
  } finally {
    c.done();
  }
  return bad;
}

const swap = (ctl) => {
  const n = SRC[ctl[2]].split(ctl[3]).length - 1;
  if (n !== 1) {
    console.log(`✕ 対照 ${ctl[0]}: 書き換える字が ${n} か所（1か所のはず）`);
    process.exit(2);
  }
  return { ...SRC, [ctl[2]]: SRC[ctl[2]].replace(ctl[3], () => ctl[4]) };
};
const only = process.env.BREAK;
const ctl0 = only ? CONTROLS.find((c) => c[0] === only) : null;
if (only && !ctl0) {
  console.log(`✕ 知らない BREAK: ${only}`);
  process.exit(2);
}
let fell = 0;
const first = await run(ctl0 ? swap(ctl0) : SRC);
for (const l of LEGS) {
  if (first[l].length) fell++;
  console.log(first[l].length ? `✕  ${l}: ${first[l].join(" / ")}` : `ok  ${l}`);
}
if (!only) {
  for (const ctl of CONTROLS) {
    const got = await run(swap(ctl));
    const red = LEGS.filter((l) => got[l].length);
    const good = red.length === 1 && red[0] === ctl[1];
    if (!good) fell++;
    console.log(`[対照] BREAK=${ctl[0]} → ${good ? `○ ${ctl[1]} だけが落ちる` : `✕ 落ちた足: ${red.join("・") || "なし"}（狙いは ${ctl[1]}）`}`);
  }
}
console.log(`足 ${LEGS.length} 本・対照 ${CONTROLS.length} 本 / 落ちた ${fell}`);
process.exit(fell ? 1 : 0);
