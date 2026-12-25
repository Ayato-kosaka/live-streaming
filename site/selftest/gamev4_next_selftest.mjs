/**
 * **替わる時刻に、画面がちょうど1度だけ読み直すか。**（RU-3。2026-12-23 の総点検 P3・P9・R11・I14）
 *
 *     node site/selftest/gamev4_next_selftest.mjs
 *     BREAK=storm node site/selftest/gamev4_next_selftest.mjs   # 対照を1本だけ（終了コード 1）
 *
 * 替わる時刻は口が `view.nextAt` で言う（全部の欄の確かめは `functions/selftest/game_v4_next_selftest.mjs`）。ここは画面の側。
 * フック `useNext4` を、偽の時計・偽の描画で動かす。
 *
 * 足:
 *  1. once    時刻の0.5秒あとに1度読む。前には読まない
 *  2. calm    読んでも同じ時刻のまま（端末の時計が進んでいる）なら15秒おき。続けて叩かない
 *  3. hidden  見えないタブでは読まず、見えたときに1度読む
 *  4. woke    眠っていて時刻を過ぎていたら、板を開いたときに読む。過ぎていなければ読まない
 *  5. again   読めなかった（くらしが替わらない）ときも、また読む
 *  6. long    次の時刻が無くても30分に1度読む
 *  7. sole    `useNext4` のほかに、時刻を待って `GET /me` を読む所が無い（残りは `LEFT` に名前つき）
 *
 * 0=通った / 1=落ちた / 2=確かめられなかった
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { world } from "../../tools/game/sound/load.mjs";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const V4 = join(SITE, "components", "game", "v4");
const NEXT = join(V4, "next4.ts");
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
/** 自前で待って読み直している画面（島の中の遊びへ作り替え中の2枚。作り替えで面ごと消える） */
const LEFT = { "screens/place/Tower4.tsx": 1, "screens/place/Eatery4.tsx": 1 };
const T0 = Date.UTC(2026, 11, 20, 3, 0, 0);
const MIN = 60_000;

/** 偽の時計と偽の描画の上で `useNext4` を動かす */
function stage(edit) {
  let now = T0;
  let seq = 0;
  const jobs = new Map();
  const on = new Set();
  const doc = { visibilityState: "visible", addEventListener: (_n, f) => on.add(f), removeEventListener: (_n, f) => on.delete(f) };
  const win = { setTimeout: (f, ms) => (jobs.set(++seq, { at: now + ms, f }), seq), clearTimeout: (id) => jobs.delete(id) };
  /* フックの控え: 呼ばれた順に1つずつ。依りどころが替わったものだけ、片づけてから回す */
  let slots = [];
  let i = 0;
  let queue = [];
  const react = {
    useRef: (v) => (slots[i++] ??= { current: v }),
    useEffect: (f, deps) => {
      const k = i++;
      const was = slots[k];
      if (!was || !deps || deps.some((d, n) => !Object.is(d, was.deps[n]))) queue.push(() => (was?.off?.(), (slots[k] = { deps }), (slots[k].off = f())));
    },
  };
  const { useNext4 } = world({ globals: { window: win, document: doc, Date: class extends Date { static now() { return now; } } }, stub: { react }, edit })(NEXT);
  const s = { reads: [], view: null, look: undefined, answer: () => null };
  const read = async () => {
    s.reads.push(now - T0);
    const v = s.answer();
    if (v) (s.view = v), draw();
  };
  const draw = () => {
    i = 0;
    queue = [];
    useNext4(s.view, read, s.look);
    queue.forEach((f) => f());
  };
  const settle = async () => { for (let n = 0; n < 8; n++) await null; };
  return Object.assign(s, {
    draw,
    async to(t) {
      for (;;) {
        const due = [...jobs].filter(([, j]) => j.at <= T0 + t).sort((a, b) => a[1].at - b[1].at)[0];
        if (!due) break;
        now = Math.max(now, due[1].at);
        jobs.delete(due[0]);
        due[1].f();
        await settle();
      }
      now = T0 + t;
    },
    /** 端末が眠る: 時計だけが進み、待っているものは動かない */
    sleep(t) { now = T0 + t; },
    async show(state) {
      doc.visibilityState = state;
      [...on].forEach((f) => f());
      await settle();
    },
    async open(look) { s.look = look; draw(); await settle(); },
  });
}
const view = (nextAt) => ({ nextAt });

