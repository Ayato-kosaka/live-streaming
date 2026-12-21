/**
 * 走るピポの貯金箱（`RunBank.tsx`。2027年1月〜の旅の貯金箱、#1936）の寸法と、部品の約束（`run.json`）の読み方。
 * 描くことはしない（試験から呼べるように、DOM に触らない）。
 *
 * ## 形（オーナー 2026-12-21「疾走感が欲しい。TikTok のウィジェットの、犬が走ってハートがピョンピョン出るような。
 *    しっかり投げ銭の目標が書いてあって、今いくら溜まってるのかが分かればいい」）
 *
 * - 横長の**道**（進み具合の帯）が貯金箱の本体。帯の塗りが いまの額 / 目標額。帯の右の端に**ゴールの札**
 *   （上に貯金箱の口の付いた台。旅の名前と目標額を載せる）が柱で立つ。帯の右の端（柱の所）が 100%
 * - ピポは**塗りの先頭**で走る（足の速い入れ替え・体の上下・前傾）。後ろに速さの線、足もとに土けむり、
 *   ハートが弧を描いて後ろへぴょんぴょん出る（`heartFlights`）。足もとの地の目印（小石・草）が後ろへ流れて、
 *   その場で走っていても進んで見える
 * - 字は3つとも縁取り付き。いまの額がいちばん大きく（帯の中）、旅の名前と目標額はその 6〜7 割（札の台の上）。
 *   半透明にしない。絵の上に直に乗せない（帯か札の台に載せる）
 *
 * ## 大きさは豚と同じ物差し（11月の城・12月のスノードームと同じ）
 *
 * 場面は `castleBox`（Dimensions の幅だけで決まる。豚の 1.6 倍）。PRISM の % が何でも豚との比は同じ。
 * 道・札・ピポ・ハート・線・けむりは、どれもこの四角から出さない（試験 `run.test.ts` が全部の動きで確かめる）。
 * 例外はアラート明けのちゅ～るだけ（飛ぶあいだは四角の外を通ってよい。`treat.ts`）。
 *
 * ## 絵は `run.json` が持つ（2027年1月はお正月の駅伝のピポ。#1936）
 *
 * 絵の名前・大きさ・足もと・顔の四角・札の字の置き場は `run.json` が持つ。1月は、赤いたすきと鉢巻で駅伝を走るピポと、
 * 紅白と金の中継所の札（オーナー 2026-12-21「お正月中心で」）。
 * 次の季節で絵を替えるときは、絵と `run.json` だけを替える（ここと `RunBank.tsx` は触らない）。
 */
import { BREATH, castleBox } from "./castle";

export { castleBox as runBox };

/**
 * ピポのポーズ。絵はどれも右向き（振り返るときは左右を返す）。
 * - run0〜run3: 走る（走りの1周を4つに分けた絵を、順に速く入れ替える。`RUN_FRAMES`）
 * - jump: 小さく跳ぶ
 * - wave: 振り返って手を振る（左右を返して描く）
 * - catch: アラート明けにちゅ～るを受け取る（`treat.ts`）
 * - cheer: バンザイ（受け取ったあと・100% を超えたとき）
 */
export const RUN_POSES = ["run0", "run1", "run2", "run3", "jump", "wave", "catch", "cheer"] as const;
export type RunPose = (typeof RUN_POSES)[number];

/**
 * 走る絵のコマ（この順に入れ替える）。2コマの足の入れ替えでは「その場で足踏み」に見えたので、
 * 走りの1周（蹴る・浮く・着く・脚をたたむ）を4コマにした（オーナー 2026-12-21「疾走感が欲しい」）
 */
export const RUN_FRAMES = ["run0", "run1", "run2", "run3"] as const satisfies readonly RunPose[];
export const isRunFrame = (p: RunPose): boolean => (RUN_FRAMES as readonly RunPose[]).includes(p);

/** ポーズの絵1枚（絵の px） */
export type RunSprite = {
  file: string;
  size: [number, number];
  /** 足もと（置く点）。絵の幅・高さに対する割合 */
  foot: [number, number];
  /** 顔の四角（絵の px。左・上・右・下）。顔の幅でそろえて大きさを決める（ポーズを替えても顔が跳ねない） */
  face: [number, number, number, number];
};

