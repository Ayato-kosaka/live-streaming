/**
 * **塔からの眺めの、影の並びと「いま」の合図が、口の判定と合っているか。**（VU-105・決定の記録 0135）
 *
 *     node site/selftest/gamev4_photo_selftest.mjs
 *     BREAK=hit node site/selftest/gamev4_photo_selftest.mjs     # 対照を1本だけ（終了コード 1）
 *
 * 足:
 *  1. signal 影が光っているあいだ＝口が「撮れた」とするあいだ（K-79 の `hitR`）。光る前に押し時と見せない・外れるのに光らない。
 *            まん中ほど強く光り、霧は光った瞬間に切れる
 *  2. berth  口が置く場所（`photo.ts` の `BERTHS4`）に、どの大きさ・どの形が来ても、画面の中・水平線より手前・手すりより奥に立ち、
 *            影どうしが半分より多く重ならず、どれも押せる（影のまん中に触れたら、その影が選ばれる）
 *  3. face   型の決まらない影が並んでも、同じ形が2つ並ばない（形の表に寸法がある）
 *  4. lamp   ランタンの灯りは、残りの機会と同じ数。消えたものは戻る時刻が近い順に明るく、灯ったものより必ず暗い
 *  5. clock  1秒に何コマの端末でも、次が押せるのは、口の決まりの間（K-79 の `freezeMs`）のあと
 *  6. light  沖・まん中・手前の影が、別々の光に見え、手前ほど大きい（影を選ぶ手がかり。V-C06-2）
 *  7. fly    光は手元から出て、選んだ影に着く。ゆらぎは1〜3回で、同じ影なら何度見ても同じ回数
 *  8. turn   同じ形の影が並ぶときは、5つとも見える向きが違う（名所が1つの島）。1つだけの形は絵のまま。枠で決まる
 *  9. again  塔に登り直すと、降りる前に撮った1枚が左下に在る。影の並びが返らない数分は、理由の1行が出る。布を外した直後は、
 *            話を聞きに行くボタンが在る
 *
 * 見ないもの: 絵の見た目（`tools/sprites/world_film.mjs` で撮って、人が見る）。
 *
 * 0=通った / 1=落ちた / 2=確かめられなかった
 */

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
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
const FILES = { geo: join(V4, "world", "photo", "geo.ts"), cam: join(V4, "photoCam.ts"), server: join(FN, "photo.ts"), k: join(FN, "k.gen.ts"), play: join(V4, "world", "photo", "play.ts"), draw: join(V4, "world", "photo", "draw.ts"), ui: join(V4, "world", "photo", "Photo4.tsx") };
const SRC = Object.fromEntries(Object.entries(FILES).map(([k, p]) => [k, readFileSync(p, "utf8")]));

/** 対照: わざと壊して、落ちることを見る（名前・見る足・ファイル・元の字・壊した字） */
const BREAKS = [
  ["hit", "signal", "geo", "export const HIT = 0.9;", "export const HIT = 1.1;"],
  ["early", "signal", "geo", "rim: on ? ", "rim: d < HIT + 0.3 ? "],
  ["flat", "signal", "geo", "0.55 + 0.45 * (1 - d / HIT)", "0.8"],
  ["crowd", "berth", "server", "[0.78, 0.05]", "[0.52, 0.05]"],
  ["sky", "berth", "geo", "far: 0.345", "far: 0.28"],
  ["same", "face", "geo", "s.i * 3 + s.n", "s.n"],
  ["glow", "lamp", "geo", "0.4 * clamp", "1.4 * clamp"],
  ["count", "lamp", "geo", "size - off.length", "size - off.length - 1"],
  ["rush", "clock", "geo", "r.hold = Math.max(0, r.hold - ms);", "r.hold = Math.max(0, r.hold - dt * 1000);"],
  ["alike", "light", "geo", "s.far === 1 ? \"sunset\"", "s.far === 2 ? \"sunset\""],
  ["plain", "light", "geo", "s.light && GLOWS4[s.light] ? s.light", "false ? s.light"],
  ["mute", "light", "geo", "${lightOf(s).name}の影です。", "影です。"],
  ["astray", "fly", "geo", "Math.sin(p * Math.PI) * up", "Math.cos(p * Math.PI) * up"],
  ["stamp", "turn", "geo", "TURNS[((s.i % TURNS.length) + TURNS.length) % TURNS.length] : FRONT", "FRONT : FRONT"],
  ["bent", "turn", "geo", "o.i !== s.i && faceOf(o)", "faceOf(o)"],
  ["lost", "again", "play", "deck.print(play.cam, this.p.look, x.t, s, x.i, true);", ""],
  ["dark", "again", "play", ": !this.p.shades ? SOON : null", ": null"],
  ["stuck", "again", "ui", 'ui.hear ? "話を聞きに行く" : null', "null"],
  ["nowhere", "again", "play", "this.leave({ story: `landmark:${this.p.veils![0].id}` });", ""],
  ["reroll", "fly", "geo", "(s.i * 7 + s.n * 5) % 3", "Math.floor(Math.random() * 97) % 3"],
];

