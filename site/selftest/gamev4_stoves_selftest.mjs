/**
 * **中庭のコンロが、離れても・電波が切れても・遠くに居ても、焦がさずに待つか。**（V-C03-11・V-X08-4・VU-104）
 *
 *     node site/selftest/gamev4_stoves_selftest.mjs
 *     BREAK=nofreeze node site/selftest/gamev4_stoves_selftest.mjs   # 対照を1本だけ（終了コード 1）
 *
 * 起きたこと（2026-12-22 の点検）: 煮込みのあいだに画面を裏にして、60秒後に戻ると、時計が離れていた60秒を丸ごと進め、
 * 出ていない合図まで出し、すぐ「逃した」を送って鍋が焦げた。もう1つ、合図を押した1回が電波で届かないと、その1回を捨てて
 * 開き直していたので、押したのに逃した扱いになった。
 *
 * 見かた: `useStoves4.ts` の本物を、手で回せる小さい React（状態・参照・効果だけ）と、手で進める時計・口の写しの上で動かす。
 * 口の写しは、決まりをサーバー（`functions/src/game/v4/parts/cook.ts`）から写した最小の形（次の合図の手前で止まって待つ・
 * 遅れて届いた「押した」を通す。サーバーの側は `functions/selftest/game_v4_cook_selftest.mjs` の RS-2〜RS-5 が見る）。
 *
 * 足（確かめ）:
 *  1. away   煮込みのあいだに60秒離れて戻っても、合図を出さず・逃したを送らず、開き直しのあと同じ合図を押せて、できあがる
 *  2. slow   戻ってから開き直しの答えが来るまで4秒かかっても、そのあいだ合図を出さない
 *  3. line   合図を押した1回が届かなければ、鍋に「つながり待ち」を出し、押した時刻のまま送り直して、押せたになる
 *  4. noshow 合図を出したほうも届いていなければ、出してから、同じ1回を送る
 *  5. close  押した1回が届かないまま台所を閉じ、つながってから開き直しても、開き直しより先にその1回を送り、押せたになる
 *            （2026-12-22 の点検: 押した控えが画面と一緒に消え、開き直しだけが飛んで、こげていた）
 *  6. glance 光っている鍋から0.6秒離れて戻る・もう1台の端末で台所を開く、のどちらでもこげず、同じ合図がもう1度出て、押せばできあがる
 *            （2026-12-23 の点検: サーバーが、出ていた合図を逃した扱いにしていた）
 *  7. early  合図を出したのが早すぎたと返っても、断りを出さずに開き直す（人は何も押していない）
 *  8. later  島の手入れ中・混んでいる・ログインが切れた、で断られても、押した1回を捨てない（2026-12-23 の点検: 届かなかった
 *            ときだけ控えていて、503・401・429 では時間どおりに押した鍋がこげた）。言うのは最初の1回だけ
 *  9. talk   ページは見えたまま、会話・帳面が前に来たとき（`away`）も、60秒のあいだ時計が止まり、戻ったら続きから
 * 10. far    合図までに歩いて着けない所に居るあいだ（`may` が false）、60秒たっても合図を出さず・焦がさず、着ける所に戻ってから
 *            0.6秒おいて合図が出る
 * 11. quick  押した瞬間（口の答えの前）に「押せた」を知らせ、断られたら取り消す
 * 12. choose 選び口で選び替えた料理を、火の合図で引っ込んだあとも覚え、閉じたら忘れる（2026-12-26 の毎晩の通し: 前に焼いたパンを選んだまま
 *            開き続け、帯の名指す「暗殺者のパスタを作る」が進まなかった。記録 #451）
 *
 * 0=通った / 1=落ちた / 2=確かめられなかった
 */

import { readFileSync } from "node:fs";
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
const SRC = readFileSync(join(SITE, "components", "game", "v4", "world", "cook", "useStoves4.ts"), "utf8");

const LAYER = readFileSync(join(SITE, "components", "game", "v4", "world", "cook", "Layer.tsx"), "utf8");

const AT = 20_000;
const GRACE = 3_000;
const DUR = 40_000;
const HOLD = 3_000;