type Box4 = [number, number, number, number];

/** `run.json` の中身 */
export type RunDef = {
  pipo: {
    /** 顔の幅（場面の幅に対する割合）。城と同じ 13.5%（配信の実寸で顔と表情が分かる大きさ） */
    face: number;
    /** ちゅ～るが着く所（`catch` の絵の幅・高さに対する割合） */
    treatIn: [number, number];
    poses: Record<RunPose, RunSprite>;
  };
  /** ハートの絵 */
  heart: { file: string; size: [number, number] };
  /** ゴールの札（台）の絵。`text` は字を置く四角（絵の幅・高さに対する割合。左・上・右・下） */
  goal: { file: string; size: [number, number]; text: Box4 };
  /** 道の色（絵ではなく CSS で描くもの）。テーマが決まったら替える */
  colors: {
    /** 帯のまだ溜まっていない所と、そのふち */
    track: string;
    trackEdge: string;
    /** 塗り（左から右へのグラデーション）と、100% を超えたときの塗り */
    fill: [string, string];
    over: [string, string];
    /** 札の柱 */
    post: string;
    /** 足もとの目印（小石・草） */
    pebble: string;
    grass: string;
  };
};

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const nums = (v: unknown, n: number): v is number[] => Array.isArray(v) && v.length === n && v.every(num);
const obj = (v: unknown): Record<string, unknown> | null => (v && typeof v === "object" ? (v as Record<string, unknown>) : null);
const str = (v: unknown): v is string => typeof v === "string" && v.length > 0;

function readSprite(v: unknown): RunSprite | null {
  const o = obj(v);
  if (!o || !str(o.file) || !nums(o.size, 2) || !nums(o.foot, 2) || !nums(o.face, 4)) return null;
  const [w, h] = o.size as number[];
  const [l, t, r, b] = o.face as number[];
  if (!(w > 0 && h > 0 && r > l && b > t)) return null;
  return { file: o.file, size: [w, h], foot: o.foot as [number, number], face: o.face as Box4 };
}

/** `run.json` を読む。**欠けていれば null**（部品の欠けた道を出さない。使う側は豚に落ちる） */
export function readRunDef(json: unknown): RunDef | null {
  const o = obj(json);
  const pipo = obj(o?.pipo);
  const heart = obj(o?.heart);
  const goal = obj(o?.goal);
  const colors = obj(o?.colors);
  if (!o || !pipo || !heart || !goal || !colors) return null;
  if (!num(pipo.face) || pipo.face <= 0 || !nums(pipo.treatIn, 2)) return null;
  const ps = obj(pipo.poses);
  if (!ps) return null;
  const poses = {} as Record<RunPose, RunSprite>;
  for (const name of RUN_POSES) {
    const sp = readSprite(ps[name]);
    if (!sp) return null;
    poses[name] = sp;
  }
  if (!str(heart.file) || !nums(heart.size, 2)) return null;
  if (!str(goal.file) || !nums(goal.size, 2) || !nums(goal.text, 4)) return null;
  const [tl, tt, tr, tb] = goal.text as number[];
  if (!(tr > tl && tb > tt)) return null;
  const c = (k: string): string | null => (str(colors[k]) ? (colors[k] as string) : null);
  const pair = (k: string): [string, string] | null => {
    const v = colors[k];
    return Array.isArray(v) && v.length === 2 && v.every(str) ? (v as [string, string]) : null;
  };
  const track = c("track");
  const trackEdge = c("trackEdge");
  const post = c("post");
  const pebble = c("pebble");
  const grass = c("grass");
  const fill = pair("fill");
  const over = pair("over");
  if (!track || !trackEdge || !post || !pebble || !grass || !fill || !over) return null;
  return {
    pipo: { face: pipo.face, treatIn: pipo.treatIn as [number, number], poses },
    heart: { file: heart.file, size: heart.size as [number, number] },
    goal: { file: goal.file, size: goal.size as [number, number], text: goal.text as Box4 },
    colors: { track, trackEdge, fill, over, post, pebble, grass },
  };
}

