/**
 * だるまの貯金箱（`RunBank.tsx`。2027年1月〜の旅の貯金箱、#1936）の寸法と、部品の約束（`run.json`）の読み方。
 * 描くことはしない（試験から呼べるように、DOM に触らない）。
 *
 * ## 形（設定画 `tools/alert-theme/fx_art/jan2027/bank/settei-*.webp`・見当の絵 `kento.png`）
 *
 * オーナー 2026-12-23「だるまの貯金箱とピポで行きましょう」「手前の背景が回ってたら疾走感あるかも」。
 * 前の版（横長の帯の先頭を小さなピポが走る）は「10月のに比べてかわいさがなくなった」。10月のかわいさは、
 * **顔のある丸い貯金箱のまわりを、大きなピポが動き回る**ことにあったので、その形に戻した。
 * その次の版は「だるまの部分とピポがすごく可愛くない」（2026-12-25）。ピポは真横向きで片目しか見えず、だるまは
 * 灰色の体に白いままの目だった。**どちらも、こちらを向いた顔**の絵に描き直した（「だるまは1番で、ピポは3番で」）。
 *
 * - 下に**大きな円の地面**（上のふちだけ見える）。ふちに立つ松・のぼり・小旗・門松が、円の中心まわりに左へ流れ続ける
 * - 真ん中やや左に**だるま**（枠の高さの約6割。いつも赤）。溜まり具合は、おなかの丸い窓に小判の山が下から上がる。
 *   ふだんは右の目がウインクで、100% で開く
 * - ピポ（顔の幅は場面の 18.5%。ポーズの絵を切り替えて動かす。`runner.ts`）がだるまの前・後ろ・頭の上・両脇を駆け回る
 * - 字は地面の面の上（旅の名前・いまの額・目標額）。だるまもピポも、字の前を横切らない
 *
 * 数はどれも場面の幅・高さに対する割合（場面は豚の 1.6 倍。`castleBox`）。
 */
import { castleBox } from "./castle";

export { castleBox as runBox };

/* ---------------- 部品の約束 ---------------- */

type Size = [number, number];

export type RunProp = { file: string; size: Size; /** 立てる高さ（場面の高さに対する割合） */ h: number };

/** だるまの目の絵1つ。`at` は置く真ん中（左・右。だるまの絵の幅・高さに対する割合） */
export type DarumaEye = { file: string; size: Size; at: [Size, Size] };

/**
 * ピポのポーズ1枚（単位は絵の px）。`face` は顔の真ん中 x・y と幅、`foot` は地面に置く点。
 * 画面はこの2つでそろえるので、ポーズが替わっても顔の大きさと足の位置が跳ねない
 */
export type RunPose = { file: string; size: Size; face: [number, number, number]; foot: Size; /** ちゅ～るを持つ・くわえる所 */ hold?: Size };

/** 走りの4コマ（この順に回す）。伸びて宙に → 前足で着く → 足を集める → ける */
export const RUN_CYCLE = ["stretch", "land", "gather", "kick"] as const;
export const POSES = [...RUN_CYCLE, "wave", "cheer", "catch", "jump", "wash", "sleep", "balance", "peek", "tilt"] as const;
export type PoseName = (typeof POSES)[number];

export type RunDef = {
  daruma: {
    size: Size;
    /** 目の無い体。おなかの窓は穴（つやだけ薄く残してある） */
    body: string;
    /** 窓の奥に敷くガラスの地 */
    glass: string;
    /** 体の赤い塗りだけを灰色にした重ね絵（まだ溜まっていない所）と、塗りの上の端・下の端（絵の高さに対する割合） */
    grey: string;
    fill: Size;
    /** 窓の中で上下させる小判の山（上の端がでこぼこ） */
    coins: string;
    coinsSize: Size;
    /** 窓の真ん中（絵の幅・高さに対する割合）と半径（絵の幅に対する割合） */
    window: [number, number, number];
    /** ぱっちりの目と、閉じた目（ウインクの線。左は左右反転して使う） */
    eye: DarumaEye;
    closed: DarumaEye;
  };
  pipo: { poses: Record<PoseName, RunPose> };
  props: RunProp[];
  heart: { files: string[]; size: Size };
  colors: { ground: string; blade: string; line: string; rim: string };
};

