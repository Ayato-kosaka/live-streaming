/**
 * 島の応援の配信エフェクト（`effects.ts`）を、アラートの面の2枚の板（back・front の `<canvas>`）に流す。
 *
 * - **キャラ絵の箱が置かれてから**始める（季節の動画の段は、動画が revealAt に来てから箱を組む。その前の前兆と主役の
 *   登場は季節のもの。`faceHole.ts` と同じく、箱が DOM に入ったその場で気づく）
 * - 毎コマ、描いたあとに穴を消す: front は**顔**（`faceHole.ts` と同じ楕円）と**字**（字の箱を外から囲む楕円）、
 *   back は字だけ（大きな光が字の後ろで明るくなりすぎないよう、少し残して消す）。季節の段が出ている日は、
 *   キャラ絵の箱の外（季節の主役の帯）も両方から消す
 * - 穴の形は 1/4 秒おきに測り直し、変わったときだけ作り直す（毎コマはでき上がった穴を1枚重ねるだけ）
 * - エフェクトの長さ（`Fx.life`）が来たら板を消して止まる。待機中は何も回さない
 */
import { MAKERS, type Fx, type Geo, type Layer } from "./effects";
import { FACE_RECHECK_MS, faceOf, holeOf, layoutRect, type Rect } from "../season/show/faceHole";
import { seededRandom } from "../season/plan";
import type { TipEffectId } from "@/site/content/tip";

/** 板の細かさ（CSS px の何倍で描くか）。配信では面の CSS px 1つが約 1.39px（PRISM 140%）。front は粒が細かいので少し上 */
export const RES_FRONT = 1.5;
export const RES_BACK = 1.25;
/** 終わりぎわに全体を薄める秒 */
const FADE_SEC = 1.2;

export type RunOpts = {
  back: HTMLCanvasElement;
  front: HTMLCanvasElement;
  effect: TipEffectId;
  seed: string;
  /** アラートが出ている秒 */
  durationSec: number;
  /** いまの箱の大きさ（CSS px）。箱を手で広げると変わる */
  size: () => { W: number; H: number };
  /** 季節の段が出ているときの、キャラ絵の箱の上と下（CSS px）。その外は季節の主役の帯なので描かない。季節が無ければ null */
  band: () => [number, number] | null;
};

/** 板から見た、キャラ絵の中身（無ければ箱）と字の箱。キャラ絵がまだ置かれていなければ null */
export function measure(host: HTMLElement): { C: Rect; T: Rect | null } | null {
  const root = host.parentElement;
  const box = root?.querySelector<HTMLElement>('[data-char="box"]') ?? null;
  const content = box?.querySelector<HTMLElement>('[data-char="content"]') ?? box;
  if (!content) return null;
  const o = layoutRect(host);
  const c = layoutRect(content);
  if (c.w <= 0 || c.h <= 0) return null;
  const plate = root?.querySelector<HTMLElement>('[data-plate="box"]') ?? null;
  const t = plate ? layoutRect(plate) : null;
  return {
    C: { x: c.x - o.x, y: c.y - o.y, w: c.w, h: c.h },
    T: t && t.w > 0 && t.h > 0 ? { x: t.x - o.x, y: t.y - o.y, w: t.w, h: t.h } : null,
  };
}

/**
 * 前の板で粒がはっきり見える帯の上の端（顔の穴と字の穴の、消し終わりより少し下）。帯の下 25% は必ず残す。
 * 顔の穴は「中身の外接矩形の上 45%」を外から囲む楕円なので、箱いっぱいのキャラ絵では箱の上半分がほぼ穴になる。
 * 前の板の粒は、ここより下に置かないと見えない（2026-11-29 の一覧で、豚の上の段6・7 がほぼ見えなかった）
 */
export function frontTop(C: Rect, T: Rect | null, y0: number, y1: number): number {
  const h = holeOf(faceOf(C));
  let y = h.cy + h.ry * 1.1;
  if (T) y = Math.max(y, T.y + T.h / 2 + ((T.h / 2) * Math.SQRT2 + 6) * 1.1);
  return Math.min(Math.max(y, y0), y1 - (y1 - y0) * 0.25);
}

