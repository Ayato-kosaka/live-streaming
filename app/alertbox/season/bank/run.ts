/**
 * 走るピポの貯金箱（`RunBank.tsx`。2027年1月〜の旅の貯金箱、#1936）の寸法と、部品の約束（`run.json`）の読み方。
 * 描くことはしない（試験から呼べるように、DOM に触らない）。
 *
 * ## 形（オーナー 2026-12-21「疾走感が欲しい。TikTok のウィジェットの、犬が走ってハートがピョンピョン出るような。
 *    しっかり投げ銭の目標が書いてあって、今いくら溜まってるのかが分かればいい」）
 *
 * - 横長の**道**（進み具合の帯）が貯金箱の本体。帯の塗りが いまの額 / 目標額。帯の右の端に**ゴールの札**
 *   （上に貯金箱の口の付いた台。旅の名前と目標額を載せる）が柱で立つ。帯の右の端（柱の所）が 100%
 * - ピポは**塗りの先頭**で走る（4コマの足・浮いたコマで体が上がる弾み・前傾）。後ろに白から金の速さの線、
 *   足もとに土けむり。ハートは**絶え間なく**背中から出て、弧を描いて後ろへ2回ぴょんぴょん跳ねる（`heartFlights`。
 *   いつ見ても3〜5個）。ピポの後ろを**沿道**（松・のぼり・応援の小旗・門松、遠くに富士）が左へ流れ、足もとの目印
 *   （小石・草）も流れて、その場で走っていても進んで見える（運営 2026-12-22「止め絵でもハートが3個以上・流れが分かる」）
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

/** 横に並べて流す絵1枚（絵の px） */
export type RunTile = { file: string; size: [number, number] };

/** `run.json` の中身 */
export type RunDef = {
  pipo: {
    /** 顔の幅（場面の幅に対する割合）。城と同じ 13.5%（配信の実寸で顔と表情が分かる大きさ） */
    face: number;
    /** ちゅ～るが着く所（`catch` の絵の幅・高さに対する割合） */
    treatIn: [number, number];
    poses: Record<RunPose, RunSprite>;
  };
  /** ハートの絵（赤・桃など。同じ大きさ。順に使い分ける） */
  heart: { files: string[]; size: [number, number] };
  /** 沿道の絵（横に継ぎ目なく並ぶ1枚。`near` は松・のぼり・小旗・門松、`far` は遠くの富士）。`ROADSIDE` の帯に流す */
  roadside: { near: RunTile; far: RunTile };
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
  const road = obj(o?.roadside);
  if (!o || !pipo || !heart || !goal || !colors || !road) return null;
  if (!num(pipo.face) || pipo.face <= 0 || !nums(pipo.treatIn, 2)) return null;
  const ps = obj(pipo.poses);
  if (!ps) return null;
  const poses = {} as Record<RunPose, RunSprite>;
  for (const name of RUN_POSES) {
    const sp = readSprite(ps[name]);
    if (!sp) return null;
    poses[name] = sp;
  }
  const hearts = Array.isArray(heart.files) ? heart.files : [];
  if (hearts.length === 0 || !hearts.every(str) || !nums(heart.size, 2)) return null;
  const tile = (v: unknown): RunTile | null => {
    const t = obj(v);
    if (!t || !str(t.file) || !nums(t.size, 2)) return null;
    const [w, h] = t.size as number[];
    return w > 0 && h > 0 ? { file: t.file, size: [w, h] } : null;
  };
  const near = tile(road.near);
  const far = tile(road.far);
  if (!near || !far) return null;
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
    heart: { files: hearts as string[], size: heart.size as [number, number] },
    roadside: { near, far },
    goal: { file: goal.file, size: goal.size as [number, number], text: goal.text as Box4 },
    colors: { track, trackEdge, fill, over, post, pebble, grass },
  };
}