const num = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const str = (v: unknown): v is string => typeof v === "string" && v.length > 0;
const pair = (v: unknown): v is Size => Array.isArray(v) && v.length === 2 && v.every((n) => num(n) && n > 0);
const triple = (v: unknown): v is [number, number, number] => Array.isArray(v) && v.length === 3 && v.every((n) => num(n) && n > 0);
const eyeOk = (e: DarumaEye | undefined) => !!e && str(e.file) && pair(e.size) && Array.isArray(e.at) && e.at.length === 2 && e.at.every(pair);
const poseOk = (p: RunPose | undefined) => !!p && str(p.file) && pair(p.size) && triple(p.face) && pair(p.foot) && (p.hold === undefined || pair(p.hold));

/** `run.json` を読む。1つでも欠けていれば null（部品の欠けた貯金箱を出さない。豚に落ちる） */
export function readRunDef(json: unknown): RunDef | null {
  const j = json as Partial<RunDef> | null;
  const d = j?.daruma;
  if (!d || !pair(d.size) || ![d.body, d.glass, d.grey, d.coins].every(str) || !pair(d.fill) || !pair(d.coinsSize) || !triple(d.window) || !eyeOk(d.eye) || !eyeOk(d.closed)) return null;
  if (!POSES.every((p) => poseOk(j!.pipo?.poses?.[p]))) return null;
  if (!Array.isArray(j!.props) || !j!.props.length || !j!.props.every((p) => p && str(p.file) && pair(p.size) && num(p.h) && p.h > 0)) return null;
  const h = j!.heart;
  if (!h || !Array.isArray(h.files) || !h.files.length || !h.files.every(str) || !pair(h.size)) return null;
  const c = j!.colors;
  if (!c || ![c.ground, c.blade, c.line, c.rim].every(str)) return null;
  return j as RunDef;
}

/** 読む絵ぜんぶ（`dir` からの名前） */
export function runFiles(def: RunDef): string[] {
  const d = def.daruma;
  return [...new Set([d.body, d.glass, d.grey, d.coins, d.eye.file, d.closed.file, ...POSES.map((p) => def.pipo.poses[p].file), ...def.props.map((p) => p.file), ...def.heart.files])];
}

/* ---------------- 寸法 ---------------- */

export type Rect = { x: number; y: number; w: number; h: number };

/** 字の大きさ（場面の幅に対する割合）。いまの額がいちばん大きく、旅の名前と目標額はその6割 */
export const RUN_FONT = { label: 0.046, amount: 0.079, target: 0.046 } as const;
/** 行の高さ（字の大きさに対する割合）。3行が地面の見えている高さに収まる詰め方 */
export const RUN_LINE = { label: 1.06, amount: 1.02, target: 1.1 } as const;

/**
 * - `top` … 地面のいちばん高い所（場面の高さ）。`r` … 円の半径（場面の幅）。両の端で場面の高さの2割弱下がる丸み
 * - `darumaX` … だるまの真ん中（場面の幅）。右にピポが立てる空きを残して、やや左
 * - `darumaH` … だるまの高さ（場面の高さ）・`face` … ピポの顔の幅（場面の幅。12月のピポは 0.135）
 * - `textTop` … 字の1行目の上の端（場面の高さ）。手前を走るピポの足がここまで届かない
 */
export const RUN_GEOM = { top: 0.652, r: 1.1, darumaX: 0.4, darumaH: 0.6, face: 0.185, textTop: 0.694 } as const;

export type RunLayout = {
  W: number;
  H: number;
  /** 地面の円（真ん中・半径・いちばん高い所） */
  ground: { cx: number; cy: number; r: number; top: number };
  /** だるま。`x` は真ん中、`y` は足もと（底） */
  daruma: { x: number; y: number; w: number; h: number; left: number; right: number; top: number };
  /** ピポの顔の幅と、座って手をふるときの背（鏡もちの上まで。px） */
  face: number;
  pipoH: number;
  text: Rect;
  font: { label: number; amount: number; target: number };
};

export function runLayout(box: { width: number; height: number }, def: RunDef): RunLayout {
  const { width: W, height: H } = box;
  const top = H * RUN_GEOM.top;
  const r = W * RUN_GEOM.r;
  const h = H * RUN_GEOM.darumaH;
  const w = (h * def.daruma.size[0]) / def.daruma.size[1];
  const x = W * RUN_GEOM.darumaX;
  const ground = { cx: W / 2, cy: top + r, r, top };
  // 底は少し地面に沈める（ふちの線の上に浮いて見えない）
  const y = groundAt(ground, x) + H * 0.014;
  const ty = H * RUN_GEOM.textTop;
  return {
    W,
    H,
    ground,
    daruma: { x, y, w, h, left: x - w / 2, right: x + w / 2, top: y - h },
    face: W * RUN_GEOM.face,
    pipoH: poseTop(def, "wave") * W * RUN_GEOM.face,
    text: { x: W * 0.14, y: ty, w: W * 0.72, h: H - ty },
    font: { label: W * RUN_FONT.label, amount: W * RUN_FONT.amount, target: W * RUN_FONT.target },
  };
}

