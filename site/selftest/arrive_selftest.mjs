/**
 * 島に着くまでの場面（`site/components/game/v4/arrive/`。決定の記録 0109・VU-68〜VU-70）の確かめ。
 *
 *     node site/selftest/arrive_selftest.mjs
 *
 * ## 何を見ているか（足は8本）
 *
 *  1. words   旅の一言が、文字起こし（`streams/`）のその動画の、その時刻の前後 45 秒の行に**字のまま**在る。日付は配信の日
 *  2. motion  `arrive.css` の動き（@keyframes と transition）が、`transform` と `opacity` だけで出来ている。主の処理が
 *             島を組み立てて詰まっても、この2つだけは合成の側で動き続ける。left・width・filter などを動かすと止まる
 *             （下の表紙を隠す `visibility` の切り替えは、動きではないので数えない）
 *  7. grid    くり返す動きが、全部 1/30 秒の目盛りにそろっている（弱い端末は 1/20 秒）。1つでも外れると、端末は毎こま描き直し、
 *             島の組み立てと取り合う（合成の重さ 0.45 → 0.70 コア）
 *  3. art     場面が指す絵が全部在り、この場面のために足した絵の合計が 200KB 以内（表紙で先読みするのはその一部）
 *  4. turns   始める街が回ごとに1つ先へ進み、同じ街の一言が1周ごとに替わる。通る順はいつも旅した順の並び
 *  5. seat    どの形の絵（横に広い・縦に長い・余白のある絵）を乗せても、描かれた部分が窓の上と左右からはみ出さず、足元が浮かない
 *  6. wired   長くかかったときの戻り口（もう一度・トップへ戻る）があり、20秒以内に出る。待ちの画面に、回る輪だけのものが残っていない
 *  8. fallen  降りる途中で島の束が落ちたとき、場面が隠さずに「ひらきなおす」を見せる
 *
 * 足ごとに、わざと壊した写しを通して落ちることも見る（下の `CONTROLS`）
 */

import { createRequire } from "node:module";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = join(dirname(fileURLToPath(import.meta.url)), "..");
const ROOT = join(SITE, "..");
const DIR = join(SITE, "components", "game", "v4", "arrive");
const ts = createRequire(join(SITE, "package.json"))("typescript");

/** 1枚の TS を、その場で通して読む（どちらも import を持たない） */
function run(src) {
  const js = ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
  const m = { exports: {} };
  new Function("module", "exports", js)(m, m.exports);
  return m.exports;
}

const SRC = {
  legs: readFileSync(join(DIR, "legs.ts"), "utf8"),
  hero: readFileSync(join(DIR, "hero.ts"), "utf8"),
  css: readFileSync(join(DIR, "arrive.css"), "utf8"),
  view: readFileSync(join(DIR, "Arrive.tsx"), "utf8"),
  ride: readFileSync(join(DIR, "useRide.ts"), "utf8"),
  fallen: readFileSync(join(SITE, "components", "fresh", "Fallen.tsx"), "utf8"),
  live: readFileSync(join(SITE, "components", "game", "GameLive.tsx"), "utf8"),
};

const MANIFEST = new Map(
  readFileSync(join(ROOT, "streams", "manifest.tsv"), "utf8")
    .split("\n")
    .slice(1)
    .filter(Boolean)
    .map((l) => l.split("\t"))
    .map((c) => [c[0], c[2]]),
);
const secs = (t) => t.split(":").map(Number).reduce((a, b) => a * 60 + b, 0);

/** 文字起こしの行（始まりの秒と、`‹h:mm:ss›` の印を外した字） */
function linesOf(video) {
  const stem = MANIFEST.get(video);
  if (!stem) return null;
  const f = join(ROOT, "streams", `${stem}.transcript.txt`);
  if (!existsSync(f)) return null;
  const rows = [];
  for (const l of readFileSync(f, "utf8").split("\n")) {
    if (!l.startsWith("[")) continue;
    const end = l.indexOf("]");
    const text = l
      .slice(end + 1)
      .split("‹")
      .map((p, i) => (i ? p.slice(p.indexOf("›") + 1) : p))
      .join("");
    rows.push({ at: secs(l.slice(1, end)), text });
  }
  return { rows, day: stem.split("/").pop().slice(0, 10) };
}

