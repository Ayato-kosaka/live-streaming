/**
 * **美食家のクイズで、答えていない問いが勝手に送られないか。**（V-C05-1・V-X08-4）
 *
 *     node site/selftest/gamev4_ask_selftest.mjs
 *     BREAK=old node site/selftest/gamev4_ask_selftest.mjs   # 対照を1本だけ（終了コード 1）
 *
 * 起きたこと（2026-12-23）: 1問目が時間切れになると、2問目が見ないうちに1問目の選びのまま送られ、答え合わせは2問目のものになり、
 * 3問目だけ自分で答えられた。口の答えで「いまの問い」が2問目に替わったあと、時計の片づけ（React の効果）より先に次の1コマが走り、
 * 使い切った1問目の時計で2問目を時間切れと読んでいた。
 *
 * 見かた: `useAsk4.ts` と `ui.tsx` の `useGameClock` の本物を、手で回せる小さい React の上で動かす。**描いたあと、効果が回る前に
 * 1コマ走る**ところまで写す（ブラウザはこの順で動く。効果をすぐ回す写しでは、この不具合は出ない）。口の写しは、判定の済んだ問いは
 * 前の判定を返すだけ・順に1つずつ（`functions/src/game/v4/play.ts` の `stepPlay`。サーバーの側は `game_v4_gourmet_selftest.mjs`）。
 *
 * 足（確かめ）:
 *  1. timeout 1問目の時間切れで、送るのは1問目だけ。答え合わせは1問目。次の問いは、選びもヒントも空で、時間は満ちたところから
 *  2. slow    時間切れの間際に答え、返事が遅れて時間を過ぎても、送るのは1問目だけ
 *  3. lost    口には届いて返事だけが消えても、読み直しで1問目の答え合わせに進み、2問目を時間切れにしない
 *  4. down    届かなかったら時計は続きから進み、同じ問いを送り直せる。時間切れのあとは、ひとりでに送り続けない
 *  5. mash    「こたえる」の所を続けて押しても、答え合わせと次の問いを読まずに飛ばさない
 *     go      答え合わせで「つぎの問題」を続けて押しても、2.2秒までには次の問いへ進む（読まない押しで待ちを延ばし続けない）
 *  6. twice   返事を待つあいだに押しても、送るのは1回
 *  7. hide    画面を裏に回しているあいだ、時間は進まない
 *  8. resume  2問目の途中で離れて開き直すと、2問目から、空の選びで始まる。時計は使ったぶんの続きから（立って座り直すだけで満タンに戻さない）
 *  9. all     3問とも時間切れにしても、1問ずつ・1回ずつ送る（2問目・3問目の時計も効く）
 * 10. empty   何も選ばずに答えても、次の問いは送らない
 * 11. wire    問いの答えを送るのは `useAsk4.ts` の1か所だけ。塔の「撮る」（投げる・撮る・先へ）と、店の席の「平らげる」・名前と星の
 *             画面は、段が替わった直後の押しを読まない（続けて押した指で、1枚目を撮り・最後の答え合わせを飛ばしていた）
 * 12. frame   段の替わった時計は、片づけの前の1コマを呼ばない（`useGameClock` を使う全部の遊びの守り）
 *
 * 0=通った / 1=落ちた / 2=確かめられなかった
 */