/** 1つの場（画面と口と時計） */
function world(src) {
  let now = 1_000;
  let id = 0;
  const frames = new Map();
  const timers = new Map();
  const on = { document: {}, window: {} };
  const listen = (k) => ({
    addEventListener: (t, f) => (on[k][t] ??= new Set()).add(f),
    removeEventListener: (t, f) => on[k][t]?.delete(f),
  });
  const fire = (k, t) => [...(on[k][t] ?? [])].forEach((f) => f());
  const document = { visibilityState: "visible", ...listen("document") };
  const timer = (f, ms, every) => (timers.set(++id, { f, at: now + ms, every }), id);
  const window = {
    ...listen("window"),
    setTimeout: (f, ms) => timer(f, ms, 0),
    clearTimeout: (i) => timers.delete(i),
    setInterval: (f, ms) => timer(f, ms, ms),
    clearInterval: (i) => timers.delete(i),
  };

  /* 手で回す React */
  const slots = [];
  let cur = 0;
  let dirty = true;
  const same = (a, b) => a && b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
  const React = {
    useState(init) {
      const i = cur++;
      slots[i] ??= { v: typeof init === "function" ? init() : init };
      const s = slots[i];
      return [s.v, (n) => ((s.v = typeof n === "function" ? n(s.v) : n), (dirty = true))];
    },
    useRef: (v) => (slots[cur] ??= { current: v }) && slots[cur++],
    useCallback(f, deps) {
      const i = cur++;
      if (!slots[i] || !same(slots[i].deps, deps)) slots[i] = { f, deps };
      return slots[i].f;
    },
    useEffect(f, deps) {
      const i = cur++;
      if (slots[i] && same(slots[i].deps, deps)) return;
      const old = slots[i];
      slots[i] = { deps };
      effects.push(() => (old?.off?.(), (slots[i].off = f() ?? null)));
    },
  };
  let effects = [];

  /* 口の写し（サーバーの1品） */
  const play = { steps: [], shownAt: null, called: false, anchor: { clock: 0, at: now } };
  const net = { up: true, delay: 0, dropShow: false, early: 0, chimes: 0, why: "down", miss: false };
  const log = [];
  const clock = (hold) => {
    if (play.shownAt !== null) return AT + (now - play.shownAt);
    const raw = play.anchor.clock + (now - play.anchor.at);
    return play.steps.length ? Math.min(raw, DUR) : hold ? Math.min(raw, Math.max(play.anchor.clock, AT - HOLD)) : raw;
  };
  const pub = () => {
    const failed = play.steps.some((x) => x.judge === "miss");
    const done = failed || (play.steps.length > 0 && clock(true) >= DUR);
    return {
      stove: 1, id: "p", startedAt: 0, recipe: "stew", n: 1, durMs: DUR, lv: 1, cap: 3, grace: GRACE, steps: [...play.steps],
      next: play.steps.length ? null : { i: 0, at: AT }, shown: play.shownAt !== null, clock: clock(true), failed, done,
    };
  };
  const serve = (b) => {
    if (b.type === "cook.start") {
      /* 出ていた合図は引っ込める（逃しにしない。`play.ts` の `pullShown`） */
      const at = play.shownAt !== null ? Math.max(play.anchor.clock, AT - HOLD) : pub().clock;
      play.shownAt = null;
      play.anchor = { clock: at, at: now };
      return { ok: true, got: { cook: { play: pub() } } };
    }
    if (b.type === "cook.show") {
      if (clock(false) < AT - 1_000 || net.early-- > 0) return { ok: false, why: "early" };
      play.shownAt ??= now;
      play.called = true;
      return { ok: true, got: {} };
    }
    if (b.type === "cook.step") {
      const judge = !net.miss && b.t !== null && b.t >= AT && b.t <= AT + GRACE ? "hit" : "miss";
      /* 引っ込めた合図は、いちど出ていて、出ているあいだに押した1回だけを通す。押さずに過ぎたは、見ている画面の分だけ */
      if (b.t !== null && play.shownAt === null && !(play.called && judge === "hit")) return { ok: false, why: "bad-request" };
      if (b.t === null && (play.shownAt === null || now - play.shownAt < GRACE - 1_000)) return { ok: true, got: { cook: { step: { i: 0, judge: "wait" }, already: true, play: pub() } } };
      play.steps = [{ i: 0, judge }];
      play.anchor = { clock: judge === "hit" ? b.t : AT + GRACE, at: now };
      play.shownAt = null;
      return { ok: true, got: { cook: { step: { i: 0, judge }, already: false, play: pub() } } };
    }
    return { ok: false, why: "bad-request" };
  };
  const act = (b) =>
    new Promise((ok) => {
      const lost = !net.up || (net.dropShow && b.type === "cook.show");
      const send = () => {
        log.push({ ...b, lost, now });
        ok(lost ? { ok: false, why: net.why } : serve(b));
      };
      if (net.delay) timer(send, net.delay, 0);
      else send();
    });

  const mod = { exports: {} };
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const req = (n) => (n === "react" ? React : n.endsWith("chime4") ? { chime4: () => void net.chimes++, unlockChime4() {}, soon4: () => () => {} } : n.endsWith("act/bus") ? { emit() {} } : stop(`${n} を読もうとした`));
  new Function("require", "module", "exports", "document", "window", "performance", "requestAnimationFrame", "cancelAnimationFrame", js)(
    req, mod, mod.exports, document, window, { now: () => now },
    (f) => (frames.set(++id, f), id),
    (i) => frames.delete(i),
  );

  const said = [];
  let out;
  let c = { stoves: 1, recipes: [], shelf: [], row: [{ stove: 1, play: pub() }] };
  const refuse = (w) => said.push(w);
  const marks = [];
  const step = (no, g) => marks.push({ g, now, sent: log.length });
  const o = { away: false, may: () => true };
  let open = false;
  let sel;
  const render = () => {
    for (let g = 0; dirty && g < 50; g++) {
      dirty = false;
      cur = 0;
      effects = [];
      out = mod.exports.useStoves4(c, act, refuse, step, { ...o });
      sel = mod.exports.useSel4(open);
      effects.forEach((f) => f());
    }
  };
  const settle = async () => {
    for (let i = 0; i < 30; i++) await Promise.resolve();
    render();
  };
  return {
    net, log, said, play, marks,
    /** 会話・帳面が前に来た・閉じた */
    async away(on) {
      o.away = on;
      dirty = true;
      await settle();
    },
    /** 選び口を開く・閉じる */
    chooser: (on) => ((open = on), (dirty = true), settle()),
    choose: (id) => (sel[1](id), settle()),
    chosen: () => sel[0],
    /** 着ける所に居るか */
    may: (f) => ((o.may = f), (dirty = true), settle()),
    face: () => out.faces[0],
    /** もう1台の端末で台所を開く（同じ口に、続きから） */
    other: () => serve({ type: "cook.start", stove: 1 }),
    tap: async () => (out.tap(1), await settle()),
    /** 時計を進める（見えているあいだは毎コマ、裏では止まったまま） */
    async run(ms) {
      for (const end = now + ms; now < end; ) {
        now = Math.min(end, now + 50);
        for (const [i, t] of [...timers]) if (now >= t.at) (t.every ? (t.at = now + t.every) : timers.delete(i), t.f());
        if (document.visibilityState === "visible") {
          const fs = [...frames.values()];
          frames.clear();
          fs.forEach((f) => f(now));
        }
        await settle();
      }
    },
    async hide() {
      document.visibilityState = "hidden";
      fire("document", "visibilitychange");
      await settle();
    },
    async show() {
      document.visibilityState = "visible";
      fire("document", "visibilitychange");
      await settle();
    },
    boot: settle,
    /** 台所を閉じる（部品が消える。効果の後始末を回し、状態は残らない） */
    async close() {
      for (const s of slots) s?.off?.();
      slots.length = 0;
      await Promise.resolve();
    },
    /** 台所を開き直す（口の形から組み直す） */
    async open() {
      c = { ...c, row: [{ stove: 1, play: pub() }] };
      dirty = true;
      await settle();
    },
  };
}