/** 道が使う絵のファイル名ぜんぶ（ちゅ～るは共通の絵なので `treat.ts`） */
export function runFiles(def: RunDef): string[] {
  const out = [def.heart.file, def.goal.file];
  for (const name of RUN_POSES) out.push(def.pipo.poses[name].file);
  return [...new Set(out)];
}

export type Rect = { x: number; y: number; w: number; h: number };

/**
 * 字の大きさ（場面の幅に対する割合）。**いまの額がいちばん大きく**（豚の字 20px くらい）、旅の名前と目標額は
 * その 0.65 倍（オーナー 2026-12-21「何の目標なのかの字が見にくい」。11月・12月の半分・透かしから上げた）
 */
export const RUN_FONT = { amount: 0.072, target: 0.047, label: 0.047 } as const;

/**
 * 場面の中の並び（場面の幅 W・高さ H に対する割合）。
 * - `edge`: 道・札を四角の端から離す幅（豚の 1.6 倍の四角を、幅・高さとも 98% 以上使う）
 * - `barH`: 帯の高さ（いまの額の字が縁取りごと収まる）
 * - `goalX`: ゴールの柱（100% の所）の x。札の台はこの柱の上に、真ん中をそろえて載る
 * - `boardW`: 札の台の幅（旅の名前と「目標 80,000円」が縮めずに入る幅）
 * - `postW`: 柱の太さ
 */
export const RUN_GEOM = { edge: 0.006, barH: 0.165, goalX: 0.79, boardW: 0.4, postW: 0.018 } as const;

/** 場面の並び（場面の px） */
export type RunLayout = {
  W: number;
  H: number;
  /** 帯（道）。右の端の丸い所の真ん中にゴールの柱が立つ */
  bar: Rect;
  /** ピポが走る地面（帯の上のふち）の y */
  ground: number;
  /** ゴールの柱の x（100% の所） */
  goalX: number;
  /** 札の台・その上の字の四角・柱 */
  board: Rect;
  text: Rect;
  post: Rect;
  /** いまの額を置く四角（帯の中） */
  amount: Rect;
  font: { amount: number; target: number; label: number };
};

export function runLayout(box: { width: number; height: number }, def: RunDef): RunLayout {
  const W = box.width;
  const H = box.height;
  const ex = W * RUN_GEOM.edge;
  const ey = H * RUN_GEOM.edge;
  const bh = H * RUN_GEOM.barH;
  const goalX = W * RUN_GEOM.goalX;
  const bar = { x: ex, y: H - ey - bh, w: goalX + bh / 2 - ex, h: bh };
  const bw = Math.min(W * RUN_GEOM.boardW, 2 * (W - ex - goalX));
  const bhgt = (bw * def.goal.size[1]) / def.goal.size[0];
  const board = { x: goalX - bw / 2, y: ey, w: bw, h: bhgt };
  const [l, t, r, b] = def.goal.text;
  const text = { x: board.x + bw * l, y: board.y + bhgt * t, w: bw * (r - l), h: bhgt * (b - t) };
  const pw = W * RUN_GEOM.postW;
  const post = { x: goalX - pw / 2, y: board.y + bhgt * 0.8, w: pw, h: bar.y + bh * 0.5 - (board.y + bhgt * 0.8) };
  return {
    W,
    H,
    bar,
    ground: bar.y + 1,
    goalX,
    board,
    text,
    post,
    // 帯の両端の丸い所を外した中（字が丸い端に掛からない）
    amount: { x: bar.x + bh * 0.5, y: bar.y, w: bar.w - bh, h: bh },
    font: { amount: W * RUN_FONT.amount, target: W * RUN_FONT.target, label: W * RUN_FONT.label },
  };
}

/** 溜まり具合（0〜1）。目標が 0 以下なら 0 */
export const runLevel = (amount: number, target: number) => (target > 0 ? Math.max(0, Math.min(1, amount / target)) : 0);
/** 100% を超えたか（100% ちょうどは超えていない） */
export const runOver = (amount: number, target: number) => target > 0 && amount > target;

