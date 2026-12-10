/**
 * 写真にキャラクターを焼く。
 *
 * **合成はブラウザでやる。** サーバーで焼くと、同じ1枚を人数ぶん作って
 * 置いておくことになる。ここでやれば、押した人の端末で1枚作って渡すだけで済む。
 *
 * 寸法は `docs/nordic-photos.md` 5章。あやとの見本（トビリシのサメバ大聖堂を
 * 縦に撮った写真に、ネズミが右下に1体）から測った値がそのまま定数になっている。
 *
 * ## キャラクターの絵の CORS
 *
 * `lh3.googleusercontent.com` は `access-control-allow-origin: *` を返すので、
 * **`crossOrigin = "anonymous"` を付けて読めば canvas は汚れない。**
 * 付け忘れると汚れて、`toBlob` がその場で例外を投げる（写真のほうも同じ）。
 * ここを1か所に閉じ込めてあるのは、その付け忘れを起こさないため。
 *
 * ## 置きどころの計算はここに書かない
 *
 * 寸法も締め方も2体の並べ方も `components/cards/place.ts` にある。
 * **ブラウザの要らない形にしておかないと、「枠から出ないか」「重ならないか」
 * を node から確かめられない**（`site/selftest/cardplace_selftest.mjs`）。
 * ここに残っているのは、絵を読む・透明なふちを落とす・canvas に描く、
 * の3つだけ。
 */

/* 寸法・置き方・2体の並べ方は `components/cards/place.ts`。
   **ここから呼ぶ側のために通してある**（import 先を増やさないため）。 */
export {
  STAMP,
  SCALE_MAX,
  SCALE_MIN,
  TILT_MAX,
  stampBox,
  clampPlace,
  defaultPlaceFor,
  layout,
  pickAt,
  placeFromBox,
  tiltOf,
  type Box,
  type Place,
  type Placed,
} from "@/components/cards/place";

import {
  layout,
  type Box,
  type Place,
  type Placed,
} from "@/components/cards/place";
import { containIn, heldRect, type Held } from "@/lib/heldBox";

/** 焼き上がりの長辺。これ以上大きくしても、持って帰る先で使い道がない。 */
export const OUT_LONG = 2048;

/**
 * 焼く塀の大きさ（画素）。**渡さなければ写真そのままの形。**
 *
 * かべがみにするときは、貼る先の画面の形と画素数を渡す
 * （`wallFrame()`）。写真は塀いっぱいに敷いて、はみ出すぶんを切る。
 */
export type Frame = { w: number; h: number };

/**
 * かべがみの行き先。**スマホ（縦長）とパソコン（横長）。**
 *
 * 見ている端末そのものではない。**パソコンで開いてスマホのかべがみを
 * 作る人がいる**（カードを選ぶのは机の前で、貼るのは手元の電話）。
 * 端末の画面しか焼けないと、その人は一生スマホのかべがみを作れない。
 */
export type WallKind = "tall" | "wide";

/** canvas1枚に許す画素数。これを越えると、端末によっては真っ白で返る。 */
const MAX_PIXELS = 12_000_000;
/** canvas1辺に許す画素数。 */
const MAX_SIDE = 4096;

/**
 * 持っていない側のかたちで使う、ふつうの画面。
 *
 * **その端末の画面が答えにならないときだけ使う。** 縦は 9:19.5
 * （いまのスマホはほとんどこの比）、横は 16:9。どちらも貼る先の OS が
 * 最後に合わせるので、**比が合っていれば画素数は多少ずれてよい。**
 */
const STOCK: Record<WallKind, Frame> = {
  tall: { w: 1290, h: 2796 },
  wide: { w: 1920, h: 1080 },
};

/**
 * かべがみを焼く塀。
 *
 * **いま見ている画面が、その向きのときは、その画素数ちょうどで焼く。**
 * 端末の画面と同じ大きさなら、貼ったあとに引き伸ばされない。
 * 向きが違うとき（パソコンでスマホのかべがみを作るとき）は `STOCK`。
 *
 * 大きすぎる画面（4K のPC）は上限で丸める。**丸めたかどうかは呼ぶ側が
 * 分かるように**、求めた値も返す（画面に出して隠さない）。
 */