/** 足もとから絵の上の端まで（顔の幅を 1 として） */
const poseTop = (def: RunDef, p: PoseName) => def.pipo.poses[p].foot[1] / def.pipo.poses[p].face[2];

/** ポーズの絵の四角（足もとを 0,0、右向き。px）。`k` は絵の px → 場面の px */
export function poseBox(L: RunLayout, def: RunDef, p: PoseName): Rect & { k: number } {
  const q = def.pipo.poses[p];
  const k = L.face / q.face[2];
  return { x: -q.foot[0] * k, y: -q.foot[1] * k, w: q.size[0] * k, h: q.size[1] * k, k };
}

/** 足もとから、ちゅ～るを持つ所まで（右向き。px）。持たないポーズは null */
export function poseHold(L: RunLayout, def: RunDef, p: PoseName): { x: number; y: number } | null {
  const q = def.pipo.poses[p];
  if (!q.hold) return null;
  const b = poseBox(L, def, p);
  return { x: b.x + q.hold[0] * b.k, y: b.y + q.hold[1] * b.k };
}

function groundAt(g: { cx: number; cy: number; r: number }, x: number): number {
  const d = Math.max(-g.r, Math.min(g.r, x - g.cx));
  return g.cy - Math.sqrt(g.r * g.r - d * d);
}

/** 地面のふちの高さ（場面の px）と、そこの傾き（度。右へ行くほど下り） */
export const groundY = (L: RunLayout, x: number) => groundAt(L.ground, x);
export const groundTilt = (L: RunLayout, x: number) => (Math.asin(Math.max(-1, Math.min(1, (x - L.ground.cx) / L.ground.r))) * 180) / Math.PI;

/** 字の3行（場面の px。`widths` は描いた字の幅。真ん中ぞろえ） */
export function textRows(L: RunLayout, widths: { label: number; amount: number; target: number }): Rect[] {
  let y = L.text.y;
  return (["label", "amount", "target"] as const).map((k) => {
    const h = L.font[k] * RUN_LINE[k];
    const r = { x: L.W / 2 - widths[k] / 2, y, w: widths[k], h };
    y += h;
    return r;
  });
}

/* ---------------- 溜まり具合 ---------------- */

/** 溜まり具合 0〜1 */
export const runLevel = (amount: number, target: number) => (target > 0 ? Math.max(0, Math.min(1, amount / target)) : 0);
/** 目標を超えたか（100% ちょうどは超えていない） */
export const runOver = (amount: number, target: number) => target > 0 && amount > target;
/** 右の目が入るか（100% に届いた） */
export const eyeOpen = (level: number) => level >= 1;

/** 少しでも溜まっていれば、だるまの底に赤が見える（底は丸く細いので、額のとおりだと数 % が見えない） */
const BODY_MIN = 0.07;
/** 境目の真ん中の下がり（絵の高さに対する割合） */
const BODY_SAG = 0.022;
/**
 * だるまの体の、灰色と赤の境目（絵の高さに対する割合。上が灰色、下が赤）。
 * オーナー 2026-12-25「だるま自体の色を灰色から赤にしてゲージがわかるようにして欲しい」。0円は全部灰色、100% は全部赤
 */
export function bodyLine(def: RunDef, level: number): number {
  if (level <= 0) return 1;
  if (level >= 1) return 0;
  const [top, bottom] = def.daruma.fill;
  return bottom - (BODY_MIN + (1 - BODY_MIN) * level) * (bottom - top);
}
/** 灰色の絵を切り抜く形（`clip-path`）。境目は体の丸みに沿って真ん中がわずかに下がる（まっすぐだと、丸い体に板を当てたように見える） */
export function greyClip(def: RunDef, level: number): string {
  const y = bodyLine(def, level);
  if (y >= 1) return "none";
  if (y <= 0) return "inset(0 0 100% 0)";
  const pts = Array.from({ length: 13 }, (_, i) => 1 - i / 12).map((x) => `${(x * 100).toFixed(2)}% ${((y + BODY_SAG * (1 - (2 * x - 1) ** 2)) * 100).toFixed(2)}%`);
  return `polygon(0% 0%, 100% 0%, ${pts.join(", ")})`;
}

