/**
 * 端末別の動画（`tip_devices.mjs`）の下の帯に書く字を、**書き出しと同じ描きかたで測って**置きかたを決める。
 *
 * ## なぜ要るか（2026-11-30）
 *
 * 帯の1行目「テストの支払い・LINE の中のブラウザの真似（実機ではありません）」の閉じかっこが、幅 540 の動画の右端で切れて、
 * 面（`/tip` の「困ったときはこちら」→「動画で見る」）にそのまま出た。前の直しは字を 17px → 16px に下げただけで、
 * 端末の名前や字幕を変えた日に、また同じことが起きる。だから字の幅を人の目で見るのをやめて、道具が測る。
 *
 * ## 決めかた（`layBand`）
 *
 * 1. 1行目（小さい字）は、1行 →「（」の前で2行 →「・」のあとでも折って3行、の順に、帯の幅（左右に `PAD` をあけた中）に
 *    入るものを取る。どれも入らなければ 1px ずつ縮める（`MIN_SMALL` まで）。**縮めるより先に折る**（小さい字をさらに小さくしない）
 * 2. 段の字幕は、手で書いた改行のまま（読む切れ目は人が決める）。どれかの行が入らなければ、字幕を全部そろえて 1px ずつ縮める
 *    （`MIN_SIZE` まで。1本の中で字幕の大きさを変えない）
 * 3. 最後に、1行目と字幕1つずつを書き出しと同じ位置に描いた帯を、帯より広い黒地に描いて、字の画素の右端と下端が帯の中かを見る
 * 4. 下限まで縮めても入らない・帯の背からはみ出す → `error`。`tip_devices.mjs` は**撮る前に（払う前に）止まる**
 *
 * ## 測りかた（`ink`）
 *
 * ffmpeg の drawtext（書き出しと同じ書体・大きさ・行間。描く字の指定は `drawOf` を書き出しと共有する）で黒地に描き、
 * `bbox` が返す字の画素の端を読む。送り幅を表から足し算しないので、書体や ffmpeg の版が変わっても、描かれたとおりに測れる。
 *
 * 見張りが落ちられることは、回すたびに先に確かめる（`drill`。入るはずのない1行を入らないと言い、入る1行を入ると言うか）。
 * 書き出したあとの動画も、字幕ごとに1コマ抜いて帯の字の右端を測る（`inkOnVideo`。`tip_devices.mjs` の確かめの表に出る）。
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";

/** 帯の字の左の置き場。右も同じだけあける（字が端に付くと、切れて見える） */
export const PAD = 22;
/** 帯の上から1行目までと、1行目のかたまりから字幕までのあき */
const TOP = 14;
const GAP = 16;
/** 行の間（1行目を折ったとき・字幕の2行目） */
export const LS_SMALL = 6;
export const LS = 10;
/** 帯の下に残すあき */
const FOOT = 6;
/** 縮めてよい下限。1行目は 540 の動画をスマホの幅で見て、これより小さいと読めない */
export const MIN_SMALL = 14;
export const MIN_SIZE = 23;

/**
 * drawtext 1つぶん。**測るのと書き出すのとで同じものを使う**（字の指定がずれると、測った幅と映る幅がずれる）。
 * 字は `textfile` で渡し、`%` などを展開しない
 */
export function drawOf({ font, file, x, y, size, spacing = 0, color, enable = null }) {
  return (
    `drawtext=fontfile=${font}:textfile=${file}:expansion=none:x=${x}:y=${y}:fontsize=${size}:line_spacing=${spacing}:fontcolor=${color}` +
    (enable ? `:enable='${enable}'` : "")
  );
}

/** ffmpeg の出力から、`bbox` が返した字の画素の端を読む（同じ回に何コマか出たら、いちばん外側） */
function boxOf(stderr) {
  let box = null;
  for (const m of String(stderr ?? "").matchAll(/x1:(\d+) x2:(\d+) y1:(\d+) y2:(\d+)/g)) {
    const [x1, x2, y1, y2] = m.slice(1, 5).map(Number);
    box = box
      ? { x1: Math.min(box.x1, x1), x2: Math.max(box.x2, x2), y1: Math.min(box.y1, y1), y2: Math.max(box.y2, y2) }
      : { x1, x2, y1, y2 };
  }
  return box;
}

/**
 * 黒地（`cw`×`ch`）に drawtext を描いて、字の画素の端を返す（右端・下端は含む画素の番号）。何も描かれなければ null。
 * 黒地は測る帯より広く取る（帯からはみ出した字も、はみ出したまま測れるように）
 */
