"use client";

/**
 * 持たせた料理を、キャラクターの絵の上に重ねる部品（決定の記録 0057・
 * `docs/island-character.md` C-13）。**位置の決まりは `lib/held.ts`。ここは描くだけ。**
 *
 * - `HeldSvg`     … 島の SVG（`<image>` で人を立てるところ）
 * - `HeldOver`    … `<img>` で人を出すところ。**絵の `<img>` のすぐ後ろに置く**
 * - `HeldPreview` … くらしの画面で、持たせる位置を決めるときの見本
 *
 * ## 持っていない人には、何も足さない
 *
 * `held` が無ければ `null` を返す。要素も state も増えない——持たせていない人の面は
 * 前と1画素も変わらない（C-14）。
 *
 * ## `HeldOver` は、隣の `<img>` を測って重ねる
 *
 * 絵の `<img>` は面ごとに置き方が違う（`object-fit`・寄せ・`charFit` の
 * `transform`・カードの傾き・余白とふち）。面ごとに料理の置き方を書くと、
 * 1か所直し忘れて料理だけずれる。だから**描かれた絵そのもの**を測る:
 * `<img>` の箱・余白とふち・`object-fit`・`object-position`・元の絵の寸法から
 * 「枠がいまどこに描かれているか」を出し、`transform`（と動き）・`filter`・`z-index` を
 * そのまま写した箱の中に、料理を置く。
 *
 * 料理は `<img>` ではなく背景で描く。面の CSS（`.rzk-art img` など）が、
 * 料理の `<img>` にまで当たらないように。読めなかった料理は、何も出ないだけで済む。
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { PHOTO_EDGE, PHOTO_EDGE_BOTTOM, dishSrc, heldRect, turnCss, turnOf, type Carry, type Held } from "@/lib/held";

/** 読み終わった料理の絵。2回目からは待たずに出す */
const READY = new Set<string>();

/** 料理の絵を先に読む。SVG の `<image>` は、読めないと壊れた枠が出るので */
function useReady(src: string | null): boolean {
  const [, bump] = useState(0);
  useEffect(() => {
    if (!src || READY.has(src)) return;
    let alive = true;
    const img = new Image();
    img.onload = () => {
      READY.add(src);
      if (alive) bump((n) => n + 1);
    };
    img.src = src;
    return () => {
      alive = false;
    };
  }, [src]);
  return !!src && READY.has(src);
}

/**
 * SVG の中で、絵の枠（`x`, `y`, `w`, `h`）の上に料理を重ねる。
 * 枠は人の `<image>` に渡したものと同じ値を渡す（`charPlace` の返り）。
 */
export function HeldSvg({
  held,
  x,
  y,
  w,
  h,
}: {
  held?: Held | null;
  x: number;
  y: number;
  w: number;
  h: number;
}) {
  const src = held ? dishSrc(held.dish) : null;
  const ok = useReady(src);
  if (!held || !src || !ok) return null;
  const r = heldRect(held, w, h);
  /* `preserveAspectRatio` の既定（xMidYMid meet）が、正方形の中に contain で置く */
  return <image href={src} x={x + r.x} y={y + r.y} width={r.w} height={r.h} pointerEvents="none" />;
}

type Laid = {
  box: CSSProperties;
  dish: CSSProperties;
  key: string;
};

const px = (v: string) => parseFloat(v) || 0;

/** `object-position` の片方。割合・px・言葉（left / center / right / top / bottom） */
function offset(v: string | undefined, free: number): number {
  if (!v) return free / 2;
  if (v === "left" || v === "top") return 0;
  if (v === "right" || v === "bottom") return free;
  if (v === "center") return free / 2;
  if (v.endsWith("%")) return (parseFloat(v) / 100) * free;
  return px(v);
}

/** `<img>` の中で、元の絵の枠がいまどこに描かれているか（`<img>` の箱の左上から） */
function frameOf(img: HTMLImageElement, cs: CSSStyleDeclaration) {
  const nw = img.naturalWidth;
  const nh = img.naturalHeight;
  const l = px(cs.borderLeftWidth) + px(cs.paddingLeft);
  const t = px(cs.borderTopWidth) + px(cs.paddingTop);
  const cw = img.offsetWidth - l - px(cs.borderRightWidth) - px(cs.paddingRight);
  const ch = img.offsetHeight - t - px(cs.borderBottomWidth) - px(cs.paddingBottom);
  const contain = Math.min(cw / nw, ch / nh);
  const k =
    cs.objectFit === "contain" ? contain
    : cs.objectFit === "cover" ? Math.max(cw / nw, ch / nh)
    : cs.objectFit === "none" ? 1
    : cs.objectFit === "scale-down" ? Math.min(1, contain)
    : NaN;
  /* `fill`（既定）は、箱いっぱいに引き伸ばす */
  const w = Number.isNaN(k) ? cw : nw * k;
  const h = Number.isNaN(k) ? ch : nh * k;
  const [ox, oy] = cs.objectPosition.split(/\s+/);
  return { x: l + offset(ox, cw - w), y: t + offset(oy, ch - h), w, h };
}

/** 写真を、アラートと同じ白い縁の1枚にする（縁の幅は品の正方形の一辺に対する割合。下の縁だけ太い） */
function photoOf(dish: CSSProperties): CSSProperties {
  const w = typeof dish.width === "number" ? dish.width : 0;
  return {
    ...dish,
    boxSizing: "border-box",
    padding: `${w * PHOTO_EDGE}px ${w * PHOTO_EDGE}px ${w * PHOTO_EDGE_BOTTOM}px`,
    borderRadius: w * 0.03,
    /* 2枚重ね: 上は写真（中身の箱いっぱい）、下は白（縁まで） */
    backgroundImage: `${dish.backgroundImage}, linear-gradient(#fff, #fff)`,
    backgroundSize: "cover, auto",
    backgroundPosition: "center, center",
    backgroundRepeat: "no-repeat, no-repeat",
    backgroundOrigin: "content-box, border-box",
    backgroundClip: "content-box, border-box",
    boxShadow: "0 1px 3px rgba(0, 0, 0, 0.25)",
  };
}