/** 少しでも溜まっていれば、窓の底に小判が見える（円の底は狭いので、額のとおりだと数 % が見えない） */
const COIN_MIN = 0.1;
/** 小判の山の幅（窓の直径に対する割合。揺れて傾いても窓の端に隙間が出ず、小判が横に3〜4枚見える） */
export const COINS_WIDE = 1.45;

/** 窓に見えている小判の高さ（窓の直径に対する割合）。0円は 0、100% は 1 */
export const coinLevel = (level: number) => (level <= 0 ? 0 : COIN_MIN + (1 - COIN_MIN) * Math.min(1, level));

/** おなかの窓（だるまの左上からの px。ガラスの円の外接四角）と、小判の山の置き場（窓の左上から。`level` が 0 のとき） */
export function windowRect(L: RunLayout, def: RunDef): Rect {
  const [x, y, r] = def.daruma.window;
  const R = L.daruma.w * r;
  return { x: L.daruma.w * x - R, y: L.daruma.h * y - R, w: R * 2, h: R * 2 };
}
/** 小判の山の上の端（窓の上の端から。px）。0円は窓の下、100% は窓の上の外 */
export function coinTop(L: RunLayout, def: RunDef, level: number): number {
  const w = windowRect(L, def);
  // 山の上の端はでこぼこ（窓の高さの約 1/4）。空なら丸ごと下、満タンなら谷まで丸ごと上
  return w.h * (1.02 - 1.32 * coinLevel(level));
}

/** 目の置き場（だるまの左上からの px）。左・右 */
export function eyeRects(L: RunLayout, def: RunDef, kind: "eye" | "closed"): [Rect, Rect] {
  const d = def.daruma;
  const e = d[kind];
  const k = L.daruma.w / d.size[0];
  const [w, h] = [e.size[0] * k, e.size[1] * k];
  return e.at.map(([x, y]) => ({ x: L.daruma.w * x - w / 2, y: L.daruma.h * y - h / 2, w, h })) as [Rect, Rect];
}

/* ---------------- 回る地面 ---------------- */

/** ふちが流れる速さ（場面の幅 / 秒）。ピポの足の速さと合う速さ */
export const GROUND_SPEED = 0.56;
/** 飾りが現れて消えるまでの角度の半分（度）。引いて見せるとき（`RIDE.zoom`）も、端は枠の外 */
export const ORBIT_HALF = 45;

/** 飾り1つの回し方。`left`/`top`/`w`/`h` は回していないときの場所、`origin` は円の中心（飾りの左上から） */
export type Orbit = { left: number; top: number; w: number; h: number; origin: string; ms: number; delay: number };

/** 円の中心まわりに回す飾り `i` 番目（`n` 個を等しい間で）。`sink` はふちに沈める深さ（px） */
export function orbit(L: RunLayout, size: Size, h: number, sink: number, i: number, n: number): Orbit {
  const w = (size[0] * h) / size[1];
  const top = L.ground.top - h + sink;
  const ms = (((ORBIT_HALF * 2 * Math.PI) / 180) * L.ground.r * 1000) / (L.W * GROUND_SPEED);
  return { left: L.ground.cx - w / 2, top, w, h, origin: `${(w / 2).toFixed(2)}px ${(L.ground.cy - top).toFixed(2)}px`, ms, delay: -(ms * i) / n };
}

/** 同時に枠の中に見える飾りの数（引いていないとき） */
export function propsInView(L: RunLayout, n: number): number {
  const edge = (Math.asin(L.W / 2 / L.ground.r) * 180) / Math.PI;
  return (n * edge) / ORBIT_HALF;
}

/**
 * 空を横切る速さの線（場面の幅・高さに対する割合。`y` は場面の上から）。どれも短く、間をあけて1本ずつ流れる。
 * だるまの後ろなので顔に掛からない
 */
export const WIND = [
  { y: 0.16, len: 0.17, ms: 1500, delay: 0 },
  { y: 0.34, len: 0.11, ms: 1250, delay: 420 },
  { y: 0.47, len: 0.2, ms: 1650, delay: 900 },
  { y: 0.58, len: 0.13, ms: 1350, delay: 1150 },
] as const;