export function wallFrame(kind: WallKind): { want: Frame; out: Frame } {
  const dpr = Math.max(1, Math.min(4, window.devicePixelRatio || 1));
  const sw = Math.max(1, Math.round((window.screen?.width || 390) * dpr));
  const sh = Math.max(1, Math.round((window.screen?.height || 844) * dpr));
  /* この画面の向きと、作ろうとしているかたちが同じか */
  const 同じ向き = kind === "tall" ? sh >= sw : sw > sh;
  const want = 同じ向き ? { w: sw, h: sh } : STOCK[kind];
  let k = 1;
  if (want.w > MAX_SIDE || want.h > MAX_SIDE) k = MAX_SIDE / Math.max(want.w, want.h);
  if (want.w * want.h * k * k > MAX_PIXELS) k = Math.sqrt(MAX_PIXELS / (want.w * want.h));
  return {
    want,
    out: { w: Math.max(1, Math.round(want.w * k)), h: Math.max(1, Math.round(want.h * k)) },
  };
}

/**
 * 塀の大きさと、写真から切り取るところ。
 *
 * 塀を渡さなければ**写真そのまま**（長辺 `OUT_LONG` で頭打ち）。
 * これまでと1pxも変わらない道。
 */
function frameOf(
  photo: HTMLImageElement,
  frame?: Frame | null,
): { w: number; h: number; sx: number; sy: number; sw: number; sh: number } {
  const iw = Math.max(1, photo.naturalWidth);
  const ih = Math.max(1, photo.naturalHeight);
  if (!frame) {
    const long = Math.max(iw, ih);
    const k = long > OUT_LONG ? OUT_LONG / long : 1;
    return {
      w: Math.round(iw * k),
      h: Math.round(ih * k),
      sx: 0,
      sy: 0,
      sw: iw,
      sh: ih,
    };
  }
  const w = Math.max(1, Math.round(frame.w));
  const h = Math.max(1, Math.round(frame.h));
  /* `cover`。写真のほうが横長なら左右を、縦長なら上下を切る。**真ん中を残す** */
  const k = Math.max(w / iw, h / ih);
  const sw = Math.min(iw, w / k);
  const sh = Math.min(ih, h / k);
  return { w, h, sx: (iw - sw) / 2, sy: (ih - sh) / 2, sw, sh };
}

/**
 * その塀に敷いたとき、写真を何倍に広げることになるか。
 *
 * **隠さずに出すための数。** 3:4 の写真を 9:19.5 の画面いっぱいに敷くと、
 * 使えるのは写真の真ん中の細い帯だけになる（1200×1600 の写真で 740×1600）。
 * そこから画面の画素数まで広げるので、いまのスマホでは 1.6倍前後になる。
 * 1 を下回れば縮んでいる（粗くならない）。
 */
export function stretchOf(photo: HTMLImageElement, frame?: Frame | null): number {
  const fit = frameOf(photo, frame);
  return fit.w / Math.max(1, fit.sw);
}

/** 貼るときに縮める長辺。10日ぶん何枚でも貼るので、元のままでは置き場が持たない。 */
export const UPLOAD_LONG = 1600;

/** 電波の細いところから貼るときの長辺。1600 のおよそ 1/3 の重さになる。 */
export const UPLOAD_THIN = 900;

/**
 * 絵を1枚読む。**canvas に描くので必ず crossOrigin を付ける。**
 * 読めなかったら null。片方が読めないだけで画面が真っ白にならないように。
 */
export function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((done) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });
}

/**
 * 一度数えた中身のところを覚えておく。
 *
 * **引きずっているあいだ、1フレームに何度もここを通る**（描くときと、
 * 指が誰を掴んだかを決めるとき）。絵は変わらないのに、毎回 256px ぶんの
 * 画素を読み直していた（`getImageData`）。絵そのものを鍵にするので、
 * 絵が差し替われば勝手に数え直される。
 */
const SEEN = new WeakMap<HTMLImageElement, Box>();

/**
 * 透明なふちを落とした、絵の中身のところ。
 *
 * キャラクターの絵は上下左右に透明な余白を持っている。そのまま置くと
 * 「下端からの空き 5%」が余白ぶんずれて、**足元が地面から浮く。**
 * 見えている画素の外接矩形を取って、そこを基準に置く。
 *
 * 読めなかったとき（描けない絵など）は、絵ぜんぶを返す。
 */
