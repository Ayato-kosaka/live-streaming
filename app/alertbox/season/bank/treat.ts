/**
 * アラート明けに飛ぶ「ちゅ～る」（#1478。前は金貨。親 #1469 の世界観: ピポ＝みんなの応援を預かる）。
 *
 * 投げ銭のアラートが明けて貯金箱が出直したとき、アラートの面の真ん中（額の字が出ていた所）から
 * ちゅ～るが弧を描いてピポへ飛び、ピポが受け取って喜ぶ。**飛ばし方はここ1か所**にして、
 * 豚のとき（`components/PiggyGauge/PipoTreat.tsx`）と 11月の城（`CastleBank.tsx`）が同じものを使う。
 *
 * - 出どころ（スパチャ・Doneru・島の投げ銭）で分けない。貯金箱の額が増えて出直したら飛ぶ（どちらも同じ判定）
 * - 絵は `public/alert/tip/treat.png`（120×94。季節のテーマの外の共通の絵。40px に縮めても読める）
 * - 動かすのは transform と opacity だけ（Web Animations。`SKILL.md` 4「重さの決まり」）。本数は 3 本まで
 *
 * DOM には触らない（試験から呼べるように）。コマを組むだけで、流すのは呼ぶ側の `Motion`。
 */
import { arcPoints } from "./castle";

/** ちゅ～るの絵（公開側のパス）。豚・季節の貯金箱で同じものを使う */
export const TREAT_URL = "/alert/tip/treat.png";

/**
 * 飛ばす本数。ちゅ～るは金貨（6 枚）より大きく、細長い絵が回るので、多いとごちゃつく。
 * 「受け取った」が1本ずつ読める数にする
 */
export const TREATS = 3;
/** 1本が飛ぶ時間（ms） */
export const TREAT_FLIGHT = 720;
/** 次の1本が出るまでの間（ms） */
export const TREAT_GAP = 140;

/** 全部が着くまでの時間（ms。最初の1本が出てから） */
export const treatsLandBy = (n = TREATS) => (n - 1) * TREAT_GAP + TREAT_FLIGHT;

type XY = { x: number; y: number };

/**
 * アラートの面の真ん中（額の字が出ていた所）を、`host` の左上からの px で。
 * 取れないとき（DOM が無い）は `fallback`
 */
export function alertCenterIn(host: Element | null | undefined, fallback: XY): XY {
  const de = typeof document !== "undefined" ? document.documentElement : null;
  const hr = host?.getBoundingClientRect?.();
  return hr && de ? { x: de.clientWidth / 2 - hr.left, y: de.clientHeight / 2 - hr.top } : fallback;
}

export type TreatFlight = {
  /** 出るまでの待ち（ms。最初の1本から） */
  delay: number;
  frames: Keyframe[];
};

/**
 * `n` 本ぶんの飛び方。出る所は `from` のまわりに散らし（幅 `spread.x`・高さ `spread.y` の中）、`to` に着く。
 *
 * - 弧の高さは `lift`（px）。1本ごとに少しずつ違う
 * - 細長い絵なので、くるっと1回転しながら飛び、着く手前で `endAngle`（度）にそろう（受け取る絵の傾きに合わせる）
 * - 大きさは 1 → `endScale`（受け取る絵の中のちゅ～るの大きさに合わせる）。最後のコマで消える
 *
 * 散らし方は `rnd`（`seededRandom`）で決める。同じ額なら同じ飛び方（録画を撮り直せるように）。
 */
export function treatFlights(
  from: XY,
  to: XY,
  opts: { lift: number; spread: XY; endScale: number; endAngle: number; rnd: () => number; n?: number }
): TreatFlight[] {
  const { lift, spread, endScale, endAngle, rnd, n = TREATS } = opts;
  const out: TreatFlight[] = [];
  for (let i = 0; i < n; i++) {
    const a = { x: from.x + (rnd() - 0.5) * spread.x, y: from.y + (rnd() - 0.5) * spread.y };
    const pts = arcPoints(a, to, lift * (0.85 + 0.3 * rnd()), 11);
    // 回る向きは1本ごとに変える。最後は endAngle にそろう（回り終わりが手前で止まって見えるよう、着く2コマ前で回りきる）
    const turn = (i % 2 ? -1 : 1) * 360;
    const start = endAngle - turn + (rnd() - 0.5) * 40;
    const frames = pts.map((p, j): Keyframe => {
      const t = j / (pts.length - 1);
      const q = Math.min(1, t / 0.82);
      const ang = start + (endAngle - start) * (1 - Math.pow(1 - q, 2));
      const sz = 1 + (endScale - 1) * t;
      return {
        transform: `translate(${p.x}px, ${p.y}px) rotate(${ang}deg) scale(${sz})`,
        opacity: j === pts.length - 1 ? 0 : 1,
      };
    });
    out.push({ delay: i * TREAT_GAP, frames });
  }
  return out;
}

/** 飛び方の緩急（出だしはふわっと、着く手前で吸い込まれる） */
export const TREAT_EASING = "cubic-bezier(0.35, 0, 0.8, 0.7)";

/** 受け取った瞬間の「きらっ」（受け取る所に置く丸い光。地は透明のまま、真ん中だけ明るい） */
export const SPARK_BG = "radial-gradient(circle, #FFFFFF 0 18%, rgba(255,232,140,0.95) 32%, rgba(255,200,60,0) 68%)";
export const SPARK_FRAMES: Keyframe[] = [
  { opacity: 0, transform: "scale(0.2) rotate(0deg)" },
  { opacity: 1, transform: "scale(1.15) rotate(45deg)", offset: 0.4 },
  { opacity: 0, transform: "scale(0.5) rotate(90deg)" },
];
export const SPARK_MS = 320;

/**
 * 出直しをまたいで覚えておく、前に見せていた額（豚のとき。城は `CastleBank` の `shown` が同じことをする）。
 * 貯金箱はアラートのあいだ消えて、明けると出直す（`index.tsx`）。出直したとき、この額より増えていたらちゅ～るを飛ばす
 */
export type ShownAmount = { amount: number; seen: boolean };

/**
 * 出直した瞬間に、ちゅ～るを飛ばすか。
 *
 * - 初めて開いたとき（まだ何も見せていない）は飛ばさない
 * - **出す前のアラートがあるあいだは飛ばさない**: 続けて来た投げ銭のアラートのすきまに貯金箱が一瞬出直しても、
 *   次のアラートですぐ消える。最後のアラートが明けたときに飛ばす
 * - 額が増えていなければ飛ばさない（「もう一度出して」のアラートは額を足さない）
 */
export function treatsDue(s: ShownAmount, amount: number, pending: boolean): boolean {
  return s.seen && !pending && amount > s.amount;
}

/**
 * いま見せている額を控える。**出す前のアラートがあるあいだは控えない**: 投げ銭は額を足してからアラートを出すので、
 * そのすきまに控えると、アラート明けに「前の額」が残っておらず、ちゅ～るが飛ばない（城の `alertPending` と同じ理由）
 */
export function noteShown(s: ShownAmount, amount: number, pending: boolean): void {
  if (pending) return;
  s.seen = true;
  s.amount = amount;
}

/** 受け取った瞬間に、受け取る体がぽよんと縮む（足もとを軸に） */
export const CATCH_SQUASH: Keyframe[] = [
  { transform: "scale(1, 1)" },
  { transform: "scale(1.05, 0.94)", offset: 0.4 },
  { transform: "scale(1, 1)" },
];