/* ---------------- だるまの頭に乗る ---------------- */

/**
 * ピポがだるまの頭に乗るあいだ、景色ごと少し引く（だるま6割＋ピポ5割は、そのままでは枠の高さに入らない）。
 * 引く軸は地面のいちばん高い所なので、字の場所（地面の面）は動かない。
 * - `inset` … 足を置く所（だるまの天辺から下へ。だるまの高さに対する割合）
 * - `sway` … 玉乗りの揺れ（度）
 */
export const RIDE = { zoom: 0.62, inset: 0.17, sway: 6, beat: 420 } as const;

/** 玉乗りの足の置き場（だるまが `deg` 度傾いたとき。場面の px） */
export function rideFoot(L: RunLayout, deg: number): { x: number; y: number } {
  const h = L.daruma.h * (1 - RIDE.inset);
  const a = (deg * Math.PI) / 180;
  return { x: L.daruma.x + h * Math.sin(a), y: L.daruma.y - h * Math.cos(a) };
}

/** 引いたときの、場面の px → 見えている px */
export function zoomed(L: RunLayout, p: { x: number; y: number }, k = RIDE.zoom): { x: number; y: number } {
  return { x: L.W / 2 + (p.x - L.W / 2) * k, y: L.ground.top + (p.y - L.ground.top) * k };
}

/* ---------------- ハート ---------------- */

/** ハートの大きさ（場面の幅に対する割合）と、ばらつき。だるまの顔より小さく（見当の絵の大小） */
export const HEART = { size: 0.075, min: 0.72, max: 1.3 } as const;
/**
 * ハートが出る間（ms）。**絶え間なく**出す（1個の寿命 ÷ 間 ≒ 4.5。いつ見ても3〜5個が跳ねている。
 * オーナー 2026-12-21「ハートがピョンピョンピョンピョンピョンって出てる」）。100% を超えたら少し詰める（6個まで）
 */
export const HEART_GAP: [number, number] = [270, 330];
export const HEART_GAP_OVER: [number, number] = [230, 290];
/** ハート1個の寿命（ms） */
export const HEART_LIFE: [number, number] = [1350, 1650];
/** 同時に飛んでいてよい数（使い回す。寿命の長い方 ÷ 間の短い方 ＋ 喜ぶときの束より多く。偶数: 色を交互に持たせる） */
export const HEART_POOL = 16;
/** いちばんふくらんだときの倍率と、傾きの上限（度）。張り出しの見積もりに使う */
const HEART_POP = 1.14;
const HEART_SPIN = 14;
/** ぴょんぴょんの1回目が着く時刻（寿命に対する割合） */
const HOP1 = 0.55;

/** ハートのコマ1つ（場面の px。真ん中・大きさの倍率・傾き・不透明度・時刻（寿命に対する割合）） */
export type HeartKey = { x: number; y: number; s: number; r: number; o: number; t: number };
export type HeartFlight = { delay: number; ms: number; size: number; keys: HeartKey[] };

/** 真ん中から、傾けていちばんふくらんだときの張り出し（px） */
const heartHalf = (size: number) => (size / 2) * HEART_POP * (Math.cos((HEART_SPIN * Math.PI) / 180) + Math.sin((HEART_SPIN * Math.PI) / 180));

/** だるまの口もとの下（ここより上に、だるまの前を通るハートを出さない。顔が隠れっぱなしにならないように） */
export const chinY = (L: RunLayout) => L.daruma.top + L.daruma.h * 0.6;

/**
 * ハートのぴょんぴょん（`n` 個。少しずつ間をあけて出る）。ピポの背中 `from` から、後ろ（`back`）へ**2回跳ねる**。
 * 後ろにだるまがいるときは、1回目は**だるまの腹の前を低く**跳ね、抜けたところから2回目がふわっと上がる
 * （顔を隠さず、いつも左右どちらかでハートが見える）。いないときは、背中から弧を描いて後ろへ。
 * どのコマも枠の中で、字（地面の面）に重ねない
 */