export function opaqueBox(img: HTMLImageElement): Box {
  const had = SEEN.get(img);
  if (had) return had;
  const all = { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight };
  // 端の1画素まで見る必要はない。粗く見て軽くする
  const step = Math.max(1, Math.floor(Math.max(all.w, all.h) / 256));
  const cw = Math.max(1, Math.round(all.w / step));
  const ch = Math.max(1, Math.round(all.h / step));
  const cv = document.createElement("canvas");
  cv.width = cw;
  cv.height = ch;
  const g = cv.getContext("2d", { willReadFrequently: true });
  if (!g) return all;
  g.drawImage(img, 0, 0, cw, ch);
  let data: Uint8ClampedArray;
  try {
    data = g.getImageData(0, 0, cw, ch).data;
  } catch {
    // crossOrigin の付け忘れなど。ここで落とさず、絵ぜんぶを使う
    return all;
  }
  let x0 = cw;
  let y0 = ch;
  let x1 = -1;
  let y1 = -1;
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      if (data[(y * cw + x) * 4 + 3] <= 8) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  if (x1 < 0) return all;
  const box = {
    x: (x0 * all.w) / cw,
    y: (y0 * all.h) / ch,
    w: ((x1 - x0 + 1) * all.w) / cw,
    h: ((y1 - y0 + 1) * all.h) / ch,
  };
  /* **絵が読み終わってから数えたぶんだけ覚える。** まだ 0×0 のうちに
     数えた値を覚えると、届いたあとも 0 のままになる */
  if (all.w > 0 && all.h > 0) SEEN.set(img, box);
  return box;
}

/**
 * ふちの太さ（人の見えている幅に対して）。
 *
 * **ダイカットのシールの白ぶち。** これが無いと、賑やかな写真の上で
 * 人の輪郭が地に溶ける（あやと 2026-10-09「埋め込みがイケテなさすぎる」）。
 * 影だけでは足りない——影は輪郭の**外**にぼけて出るので、地が暗いところでは
 * 輪郭そのものが消える。太すぎると人が白い塊になるので、3.4%——
 * 1200px の写真で 14px。
 */
export const EDGE = 0.034;

/** ふちの外へ落ちるやわらかい影。**人の幅に対して。** */
const CAST = { blur: 0.062, down: 0.024, ink: "rgba(0,0,0,0.34)" };

/** ふちを作るときに、絵を何方向へずらして重ねるか。少ないと角が尖る。 */
const EDGE_STEPS = 20;

/**
 * 白いふちの形（シールの台紙）を1枚作って返す。
 *
 * **絵の見えている画素を全方向へ `r` だけ太らせて、白で塗りつぶしたもの。**
 * `source-in` で塗るので、半透明のふち（アンチエイリアス）も白くなり、
 * 上に本体を重ねたときに**切り抜いたシールの縁**として見える。
 *
 * 返る canvas は、本体の箱より四方 `pad` だけ大きい。描くときは
 * `box.x - pad, box.y - pad` に置く。
 *
 * **`ctx.filter` を使わない。** `drop-shadow()` を重ねれば同じ形は作れるが、
 * Safari は `ctx.filter` を黙って無視する。無視されても絵は出るので、
 * **iPhone だけふちの無い1枚が落ちてくる**——いちばん多く使われる端末で。
 *
 * @param img もとの絵 @param src 透明なふちを落とした中身のところ
 * @param w 描く幅 @param h 描く高さ @param r ふちの太さ（px）
 */
function dieCut(
  img: HTMLImageElement,
  src: Box,
  w: number,
  h: number,
  r: number,
): { cv: HTMLCanvasElement; pad: number } | null {
  const pad = Math.ceil(r) + 1;
  const cw = Math.max(1, Math.ceil(w) + pad * 2);
  const ch = Math.max(1, Math.ceil(h) + pad * 2);
  const cv = document.createElement("canvas");
  cv.width = cw;
  cv.height = ch;
  const g = cv.getContext("2d");
  if (!g) return null;
  for (let i = 0; i < EDGE_STEPS; i++) {
    const a = (i / EDGE_STEPS) * Math.PI * 2;
    g.drawImage(
      img,
      src.x,
      src.y,
      src.w,
      src.h,
      pad + Math.cos(a) * r,
      pad + Math.sin(a) * r,
      w,
      h,
    );
  }
  /* 太らせた形を、まるごと白にする。**色は捨てて形だけ使う** */
  g.globalCompositeOperation = "source-in";
  g.fillStyle = "#fff";
  g.fillRect(0, 0, cw, ch);
  g.globalCompositeOperation = "source-over";
  return { cv, pad };
}