/** CSS の @keyframes の中身と transition の先に出てくる欄の名前 */
function moved(css0) {
  const css = css0
    .split("/*")
    .map((p, i) => (i ? p.slice(p.indexOf("*/") + 2) : p))
    .join("");
  const out = new Set();
  let i = 0;
  while ((i = css.indexOf("@keyframes", i)) >= 0) {
    let j = css.indexOf("{", i) + 1;
    let depth = 1;
    let body = "";
    for (; depth; j++) {
      const c = css[j];
      if (c === "{") depth++;
      else if (c === "}") depth--;
      if (depth) body += c === "{" || c === "}" ? `${c};` : c;
    }
    for (const d of body.split(";")) {
      const k = d.split(":")[0].trim();
      if (d.includes(":") && k && !k.includes("{")) out.add(k);
    }
    i = j;
  }
  for (const d of css.split(";")) {
    const at = d.lastIndexOf("transition:");
    if (at < 0) continue;
    /* 緩急の関数の中のコンマで割らない */
    let depth = 0;
    let part = "";
    const parts = [];
    for (const c of d.slice(at + 11).split("}")[0]) {
      if (c === "(") depth++;
      if (c === ")") depth--;
      if (c === "," && !depth) {
        parts.push(part);
        part = "";
      } else part += c;
    }
    for (const p of [...parts, part]) out.add(p.trim().split(" ")[0]);
  }
  return out;
}