export function heartFlights(L: RunLayout, from: { x: number; y: number }, n: number, rnd: () => number, back: 1 | -1 = -1): HeartFlight[] {
  // 後ろに空きが無ければ（枠の端に背を向けているとき）、だるまの方へ跳ねる。端に縦に積み上がって見えないように
  const room = back < 0 ? from.x : L.W - from.x;
  const dir = room < L.W * 0.2 ? ((back * -1) as 1 | -1) : back;
  const out: HeartFlight[] = [];
  let delay = 0;
  const D = L.daruma;
  for (let i = 0; i < n; i++) {
    const size = L.W * HEART.size * (HEART.min + (HEART.max - HEART.min) * rnd());
    const half = heartHalf(size);
    const clampX = (x: number) => Math.max(half + 1, Math.min(L.W - half - 1, x));
    const low = L.ground.top + 1 - half;
    const x0 = clampX(from.x + L.W * 0.05 * (rnd() - 0.5));
    // だるまの前を抜けるか（後ろの側に、だるまの端が 1/4 幅より先にある）
    const gate = dir < 0 ? D.left - half * 0.4 : D.right + half * 0.4;
    // 頭に乗っているとき（背中が高い所にある）は、頬の横を通って落ちてから上がる
    const perched = from.y < D.top + D.h * 0.15;
    const across = !perched && (dir < 0 ? x0 - gate > D.w * 0.25 && x0 < L.W : gate - x0 > D.w * 0.25);
    const spin = (rnd() < 0.5 ? -1 : 1) * (8 + (HEART_SPIN - 8) * rnd());
    const far = L.W * (0.06 + 0.16 * rnd());
    const lift = L.H * (0.16 + 0.24 * rnd());
    const chin = chinY(L) + half;
    const y0 = Math.max(half + 1, Math.min(low, across ? Math.max(chin, from.y) : from.y));
    const x1 = across ? clampX(gate) : perched ? clampX(gate + dir * half * 0.8) : clampX(x0 + dir * L.W * (0.12 + 0.08 * rnd()));
    const x2 = clampX(x1 + dir * far);
    const rise = across ? Math.min(L.H * (0.05 + 0.13 * rnd()), Math.max(0, y0 - chin)) : Math.min(L.H * (0.08 + 0.1 * rnd()), Math.max(0, y0 - half - 1));
    const y1 = across ? Math.min(low, chin + (low - chin) * (0.35 + 0.65 * rnd())) : Math.min(low, y0 + L.H * (perched ? 0.34 : 0.04));
    const y2 = Math.max(half + 1, y1 - lift);
    // 頭の上からは、先に横へ出てから落ちる（だるまの目の前を通らない）
    const xAt = (t: number) => (t <= HOP1 ? x0 + (x1 - x0) * (perched ? 1 - Math.pow(1 - t / HOP1, 5) : t / HOP1) : x1 + (x2 - x1) * (1 - Math.pow(1 - (t - HOP1) / (1 - HOP1), 1.6)));
    const yAt = (t: number) => {
      if (t <= HOP1) {
        const u = t / HOP1;
        return y0 + (y1 - y0) * u - rise * 4 * u * (1 - u);
      }
      const v = (t - HOP1) / (1 - HOP1);
      return y1 + (y2 - y1) * (1 - Math.pow(1 - v, 1.8));
    };
    const sAt = (t: number) => {
      if (t < 0.1) return 0.35 + (HEART_POP - 0.35) * (t / 0.1);
      if (t < 0.2) return HEART_POP - (HEART_POP - 1) * ((t - 0.1) / 0.1);
      // 着くところで少し縮み（ぽよん）、離れて戻る
      const land = Math.abs(t - HOP1) < 0.07 ? 0.1 * (1 - Math.abs(t - HOP1) / 0.07) : 0;
      return 1 - land - 0.18 * Math.max(0, (t - 0.8) / 0.2);
    };
    const oAt = (t: number) => (t <= 0 || t >= 1 ? 0 : t < 0.05 ? t / 0.05 : t > 0.8 ? (1 - t) / 0.2 : 1);
    const times = [0, 0.05, 0.1, 0.16, 0.22, 0.29, 0.36, 0.43, 0.49, HOP1, 0.61, 0.68, 0.76, 0.84, 0.92, 1];
    const keys: HeartKey[] = times.map((t) => {
      const x = clampX(xAt(t));
      const overFace = across && x + half > D.left && x - half < D.right && t <= HOP1;
      return {
        x,
        y: Math.max(overFace ? chin : half + 1, Math.min(low, yAt(t))),
        s: sAt(t),
        r: spin * Math.sin(t * Math.PI * 2),
        o: oAt(t),
        t,
      };
    });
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

/** ちゅ～るの絵の幅（場面の幅に対する割合）と、手もとに着くときの大きさ・傾き */
export const RUN_TREAT = { w: 0.15, endScale: 0.45, endAngle: -60 } as const;