function geoOf(src) {
  const run = (key) => {
    const js = ts.transpileModule(src[key], { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }, fileName: FILES[key] }).outputText;
    const m = { exports: {} };
    new Function("module", "exports", "require", js)(m, m.exports, (q) => (`${resolve(dirname(FILES[key]), q)}.ts` === FILES.cam ? run("cam") : {}));
    return m.exports;
  };
  return run("geo");
}
/** 口の本の、影を置く場所とゆらぎ（外に出していない定数なので、TS の木から値の式を取り出して計算する。読めなければ、確かめたことにしない） */
function constOf(text, name) {
  const file = ts.createSourceFile("a.ts", text, ts.ScriptTarget.ES2022, true);
  for (const st of file.statements)
    if (ts.isVariableStatement(st))
      for (const d of st.declarationList.declarations)
        if (d.name.getText(file) === name && d.initializer) return new Function(ts.transpileModule(`return (${d.initializer.getText(file)});`, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText)();
  throw new Error(`${name} が読めない`);
}
function berthsOf(src) {
  const [list, dx, dy] = ["BERTHS4", "BERTH_DX", "BERTH_DY"].map((n) => constOf(src.server, n));
  if (list.length < 5 || !(dx > 0 && dy > 0)) throw new Error("口の BERTHS4・BERTH_DX・BERTH_DY が読めない");
  return { list, dx, dy };
}
const SCREENS = [[390, 844], [390, 664], [360, 640], [1280, 720], [844, 390]];
const clamp = (v) => Math.max(0, Math.min(1, v));

const LEGS = {
  signal(src) {
    const g = geoOf(src);
    const k = constOf(src.k, "K")["K-79"];
    if (!k?.hitR) return "口の K-79 が読めない";
    if (g.HIT !== k.hitR) return `光る線が ${g.HIT}、口の当たりの線は ${k.hitR}`;
    let prev = Infinity;
    for (let d = 0; d < 1.7; d += 0.01) {
      const s = g.signalOf(d);
      if (s.on !== d < k.hitR || s.rim > 0 !== s.on) return `離れ ${d.toFixed(2)} で、光りかたが判定と違う`;
      if (s.rim > prev) return `離れるほど強く光る（${d.toFixed(2)}）`;
      if (s.on ? s.mist > 0.15 : s.mist < 0.3) return `離れ ${d.toFixed(2)} で、霧の切れかたが合図になっていない（${s.mist.toFixed(2)}）`;
      prev = s.rim;
    }
    if (g.signalOf(0).rim - g.signalOf(k.hitR - 0.01).rim < 0.3) return "まん中と端で、光の強さが変わらない";
    return g.signalOf(0).best && !g.signalOf(k.hitR * 0.6).best ? null : "まん中に来た印が、まん中で出ない";
  },
  berth(src) {
    const g = geoOf(src);
    const { list, dx, dy } = berthsOf(src);
    const forms = Object.keys(g.ASPECT).filter((f) => !/\d/.test(f));
    for (const [W, H] of SCREENS) {
      /* どの大きさ・どの形・どのゆらぎでも。組は決まった順で回す（毎回同じ結果になる） */
      for (let n = 0; n < 6000; n++) {
        const q = (m, k) => Math.floor(n * (k * 0.618034 + 0.137) + k * 5) % m;
        const spots = list.map(([x, y], i) => {
          const v = { i, n: q(9, i + 1), size: 1 + q(3, i + 2.3), form: forms[q(forms.length, i + 3.7)], kira: 0, x: x + (q(3, i + 4.1) - 1) * dx, y: clamp(y + (q(3, i + 5.9) - 1) * dy) };
          return { v, ...g.placeOf(v, W, H) };
        });
        for (const s of spots) {
          const who = `${W}×${H} の ${s.v.form}（大きさ ${s.v.size}・枠 ${s.v.i}）`;
          if (s.x - s.w / 2 < 0 || s.x + s.w / 2 > W) return `${who} が、画面の外に出る`;
          if (s.foot < H * (g.LINE.sea + 0.02) || s.foot > H * g.LINE.rail) return `${who} の足元が、水面に無い`;
          if (s.w < 20 || s.h < 20) return `${who} が小さすぎて見えない（${Math.round(s.w)}×${Math.round(s.h)}）`;
        }
        const at = spots.map((s) => ({ i: s.v.i, x: s.x, y: s.foot - s.h / 2, w: s.w, h: s.h }));
        for (const a of at) {
          if (g.nearest(a, at) !== a.i) return `${W}×${H} で、枠 ${a.i} のまん中に触れても選べない`;
          for (const b of at) {
            if (b.i <= a.i) continue;
            const ox = Math.min(a.x + a.w / 2, b.x + b.w / 2) - Math.max(a.x - a.w / 2, b.x - b.w / 2);
            const oy = Math.min(a.y + a.h / 2, b.y + b.h / 2) - Math.max(a.y - a.h / 2, b.y - b.h / 2);
            if (ox > 0 && oy > 0 && (ox * oy) / Math.min(a.w * a.h, b.w * b.h) > 0.5) return `${W}×${H} で、枠 ${a.i} と ${b.i} の影が半分より多く重なる`;
          }
        }
      }
    }
    return null;
  },
  face(src) {
    const g = geoOf(src);
    for (let n = 0; n < 12; n++) {
      const f = Array.from({ length: 5 }, (_, i) => g.faceOf({ i, n, form: "any" }));
      if (new Set(f).size !== 5) return `同じ形の影が並ぶ（${f.join("・")}）`;
      if (!f.every((x) => g.ASPECT[x] > 0)) return `寸法の無い形がある（${f.join("・")}）`;
    }
    if (g.faceOf({ i: 2, n: 1, form: "bridge" }) !== "bridge") return "型の分かる影まで、崩れた形になる";
    /* 撮っている途中の、影の無い1回（前の画面の口で始めた分）でも、形が引ける */
    return g.ASPECT[g.faceOf({ i: -1, n: 0, form: "any" })] > 0 ? null : "影の番号が無い1回で、形が引けない";
  },
  lamp(src) {
    const g = geoOf(src);
    const now = 1e6;
    const every = 360_000;
    for (let used = 0; used <= 5; used++) {
      const backs = Array.from({ length: used }, (_, i) => now + 1 + i * every);
      const v = g.lampsOf(5, [...backs].reverse(), every, now);
      if (v.length !== 5 || v.filter((x) => x === 1).length !== 5 - used) return `${used} 回使った人の灯りが ${v.filter((x) => x === 1).length} 個`;
      const off = v.filter((x) => x !== 1);
      if (off.some((x) => x < 0 || x > 0.75)) return `消えたランタンが、灯って見える（${off.map((x) => x.toFixed(2)).join("・")}）`;
      if (off.some((x, i) => i && x > off[i - 1])) return "戻るのが遠いランタンのほうが明るい";
    }
    return g.lampsOf(5, [now - 1], every, now).every((x) => x === 1) ? null : "戻る時刻を過ぎたのに、灯らない";
  },
  clock(src) {
    const g = geoOf(src);
    const gap = constOf(src.k, "K")["K-79"].freezeMs;
    /* どんなに遅い端末でも、押せるようになった時の枠の時刻は、口の決まりの間より後 */
    for (const fps of [60, 30, 15, 10, 7, 2]) {
      const r = { t: 4500, hold: gap };
      let n = 0;
      while (g.runClock(r, 1 / fps) && n++ < 1000);
      if (Math.round(r.t) < 4500 + gap) return `1秒 ${fps} コマの端末で、${Math.round(r.t - 4500)}ms で次が押せる（口は ${gap}ms 待つ）`;
      if (r.t > 4500 + gap + 60) return `1秒 ${fps} コマの端末で、押せるまでが長すぎる`;
    }
    return null;
  },
  light(src) {
    const g = geoOf(src);
    /* 遠さは、口の置き場の順（`FAR4`）。沖・まん中・手前が、別々の光に見える */
    const far = constOf(src.server, "FAR4");
    const { list } = berthsOf(src);
    if (far.length !== list.length) return "口の置き場と、遠さの数がちがう";
    const look = new Map(far.map((f, i) => [f, JSON.stringify(g.lightOf({ i, n: 0, far: f }))]));
    if (look.size !== 3 || new Set(look.values()).size !== 3) return "沖・まん中・手前の影が、同じ光に見える（選ぶ手がかりが無い）";
    /* 並んだ影の光は口の並びのとおりで、どれも別の見え方・別の1行（名所が1つの島でも、選ぶ意味が見える） */
    const names = constOf(src.server, "LIGHTS4");
    if (JSON.stringify(names) !== JSON.stringify(g.LIGHTS4)) return `光の並びが、口（${names}）と画面（${g.LIGHTS4}）でちがう`;
    const five = names.map((light, i) => ({ i, n: 0, far: far[i % far.length], light }));
    if (new Set(five.map((s) => g.lightOf(s))).size !== names.length) return "ちがう光の影が、同じ見え方になる";
    if (new Set(five.map((s) => g.sayOf(s))).size !== names.length) return "影を選んでも、どの影も同じ1行";
    const h = (f) => g.placeOf({ i: 0, n: 0, size: 2, form: "tower", kira: 0, x: 0.5, y: list[far.indexOf(f)][1] }, 390, 844).h;
    return h(-1) > h(0) && h(0) > h(1) ? null : "手前の影ほど大きく見えない";
  },
  turn(src) {
    const g = geoOf(src);
    const same = Array.from({ length: 5 }, (_, i) => ({ i, n: 3, form: "bridge" }));
    const look = (s, all) => JSON.stringify(g.turnOf(s, all));
    const got = same.map((s) => look(s, same));
    if (new Set(got).size !== 5) return `同じ形の影5つの見える向きが ${new Set(got).size} 通り`;
    const one = [{ i: 3, n: 1, form: "tower" }, { i: 1, n: 1, form: "bridge" }];
    if (one.some((s) => look(s, one) !== JSON.stringify({ flip: 1, wide: 1, hide: 0 }))) return "1つだけの形まで、向きが替わる";
    /* 霧で隠す割合が大きいと、枠を合わせる形が読めない */
    if (same.some((s) => { const t = g.turnOf(s, same); return t.wide < 0.6 || t.wide > 1 || t.hide > 0.5; })) return "細すぎる・隠れすぎる影がある";
    return look(same[2], same) === look({ ...same[2], n: 9 }, same) ? null : "登り直すと、同じ枠の影の向きが替わる";
  },
  again(src) {
    const has = (k, s, why) => (src[k].includes(s) ? null : why);
    return (
      has("play", "for (const x of play.shots) deck.print(play.cam, this.p.look, x.t, s, x.i, true);", "登り直すと、撮った1枚が左下に無い") ??
      has("draw", "t: old ? 1 : 0", "戻した1枚が、撮った瞬間からやり直す") ??
      has("play", "!this.p.shades ? SOON : null", "影の並びが返らないあいだ、理由が出ない") ??
      has("ui", 'ui.hear ? "話を聞きに行く" : null', "布を外した直後に、次へ行くボタンが無い") ??
      has("play", "this.leave({ story: `landmark:${this.p.veils![0].id}` });", "「話を聞きに行く」を押しても、物語の相手へ歩かない")
    );
  },
  fly(src) {
    const g = geoOf(src);
    const a = { x: 180, y: 600 };
    for (const b of [{ x: 60, y: 300 }, { x: 330, y: 220 }, { x: 190, y: 420 }]) {
      const near = (p, q) => Math.hypot(p.x - q.x, p.y - q.y) < 0.01;
      if (!near(g.arcAt(a, b, 0), a) || !near(g.arcAt(a, b, 1), b)) return "光が、手元から影へ飛ばない";
      if (g.arcAt(a, b, 0.5).y > (a.y + b.y) / 2 - 20) return "光が弧を描かない";
    }
    const seen = new Set();
    for (let i = 0; i < 5; i++)
      for (let n = 0; n < 9; n++) {
        const w = g.wobbles({ i, n });
        if (w < 1 || w > 3 || w !== g.wobbles({ i, n })) return `影 ${i}-${n} のゆらぎが ${w} 回（見るたびに変わる）`;
        seen.add(w);
      }
    return seen.size === 3 ? null : "ゆらぎの回数が、いつも同じ";
  },
};

const want = process.env.BREAK;
if (want && !BREAKS.some((x) => x[0] === want)) stop(`対照 ${want} が無い（${BREAKS.map((x) => x[0]).join("・")}）`);
const broke = ([name, , f, a, b]) => {
  if (!SRC[f].includes(a)) stop(`対照 ${name} の元の字が無い: ${a}`);
  return { ...SRC, [f]: SRC[f].replace(a, b) };
};
const test = (leg, src) => {
  try {
    return LEGS[leg](src);
  } catch (e) {
    return `投げた: ${e.message}`;
  }
};
if (want) {
  const b = BREAKS.find((x) => x[0] === want);
  const got = test(b[1], broke(b));
  console.log(got ? `赤（対照どおり） ${b[1]}: ${got}` : `緑のまま（${b[1]} が、壊したのを見つけない）`);
  process.exit(got ? 1 : 0);
}
let bad = 0;
for (const leg of Object.keys(LEGS)) {
  const got = test(leg, SRC);
  console.log(`${got ? "NG" : "ok"}  ${leg}${got ? `: ${got}` : ""}`);
  if (got) bad++;
}
for (const b of BREAKS) {
  const got = test(b[1], broke(b));
  console.log(got ? `ok  対照 ${b[0]} → ${b[1]} が赤（${got}）` : `NG  対照 ${b[0]}（${b[1]}）を壊しても緑`);
  if (!got) bad++;
}
process.exit(bad ? 1 : 0);