const LEGS = {
  words(s) {
    const bad = [];
    for (const l of run(s.legs).LEGS)
      for (const w0 of l.words) {
        const w = { ...w0, text: w0.text.split("|").join("") };
        const t = linesOf(w.video);
        if (!t) bad.push(`${w.video} の文字起こしが無い`);
        else if (t.day !== w.date) bad.push(`「${w.text}」の日付 ${w.date} が配信の日 ${t.day} と違う`);
        else if (!t.rows.some((r, i) => Math.abs(r.at - w.at) <= 45 && (r.text + (t.rows[i + 1]?.text ?? "")).includes(w.text))) bad.push(`「${w.text}」が ${w.video} の ${w.at} 秒の前後に無い`);
      }
    return bad;
  },
  motion(s) {
    return [...moved(s.css)].filter((k) => k !== "transform" && k !== "opacity" && k !== "none" && k !== "visibility").map((k) => `${k} を動かしている`);
  },
  grid(s) {
    const bad = [];
    const css = s.css.split("/*").map((p, i) => (i ? p.slice(p.indexOf("*/") + 2) : p)).join("");
    /** @keyframes の中身（かっこの釣り合う所まで） */
    const body = (name) => {
      const t = css.split(`@keyframes ${name} {`)[1];
      let depth = 1;
      let j = 0;
      for (; depth; j++) depth += t[j] === "{" ? 1 : t[j] === "}" ? -1 : 0;
      return t.slice(0, j - 1);
    };
    /** その動きの、いちばん短い区切り（1周に対する割合） */
    const gap = (name) => {
      const at = new Set([0, 100]);
      for (const l of body(name).split("}")) if (l.includes("%") && l.includes("{")) for (const x of l.split("{")[0].split(",")) if (x.includes("%")) at.add(parseFloat(x));
      const v = [...at].sort((a, b) => a - b);
      return Math.min(...v.slice(1).map((x, i) => x - v[i])) / 100;
    };
    let n = 0;
    for (const rule of css.split("}")) {
      const [sel, body = ""] = rule.split("{").slice(-2);
      const a = body.split(";").map((d) => d.trim()).find((d) => d.startsWith("animation:") && d.includes("infinite"));
      if (!a || a.includes("ar-word")) continue;
      n++;
      const w = a.slice(10).trim().split(" ");
      const dur = w[1] === "var(--cycle)" ? 42 : parseFloat(w[1]);
      const want = dur * gap(w[0]) * 30;
      const got = Number(a.split("steps(")[1]?.split(")")[0]);
      if (!(Math.abs(want - got) < 1e-6)) bad.push(`${sel.trim()} の段が ${got}（${want.toFixed(1)} のはず）`);
      if (sel.includes("ar-snow")) continue;
      const weak = Number(css.split(`.ar[data-weak] ${sel.trim()} { animation-timing-function: steps(`)[1]?.split(")")[0]);
      if (!(Math.abs(weak * 1.5 - got) < 1e-6)) bad.push(`${sel.trim()} の弱い端末の段が ${weak}（${(got / 1.5).toFixed(1)} のはず）`);
    }
    if (n < 10) bad.push(`くり返す動きが ${n} 本しか読めない`);
    return bad;
  },
  art(s) {
    const { LEGS: legs, PARTS, artOf, BIRD_SRC, FIR_SRC } = run(s.legs);
    /* 1枚の見た目は字の中に書いてあり、いまは名前（class）を持たない。持ったときは、隠すものと突き合わせる */
    const own = [...PARTS, ...legs.map((l) => l.id)].map(artOf);
    const bad = [...own, BIRD_SRC, FIR_SRC].filter((f) => !existsSync(join(SITE, "public", f))).map((f) => `${f} が無い`);
    if (bad.length) return bad;
    const kb = own.reduce((a, f) => a + statSync(join(SITE, "public", f)).size, 0) / 1024;
    if (kb > 200) bad.push(`足した絵が ${kb.toFixed(0)}KB（200KB まで）`);
    for (const f of readdirSync(join(SITE, "public", "game", "arrive"))) if (!own.includes(`/game/arrive/${f}`)) bad.push(`使っていない絵 ${f}`);
    return bad;
  },
  turns(s) {
    const { LEGS: legs, rideOf } = run(s.legs);
    const bad = [];
    const n = legs.length;
    for (let t = 0; t < n * 6; t++) {
      const r = rideOf(t);
      if (new Set(r.map((x) => x.leg.id)).size !== n) bad.push(`${t}回目に通る街が ${n} つそろわない`);
      if (r[0].leg !== legs[t % n]) bad.push(`${t}回目が ${r[0].leg.city} から始まる`);
      if (r.some((x, i) => x.leg !== legs[(legs.indexOf(r[0].leg) + i) % n])) bad.push(`${t}回目の順が旅の順でない`);
      const same = rideOf(t + n)[0];
      if (r[0].leg.words.length > 1 && same.word === r[0].word) bad.push(`${t}回目と次の周で、${r[0].leg.city} の一言が同じ`);
    }
    return bad.slice(0, 3);
  },
  seat(s) {
    const { seatOf } = run(s.hero);
    const ar = Number(s.view.split("const WINDOW_AR = ")[1]?.split(";")[0]);
    const bad = [];
    /* 部品の思っている窓の縦横比と、CSS で本当に出来る窓の縦横比が同じ（ずれると人が横に伸びる） */
    const pct = (sel, k) => Number(s.css.split(`${sel} {`)[1]?.split("}")[0].split(`${k}:`)[1]?.split("%")[0]);
    const tall = Number(s.css.split(".ar-bus {")[1]?.split("height: calc(var(--bus) * ")[1]?.split(")")[0]);
    const real = pct(".ar-window", " width") / (pct(".ar-window", " height") * tall);
    if (!(Math.abs(real / ar - 1) < 0.02)) bad.push(`窓の縦横比が、部品では ${ar}・CSS では ${real.toFixed(3)}`);
    const boxes = [
      ["あやと", [0, 0, 1, 1, 0.69]],
      ["横に広い", [0.01, 0.26, 0.97, 0.52, 1]],
      ["縦に長い", [0.26, 0, 0.47, 0.99, 1]],
      ["余白のある", [0.2, 0.2, 0.5, 0.6, 1.33]],
      ["とても横に広い", [0, 0.3, 1, 0.3, 1.4]],
    ];
    for (const [n, b] of boxes) for (const [cx, share] of [[0.5, 0.9], [0.29, 0.58], [0.7, 0.6]]) {
      const q = seatOf(b, ar, cx, share);
      const l = q.left + b[0] * q.width;
      const r = l + b[2] * q.width;
      const t = q.top + b[1] * q.height;
      const f = t + b[3] * q.height;
      if (l < -0.5 || r > 100.5) bad.push(`${n}絵が窓の横からはみ出す（${l.toFixed(0)}〜${r.toFixed(0)}%）`);
      if (t < 5) bad.push(`${n}絵の頭が窓の上に掛かる（${t.toFixed(0)}%）`);
      if (f < 100) bad.push(`${n}絵の足元が窓の中に浮く（${f.toFixed(0)}%）`);
    }
    return bad;
  },
  wired(s) {
    const bad = [];
    if (!s.live.includes("<Ride")) bad.push("GameLive が場面を出していない");
    if (!s.live.includes("onBack={") || !s.view.includes("onClick={onBack}")) bad.push("トップへ戻るが無い");
    if (!s.view.includes("onClick={onRetry}")) bad.push("もう一度が無い");
    const late = Number(s.ride.split("RIDE_LATE_MS = ")[1]?.split(";")[0]);
    if (!(late > 0 && late <= 20000)) bad.push(`戻り口が ${late} ミリ秒まで出ない`);
    if (s.live.includes("gi-veil")) bad.push("回る輪だけの幕が残っている");
    return bad;
  },
  /* 降りる途中で島の束が落ちたときの「ひらきなおす」（role="alert"）が見える。場面のあいだ枠の中を隠す決まりが、これも隠していた */
  fallen(s) {
    const bad = [];
    const hide = s.css.split("}").find((r) => r.includes(".gi-frame[data-ride] >") && r.includes("visibility: hidden")) ?? "";
    if (!hide) bad.push("場面のあいだ枠の中を隠す決まりが読めない");
    /* 隠すものは名前で挙げる（VU-100）。「自分のほか全部」の形は、あとから足したもの・落ちたときの1枚まで隠す */
    const named = /\[data-ride\] > :is\(((?:\.[\w-]+(?:, )?)+)\) \{/.exec(hide)?.[1].split(", ") ?? [];
    /* 1枚の見た目は字の中に書いてあり、いまは名前（class）を持たない。持ったときは、隠すものと突き合わせる */
    const own = [...s.fallen.matchAll(/className="([^"]+)"/g)].flatMap((m) => m[1].split(" ")).map((c) => `.${c}`);
    if (!named.length || hide.includes(":not(") || hide.includes("> *")) bad.push("場面のあいだ隠すものを、名前で挙げていない（落ちたときの「ひらきなおす」まで隠す。海だけの画面で止まる）");
    if (named.some((c) => own.includes(c) || c === ".ar")) bad.push("落ちたときの「ひらきなおす」を、隠すものに挙げている");
    if (!s.fallen.includes('role="alert"')) bad.push('落ちたときの1枚が role="alert" でない（隠さない相手を見分けられない）');
    if (!s.live.includes("<Fallen walk />")) bad.push("島の束が落ちたときの1枚が、歩く画面に無い");
    return bad;
  },
};

/** わざと壊した写し: [落ちるはずの足, どの写しを, 何を, 何に] */
const CONTROLS = [
  ["words", "legs", "奇跡的に|バスに乗れました", "奇跡の|バスに間に合いました"],
  ["words", "legs", 'date: "2026-11-22"', 'date: "2026-11-23"'],
  ["motion", "css", "@keyframes ar-slide { to { transform: translateX(-50%); } }", "@keyframes ar-slide { to { left: -50%; } }"],
  ["grid", "css", "ar-roll 0.7s steps(21)", "ar-roll 0.7s linear"],
  ["grid", "css", ".ar[data-weak] .ar-bob { animation-timing-function: steps(6); }", ""],
  ["art", "legs", '"wheel"', '"wheel-none"'],
  ["turns", "legs", "LEGS[(turn + i) % n]", "LEGS[i % n]"],
  ["seat", "hero", "Math.min(1.42, (winAr * share) / fig)", "1.42"],
  ["seat", "view", "const WINDOW_AR = ", "const WINDOW_AR = 2 * "],
  ["wired", "ride", "RIDE_LATE_MS = 20000", "RIDE_LATE_MS = 200000"],
  ["fallen", "css", ".gi-frame[data-ride] > :is(.gi-world,", ".gi-frame[data-ride] > :not(.ar, .gi-world,"],
];

let bad = 0;
for (const [n, f] of Object.entries(LEGS)) {
  const r = f(SRC);
  console.log(`${r.length ? "✕" : "ok"}  ${n}${r.length ? `: ${r.join("／")}` : ""}`);
  if (r.length) bad++;
}
for (const [leg, key, a, b] of CONTROLS) {
  if (!SRC[key].includes(a)) {
    console.log(`✕  対照が当たらない: ${leg}（${a.slice(0, 40)}）`);
    bad++;
    continue;
  }
  const r = LEGS[leg]({ ...SRC, [key]: SRC[key].replace(a, b) });
  console.log(`${r.length ? "ok" : "✕"}  対照 ${leg}: ${r.length ? "落ちた" : "壊しても通った"}`);
  if (!r.length) bad++;
}
process.exit(bad ? 1 : 0);