/** 楕円の穴（内側は全部消し、半径の 125% で元に戻す。`faceHole.ts` の holeCss と同じ形） */
function ellipseHole(c: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, a: number) {
  c.save();
  c.translate(cx, cy);
  c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1.25);
  g.addColorStop(0, `rgba(0,0,0,${a})`);
  g.addColorStop(0.8, `rgba(0,0,0,${a})`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, 1.25, 0, Math.PI * 2);
  c.fill();
  c.restore();
}

/** 1枚の板の「消す所」。いまの箱の CSS px で、板の画素に合わせて描く */
function buildMask(cv: HTMLCanvasElement, res: number, W: number, C: Rect, T: Rect | null, band: [number, number] | null, front: boolean): HTMLCanvasElement {
  const m = document.createElement("canvas");
  m.width = cv.width;
  m.height = cv.height;
  const c = m.getContext("2d");
  if (!c) return m;
  c.scale(res, res);
  if (front) {
    const h = holeOf(faceOf(C));
    ellipseHole(c, h.cx, h.cy, h.rx, h.ry, 1);
  }
  if (T) ellipseHole(c, T.x + T.w / 2, T.y + T.h / 2, (T.w / 2) * Math.SQRT2 + 6, (T.h / 2) * Math.SQRT2 + 6, front ? 1 : 0.8);
  if (band) {
    const H = cv.height / res;
    const feather = 18;
    const [y0, y1] = band;
    c.fillStyle = "#000";
    if (y0 > 0) c.fillRect(0, 0, W, y0);
    if (y1 < H) c.fillRect(0, y1, W, H - y1);
    const top = c.createLinearGradient(0, y0, 0, y0 + feather);
    top.addColorStop(0, "#000");
    top.addColorStop(1, "rgba(0,0,0,0)");
    c.fillStyle = top;
    if (y0 > 0) c.fillRect(0, y0, W, feather);
    const bot = c.createLinearGradient(0, y1 - feather, 0, y1);
    bot.addColorStop(0, "rgba(0,0,0,0)");
    bot.addColorStop(1, "#000");
    c.fillStyle = bot;
    if (y1 < H) c.fillRect(0, y1 - feather, W, feather);
  }
  return m;
}