/** 隣の `<img>` を測って、料理を置く箱を出す。まだ測れなければ null */
function lay(img: HTMLImageElement, held: Held, src: string): Laid | null {
  if (!img.complete || !img.naturalWidth || !img.naturalHeight || !img.offsetWidth) return null;
  const cs = getComputedStyle(img);
  const f = frameOf(img, cs);
  const r = heldRect(held, f.w, f.h);
  const box: CSSProperties = {
    position: "absolute",
    left: img.offsetLeft,
    top: img.offsetTop,
    width: img.offsetWidth,
    height: img.offsetHeight,
    margin: 0,
    padding: 0,
    border: 0,
    pointerEvents: "none",
    transform: cs.transform === "none" ? undefined : cs.transform,
    transformOrigin: cs.transformOrigin,
    zIndex: cs.zIndex === "auto" ? undefined : cs.zIndex,
    /* カードの白いふちと影（`.akd-chr`）も、料理に同じだけ付ける。絵の一部なので */
    filter: cs.filter === "none" ? undefined : cs.filter,
    /* 着替えたときのはずみ（`.wr-stage-pic img[data-pop]`）も同じ動きで */
    animation: cs.animationName && cs.animationName !== "none"
      ? `${cs.animationName} ${cs.animationDuration} ${cs.animationTimingFunction} ${cs.animationDelay} ${cs.animationIterationCount} ${cs.animationFillMode}`
      : undefined,
    visibility: cs.visibility === "hidden" ? "hidden" : undefined,
  };
  const dish: CSSProperties = {
    position: "absolute",
    left: f.x + r.x,
    top: f.y + r.y,
    width: r.w,
    height: r.h,
    backgroundImage: `url("${src}")`,
    backgroundSize: "contain",
    backgroundPosition: "center",
    backgroundRepeat: "no-repeat",
    transform: turnCss(held),
  };
  return { box, dish, key: JSON.stringify([box, dish]) };
}

/**
 * `<img>` で出している人の上に、料理を重ねる。**その `<img>` のすぐ後ろに置く。**
 * 持っていなければ何も描かない。
 *
 * `carry` を渡すと、料理の代わりに Ver.4 の手に持つ品（料理・珍品・外食と名所の写真。`lib/held.ts` の `wearOf`）を
 * 同じ位置の決まり（C-13）で重ねる。写真はアラートと同じ白い縁の1枚（`PHOTO_EDGE`）
 */
export function HeldOver({ held: held0, carry }: { held?: Held | null; carry?: Carry | null }) {
  const held: Held | null | undefined = carry !== undefined ? (carry ? { dish: carry.src, x: carry.x, y: carry.y, s: carry.s, ...turnOf(carry) } : null) : held0;
  const photo = !!carry?.photo;
  const src = carry !== undefined ? (carry?.src ?? null) : held ? dishSrc(held.dish) : null;
  const me = useRef<HTMLSpanElement | null>(null);
  const [laid, setLaid] = useState<Laid | null>(null);
  const on = !!held && !!src;
  /* 面が毎回 `heldOf` で作り直しても、中身が同じなら測り直しを張り直さない */
  const same = held ? `${held.dish} ${held.x} ${held.y} ${held.s} ${turnCss(held) ?? ""}` : "";
  const now = useRef(held);
  now.current = held;

  /* 測りの番。絵が届いた・大きさが変わった・寄せが変わった、のたびに測り直す */
  useLayoutEffect(() => {
    if (!on) return;
    const el = me.current;
    const img = el?.previousElementSibling;
    if (!(img instanceof HTMLImageElement)) return;
    const measure = () => {
      const next = now.current ? lay(img, now.current, src!) : null;
      setLaid((had) => (had?.key === next?.key ? had : next));
    };
    measure();
    img.addEventListener("load", measure);
    img.addEventListener("animationend", measure);
    const ro = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    ro?.observe(img);
    const mo = new MutationObserver(measure);
    mo.observe(img, { attributes: true, attributeFilter: ["style", "class", "src", "data-pop"] });
    window.addEventListener("resize", measure);
    return () => {
      img.removeEventListener("load", measure);
      img.removeEventListener("animationend", measure);
      ro?.disconnect();
      mo.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [on, same, src]);

  if (!on) return null;
  return (
    <span ref={me} aria-hidden data-held="" style={laid ? laid.box : { display: "none" }}>
      {laid && !photo && <span style={laid.dish} />}
      {laid && photo && <span style={photoOf(laid.dish)} />}
    </span>
  );
}

/**
 * 持たせる位置を決めるときの見本。**島に出るのと同じ重ね方で描く。**
 * くらしの画面（`components/game/**`）が、本人の絵と選んだ料理・位置を渡して使う。
 *
 * @param src 本人の絵（背景なし。`lib/charImg.ts` の `charImg(id, 256)` など）
 * @param size 見本の一辺（px）。絵は足元を下にそろえて `contain` で置く
 */
export function HeldPreview({ src, held, size = 160 }: { src: string; held?: Held | null; size?: number }) {
  return (
    <span style={{ position: "relative", display: "inline-block", width: size, height: size }}>
      <img
        src={src}
        alt=""
        style={{ display: "block", width: "100%", height: "100%", objectFit: "contain", objectPosition: "center bottom" }}
      />
      <HeldOver held={held} />
    </span>
  );
}