const LEGS = {
  async once(e) {
    const s = stage(e);
    s.view = view(T0 + 10 * MIN);
    s.answer = () => view(T0 + 40 * MIN);
    s.draw();
    await s.to(10 * MIN);
    if (s.reads.length) return `替わる前に ${s.reads.length} 回読んだ`;
    await s.to(12 * MIN);
    if (s.reads.length !== 1 || s.reads[0] > 10 * MIN + 1000) return `替わる時刻に1度でない（${s.reads}）`;
  },
  async calm(e) {
    const s = stage(e);
    s.view = view(T0 + MIN);
    s.answer = () => view(T0 + MIN);
    s.draw();
    await s.to(2 * MIN);
    if (s.reads.length < 2 || s.reads.length > 6) return `替わらない答えのあいだ、1分に ${s.reads.length} 回読む`;
  },
  async hidden(e) {
    const s = stage(e);
    s.view = view(T0 + MIN);
    s.answer = () => view(T0 + 90 * MIN);
    s.draw();
    await s.show("hidden");
    await s.to(20 * MIN);
    if (s.reads.length) return `見えないタブで ${s.reads.length} 回読んだ`;
    await s.show("visible");
    await s.to(21 * MIN);
    if (s.reads.length !== 1) return `見えたときに読むのが1度でない（${s.reads.length}）`;
  },
  async woke(e) {
    const s = stage(e);
    s.view = view(T0 + 60 * MIN);
    s.answer = () => view(T0 + 900 * MIN);
    s.draw();
    await s.open("bag");
    if (s.reads.length) return "過ぎていないのに、板を開くたびに読む";
    s.sleep(500 * MIN);
    await s.open("daily");
    if (s.reads.length !== 1) return `眠っていて過ぎていたのに、板を開いても読まない（${s.reads.length}）`;
  },
  async again(e) {
    const s = stage(e);
    s.view = view(T0 + MIN);
    s.draw();
    await s.to(10 * MIN);
    if (s.reads.length < 3 || s.reads.length > 40) return `届かなかったあと、9分に ${s.reads.length} 回`;
  },
  async long(e) {
    const s = stage(e);
    s.view = {};
    s.answer = () => ({});
    s.draw();
    await s.to(95 * MIN);
    if (s.reads.length !== 3) return `次の時刻の無い答えで、95分に ${s.reads.length} 回（3回のはず）`;
  },
  async sole(e) {
    const over = [];
    let left = 0;
    const dirs = [V4];
    while (dirs.length) {
      const d = dirs.pop();
      for (const f of readdirSync(d)) {
        const p = join(d, f);
        if (statSync(p).isDirectory()) dirs.push(p);
        else if (/\.tsx?$/.test(f) && !/Bench\.tsx$/.test(f) && p !== NEXT) {
          let n = 0;
          const src = e(p, readFileSync(p, "utf8"));
          if (!src.includes("setTimeout")) continue;
          const walk = (x) => {
            if (ts.isCallExpression(x) && /(^|\.)setTimeout$/.test(x.expression.getText()) && x.arguments[0] && /(\.me\(\)|\breload(Ref\.current)?\(\)|\breadMe\(\))/.test(x.arguments[0].getText())) n++;
            ts.forEachChild(x, walk);
          };
          walk(ts.createSourceFile(p, src, ts.ScriptTarget.ES2022, true, ts.ScriptKind.TSX));
          const name = p.slice(V4.length + 1);
          left += n;
          if (n > (LEFT[name] ?? 0)) over.push(`${name} ${n}`);
        }
      }
    }
    LEGS.sole.left = left;
    if (over.length) return `自前で待って読み直す: ${over}`;
  },
};
const BREAKS = {
  storm: ["過ぎているあいだ、1秒おきに読む", ["calm", "again"], NEXT, "? 15_000 :", "? 1_000 :"],
  early: ["替わる時刻より前に読む", ["once", "calm", "again"], NEXT, "- now + 500", "- now - 90_000"],
  blind: ["見えないタブでも読む", ["hidden"], NEXT, 'if (document.visibilityState === "hidden") return;', ""],
  nolook: ["板を開いても、過ぎたかを見ない（直す前は日の切れ目だけ）", ["woke"], NEXT, "void ref.current();\n  }, [look]);", ";\n  }, [look]);"],
  eager: ["板を開くたびに読む", ["woke"], NEXT, "if (look && dueRef.current !== null && now4() > dueRef.current + 1000)", "if (look)"],
  giveup: ["届かなかったら、もう待たない（直す前）", ["again"], NEXT, "if (!gone && view) arm();", ""],
  forever: ["次の時刻が無いと、読み直さない", ["long"], NEXT, "if (view) arm();\n    document", "if (view && due) arm();\n    document"],
  own: ["編集所が、自前で待って読み直す（直す前）", ["sole"], join(V4, "screens/place/EditRoom4.tsx"), "  const title = placeOf(\"edit\")", "  setTimeout(() => void apiRef.current.me(), 1000);\n  const title = placeOf(\"edit\")"],
};
async function run(edit) {
  const red = [];
  for (const [k, f] of Object.entries(LEGS)) {
    const why = await f(edit).catch((e) => `投げた: ${e.message}`);
    if (why) red.push([k, why]);
  }
  return red;
}
const broken = ([, , file, a, b]) => (p, src) => (p !== file ? src : src.split(a).length === 2 ? src.replace(a, () => b) : stop(`対照の当て先が1つでない: ${a}`));
const one = process.env.BREAK;
if (one) {
  if (!BREAKS[one]) stop(`BREAK=${one} は無い（${Object.keys(BREAKS).join("・")}）`);
  const red = await run(broken(BREAKS[one]));
  for (const [k, m] of red) console.log(`落ちた ${k}: ${m}`);
  process.exit(red.length ? 1 : 0);
}
let bad = 0;
const red = await run((_p, src) => src);
for (const k of Object.keys(LEGS)) {
  const m = red.find((x) => x[0] === k)?.[1];
  console.log(m ? `落ちた ${k}: ${m}` : `ok     ${k}`);
  if (m) bad++;
}
console.log(`       自前で待って読み直す所の残り ${LEGS.sole.left}`);
for (const [k, b] of Object.entries(BREAKS)) {
  const got = (await run(broken(b))).map((x) => x[0]);
  const ok = got.join() === b[1].join();
  console.log(`${ok ? "ok    " : "落ちた"} 対照 ${k}（${b[0]}）→ 赤 ${got.join("・") || "なし"}`);
  if (!ok) bad++;
}
process.exit(bad ? 1 : 0);