/** 道が使う絵のファイル名ぜんぶ（ちゅ～るは共通の絵なので `treat.ts`） */
export function runFiles(def: RunDef): string[] {
  const out = [...def.heart.files, def.goal.file, def.roadside.near.file, def.roadside.far.file];
  for (const name of RUN_POSES) out.push(def.pipo.poses[name].file);
  return [...new Set(out)];
}

export type Rect = { x: number; y: number; w: number; h: number };

/**
 * 字の大きさ（場面の幅に対する割合）。**いまの額がいちばん大きく**（豚の字 20px くらい）、旅の名前と目標額は
 * その 0.65 倍（オーナー 2026-12-21「何の目標なのかの字が見にくい」。11月・12月の半分・透かしから上げた）
 */
export const RUN_FONT = { amount: 0.072, target: 0.047, label: 0.047 } as const;
/** 札の字の行の高さ（字の大きさの倍） */
export const SIGN_LINE = 1.12;
/** 札の字2行の高さ（px）。札の字の場所（`L.text.h`）より高いと、目標額が下の金の枠に乗る */
export const signTextHeight = (L: RunLayout) => (L.font.label + L.font.target) * SIGN_LINE;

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
/**
 * 体の上下（場面の高さに対する割合。1歩ごとに弾む）。12月の試作の 2.2% では配信の実寸で震えにしか見えなかったので、
 * 跳ねて見える高さに（運営 2026-12-22「足のコマも今の4コマを活かして、跳ねるように」）
 */
export const BOB = 0.036;
/**
 * 1歩（体の上下1回）の長さ（ms）。走りの1周（4コマ）は2歩ぶんなので、1コマは `STEP_MS / 2`。
 * 城の歩き（1歩 170ms）より速く、弾みが目で追える長さ
 */
export const STEP_MS = 140;
/**
 * 弾みの山を、足が地面を離れたコマ（run1・run3。1歩の後ろ半分）の真ん中に合わせるずらし（1歩に対する割合）。
 * 弾みのキーフレームは 0.5 が山なので、0.75 ずらすと 1歩の 0.75（浮いたコマの真ん中）が山、0.25（着いたコマ）が谷になる
 */
export const BOB_PHASE = 0.75;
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
 * 線の太さ（場面の高さに対する割合。1本ずつ少し変える）。12月の試作の 1.2% の灰色は配信の実寸で暗い道に消えたので、
 * 白から金の太い線に（先細りは `RunBank` の形。運営 2026-12-22）
 */
export const LINE_H = [0.05, 0.042, 0.036] as const;

/**
 * 速さの線（場面の px）。ピポの背中の後ろ、体の高さに。左へ流れきっても場面の左の端から出ない長さにする。
 * ダッシュで足す線（後ろの `DASH_LINES` 本）は、ふだんの線のあいだの高さ
 */