import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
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
const V4 = join(SITE, "components", "game", "v4");
const ASK = readFileSync(join(V4, "screens", "place", "useAsk4.ts"), "utf8");
const UI = readFileSync(join(V4, "ui.tsx"), "utf8");
const TOWER = readFileSync(join(V4, "world", "photo", "play.ts"), "utf8");
const MEAL = readFileSync(join(V4, "world", "gourmet", "Meal.tsx"), "utf8");
const TAP = readFileSync(join(V4, "screens", "place", "steady4.ts"), "utf8");
/** `ui.tsx` から、時計の口だけを抜く（ほかの部品は絵の読み込みを伴う） */
function clockOf(src) {
  const f = ts.createSourceFile("ui.tsx", src, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
  const fn = f.statements.find((s) => ts.isFunctionDeclaration(s) && s.name?.text === "useGameClock");
  if (!fn) stop("ui.tsx に useGameClock が無い");
  return `import { useEffect, useRef } from "react";\n${fn.getText(f)}`;
}

const LIMIT = 16_700;
const FRAME = 50;
const Q = [0, 1, 2].map((i) => ({ i, kind: "A", q: `問い${i + 1}`, hint: "", opts: ["あ", "い", "う", "え", "お"] }));

/** 1つの場（画面と口と時計） */
function world(src) {
  let now = 1_000;
  let id = 0;
  const frames = new Map();
  let timers = [];
  const on = {};
  const bus = {
    addEventListener: (t, f) => (on[t] ??= new Set()).add(f),
    removeEventListener: (t, f) => on[t]?.delete(f),
  };
  const document = { visibilityState: "visible", ...bus };

  /* 手で回す React。効果はためて、描いたあとの1コマが済んでから回す */
  const slots = [];
  let cur = 0;
  let dirty = true;
  let effects = [];
  const same = (a, b) => a && b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
  const React = {
    useState(init) {
      const s = (slots[cur++] ??= { v: typeof init === "function" ? init() : init });
      return [s.v, (n) => {
        const v = typeof n === "function" ? n(s.v) : n;
        if (!Object.is(v, s.v)) (s.v = v), (dirty = true);
      }];
    },
    useRef: (v) => (slots[cur] ??= { current: v }) && slots[cur++],
    useCallback: (f) => f,
    useEffect(f, deps) {
      const i = cur++;
      if (slots[i] && same(slots[i].deps, deps)) return;
      const old = slots[i];
      const me = (slots[i] = { deps, off: old?.off });
      effects.push(() => (me.off?.(), (me.off = f() ?? null)));
    },
  };
  const load = (code, more = {}) => {
    const mod = { exports: {} };
    const js = ts.transpileModule(code, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const req = (n) => (n === "react" ? React : (more[n] ?? stop(`${n} を読もうとした`)));
    new Function("require", "module", "exports", "document", "window", "performance", "requestAnimationFrame", "cancelAnimationFrame", js)(
      req, mod, mod.exports, document, bus, { now: () => now }, (f) => (frames.set(++id, f), id), (i) => frames.delete(i));
    return mod.exports;
  };
  const clock = load(clockOf(src.ui));
  const { useAsk4 } = load(src.ask, { "../../ui": clock, "./steady4": load(src.tap ?? TAP) });

  /* 口の写し */
  const steps = [];
  const pub = () => ({ id: "p", steps: [...steps], next: Q[steps.length] ?? null });
  const net = { delay: 100, mode: "ok" };
  const log = [];
  let play = pub();
  const serve = (b) => {
    if (b.i < steps.length) return true;
    if (b.i !== steps.length) return false;
    steps.push({ i: b.i, picked: b.picked, pts: 0, right: [] });
    return true;
  };
  const wait = (ms) => new Promise((ok) => timers.push({ at: now + ms, f: ok }));
  const send = async (b) => {
    log.push({ i: b.i, picked: b.picked, now });
    const mode = net.mode;
    await wait(net.delay);
    if (mode === "down") return { ok: false, why: "down" };
    const ok = serve(b);
    if (mode === "lost") {
      /* 返事だけが消えた。断りを返し、少しあとに読み直しが届く（`Isle4.tsx` の `runAct`） */
      timers.push({ at: now + 300, f: () => ((play = pub()), (dirty = true)) });
      return { ok: false, why: "down" };
    }
    play = pub();
    dirty = true;
    return ok ? { ok: true } : { ok: false, why: "bad-request" };
  };

  let out;
  let left = 1;
  const draw = () => {
    for (let g = 0; dirty && g < 50; g++) {
      dirty = false;
      cur = 0;
      out = useAsk4({ play, limit: LIMIT, send, onLeft: (x) => (left = x) });
    }
  };
  const flush = () => {
    const e = effects;
    effects = [];
    e.forEach((f) => f());
  };
  /** 溜まった約束を済ませて描く（効果は、次の1コマのあと） */
  const settle = async () => {
    for (let i = 0; i < 20; i++) await Promise.resolve();
    draw();
  };
  const step = async (ms = FRAME) => {
    now += ms;
    const due = timers.filter((t) => t.at <= now);
    timers = timers.filter((t) => t.at > now);
    due.forEach((t) => t.f());
    await settle();
    if (document.visibilityState === "visible") {
      const fs = [...frames.values()];
      frames.clear();
      fs.forEach((f) => f(now));
    }
    flush();
    await settle();
  };
  /* 押した（ブラウザは、押しを渡す前に残っている効果を回す） */
  const press = async (f) => {
    flush();
    await settle();
    flush();
    f(out);
    await settle();
  };
  return {
    net, log, steps, step, flush,
    get at() {
      return { phase: out.phase, i: out.q?.i ?? null, picked: [...out.picked], hint: out.hint, left, more: out.more };
    },
    boot: () => step(),
    async run(ms) {
      for (const end = now + ms; now < end; ) await step();
    },
    pick: (i) => press((o) => o.toggle(i)),
    hint: () => press((o) => o.openHint()),
    answer: () => press((o) => void o.answer()),
    next: () => press((o) => o.toNext()),
    /** 画面の下のいちばんの操作（段で替わる） */
    main: () => press((o) => (o.phase === "ask" ? void o.answer() : o.phase === "review" ? o.toNext() : undefined)),
    async show(v) {
      document.visibilityState = v ? "visible" : "hidden";
      [...(on.visibilitychange ?? [])].forEach((f) => f());
      await settle();
    },
    /** 閉じて、開き直す */
    async reopen() {
      for (const s of slots) s?.off?.();
      slots.length = 0;
      frames.clear();
      effects = [];
      play = pub();
      dirty = true;
      await step();
    },
  };
}

const need = (ok, m) => {
  if (!ok) throw new Error(m);
};
const sent = (w) => w.log.map((x) => `問い${x.i + 1}[${x.picked.join("")}]`).join("・") || "なし";
const only = (w, n, m) => need(w.log.length === n && w.log.every((x) => x.i === w.log[0].i), `${m}: 送ったのは ${sent(w)}`);
const review1 = (w) => need(w.at.phase === "review" && w.at.i === 0, `1問目の答え合わせが出ていない（${w.at.phase} 問い${w.at.i + 1}）`);
/** 次の問いが、まっさらで出ているか */
const fresh = async (w, i) => {
  await w.run(500);
  await w.next();
  await w.run(100);
  need(w.at.phase === "ask" && w.at.i === i, `「つぎの問題」で問い${i + 1}が出ていない（${w.at.phase} 問い${w.at.i + 1}）`);
  need(!w.at.picked.length && !w.at.hint, `問い${i + 1}に前の選び・ヒントが残っている（${JSON.stringify(w.at)}）`);
  need(w.at.left > 0.98, `問い${i + 1}の時計が満ちていない（残り ${w.at.left.toFixed(2)}）`);
};

const LEGS = {
  async timeout(src) {
    const w = world(src);
    await w.boot();
    await w.pick(0);
    await w.hint();
    await w.run(LIMIT + 5_000);
    only(w, 1, "1問目の時間切れ");
    need(w.log[0].picked.join() === "0", `選んでいた項目を送っていない（${sent(w)}）`);
    review1(w);
    await fresh(w, 1);
    await w.run(3_000);
    only(w, 1, "2問目に入って3秒");
  },
  async slow(src) {
    const w = world(src);
    await w.boot();
    await w.pick(1);
    await w.run(LIMIT - 1_000);
    w.net.delay = 4_000;
    await w.answer();
    await w.run(8_000);
    only(w, 1, "遅い返事のあいだに時間を過ぎた");
    review1(w);
    await fresh(w, 1);
  },
  async lost(src) {
    const w = world(src);
    await w.boot();
    await w.pick(1);
    await w.run(LIMIT - 1_000);
    w.net.mode = "lost";
    await w.answer();
    await w.run(4_000);
    only(w, 1, "返事だけが消えた");
    review1(w);
    w.net.mode = "ok";
    await fresh(w, 1);
  },
  async down(src) {
    const w = world(src);
    await w.boot();
    await w.pick(1);
    await w.run(10_000);
    const was = w.at.left;
    w.net.mode = "down";
    w.net.delay = 3_000;
    await w.answer();
    await w.run(3_100);
    need(w.at.phase === "ask" && Math.abs(w.at.left - was) < 0.05, `届かなかったあとの時計が続きからでない（${was.toFixed(2)} → ${w.at.left.toFixed(2)}）`);
    await w.run(60_000);
    need(w.log.length === 2, `時間切れのあと、ひとりでに送り続けた（${w.log.length}回）`);
    w.net.mode = "ok";
    await w.answer();
    await w.run(4_000);
    review1(w);
    need(w.steps.length === 1 && w.steps[0].picked.join() === "1", `判定が ${JSON.stringify(w.steps)}`);
  },
  async mash(src) {
    const w = world(src);
    await w.boot();
    await w.pick(0);
    await w.run(500);
    for (let i = 0; i < 12; i++) {
      await w.main();
      await w.run(150);
    }
    only(w, 1, "続けて押した");
    review1(w);
  },
  async go(src) {
    for (const gap of [100, 200, 300, 399, 500]) {
      const w = world(src);
      await w.boot();
      await w.pick(0);
      await w.run(500);
      await w.answer();
      await w.run(150);
      review1(w);
      for (let t = 0; t < 2_200 && w.at.i === 0; t += gap) {
        await w.next();
        await w.run(gap);
      }
      need(w.at.phase === "ask" && w.at.i === 1, `${gap}ミリ秒おきに押すと「つぎの問題」が進まない（${w.at.phase} 問い${w.at.i + 1}）`);
    }
  },
  async twice(src) {
    const w = world(src);
    await w.boot();
    await w.run(500);
    w.net.delay = 2_000;
    await w.answer();
    await w.run(600);
    await w.answer();
    await w.answer();
    await w.run(3_000);
    only(w, 1, "待つあいだに押した");
    review1(w);
  },
  async hide(src) {
    const w = world(src);
    await w.boot();
    await w.run(6_000);
    await w.show(false);
    await w.run(60_000);
    await w.show(true);
    await w.run(1_000);
    need(!w.log.length && w.at.left > 0.5, `裏にいるあいだに時間が進んだ（残り ${w.at.left.toFixed(2)}・${sent(w)}）`);
    await w.run(LIMIT);
    only(w, 1, "戻ってからの時間切れ");
  },
  async resume(src) {
    const w = world(src);
    await w.boot();
    await w.run(500);
    await w.answer();
    await w.run(500);
    await fresh(w, 1);
    await w.pick(3);
    await w.run(9_000);
    await w.reopen();
    await w.run(200);
    need(w.at.phase === "ask" && w.at.i === 1 && !w.at.picked.length && Math.abs(w.at.left - (1 - 9_200 / LIMIT)) < 0.04, `開き直した2問目が ${JSON.stringify(w.at)}`);
    only(w, 1, "開き直した");
  },
  async all(src) {
    const w = world(src);
    await w.boot();
    for (const i of [0, 1, 2]) {
      await w.pick(i);
      await w.run(LIMIT + 2_000);
      need(w.log.length === i + 1 && w.log[i].i === i && w.log[i].picked.join() === String(i), `問い${i + 1}の時間切れで ${sent(w)}`);
      need(w.at.phase === "review" && w.at.i === i, `問い${i + 1}の答え合わせが出ていない（${w.at.phase} 問い${w.at.i + 1}）`);
      if (i < 2) await fresh(w, i + 1);
    }
    need(!w.at.more, "3問のあとに、まだ次がある");
  },
  async empty(src) {
    const w = world(src);
    await w.boot();
    await w.run(500);
    await w.answer();
    await w.run(3_000);
    only(w, 1, "何も選ばずに答えた");
    review1(w);
    await fresh(w, 1);
  },
  async wire(src) {
    const walk = (n, f) => (f(n), ts.forEachChild(n, (c) => walk(c, f)));
    const parse = (name, code) => ts.createSourceFile(name, code, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX);
    const from = [];
    for (const f of readdirSync(V4, { recursive: true }).map(String).filter((x) => /\.tsx?$/.test(x) && !x.endsWith(".gen.ts"))) {
      walk(parse(f, readFileSync(join(V4, f), "utf8")), (n) => {
        if (ts.isPropertyAssignment(n) && n.name.getText() === "type" && ts.isStringLiteral(n.initializer) && n.initializer.text === "gourmet.answer") from.push(f);
      });
    }
    need(from.length === 1 && from[0].endsWith("useAsk4.ts"), `答えを送る所が ${from.join("・") || "無い"}`);
    const calls = (n, what) => {
      let k = 0;
      walk(n, (m) => void (k += ts.isCallExpression(m) && m.expression.getText() === what ? 1 : 0));
      return k;
    };
    const parts = {};
    walk(parse("play.ts", src.tower ?? TOWER), (n) => {
      if (ts.isMethodDeclaration(n)) parts[n.name.getText()] = n;
    });
    for (const [m, what] of [["cast", "投げる"], ["press", "撮る"], ["show", "先へ"]]) {
      need(parts[m], `塔に ${m} が無い`);
      need(calls(parts[m], "this.hand.ok") === 1, `塔の「${what}」が、段の替わった直後の押しを読む`);
    }
    need(parts.set && calls(parts.set, "this.hand.turn") === 1, "塔の段が替わっても、数え直さない");
    const eat = {};
    walk(parse("Meal.tsx", src.meal ?? MEAL), (n) => {
      if (ts.isVariableDeclaration(n) && n.initializer) eat[n.name.getText()] = n;
    });
    for (const [m, what] of [["go", "平らげる"], ["next", "店を出る"]]) need(eat[m] && calls(eat[m], "steady") === 1, `店の席の「${what}」が、段の替わった直後の押しを読む`);
  },
  async frame(src) {
    /* 時計だけを、使い切ったところで段ごと替える */
    const w = clockWorld(src);
    w.draw("a");
    w.flush();
    w.tick(20_000);
    const n = w.calls.length;
    w.draw("b");
    w.tick(16);
    need(w.calls.length === n, `段が替わったあと、前の時計（${w.calls.at(-1)}）の1コマを呼んだ`);
    w.flush();
    w.tick(16);
    need(w.calls.length > n && w.calls.at(-1) < 100, `次の段の時計が 0 から始まらない（${w.calls.at(-1)}）`);
    w.draw(null);
    const m = w.calls.length;
    w.tick(16);
    need(w.calls.length === m, "止めたあとに1コマを呼んだ");
  },
};

/** 時計だけの場 */
function clockWorld(src) {
  let now = 0;
  let id = 0;
  const frames = new Map();
  const slots = [];
  let cur = 0;
  let effects = [];
  const React = {
    useRef: (v) => (slots[cur] ??= { current: v }) && slots[cur++],
    useEffect(f, deps) {
      const i = cur++;
      const old = slots[i];
      if (old && deps.every((x, k) => Object.is(x, old.deps[k]))) return;
      const me = (slots[i] = { deps, off: old?.off });
      effects.push(() => (me.off?.(), (me.off = f() ?? null)));
    },
  };
  const bus = { addEventListener() {}, removeEventListener() {} };
  const mod = { exports: {} };
  const js = ts.transpileModule(clockOf(src.ui), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function("require", "module", "exports", "document", "window", "performance", "requestAnimationFrame", "cancelAnimationFrame", js)(
    () => React, mod, mod.exports, { visibilityState: "visible", ...bus }, bus, { now: () => now }, (f) => (frames.set(++id, f), id), (i) => frames.delete(i));
  const calls = [];
  return {
    calls,
    draw(turn) {
      cur = 0;
      mod.exports.useGameClock({ running: turn !== null, turn: turn ?? "", base: 0, onFrame: (t) => calls.push(t), onHide() {} });
    },
    flush() {
      const e = effects;
      effects = [];
      e.forEach((f) => f());
    },
    tick(ms) {
      now += ms;
      const fs = [...frames.values()];
      frames.clear();
      fs.forEach((f) => f());
    },
  };
}

const swap = (src, a, b) => {
  if (src.split(a).length !== 2) stop(`対照の当て先が1つでない: ${a}`);
  return src.replace(a, b);
};
const noHold = (s) => swap(s, "held.play === play.id) return held;", "held.play === play.id && (!play.next || play.next.i === held.q.i)) return held;");
const noGuard = (s) => swap(s, "if (want.current === mine) frame.current(now());", "frame.current(now());");
const noTurn = (s) => swap(s, "}, [running, turn]);", "}, [running]);");
const BREAKS = {
  old: ["口が次の問いを返したら画面の問いも替え、時計は問いを見ず、答えを待つあいだも進む（直す前）", ["timeout", "slow", "lost"], () => ({ ask: swap(noHold(ASK), "limit > 0 && !waiting,", "limit > 0,"), ui: noTurn(noGuard(UI)) })],
  hold: ["口が次の問いを返したら、画面の問いも替える", ["timeout", "slow", "lost", "mash"], () => ({ ask: noHold(ASK), ui: UI })],
  frame: ["段が替わっても、片づけまで前の時計を回す", ["frame"], () => ({ ask: ASK, ui: noGuard(UI) })],
  turn: ["時計が、問いの替わりを知らない", ["frame"], () => ({ ask: ASK, ui: noTurn(UI) })],
  carry: ["選びとヒントを、問いで分けない", ["timeout", "all"], () => ({ ask: swap(ASK, "pen?.key === key ? pen :", "pen ? pen :"), ui: UI })],
  tap: ["段が替わった直後の押しも読む", ["mash"], () => ({ ask: ASK, ui: UI, tap: swap(TAP, "if (t - born >= TAP_CAP_MS || t - from >= TAP_MS) return true;", "return true;") })],
  stick: ["読まない押しで、待ちを延ばし続ける", ["go"], () => ({ ask: ASK, ui: UI, tap: swap(TAP, "t - born >= TAP_CAP_MS || ", "") })],
  tower: ["塔の「撮る」が、段の替わった直後の押しも読む", ["wire"], () => ({ ask: ASK, ui: UI, tower: swap(TOWER, "r.n >= r.play.total || !this.hand.ok()) return;", "r.n >= r.play.total) return;") })],
  meal: ["店の席の「平らげる」が、段の替わった直後の押しも読む", ["wire"], () => ({ ask: ASK, ui: UI, meal: swap(MEAL, "void (steady() && finish())", "void finish()") })],
  again: ["時間切れの印を見ない", ["down"], () => ({ ask: swap(ASK, "if (t < limit || fired.current === key) return;", "if (t < limit) return;"), ui: UI })],
  restart: ["届かなかったら、時計を頭から数え直す", ["down"], () => ({ ask: swap(ASK, "base: spent.get(key) ?? 0,", "base: 0,"), ui: UI })],
};

async function leg(name, src) {
  try {
    await LEGS[name](src);
    return null;
  } catch (e) {
    return e.message;
  }
}

const one = process.env.BREAK;
if (one) {
  if (!BREAKS[one]) stop(`対照 ${one} は無い（${Object.keys(BREAKS).join("・")}）`);
  const [what, legs, make] = BREAKS[one];
  let bad = 0;
  for (const l of legs) {
    const e = await leg(l, make());
    if (e) bad++;
    console.log(`${e ? "落ちた" : "通った"} ${l}: ${e ?? ""}`);
  }
  console.log(`対照 ${one}（${what}）: ${bad}本が落ちた`);
  process.exit(bad ? 1 : 0);
}

let ng = 0;
for (const l of Object.keys(LEGS)) {
  const e = await leg(l, { ask: ASK, ui: UI });
  if (e) ng++;
  console.log(`${e ? "NG" : "ok"} ${l}${e ? `: ${e}` : ""}`);
}
for (const [k, [what, legs, make]] of Object.entries(BREAKS)) {
  const src = make();
  for (const l of legs) {
    const e = await leg(l, src);
    if (!e) ng++;
    console.log(`${e ? "ok" : "NG"} 対照 ${k}（${what}）で ${l} が${e ? "落ちる" : "落ちない"}${e ? `: ${e}` : ""}`);
  }
}
console.log(ng ? `${ng} 件落ちた` : "全部通った");
process.exit(ng ? 1 : 0);