/** 押せるまで進めて押す（押せなければ落とす） */
async function pressLive(w, max = 30_000) {
  for (let t = 0; t < max; t += 100) {
    if (w.face().live) return void (await w.tap());
    await w.run(100);
  }
  throw new Error(`合図が出ない（${JSON.stringify(w.face())}）`);
}
const need = (ok, m) => {
  if (!ok) throw new Error(m);
};

const LEGS = {
  async away(src) {
    const w = world(src);
    await w.boot();
    await w.run(5_000);
    await w.hide();
    await w.run(60_000);
    const n = w.log.length;
    w.net.delay = 200;
    await w.show();
    await w.run(500);
    need(!w.log.slice(n).some((x) => x.type !== "cook.start"), `戻った直後に ${w.log.slice(n).map((x) => x.type).join("・")} を送った`);
    need(w.face().kind === "cook" && !w.face().live, `戻った直後の鍋が ${w.face().kind}（合図 ${w.face().live}）`);
    await pressLive(w);
    await w.run(DUR);
    need(w.face().kind === "ready", `できあがらない（${w.face().kind}）`);
  },
  async slow(src) {
    const w = world(src);
    await w.boot();
    await w.run(5_000);
    await w.hide();
    await w.run(60_000);
    w.net.delay = 4_000;
    const n = w.log.length;
    await w.show();
    for (let t = 0; t < 3_900; t += 100) {
      await w.run(100);
      need(!w.face().live && !w.net.chimes, "開き直しの答えの前に、合図を出した");
    }
    need(!w.log.slice(n).some((x) => x.type === "cook.show" || x.type === "cook.step"), "開き直しの答えの前に、合図を出した");
    w.net.delay = 0;
    await w.run(200);
    await pressLive(w);
    await w.run(DUR);
    need(w.face().kind === "ready", `できあがらない（${w.face().kind}）`);
  },
  async line(src) {
    const w = world(src);
    await w.boot();
    for (let t = 0; t < 30_000 && !w.face().live; t += 100) await w.run(100);
    w.net.up = false;
    await w.tap();
    const sent = w.log.at(-1);
    await w.run(20_000);
    need(w.face().kind === "cook" && w.face().wait, `切れているあいだの鍋が ${w.face().kind}（待ち ${w.face().wait}）`);
    w.net.up = true;
    await w.run(4_000);
    const last = w.log.filter((x) => x.type === "cook.step").at(-1);
    need(last && !last.lost && last.t === sent.t, `押した時刻のまま送り直していない（${sent.t} → ${last?.t}）`);
    need(w.play.steps[0]?.judge === "hit" && !w.face().wait, `押せたになっていない（${JSON.stringify(w.play.steps)}）`);
    need(w.log.filter((x) => !x.lost && x.type === "cook.step").length === 1, "届いた「押した」が1回でない");
    await w.run(DUR);
    need(w.face().kind === "ready", `できあがらない（${w.face().kind}）`);
  },
  async later(src) {
    for (const why of ["maintenance", "signin", "quota"]) {
      const w = world(src);
      w.net.why = why;
      await w.boot();
      for (let t = 0; t < 30_000 && !w.face().live; t += 100) await w.run(100);
      w.net.up = false;
      await w.tap();
      const sent = w.log.at(-1);
      await w.run(20_000);
      need(w.face().kind === "cook" && w.face().wait, `${why}: 断られているあいだの鍋が ${w.face().kind}`);
      need(w.said.length === 1 && w.said[0] === why, `${why}: 断りを ${w.said.length} 回言った`);
      w.net.up = true;
      await w.run(8_000);
      const last = w.log.filter((x) => x.type === "cook.step").at(-1);
      need(last && !last.lost && last.t === sent.t && w.play.steps[0]?.judge === "hit", `${why}: 押せたになっていない（${JSON.stringify(w.play.steps)}）`);
    }
  },
  async noshow(src) {
    const w = world(src);
    await w.boot();
    w.net.delay = 300;
    w.net.dropShow = true;
    for (let t = 0; t < 30_000 && !w.face().live; t += 100) await w.run(100);
    await w.tap();
    await w.run(400);
    w.net.dropShow = false;
    await w.run(5_000);
    need(w.play.steps[0]?.judge === "hit", `押せたになっていない（${JSON.stringify(w.play.steps)}・${w.log.map((x) => x.type).join(" ")}）`);
    need(!w.said.length, `断りを知らせた（${w.said.join("・")}）`);
  },
  async close(src) {
    const w = world(src);
    await w.boot();
    for (let t = 0; t < 30_000 && !w.face().live; t += 100) await w.run(100);
    w.net.up = false;
    await w.tap();
    const sent = w.log.at(-1);
    await w.close();
    w.net.up = true;
    const n = w.log.length;
    await w.open();
    const first = w.log[n];
    need(first?.type === "cook.step" && first.t === sent.t, `開き直して先に送ったのが ${first?.type}（押した時刻 ${sent.t} → ${first?.t}）`);
    need(w.play.steps[0]?.judge === "hit", `押せたになっていない（${JSON.stringify(w.play.steps)}）`);
    await w.run(DUR);
    need(w.face().kind === "ready", `できあがらない（${w.face().kind}）`);
    /* 届いた控えは残らない（次に開いたときは、ふつうに続きから） */
    await w.close();
    const m = w.log.length;
    await w.open();
    need(w.log[m]?.type === "cook.start", `届いた1回をまた送った（${w.log[m]?.type}）`);
  },
  async glance(src) {
    for (const how of ["離れて戻る", "もう1台で開く"]) {
      const w = world(src);
      await w.boot();
      for (let k = 0; k < 3; k++) {
        for (let t = 0; t < 30_000 && !w.face().live; t += 100) await w.run(100);
        need(w.face().live, `${how}: 合図が出直さない（${k + 1}回目・${w.face().kind}）`);
        await w.run(400);
        need(w.log.filter((x) => x.type === "cook.show").length === k + 1, `${how}: 出し直した合図を、サーバーに言わない（${k + 1}回目）`);
        if (how === "離れて戻る") {
          await w.hide();
          await w.run(600);
          await w.show();
        } else {
          w.other();
          await w.run(GRACE);
        }
        await w.run(300);
        need(w.face().kind === "cook" && !w.play.steps.length, `${how}: 鍋が ${w.face().kind}（${JSON.stringify(w.play.steps)}）`);
      }
      await pressLive(w);
      await w.run(DUR);
      need(w.face().kind === "ready", `${how}: できあがらない（${w.face().kind}）`);
    }
  },
  async early(src) {
    const w = world(src);
    await w.boot();
    w.net.early = 1;
    for (let t = 0; t < 30_000 && !w.log.some((x) => x.type === "cook.show"); t += 100) await w.run(100);
    await w.run(500);
    need(!w.said.length, `断りを出した（${w.said.join("・")}）`);
    await pressLive(w);
    await w.run(DUR);
    need(w.face().kind === "ready", `できあがらない（${w.face().kind}）`);
  },
  async talk(src) {
    const w = world(src);
    await w.boot();
    await w.run(5_000);
    await w.away(true);
    const n = w.log.length;
    await w.run(60_000);
    need(!w.face().live && w.log.length === n, `会話のあいだに ${w.log.slice(n).map((x) => x.type).join("・") || "合図"} が出た`);
    await w.away(false);
    need(w.log[n]?.type === "cook.start", `戻って最初に送ったのが ${w.log[n]?.type}`);
    await pressLive(w);
    await w.run(DUR);
    need(w.face().kind === "ready", `できあがらない（${w.face().kind}）`);
  },
  async far(src) {
    const w = world(src);
    const asked = [];
    await w.boot();
    await w.may((no, sec) => (asked.push(sec), false));
    await w.run(AT + 60_000);
    need(!w.face().live && !w.log.some((x) => x.type !== "cook.start"), `着けない所に居るのに、${w.log.map((x) => x.type).join("・")} を送った`);
    need(w.face().kind === "cook", `着けない所に居るあいだに ${w.face().kind}`);
    need(asked.every((x) => x === GRACE / 1000), `猶予でない秒で聞いた（${asked[0]}）`);
    await w.may(() => true);
    let ms = 0;
    for (; ms < 3_000 && !w.face().live; ms += 50) await w.run(50);
    need(w.face().live && ms >= 550 && ms <= 750, `戻ってから合図までが ${ms}ms`);
    await w.tap();
    await w.run(DUR);
    need(w.face().kind === "ready", `できあがらない（${w.face().kind}）`);
  },
  async quick(src) {
    const w = world(src);
    await w.boot();
    for (let t = 0; t < 30_000 && !w.face().live; t += 100) await w.run(100);
    w.net.delay = 2_000;
    const n = w.log.length;
    await w.tap();
    need(w.marks.length === 1 && w.marks[0].g === "hit" && w.log.length === n, `押した瞬間に知らせない（${JSON.stringify(w.marks)}）`);
    need(!w.face().live, "押したあとも、合図が出たまま");
    await w.run(3_000);
    need(w.marks.length === 1, `押せたのに、もう1つ知らせた（${w.marks.map((x) => x.g).join("・")}）`);
    /* サーバーが逃した扱いにしたら、押せたを取り消して、焦げたを知らせる */
    const v = world(src);
    await v.boot();
    for (let t = 0; t < 30_000 && !v.face().live; t += 100) await v.run(100);
    v.play.steps = [];
    v.net.miss = true;
    await v.tap();
    need(v.marks.map((x) => x.g).join() === "hit,undo,miss", `断られたあとの知らせが ${v.marks.map((x) => x.g).join("・")}`);
  },
  async choose(src) {
    const w = world(src);
    await w.boot();
    await w.chooser(true);
    need(w.chosen() === null, "選び替えていないのに、選んだ料理がある");
    await w.choose("raisin-walnut-bread");
    await w.run(200);
    need(w.chosen() === "raisin-walnut-bread", "選び替えた料理が、開いているあいだに消えた");
    await w.chooser(false);
    await w.chooser(true);
    need(w.chosen() === null, `開き直した選び口が、前に選んだ ${w.chosen()} のまま（帯の名指す料理で開かない）`);
    need(LAYER.includes("const [sel, setSel] = useSel4(pick !== null);"), "選び口（Layer.tsx）が useSel4 を通さない");
  },
};