/** 塗りの幅（px。帯の左の端から）。0% は塗らない。ほんの少しでも溜まれば、丸い頭が見える幅から */
export function fillWidth(L: RunLayout, level: number): number {
  const k = Math.max(0, Math.min(1, level));
  if (k <= 0) return 0;
  const nub = L.bar.h * 0.8;
  return nub + (L.bar.w - nub) * k;
}

/* ---------------- ピポ ---------------- */

/** ピポの絵1枚を場面に描く大きさ（場面の px）。顔の幅をそろえる */
export function spriteSize(def: RunDef, W: number, pose: RunPose): { w: number; h: number; k: number } {
  const sp = def.pipo.poses[pose];
  const k = (def.pipo.face * W) / (sp.face[2] - sp.face[0]);
  return { w: sp.size[0] * k, h: sp.size[1] * k, k };
}

/** ふだん掛けている前傾（度。足もとを軸に前へ傾ける）・ダッシュの前傾・見上げるときの反り */
export const LEAN = { run: 7, dash: 13, lookUp: -7 } as const;
/** 体の上下（場面の高さに対する割合。1歩ごとに弾む） */
export const BOB = 0.022;
/**
 * 1歩（体の上下1回）の長さ（ms）。走りの1周（4コマ）は2歩ぶんなので、1コマは `STEP_MS / 2`。
 * 城の歩き（1歩 170ms）より速く
 */
export const STEP_MS = 120;
/**
 * 走る絵のコマ i（`n` コマのうち）の不透明度のキーフレーム。1周の i/n〜(i+1)/n のあいだだけ 1、ほかは 0
 * （どの時刻も、見えている走る絵はちょうど1枚）
 */
export function frameKeys(i: number, n: number): { opacity: number; offset: number }[] {
  const a = i / n;
  const b = (i + 1) / n;
  const out = [{ opacity: i === 0 ? 1 : 0, offset: 0 }];
  if (i > 0) out.push({ opacity: 0, offset: a }, { opacity: 1, offset: a });
  if (i < n - 1) out.push({ opacity: 1, offset: b }, { opacity: 0, offset: b });
  out.push({ opacity: i === n - 1 ? 1 : 0, offset: 1 });
  return out;
}
/** 振り返って手を振るときの揺れ（度） */
export const WAVE_SWAY = 7;
/** 小さく跳ぶ・バンザイで跳ぶ高さ（場面の高さに対する割合）。札の台に届かない高さ */
export const HOP_LIFT = 0.13;
export const CHEER_LIFT = 0.07;
/** ダッシュで前へ出る幅（場面の幅に対する割合。四角の右の端までの空きがそれより狭ければ、そこまで） */
export const SURGE = 0.06;
/** 着地・受け取りで体が広がる大きさ（息の 1.2% に足す） */
export const SQUASH = 1.08;

/** ピポのとる形（どのポーズを、どの向き・傾き・高さ・広がりで描くか） */
export type PipoForm = { pose: RunPose; dir: 1 | -1; tilt: number; lift: number; scale: number };

/**
 * ポーズごとの前傾（度）。走る・跳ぶは前へ傾け、受け取る・バンザイ・振り返るは傾けない（振り返るは揺れだけ）。
 * `RunBank` はこの値で傾け、`pipoForms` も同じ値で場面に収まるかを数える
 */
export const POSE_LEAN: Record<RunPose, number> = {
  run0: LEAN.run,
  run1: LEAN.run,
  run2: LEAN.run,
  run3: LEAN.run,
  jump: LEAN.run,
  wave: 0,
  catch: 0,
  cheer: 0,
};