export function trailLines(def: RunDef, L: RunLayout, x: number): TrailLine[] {
  const run = spriteSize(def, L.W, "run0");
  const sp = def.pipo.poses.run0;
  const back = x - run.w * sp.foot[0] * 0.55;
  const top = L.ground - run.h * sp.foot[1];
  const hs = [0.32, 0.54, 0.74, 0.43, 0.64];
  const lens = [0.24, 0.19, 0.15, 0.21, 0.17];
  const ms = [420, 370, 460, 340, 400];
  const out: TrailLine[] = [];
  for (let i = 0; i < LINES + DASH_LINES; i++) {
    const want = L.W * lens[i];
    // 流れきったときの左の端 = back - len - travel（travel = len の 0.6 倍）。それが 1px 内側に来る長さまで
    const len = Math.max(0, Math.min(want, (back - 1) / 1.6));
    out.push({ x: back, y: top + run.h * hs[i], len, h: Math.max(2.5, L.H * LINE_H[i % LINE_H.length]), travel: len * 0.6, ms: ms[i], delay: -i * 137 });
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

/**
 * ハートの大きさ（場面の幅に対する割合）と、ばらつき。12月の試作の 5.8% は配信の実寸で小さかったので約1.9倍
 * （運営 2026-12-22「大きさを今の 1.8〜2倍、大小と、赤・桃の2色くらいで可愛く」）
 */
export const HEART = { size: 0.11, min: 0.72, max: 1.22 } as const;
/**
 * ハートが出る間（ms）。**絶え間なく**出す（1個の寿命 ÷ 間 ≒ 4.5。いつ見ても3〜5個が跳ねている。
 * オーナー 2026-12-21「ハートがピョンピョンピョンピョンピョンって出てる」）。100% を超えたら少し詰める（6個まで）
 */
export const HEART_GAP: [number, number] = [270, 330];
export const HEART_GAP_OVER: [number, number] = [230, 290];
/** ハート1個の寿命（ms） */
export const HEART_LIFE: [number, number] = [1350, 1650];
/** 同時に飛んでいてよい数（使い回す。寿命の長い方 ÷ 間の短い方 ＋ 芸の着地の3個より多く。偶数: 色を交互に持たせる） */
export const HEART_POOL = 14;
/** いちばんふくらんだときの倍率と、傾きの上限（度）。張り出しの見積もりに使う */
const HEART_POP = 1.14;
const HEART_SPIN = 14;
/** ぴょんぴょんの1回目が着く時刻（寿命に対する割合）。2回目は低く短い */
const HOP1 = 0.58;

/** ハートのコマ1つ（場面の px。真ん中・大きさの倍率・傾き・不透明度・時刻（寿命に対する割合）） */
export type HeartKey = { x: number; y: number; s: number; r: number; o: number; t: number };
export type HeartFlight = { delay: number; ms: number; size: number; keys: HeartKey[] };

/** 真ん中から、傾けていちばんふくらんだときの張り出し（px） */
const heartHalf = (size: number) => (size / 2) * HEART_POP * (Math.cos((HEART_SPIN * Math.PI) / 180) + Math.sin((HEART_SPIN * Math.PI) / 180));

/**
 * ハートのぴょんぴょん（`n` 個。少しずつ間をあけて出る）。ピポの背中の上 `from` から、弧を描いて後ろ（左）へ
 * **2回跳ねる**（1回目は高く、2回目は低く）。大きさ・弧の高さ・飛ぶ幅・寿命・間・出る所はくじでばらす。
 * **どのコマも場面の中**（傾けても広げても）で、**字に重ねない**: 帯（いまの額）より上、札の台（旅の名前・目標額）の下。
 * 左に空きが無い所（0% の近く）では、前（右）へ跳ねる
 */
export function heartFlights(L: RunLayout, from: { x: number; y: number }, n: number, rnd: () => number): HeartFlight[] {
  const out: HeartFlight[] = [];
  let delay = 0;
  for (let i = 0; i < n; i++) {
    const size = L.W * HEART.size * (HEART.min + (HEART.max - HEART.min) * rnd());
    const half = heartHalf(size);
    // 下は帯の上のふちまで（いまの額に掛けない）
    const low = L.bar.y - 1 - half;
    // 出る所を少しばらす（同じ所から同じ弧で出ると、重なって1つの塊に見える）
    const x0 = Math.max(half + 1, Math.min(L.W - half - 1, from.x + L.W * 0.06 * (rnd() - 0.5)));
    const y0 = Math.max(half + 1, Math.min(low, from.y + L.H * 0.06 * (rnd() - 0.5)));
    // 後ろ（左）へ跳ねる。左に空きが無い所（0% の近く）では前（右）へ（同じ所に縦に積み上がって見えない）
    const want = L.W * (0.22 + 0.26 * rnd());
    const roomL = Math.max(0, x0 - half - 1);
    const roomR = Math.max(0, L.W - half - 1 - x0);
    const dir = roomL >= want * 0.5 || roomL >= roomR ? -1 : 1;
    const dx = dir * Math.min(want, dir < 0 ? roomL : roomR);
    // 上は四角の上の端まで。通り道が札の台の下に掛かるなら、台の下の端まで（旅の名前・目標額に重ねない）
    const xa = Math.min(x0, x0 + dx) - half;
    const xb = Math.max(x0, x0 + dx) + half;
    const underBoard = xb >= L.board.x - 1 && xa <= L.board.x + L.board.w + 1;
    const high = underBoard ? L.board.y + L.board.h + 1 + half : half + 1;
    const rise = Math.min(L.H * (0.15 + 0.23 * rnd()), Math.max(0, y0 - high));
    const spin = (rnd() < 0.5 ? -1 : 1) * (8 + (HEART_SPIN - 8) * rnd());
    // 1回目: y0 から y1 へ、高さ rise の弧。2回目: y1 から y2 へ、低い弧
    const y1 = y0 - rise * 0.35;
    const y2 = y1 - rise * 0.12;
    const yAt = (t: number) => {
      if (t <= HOP1) {
        const u = t / HOP1;
        return y0 + (y1 - y0) * u - rise * 0.82 * 4 * u * (1 - u);
      }
      const v = (t - HOP1) / (1 - HOP1);
      return y1 + (y2 - y1) * v - rise * 0.4 * 4 * v * (1 - v);
    };
    const sAt = (t: number) => {
      if (t < 0.1) return 0.35 + (HEART_POP - 0.35) * (t / 0.1);
      if (t < 0.2) return HEART_POP - (HEART_POP - 1) * ((t - 0.1) / 0.1);
      // 着くところで少し縮み（ぽよん）、離れて戻る
      const land = Math.abs(t - HOP1) < 0.07 ? 0.06 * (1 - Math.abs(t - HOP1) / 0.07) : 0;
      return 1 - land - 0.18 * Math.max(0, (t - 0.8) / 0.2);
    };
    const oAt = (t: number) => (t <= 0 || t >= 1 ? 0 : t < 0.05 ? t / 0.05 : t > 0.8 ? (1 - t) / 0.2 : 1);
    const times = [0, 0.05, 0.1, 0.16, 0.22, 0.29, 0.36, 0.43, 0.5, HOP1, 0.65, 0.72, 0.79, 0.86, 0.93, 1];
    const keys: HeartKey[] = times.map((t) => ({
      x: Math.max(half + 1, Math.min(L.W - half - 1, x0 + dx * (1 - Math.pow(1 - t, 1.25)))),
      y: Math.max(high, Math.min(low, yAt(t))),
      s: sAt(t),
      r: spin * Math.sin(t * Math.PI * 2),
      o: oAt(t),
      t,
    }));
    out.push({ delay, ms: HEART_LIFE[0] + (HEART_LIFE[1] - HEART_LIFE[0]) * rnd(), size, keys });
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

/* ---------------- 沿道 ---------------- */

/**
 * 沿道の帯。地面（帯の上のふち）に足を着けて、ピポの後ろを左へ流れる（場面の高さに対する割合・流れる速さは場面の幅 / 秒・
 * 不透明度）。**小さく淡く**（ピポと字より目立たせない）。近い列は速く、遠い富士はゆっくり（奥行きで速さが分かる）。
 * 運営 2026-12-22「地面がほぼ流れて見えない → ピポの後ろを低い沿道（松・のぼり・応援の小旗・遠くの富士）が左へ流れる帯」
 */
export const ROADSIDE = {
  near: { h: 0.3, speed: 0.5, opacity: 0.6 },
  far: { h: 0.38, speed: 0.1, opacity: 0.36 },
} as const;

/** 沿道の帯1本（場面の px）。`tile` は絵1枚を描く幅（この幅だけ左へずらして繰り返す）、`ms` は1枚ぶん流れる時間 */
export type RoadBand = Rect & { tile: number; ms: number; opacity: number };

export function roadsideBand(def: RunDef, L: RunLayout, which: "near" | "far"): RoadBand {
  const k = ROADSIDE[which];
  const h = L.H * k.h;
  const [tw, th] = def.roadside[which].size;
  const tile = (tw * h) / th;
  return { x: 0, y: L.bar.y - h, w: L.W, h, tile, ms: (tile / (L.W * k.speed)) * 1000, opacity: k.opacity };
}