export function ink(draws, cw, ch) {
  const r = spawnSync(
    "ffmpeg",
    ["-hide_banner", "-nostdin", "-loglevel", "info", "-f", "lavfi", "-i", `color=c=black:s=${cw}x${ch}:d=1`, "-vf", `${draws.join(",")},bbox=min_val=24`, "-frames:v", "1", "-f", "null", "-"],
    { encoding: "utf8" }
  );
  if (r.status !== 0) throw new Error(`ffmpeg で字を測れなかった: ${String(r.stderr ?? "").trim().split("\n").slice(-2).join(" ")}`);
  return boxOf(r.stderr);
}

/** 1行目の折りかた（折らない → 終わりの「（」の前 →「・」のあとでも）。同じ折りかたは1回だけ */
function foldsOf(label) {
  const one = [label];
  const cut = label.lastIndexOf("（");
  const paren = cut > 0 ? [label.slice(0, cut).trimEnd(), label.slice(cut)] : [label];
  const both = paren.flatMap((l) => l.replace(/・/g, "・\n").split("\n")).filter((l) => l.length);
  const seen = new Set();
  return [one, paren, both].filter((ls) => {
    const k = ls.join("\n");
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

const even = (n) => n + (n % 2);

/**
 * 帯の置きかたを決めて、書き出しで読む字のファイルを `dir` に置く。
 *
 *   spec: { w: 動画の幅, band: 帯の背, small: 1行目の字の上限, size: 字幕の字の上限, label: 1行目, caps: [字幕（改行入り）] }
 *   返り: { label: { file, lines, size, y }, caps: { size, y, files }, right, bottom, rows }（入らなければ { error, rows }）
 *
 * `right`・`bottom` は帯の字の画素の右端・下端（帯の左上から。含む画素の次）。`rows` は測った行ごとの右端（入らなかった行の名指しにも使う）
 */
export function layBand(font, spec, dir) {
  const { w, band, small, size, label, caps } = spec;
  const room = w - PAD; // 字の画素の右端（含む画素の次）がここまでなら入っている
  const cw = even(w * 3);
  mkdirSync(dir, { recursive: true });
  const rows = [];
  let n = 0;
  /** 1行を `PAD` から描いたときの右端 */
  const rightOf = (text, px) => {
    const file = join(dir, `m${n++}.txt`);
    writeFileSync(file, text);
    const b = ink([drawOf({ font, file, x: PAD, y: 20, size: px, color: "white" })], cw, even(px * 3 + 40));
    return b ? b.x2 + 1 : PAD;
  };

  /* 1. 1行目: 大きさを保ったまま折りかたを試し、どれも入らなければ 1px 縮める */
  let lab = null;
  for (let px = small; px >= Math.min(small, MIN_SMALL) && !lab; px--) {
    for (const lines of foldsOf(label)) {
      const widths = lines.map((l) => rightOf(l, px));
      rows.push(...lines.map((l, i) => ({ what: "1行目", line: l, size: px, right: widths[i], fits: widths[i] <= room })));
      if (widths.every((x) => x <= room)) {
        lab = { lines, size: px };
        break;
      }
    }
  }
  if (!lab) {
    const worst = rows.filter((r) => r.what === "1行目" && !r.fits).pop();
    return { error: `1行目が ${MIN_SMALL}px まで縮めて3行に折っても幅 ${w} に入らない（「${worst?.line ?? label}」右端 ${worst?.right ?? "?"} / ${room}）`, rows };
  }

  /* 2. 字幕: 手で書いた改行のまま。どれかの行が入らなければ、全部そろえて 1px 縮める */
  const capLines = caps.flatMap((c) => c.split("\n"));
  let capPx = null;
  for (let px = size; px >= Math.min(size, MIN_SIZE) && capPx === null; px--) {
    const widths = capLines.map((l) => rightOf(l, px));
    rows.push(...capLines.map((l, i) => ({ what: "字幕", line: l, size: px, right: widths[i], fits: widths[i] <= room })));
    if (widths.every((x) => x <= room)) capPx = px;
  }
  if (capPx === null) {
    const bad = rows.filter((r) => r.what === "字幕" && r.size === Math.min(size, MIN_SIZE) && !r.fits);
    return { error: `字幕が ${MIN_SIZE}px まで縮めても幅 ${w} に入らない（${bad.map((r) => `「${r.line}」右端 ${r.right}`).join("・")} / ${room}）`, rows };
  }

  /* 3. 置いて、帯1枚ぶんを描いて測る（字幕1つずつ。黒地は帯より広く・高く） */
  const labelFile = join(dir, "label.txt");
  writeFileSync(labelFile, lab.lines.join("\n"));
  const labelY = TOP;
  const capsY = TOP + lab.lines.length * lab.size + (lab.lines.length - 1) * LS_SMALL + GAP;
  const labelDraw = drawOf({ font, file: labelFile, x: PAD, y: labelY, size: lab.size, spacing: LS_SMALL, color: "white" });
  const files = caps.map((c, i) => {
    const file = join(dir, `cap-${i}.txt`);
    writeFileSync(file, c);
    return file;
  });
  let right = 0;
  let bottom = 0;
  for (const [i, file] of (files.length ? files : [null]).entries()) {
    const draws = [labelDraw];
    if (file) draws.push(drawOf({ font, file, x: PAD, y: capsY, size: capPx, spacing: LS, color: "white" }));
    const b = ink(draws, cw, even(band * 2 + 40));
    if (!b) return { error: "帯に字が描かれなかった（書体を読めていない）", rows };
    right = Math.max(right, b.x2 + 1);
    bottom = Math.max(bottom, b.y2 + 1);
    if (b.x2 + 1 > room || b.y2 + 1 > band - FOOT) {
      const what = file ? `字幕「${caps[i].replace(/\n/g, "")}」` : "1行目";
      return { error: `${what}を置いた帯がはみ出す（右端 ${b.x2 + 1} / ${room}・下端 ${b.y2 + 1} / ${band - FOOT}）`, rows };
    }
  }
  return {
    label: { file: labelFile, lines: lab.lines, size: lab.size, y: labelY },
    caps: { size: capPx, y: capsY, files },
    right,
    bottom,
    room,
    rows,
  };
}

/**
 * **見張りが落ちられるか**を、本物を測る前に確かめる（`docs/island-standards.md` §15）。
 * 折れない長い1行は「入らない」、短い1行は「1行・縮めずに入る」、折れる1行は「折って入る」と言えなければ、理由を返す（言えたら null）
 */
export function drill(font, dir) {
  const spec = { w: 540, band: 160, small: 16, size: 27, caps: ["① ためし"] };
  const long = layBand(font, { ...spec, label: "あ".repeat(60) }, join(dir, "long"));
  if (!long.error) return `折れない60字の1行を「入る」と言った（右端 ${long.right}）`;
  const short = layBand(font, { ...spec, label: "テストの支払い" }, join(dir, "short"));
  if (short.error) return `短い1行を「入らない」と言った（${short.error}）`;
  if (short.label.lines.length !== 1 || short.label.size !== 16) return `短い1行を折るか縮めた（${short.label.lines.length}行・${short.label.size}px）`;
  const fold = layBand(font, { ...spec, label: `テストの支払い・${"い".repeat(22)}（実機ではありません）` }, join(dir, "fold"));
  if (fold.error) return `折れば入る1行を「入らない」と言った（${fold.error}）`;
  if (fold.label.lines.length < 2 || fold.label.size !== 16) return `1行に入らない1行を、折らずに通した（${fold.label.lines.length}行・${fold.label.size}px）`;
  const cap = layBand(font, { ...spec, label: "テストの支払い", caps: ["う".repeat(40)] }, join(dir, "cap"));
  if (!cap.error) return `40字の字幕を「入る」と言った（${cap.caps.size}px）`;
  /* 幅は入るが、帯の背が足りない（帯1枚ぶんを描いて測るところだけが拾う） */
  const tall = layBand(font, { ...spec, band: 70, label: "テストの支払い", caps: ["① ためし\n② ためし"] }, join(dir, "tall"));
  if (!tall.error) return `背 70 の帯に2行の字幕を「入る」と言った（下端 ${tall.bottom}）`;
  return null;
}

/**
 * 書き出した動画の帯の字を、1コマずつ測る（`at` 秒のコマ。帯の背景より明るい画素の右端・下端。帯の左上から、含む画素の次）。
 * 帯の背景は暗い灰（`tip_devices.mjs` の `BG`）なので、字の白だけが残る明るさで切る
 */
export function inkOnVideo(file, { w, h, band }, at) {
  return at.map((sec) => {
    const r = spawnSync(
      "ffmpeg",
      ["-hide_banner", "-nostdin", "-loglevel", "info", "-ss", sec.toFixed(3), "-i", file, "-frames:v", "1", "-vf", `crop=${w}:${band - 4}:0:${h + 4},bbox=min_val=90`, "-f", "null", "-"],
      { encoding: "utf8" }
    );
    const b = r.status === 0 ? boxOf(r.stderr) : null;
    return { at: Number(sec.toFixed(2)), right: b ? b.x2 + 1 : null, bottom: b ? b.y2 + 1 + 4 : null };
  });
}