/** 流し始める。止める関数を返す（アラートが消えたら index.tsx の側で外れる） */
export function runTipFx(o: RunOpts): () => void {
  const bc = o.back.getContext("2d");
  const fc = o.front.getContext("2d");
  if (!bc || !fc) return () => {};
  let raf = 0;
  let stopped = false;
  let mo: MutationObserver | null = null;
  let fx: Fx | null = null;
  let t0 = 0;
  let prev = 0;
  let W0 = 0;
  let geo: Geo | null = null;
  let masks: { back: HTMLCanvasElement; front: HTMLCanvasElement } | null = null;
  let maskKey = "";
  let checked = -Infinity;
  const back: Layer = { c: bc, b: 1, fade: 1 };
  const front: Layer = { c: fc, b: 1, fade: 1 };

  /** 板の画素を箱に合わせる。変えたら true（穴も作り直す） */
  const fit = (W: number, H: number) => {
    let changed = false;
    for (const [cv, res] of [
      [o.back, RES_BACK],
      [o.front, RES_FRONT],
    ] as const) {
      const w = Math.round(W * res);
      const h = Math.round(H * res);
      if (cv.width !== w || cv.height !== h) {
        cv.width = w;
        cv.height = h;
        changed = true;
      }
    }
    return changed;
  };

  /** 形（キャラ絵・字・帯）を測り直す。変わっていれば穴を作り直す。出始めの箱の座標（geo）も更新する */
  const remeasure = (W: number, H: number) => {
    const m = measure(o.front);
    if (!m) return;
    const band = o.band();
    const key = [m.C.x, m.C.y, m.C.w, m.C.h, m.T?.x, m.T?.y, m.T?.w, m.T?.h, band?.[0], band?.[1], W, H].map((v) => (v == null ? "-" : Math.round(v))).join(",");
    const z = W0 / W;
    const sc = (r: Rect): Rect => ({ x: r.x * z, y: r.y * z, w: r.w * z, h: r.h * z });
    const C = sc(m.C);
    const T = m.T ? sc(m.T) : null;
    const y0 = band ? band[0] * z : 0;
    const y1 = band ? band[1] * z : H * z;
    geo = { W: W0, H: H * z, C, F: faceOf(C), T, y0, y1, fy: frontTop(C, T, y0, y1) };
    if (key === maskKey) return;
    maskKey = key;
    masks = { back: buildMask(o.back, RES_BACK, W, m.C, m.T, band, false), front: buildMask(o.front, RES_FRONT, W, m.C, m.T, band, true) };
  };

  const clear = () => {
    for (const c of [bc, fc]) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalAlpha = 1;
      c.globalCompositeOperation = "source-over";
      c.clearRect(0, 0, c.canvas.width, c.canvas.height);
    }
  };

  const frame = (now: number) => {
    if (stopped || !fx || !geo) return;
    const t = (now - t0) / 1000;
    const dt = Math.min(0.05, Math.max(0, (now - prev) / 1000));
    prev = now;
    const { W, H } = o.size();
    if (fit(W, H)) checked = -Infinity;
    if (now - checked >= FACE_RECHECK_MS) {
      checked = now;
      remeasure(W, H);
    }
    clear();
    if (t > fx.life) {
      stop();
      return;
    }
    const fade = 1 - Math.min(1, Math.max(0, (t - (fx.life - FADE_SEC)) / FADE_SEC));
    back.b = (RES_BACK * W) / W0;
    front.b = (RES_FRONT * W) / W0;
    back.fade = front.fade = fade;
    fx.step({ t, dt, g: geo, back, front });
    if (masks) {
      for (const [c, m] of [
        [bc, masks.back],
        [fc, masks.front],
      ] as const) {
        c.setTransform(1, 0, 0, 1, 0, 0);
        c.globalAlpha = 1;
        c.globalCompositeOperation = "destination-out";
        c.drawImage(m, 0, 0);
        c.globalCompositeOperation = "source-over";
      }
    }
    raf = requestAnimationFrame(frame);
  };

  /* キャラ絵の中身（`CharFit` の data-char="content"）が測れてから始める。動画の人は中身の印が無いので、
     箱が出て 0.4 秒で箱を中身とみなして始める（faceHole.ts と同じ倒し方） */
  let boxAt = 0;
  const start = () => {
    if (fx || stopped) return;
    const box = o.front.parentElement?.querySelector('[data-char="box"]');
    if (!box) return;
    if (!box.querySelector('[data-char="content"]')) {
      if (!boxAt) {
        boxAt = performance.now();
        setTimeout(start, 420);
      }
      if (performance.now() - boxAt < 400) return;
    }
    const { W, H } = o.size();
    if (!(W > 0 && H > 0)) return;
    W0 = W;
    fit(W, H);
    remeasure(W, H);
    if (!geo) return;
    const make = MAKERS[o.effect];
    if (!make) return;
    mo?.disconnect();
    mo = null;
    fx = make(geo, seededRandom(`${o.seed}:${o.effect}`), o.durationSec);
    t0 = prev = performance.now();
    raf = requestAnimationFrame(frame);
  };

  function stop() {
    stopped = true;
    cancelAnimationFrame(raf);
    mo?.disconnect();
    mo = null;
    clear();
  }

  /* キャラ絵の箱が置かれたその場で始める（動画の段は revealAt まで箱が無い） */
  const root = o.front.parentElement;
  if (root && typeof MutationObserver === "function") {
    mo = new MutationObserver(() => start());
    mo.observe(root, { childList: true, subtree: true });
  }
  start();
  return stop;
}