/** 走っているあいだにとりうる形ぜんぶ（場面から出ないかを、この全部で確かめる。`RunBank` の動きと同じ値） */
export function pipoForms(H: number): PipoForm[] {
  const bob = H * BOB;
  const out: PipoForm[] = [];
  // 走る（ふだん・ダッシュ・見上げる）。1歩ごとに弾む
  for (const pose of RUN_FRAMES)
    for (const tilt of [LEAN.run, LEAN.dash, LEAN.lookUp]) out.push({ pose, dir: 1, tilt, lift: bob, scale: BREATH });
  // 振り返って手を振る（左右を返し、揺れながら弾む）
  for (const s of [-WAVE_SWAY, WAVE_SWAY]) out.push({ pose: "wave", dir: -1, tilt: s, lift: bob, scale: BREATH });
  // 跳ぶ（いちばん高い所）・バンザイで跳ねる
  out.push({ pose: "jump", dir: 1, tilt: POSE_LEAN.jump, lift: H * HOP_LIFT, scale: BREATH });
  out.push({ pose: "cheer", dir: 1, tilt: POSE_LEAN.cheer, lift: H * CHEER_LIFT, scale: BREATH });
  // かがむ・着地・受け取りの「ぽよん」（横に広がる）
  for (const pose of RUN_POSES) out.push({ pose, dir: pose === "wave" ? -1 : 1, tilt: POSE_LEAN[pose], lift: 0, scale: SQUASH });
  return out;
}

/**
 * 足もとを (x, y) に置いて形 `f` をとったときの、絵の外接矩形（場面の px）。
 * 足もとを軸に `tilt` 度傾け、`scale` 倍に広げ、`lift` だけ持ち上げ、`dir` が -1 なら左右を返す
 */
export function pipoBounds(def: RunDef, W: number, f: PipoForm, x: number, y: number): Rect {
  const sp = def.pipo.poses[f.pose];
  const { w, h } = spriteSize(def, W, f.pose);
  const xs = [-w * sp.foot[0] * f.scale, w * (1 - sp.foot[0]) * f.scale];
  const ys = [-h * sp.foot[1] * f.scale, h * (1 - sp.foot[1]) * f.scale];
  const c = Math.cos((f.tilt * Math.PI) / 180);
  const s = Math.sin((f.tilt * Math.PI) / 180);
  let l = Infinity;
  let r = -Infinity;
  let t = Infinity;
  let b = -Infinity;
  for (const px of xs)
    for (const py of ys) {
      const rx = (px * c - py * s) * f.dir;
      const ry = px * s + py * c;
      l = Math.min(l, rx);
      r = Math.max(r, rx);
      t = Math.min(t, ry);
      b = Math.max(b, ry);
    }
  return { x: x + l, y: y - f.lift + t, w: r - l, h: b - t };
}

/**
 * ピポの足もとが動ける x の範囲（場面の px）。どの形をとっても、場面の左右の端の 1px 内側に収まる所。
 * 右の端は、ダッシュで前へ出るぶんを引かない（ダッシュは `surgeAt` が空きの分だけ出る）
 */
export function pipoRange(def: RunDef, L: RunLayout): { min: number; max: number } {
  let padL = 0;
  let padR = 0;
  for (const f of pipoForms(L.H)) {
    const r = pipoBounds(def, L.W, f, 0, L.ground);
    padL = Math.max(padL, -r.x);
    padR = Math.max(padR, r.x + r.w);
  }
  return { min: Math.ceil(padL) + 1, max: Math.floor(L.W - padR) - 1 };
}

/**
 * 溜まり具合 `level` のときの、ピポの足もとの x。**塗りの先頭**（帯の丸い頭の少し後ろ）を走る。
 * 場面から出る所なら内へ寄せる（0% の近くは左の端、100% はゴールの柱の所）
 */
export function pipoXAt(def: RunDef, L: RunLayout, level: number): number {
  const head = L.bar.x + fillWidth(L, level) - L.bar.h * 0.45;
  const { min, max } = pipoRange(def, L);
  return Math.max(min, Math.min(Math.min(max, L.goalX), head));
}

/** ダッシュで前へ出る幅（px）。右の端までの空きがそれより狭ければ、そこまで */
export function surgeAt(def: RunDef, L: RunLayout, x: number): number {
  const { max } = pipoRange(def, L);
  return Math.max(0, Math.min(L.W * SURGE, max - x));
}