/**
 * 足元に落ちる影。
 *
 * 島の絵の決まりの3番目（`docs/island-design.md` 2章）。
 * これが無いと、キャラクターが景色の上に貼った紙に見える。
 * 逆に濃く落とすと、写真の地面が何であっても黒い楕円が乗るので、薄く。
 */
function groundShadow(g: CanvasRenderingContext2D, at: Box) {
  const cx = at.x + at.w / 2;
  const cy = at.y + at.h;
  const rx = at.w * 0.36;
  const ry = at.w * 0.09;
  const grad = g.createRadialGradient(cx, cy, 0, cx, cy, rx);
  grad.addColorStop(0, "rgba(0,0,0,0.28)");
  grad.addColorStop(0.6, "rgba(0,0,0,0.13)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  g.save();
  g.translate(cx, cy);
  g.scale(1, ry / rx);
  g.translate(-cx, -cy);
  g.fillStyle = grad;
  g.beginPath();
  g.arc(cx, cy, rx, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

/** 焼く1体ぶん。絵と、本人が動かした置き方。 */
export type Figure = {
  img: HTMLImageElement;
  place?: Place | null;
  /**
   * 押した人が選んだ向き。`true` で左右を返す。
   * **判断そのものは `components/cards/place.ts` の `Actor.flip`。**
   */
  flip?: boolean;
  /**
   * 左右を返してよい絵か。**既定は返してよい。**
   * 字や標識の入った絵（あやとステッカーの「STOP」）は `false`。
   * 判断そのものは `components/cards/place.ts` の `Actor.canFlip`。
   */
  canFlip?: boolean;
  /**
   * 持たせている料理と、その絵（決定の記録 0057・`lib/held.ts`）。**無ければ前と同じ1枚。**
   * 立ち位置と大きさは体だけで決める（料理で体を縮めない）。料理は体の上に、
   * 同じふちと影を付けて重ねる。
   */
  held?: { img: HTMLImageElement; held: Held } | null;
};

/**
 * 何人が、どこに、どれだけの大きさで立つか。**描かずに答えだけ返す。**
 *
 * 焼くとき（`composeMany`）と、**指が誰を掴んだかを決めるとき**
 * （`components/cards/CardSheet.tsx`）が、同じ答えを見る必要がある。
 * 別々に数えると、**見えている人と掴める人がずれる。**
 */
export function framesOf(pw: number, ph: number, figures: Figure[]): Placed[] {
  const src = figures.map((f) => opaqueBox(f.img));
  return layout(
    pw,
    ph,
    src.map((b, i) => ({
      w: b.w,
      h: b.h,
      place: figures[i].place,
      flip: figures[i].flip,
      canFlip: figures[i].canFlip,
    })),
  );
}

/**
 * 写真にキャラクターを焼いて、canvas を返す。
 *
 * **先頭が本人、2体目が連れ（あやと本人）。** 並べ方は
 * `components/cards/place.ts` の `layout` が決める——連れは本人を
 * 押しのけず、足元をそろえて、重ならないところに立つ。
 *
 * `figures` が空なら、写真をそのまま写した canvas が返る
 * （「そのまま保存」も同じ道を通す。道が2本あると片方だけ直し忘れる）。
 *
 * @param into 描き先。**渡すと作り直さずにそこへ描く。** 指で引きずって
 *   いるあいだ、1フレームごとに canvas を作り捨てないため
 */
export function composeMany(
  photo: HTMLImageElement,
  figures: Figure[],
  into?: HTMLCanvasElement | null,
  frame?: Frame | null,
): HTMLCanvasElement {
  const fit = frameOf(photo, frame);
  const { w: pw, h: ph } = fit;
  const cv = into ?? document.createElement("canvas");
  cv.width = pw;
  cv.height = ph;
  const g = cv.getContext("2d");
  if (!g) return cv;
  g.clearRect(0, 0, pw, ph);
  /* 塀いっぱいに敷く。**写真の比と塀の比が違えば、はみ出すぶんを切る**
     （`cover`）。真ん中を残す——端を残すと、たいてい人や空だけになる。 */
  g.drawImage(photo, fit.sx, fit.sy, fit.sw, fit.sh, 0, 0, pw, ph);
  if (figures.length === 0) return cv;

  const src = figures.map((f) => opaqueBox(f.img));
  const at = framesOf(pw, ph, figures);
  /* **影を先に、ぜんぶまとめて落とす。** 1人ずつ「影→本体」で描くと、
     隣に立った人の足元の影が、先に描いた人の足の上に乗る。 */
  at.forEach((p) => groundShadow(g, p.box));
  at.forEach((p, i) => draw(g, figures[i].img, src[i], p, figures[i].held));
  return cv;
}

/**
 * 1体を、傾きと左右の返しごと描く。傾きの原点は足元（画面側と同じ）。
 *
 * **白いふち → やわらかい影 → 本体**の順。ふちの形を影つきで1回描けば、
 * 影は**シールの縁から**落ちる（本体の輪郭からではない）。
 *
 * 影のずれは**下だけ**（`shadowOffsetX` は置かない）。左右を返すときは
 * `scale(-1, 1)` の中にいるので、横へずらすと**返した人だけ影が逆へ**出る。
 */
function draw(
  g: CanvasRenderingContext2D,
  img: HTMLImageElement,
  src: Box,
  at: Placed,
  held?: Figure["held"],
) {
  const cx = at.box.x + at.box.w / 2;
  const foot = at.box.y + at.box.h;
  const moved = at.rot || at.flip;
  if (moved) {
    g.save();
    g.translate(cx, foot);
    if (at.rot) g.rotate((at.rot * Math.PI) / 180);
    // 左に立つ連れは左右を返す。**絵はどれも左を向いている**ので、
    // 返さないと本人に背を向けたまま並ぶ
    if (at.flip) g.scale(-1, 1);
    g.translate(-cx, -foot);
  }
  const cut = dieCut(img, src, at.box.w, at.box.h, at.box.w * EDGE);
  if (cut) {
    g.save();
    g.shadowColor = CAST.ink;
    g.shadowBlur = at.box.w * CAST.blur;
    g.shadowOffsetY = at.box.w * CAST.down;
    g.drawImage(cut.cv, at.box.x - cut.pad, at.box.y - cut.pad);
    g.restore();
  }
  g.drawImage(img, src.x, src.y, src.w, src.h, at.box.x, at.box.y, at.box.w, at.box.h);
  if (held) drawHeld(g, img, src, at, held);
  if (moved) g.restore();
}

/**
 * 持たせた料理を、体の上に重ねる（傾きと返しの中で呼ぶ。体といっしょに動く）。
 *
 * 位置は**元の絵の枠**に対する割合（`lib/held.ts`）。体は透明なふちを落とした
 * `src` を `at.box` へ描いているので、枠がこの canvas のどこに来るかを逆に出す。
 * ふちと影は体と同じ太さ（人の幅に対して）——料理だけ細いと、貼り足したシールに見える。
 */
function drawHeld(
  g: CanvasRenderingContext2D,
  img: HTMLImageElement,
  src: Box,
  at: Placed,
  held: NonNullable<Figure["held"]>,
) {
  const d = held.img;
  if (!d.naturalWidth || !d.naturalHeight || !src.w || !src.h) return;
  const kx = at.box.w / src.w;
  const ky = at.box.h / src.h;
  const fx = at.box.x - src.x * kx;
  const fy = at.box.y - src.y * ky;
  const sq = heldRect(held.held, img.naturalWidth * kx, img.naturalHeight * ky);
  const r = containIn({ x: fx + sq.x, y: fy + sq.y, w: sq.w, h: sq.h }, d.naturalWidth / d.naturalHeight);
  const all = { x: 0, y: 0, w: d.naturalWidth, h: d.naturalHeight };
  const cut = dieCut(d, all, r.w, r.h, at.box.w * EDGE);
  if (cut) {
    g.save();
    g.shadowColor = CAST.ink;
    g.shadowBlur = at.box.w * CAST.blur;
    g.shadowOffsetY = at.box.w * CAST.down;
    g.drawImage(cut.cv, r.x - cut.pad, r.y - cut.pad);
    g.restore();
  }
  g.drawImage(d, 0, 0, d.naturalWidth, d.naturalHeight, r.x, r.y, r.w, r.h);
}

/**
 * 写真にキャラクターを1体だけ焼く。**いままでの呼び口。**
 *
 * `chr` が null なら、写真をそのまま写した canvas が返る。
 */
export function compose(
  photo: HTMLImageElement,
  chr: HTMLImageElement | null,
  /** 本人が動かしたときだけ渡す。既定（右下）でよければ渡さない */
  place?: Place | null,
): HTMLCanvasElement {
  return composeMany(photo, chr ? [{ img: chr, place }] : []);
}

/**
 * 持って帰る1枚にする。
 *
 * **JPEG で出す。** 置き場に持つのは webp（軽いので）だが、
 * 持って帰ったあとは、その人の端末の写真になる。webp を開けない
 * 送り先がまだあるので、渡すほうは JPEG にしておく。
 */
export function toJpeg(cv: HTMLCanvasElement): Promise<Blob | null> {
  return new Promise((done) => cv.toBlob(done, "image/jpeg", 0.92));
}

/**
 * 焼き上がりの1枚に付ける名前。日付が入っていれば、あとから探せる。
 *
 * **`nordic` ではなく `island-card`。** 旅の写真の面をあやと島カードへ
 * 寄せたので（2026-09-10）、端末の写真フォルダに残る名前も面と揃える。
 * 旅が終わっても、この1枚は「あやと島カード」であり続ける。
 */
export const stampFileName = (day: string) => `ayato-island-card-${day}.jpg`;

/**
 * かべがみにしたときの名前。**カードと分ける。**
 *
 * 同じ日の写真から、カードもかべがみも作れる。名前が同じだと、
 * 端末の写真フォルダで**あとから貼ったほうが前のを隠す**（同名で保存すると
 * 2枚目に `(1)` が付くだけで、どちらがどちらか分からない）。
 *
 * **スマホとパソコンも分ける。** 同じ日から2つ作る人がいる。
 */
export const wallFileName = (day: string, kind: WallKind = "tall") =>
  `ayato-island-wall-${kind === "wide" ? "pc-" : ""}${day}.jpg`;

/**
 * 貼るまえに縮めて焼く。既定は長辺 1600px の webp。
 *
 * `createImageBitmap` に `imageOrientation: "from-image"` を渡すのは、
 * スマホの縦写真が **Exif の回転を持ったまま**入ってくるため。
 * 素朴に描くと、縦で撮った写真が横に倒れて貼られる。
 *
 * `long` を小さくすると、そのぶん送るものが軽くなる。**電波の細いところ
 * から貼るときのため**にある（`UPLOAD_THIN`）。旅の途中に「送れない」で
 * 止まるくらいなら、粗くても1枚入ったほうがいい。
 */
export async function shrink(
  file: File,
  long: number = UPLOAD_LONG,
): Promise<{ image: string; w: number; h: number } | null> {
  let src: ImageBitmap | HTMLImageElement | null = null;
  try {
    src = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    src = await loadImage(URL.createObjectURL(file));
  }
  if (!src) return null;
  const sw = "width" in src ? src.width : 0;
  const sh = "height" in src ? src.height : 0;
  const now = Math.max(sw, sh);
  const k = now > long ? long / now : 1;
  const w = Math.max(1, Math.round(sw * k));
  const h = Math.max(1, Math.round(sh * k));
  const cv = document.createElement("canvas");
  cv.width = w;
  cv.height = h;
  const g = cv.getContext("2d");
  if (!g) return null;
  g.drawImage(src as CanvasImageSource, 0, 0, w, h);
  /* **webp が出ない端末がある。** iOS の Safari は
     `toDataURL("image/webp")` を黙って png に落とす。前はそこで諦めていて、
     **あやとの iPhone から1枚も貼れなかった**（本番で「焼けなかった」）。
     旅の途中に貼るのはその iPhone なので、出なければ jpeg に落とす。

     png には落とさない。写真の png は jpeg の何倍にもなって、
     細い電波で送るという、この道具の用事そのものを壊す。 */
  let url = cv.toDataURL("image/webp", 0.82);
  if (!url.startsWith("data:image/webp")) url = cv.toDataURL("image/jpeg", 0.82);
  if (!url.startsWith("data:image/webp") && !url.startsWith("data:image/jpeg")) {
    return null;
  }
  return { image: url.slice(url.indexOf(",") + 1), w, h };
}