const swap = (a, b) => {
  if (SRC.split(a).length !== 2) stop(`対照の当て先が1つでない: ${a}`);
  return SRC.replace(a, b);
};
const BREAKS = {
  keepsel: ["閉じても、選んだ料理を覚えたまま（直す前）", ["choose"], () => swap("if (!open) setSel(null);", "")],
  nofreeze: ["離れるときも、開き直すときも時計を止めない（直す前）", ["away", "slow"], () =>
    swap("for (const key of Object.keys(plays.current)) freeze(Number(key));", "").replace(
      "    async (no: number) => {\n      freeze(no);\n", "    async (no: number) => {\n")],
  drop: ["届かなかった「押した」を捨てて、開き直す（直す前）", ["line", "later", "close"], () =>
    swap("          return hold(no, { i, t });\n", "")],
  onlydown: ["届かなかったときだけ控える（直す前）", ["later"], () =>
    swap('new Set(["down", "maintenance", "closed", "quota", "signin"])', 'new Set(["down"])')],
  forget: ["押した控えを、画面を閉じたら忘れる（直す前）", ["close"], () =>
    swap("if (late?.id === x.play.id) void step(x.stove, late.i, late.t);\n      else", "")],
  stuck: ["開き直したあと、同じ合図をもう1度出さない", ["glance", "early"], () =>
    swap("shown: -1, pending: false", "shown: p.next && local.current[no]?.shown === p.next.i ? p.next.i : -1, pending: false")],
  earlysay: ["早すぎた合図の断りを、画面に出す（直す前）", ["early"], () =>
    swap("        /* 早すぎた・もう引っ込んでいた。", "        refuseRef.current(r.why);\n        /* 早すぎた・もう引っ込んでいた。")],
  noreshow: ["出していないと返った「押した」を、そのまま断りにする", ["noshow"], () =>
    swap('r.why === "bad-request" && t !== null', "false")],
  notalk: ["会話・帳面のあいだも、時計を動かす", ["talk"], () => swap("outRef.current = o.away;", "")],
  nogate: ["着けない所に居ても、合図を出す", ["far"], () => swap("!mayRef.current(no, p.grace / 1000)", "false")],
  noeve: ["戻った瞬間に合図を出す（構える間が無い）", ["far"], () => swap("export const EVE_MS = 600;", "export const EVE_MS = 0;")],
  slowhit: ["口の答えが来てから、押せたを知らせる", ["quick"], () =>
    swap('    stepRef.current(no, "hit");\n', "").replace("      const got = ", '      if (t !== null) stepRef.current(no, "hit");\n      const got = ')],
  noundo: ["断られても、押せたのままにする", ["quick"], () => swap('if (t !== null) stepRef.current(no, "undo");\n        /*', "/*")],
};

async function run(src) {
  const red = [];
  for (const [k, f] of Object.entries(LEGS)) {
    try {
      await f(src);
    } catch (e) {
      red.push([k, e.message]);
    }
  }
  return red;
}

const one = process.env.BREAK;
if (one) {
  if (!BREAKS[one]) stop(`BREAK=${one} は無い（${Object.keys(BREAKS).join("・")}）`);
  const red = await run(BREAKS[one][2]());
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
for (const [k, [why, want, make]] of Object.entries(BREAKS)) {
  const got = (await run(make())).map((x) => x[0]);
  const ok = got.join() === want.join();
  console.log(`${ok ? "ok    " : "落ちた"} 対照 ${k}（${why}）→ 赤 ${got.join("・") || "なし"}`);
  if (!ok) bad++;
}
process.exit(bad ? 1 : 0);