/** 跳ぶ高さ（px）。四角の上の端に届かず、札の台にも掛からない高さまで */
export function hopLift(def: RunDef, L: RunLayout, pose: "jump" | "cheer"): number {
  const want = L.H * (pose === "jump" ? HOP_LIFT : CHEER_LIFT);
  const f: PipoForm = { pose, dir: 1, tilt: POSE_LEAN[pose], lift: 0, scale: BREATH };
  const top = pipoBounds(def, L.W, f, 0, L.ground).y;
  const roof = L.board.y + L.board.h + 2;
  return Math.max(0, Math.min(want, top - roof));
}

/** ちゅ～るが着く所（場面の px）。足もと (x, y) で右向きの `catch` の絵をとったときの `treatIn` */
export function runTreatIn(def: RunDef, W: number, x: number, y: number): { x: number; y: number } {
  const sp = def.pipo.poses.catch;
  const { w, h } = spriteSize(def, W, "catch");
  return { x: x + (def.pipo.treatIn[0] - sp.foot[0]) * w, y: y + (def.pipo.treatIn[1] - sp.foot[1]) * h };
}

/** ちゅ～るの大きさ・着いたときの大きさと傾き（城と同じ `catch` の絵なので、城と同じ値） */
export const RUN_TREAT = { w: 0.15, endScale: 0.45, endAngle: -60 } as const;

/* ---------------- 速さの線・土けむり ---------------- */

/** 速さの線1本（場面の px）。`x` は右の端（ピポの背中の側）。`travel` だけ左へ流れて消える */
export type TrailLine = { x: number; y: number; len: number; h: number; travel: number; ms: number; delay: number };

/** ふだんの本数と、ダッシュで足す本数 */
export const LINES = 3;
export const DASH_LINES = 2;

/**
 * 速さの線（場面の px）。ピポの背中の後ろ、体の高さに。左へ流れきっても場面の左の端から出ない長さにする。
 * ダッシュで足す線（後ろの `DASH_LINES` 本）は、ふだんの線のあいだの高さ
 */
export function trailLines(def: RunDef, L: RunLayout, x: number): TrailLine[] {
  const run = spriteSize(def, L.W, "run0");
  const sp = def.pipo.poses.run0;
  const back = x - run.w * sp.foot[0] * 0.55;
  const top = L.ground - run.h * sp.foot[1];
  const hs = [0.3, 0.52, 0.74, 0.41, 0.63];
  const lens = [0.15, 0.12, 0.1, 0.13, 0.11];
  const ms = [430, 380, 470, 340, 400];
  const out: TrailLine[] = [];
  for (let i = 0; i < LINES + DASH_LINES; i++) {
    const want = L.W * lens[i];
    // 流れきったときの左の端 = back - len - travel（travel = len の 0.6 倍）。それが 1px 内側に来る長さまで
    const len = Math.max(0, Math.min(want, (back - 1) / 1.6));
    out.push({ x: back, y: top + run.h * hs[i], len, h: Math.max(1.5, L.H * 0.012), travel: len * 0.6, ms: ms[i], delay: -i * 137 });
  }
  return out;
}

/** 土けむり1つ（場面の px。真ん中）。`dx`・`dy` だけ流れて `grow` 倍に広がりながら消える */
export type DustPuff = { x: number; y: number; r: number; dx: number; dy: number; grow: number; ms: number; delay: number };

export function dustPuffs(def: RunDef, L: RunLayout, x: number): DustPuff[] {
  const run = spriteSize(def, L.W, "run0");
  const r = L.W * 0.02;
  const grow = 1.5;
  const out: DustPuff[] = [];
  for (let i = 0; i < 3; i++) {
    const cx = x - run.w * (0.1 + 0.12 * i);
    const cy = L.ground - r * 0.6;
    // 左へ流れて広がっても、場面の左の端から出ない所まで
    const room = Math.max(0, cx - r * grow - 1);
    out.push({ x: cx, y: cy, r, dx: -Math.min(L.W * 0.07, room), dy: -L.H * 0.035, grow, ms: 520, delay: -i * 173 });
  }
  return out;
}

/* ---------------- ハート ---------------- */

/** ハートの大きさ（場面の幅に対する割合）と、ばらつき */
export const HEART = { size: 0.058, min: 0.7, max: 1.25 } as const;
/** ハートが出る間（ms）。ふだんと、100% を超えたとき */
export const HEART_GAP: [number, number] = [1100, 2700];
export const HEART_GAP_OVER: [number, number] = [650, 1500];

/** ハートのコマ1つ（場面の px。真ん中・大きさの倍率・傾き・不透明度） */
export type HeartKey = { x: number; y: number; s: number; r: number; o: number };
export type HeartFlight = { delay: number; ms: number; size: number; keys: HeartKey[] };

/**
 * ハートのぴょんぴょん1回ぶん（`n` 個。少しずつ間をあけて出る）。ピポの背中の上 `from` から、弧を描いて後ろ（左）へ。
 * 大きさ・弧の高さ・飛ぶ幅・間はくじでばらす。**どのコマも場面の中**（傾けても広げても）。
 * 左に空きが無い所（0% の近く）では、上へ高く出る
 */
export function heartFlights(L: RunLayout, from: { x: number; y: number }, n: number, rnd: () => number): HeartFlight[] {
  const out: HeartFlight[] = [];
  let delay = 0;
  for (let i = 0; i < n; i++) {
    const size = L.W * HEART.size * (HEART.min + (HEART.max - HEART.min) * rnd());
    // 傾き（±14°）と、いちばん大きくふくらむ 1.18 倍を入れた、真ん中からの張り出し
    const half = (size / 2) * 1.18 * (Math.cos((14 * Math.PI) / 180) + Math.sin((14 * Math.PI) / 180));
    const x0 = Math.max(half + 1, Math.min(L.W - half - 1, from.x));
    const y0 = Math.max(half + 1, Math.min(L.H - half - 1, from.y));
    const dx = Math.min(L.W * (0.1 + 0.2 * rnd()), Math.max(0, x0 - half - 1));
    const rise = Math.min(L.H * (0.16 + 0.2 * rnd()), Math.max(0, y0 - half - 1));
    const drop = rise * (0.25 + 0.2 * rnd());
    const spin = (rnd() < 0.5 ? -1 : 1) * (8 + 6 * rnd());
    const keys: HeartKey[] = [];
    const K = 9;
    for (let j = 0; j < K; j++) {
      const t = j / (K - 1);
      // 上りは速く（弧の頂は t=0.45）、頂から先は `drop` だけゆっくり落ちる
      const y = t <= 0.45 ? y0 - rise * (1 - Math.pow(1 - t / 0.45, 2)) : y0 - rise + drop * Math.pow((t - 0.45) / 0.55, 2);
      const x = x0 - dx * (1 - Math.pow(1 - t, 1.6));
      const s = j === 0 ? 0.3 : t < 0.2 ? 0.3 + (1.18 - 0.3) * (t / 0.2) : 1.18 - 0.33 * ((t - 0.2) / 0.8);
      const o = j === 0 ? 0 : j === K - 1 ? 0 : t > 0.7 ? 1 - (t - 0.7) / 0.3 : 1;
      keys.push({
        x: Math.max(half + 1, Math.min(L.W - half - 1, x)),
        y: Math.max(half + 1, Math.min(L.H - half - 1, y)),
        s,
        r: spin * Math.sin(t * Math.PI * 1.5),
        o,
      });
    }
    out.push({ delay, ms: 950 + 450 * rnd(), size, keys });
    delay += 110 + 170 * rnd();
  }
  return out;
}

/** ハートのコマの、傾けて広げたときの外接矩形（試験で場面の中かを見る） */
export function heartKeyBounds(f: HeartFlight, k: HeartKey): Rect {
  const a = (Math.abs(k.r) * Math.PI) / 180;
  const half = ((f.size * k.s) / 2) * (Math.cos(a) + Math.sin(a));
  return { x: k.x - half, y: k.y - half, w: half * 2, h: half * 2 };
}

/** 足もとの目印（小石・草）の1周の幅（px）と、流れる速さ（場面の幅 / 秒） */
export const GROUND_TILE = 0.16;
export const GROUND_SPEED = 1.05;
