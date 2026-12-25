/**
 * その人のキャラ絵を、決められた四角（名前の札の下の残り）に**絵の中身で**収める。
 *
 * 絵ごとに余白が違う（真四角に小さく描いた人・縦長いっぱいの人・横長の人）。絵の外枠で
 * 「contain」すると、余白の多い絵は小さく、余白の少ない絵は札にぶつかる。ここでは
 * 透明でない範囲（中身の外接矩形）を測って、その矩形が四角に収まるいちばん大きな倍率で、
 * 四角の真ん中に置く。
 *
 * - 中身は縮めた絵で一度だけ測り、URL ごとに覚える
 * - 測れない絵（よそから来て canvas が汚れる・透明の無い絵）は、絵の外枠を中身とみなす。
 *   それでも四角からははみ出さない
 * - 置いた中身の矩形は `data-char="content"` の印で読める（重なりを数える道具が使う）
 * - 絵そのものは今までどおり `<Image>` で出す（名簿の当たり・動画の待ちの試験がこれを数える）
 * - **読めなかった絵（403/404・電波切れ）は出さない**（壊れた絵や空の枠を配信に出さない）。`onError` で知らせて、
 *   何を出し直すかは親が決める（名簿を読み直す。`charRefetch.ts`）。読めなかったことは覚えない（次に開いたらまた読む）
 *
 * ## 持たせた料理（`held`。決定の記録 0057・`docs/island-character.md` C-13）
 *
 * 料理は絵に焼いていないので、ここで絵の上に1枚重ねる。**重ね方は `site/lib/held.ts`**（島・図鑑と同じ式）。
 * - 四角に収めるのは**体と料理を合わせた範囲**（`heldUnion`）。料理だけ札にぶつかる、を起こさない
 * - `data-char="content"` は**体だけ**のまま（顔の穴・演出の狙いは顔を見る）。料理は `data-char="held"`
 * - 料理の絵が読めなかったら料理だけ出さない（名簿は読み直さない。体は出る）
 * - 測れなかった絵・面の大きさがまだ無いときは、料理を出さない（どこに枠があるか分からないので）
 * - **`held` が無ければ、前と1画素も変わらない**（同じ式・同じ要素）
 *
 * ## 手に持つ品と、連れて歩く子（Ver.4。VU-36・V-A06-1・V-C09-4）
 *
 * 料理の決まりを、そのまま料理以外の品（外食・名所の写真・珍品）と子に広げる。式は全部 `site/lib/held.ts`。
 * - 品（`carry`）は料理と同じ位置・大きさの決まり。料理と珍品は絵を縦横比のまま、写真は白い縁の1枚にして持つ
 * - 子（`pet`）は体の足もとの横（`petBox`）。品を右に持つ人は左、左に持つ人は右に立ち、持ち主のほうを向く。
 *   島と同じく体の背の 0.4。持ち主の足の**前**に少し重ねて描く（後ろに回すと、持ち主を向いた子の顔が足に隠れる）。
 *   子の枠は子の絵の縦横比そのまま（絵を読んで測る）。余白のぶん体を縮めない。子の絵を測り終わるまでは全体を出さない
 *   （先に体だけ出すと、子が来た瞬間に体が縮んで跳ぶ）
 * - 四角に収めるのは**体・品・子を合わせた範囲**（`wearUnion`）。品も子も四角からはみ出さない。品だけなら料理と同じ答え
 * - `data-char="content"` は体だけ（顔の穴は顔を見る）。品は `data-char="held"`、子は `data-char="pet"`
 * - 品・子の絵が読めなかったら、そのものだけ出さない（名簿は読み直さない。体は出る）
 * - **品も子も無ければ、前と1画素も変わらない**（同じ式・同じ要素）。いまの版の料理だけの人も、前と同じ1枚
 *
 * ### 季節のマスコット（`/alert-season`）と重ならない理由
 *
 * 品も子も、この箱（`CharBox`）の中に体と一緒に収める（`wearUnion`）ので、箱の外へは1画素も出ない。
 * - 貯金箱のマスコット（豚・季節のピポ）は、アラートが出ていないときだけ出る（`index.tsx` の `!notification`）。
 *   アラートの絵と同じ時に画面に居ることが無い
 * - 段の主役（台本・動画の段）が滞在する上の帯（`headroom`）と、〜999円の下の隅の猫の家族（`charBottom`）は、
 *   箱の外に空けてある帯。箱が縮むだけで、品と子はその帯に入らない
 */
import React, { useCallback, useEffect, useRef, useState } from "react";
import { Image } from "react-native";
import { PHOTO_EDGE, PHOTO_EDGE_BOTTOM, heldRect, petBox, petSide, turnCss, wearUnion, type Carry, type Held, type PetAt, type Turn } from "@/site/lib/held";

type Box = { x: number; y: number; w: number; h: number };
type Fit = { natW: number; natH: number; box: Box };
/** 読めなかった（許しの有る無しどちらでも読めない）。測れない（null）とは別。**覚えない** */
const BROKEN = "broken" as const;
type Measured = Fit | null | typeof BROKEN;

const cache = new Map<string, Fit | null>();
const pending = new Map<string, Promise<Measured>>();

/** 絵を読んで、中身の外接矩形（0〜1 の割合）を測る */
function measure(url: string): Promise<Measured> {
  const hit = cache.get(url);
  if (hit !== undefined) return Promise.resolve(hit);
  const p0 = pending.get(url);
  if (p0) return p0;
  const p = new Promise<Measured>((resolve) => {
    if (typeof document === "undefined") return resolve(null);
    const img = new window.Image();
    // よそ（Firebase Storage）の絵でも、許されていれば画素を読める
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const natW = img.naturalWidth || 1;
      const natH = img.naturalHeight || 1;
      let box: Box = { x: 0, y: 0, w: 1, h: 1 };
      try {
        const k = Math.min(1, 256 / Math.max(natW, natH));
        const w = Math.max(1, Math.round(natW * k));
        const h = Math.max(1, Math.round(natH * k));
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        const ctx = c.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, w, h);
          const d = ctx.getImageData(0, 0, w, h).data;
          let x0 = w, y0 = h, x1 = -1, y1 = -1;
          for (let y = 0; y < h; y++) {
            for (let x = 0; x < w; x++) {
              if (d[(y * w + x) * 4 + 3] > 24) {
                if (x < x0) x0 = x;
                if (x > x1) x1 = x;
                if (y < y0) y0 = y;
                if (y > y1) y1 = y;
              }
            }
          }
          // 縮めたぶんの1画素を外へ（中身を削らない側に丸める）
          if (x1 >= x0 && y1 >= y0) {
            box = {
              x: Math.max(0, (x0 - 1) / w),
              y: Math.max(0, (y0 - 1) / h),
              w: Math.min(1, (x1 + 2) / w) - Math.max(0, (x0 - 1) / w),
              h: Math.min(1, (y1 + 2) / h) - Math.max(0, (y0 - 1) / h),
            };
          }
        }
      } catch {
        // 画素を読ませてもらえない絵は、外枠を中身とみなす
      }
      const fit = { natW, natH, box };
      cache.set(url, fit);
      resolve(fit);
    };
    img.onerror = () => {
      // 画素を読む許しの無い置き場は、許し無しで読み直して外枠だけ使う
      const plain = new window.Image();
      plain.onload = () => {
        const fit = { natW: plain.naturalWidth || 1, natH: plain.naturalHeight || 1, box: { x: 0, y: 0, w: 1, h: 1 } };
        cache.set(url, fit);
        resolve(fit);
      };
      plain.onerror = () => {
        /* 読めない（着替えで消えた URL の 403/404・電波切れ）。**覚えない**: 一度こけた URL を
           ずっと「測れない絵」として外枠で出すと、それは壊れた絵の枠になる */
        resolve(BROKEN);
      };
      plain.src = url;
    };
    img.src = url;
  });
  pending.set(url, p);
  return p.finally(() => pending.delete(url));
}

/** 中身の矩形が (aw × ah) に収まる置き方（px）。縦も横も真ん中（字は中身の上下中央に重なる） */
export function fitContent(fit: Fit, aw: number, ah: number) {
  const cw = fit.box.w * fit.natW;
  const ch = fit.box.h * fit.natH;
  const s = Math.max(0, Math.min(aw / cw, ah / ch));
  const cl = (aw - cw * s) / 2;
  const ct = (ah - ch * s) / 2;
  return {
    s,
    img: { left: cl - fit.box.x * fit.natW * s, top: ct - fit.box.y * fit.natH * s, width: fit.natW * s, height: fit.natH * s },
    content: { left: cl, top: ct, width: cw * s, height: ch * s },
  };
}

type Props = {
  url: string;
  /** 置く四角の大きさ（px）。四角そのものは親（CharBox）が持つ */
  width: number;
  height: number;
  /** 置いた中身の高さ（px）を知らせる。測れなかったら null */
  onContent?: (h: number | null) => void;
  /** 絵が読めなかった。その URL は出さない（何を出し直すかは親が決める） */
  onError?: (url: string) => void;
  /**
   * 手に持つ品（`wearOf` が決めたもの。いまの版の料理も、この形で来る）。**その人の絵のときだけ**渡す
   * （既定の絵・動画の下敷きには渡さない）
   */
  carry?: Carry | null;
  /** 連れて歩く子の絵（`petSrc` を通したもの）。渡し方は `carry` と同じ */
  pet?: string | null;
};

type Rect = { left: number; top: number; width: number; height: number };

/**
 * 体・手に持つ品・子を合わせた範囲で四角に収めたときの、絵・体・品・子の矩形（px）。
 * `fitContent` と同じ収め方（真ん中・はみ出さない）を、合わせた範囲（`wearUnion`）に当てる。
 * 品だけなら、前の料理の置き方（`fitHeld`）と同じ答え。
 * @param carry 手に持つ品の位置と大きさ（無ければ null）
 * @param pet 子を立たせる側と子の絵の縦横比（連れていなければ null）
 */
export function fitWear(
  fit: Fit,
  carry: ({ x: number; y: number; s: number } & Turn) | null,
  pet: PetAt | null,
  aw: number,
  ah: number
): { img: Rect; content: Rect; carry: Rect | null; pet: Rect | null } {
  const ar = fit.natW / fit.natH;
  const body0 = [fit.box.x, fit.box.y, fit.box.w, fit.box.h] as const;
  const [x, y, w, h] = wearUnion(body0, ar, carry, pet);
  const at = fitContent({ ...fit, box: { x, y, w, h } }, aw, ah);
  const body = {
    left: at.img.left + fit.box.x * at.img.width,
    top: at.img.top + fit.box.y * at.img.height,
    width: fit.box.w * at.img.width,
    height: fit.box.h * at.img.height,
  };
  const r = carry ? heldRect({ dish: "", ...carry }, at.img.width, at.img.height) : null;
  const p = pet ? petBox(body0, ar, pet.side, pet.ar) : null;
  return {
    img: at.img,
    content: body,
    carry: r ? { left: at.img.left + r.x, top: at.img.top + r.y, width: r.w, height: r.h } : null,
    pet: p
      ? { left: at.img.left + p[0] * at.img.width, top: at.img.top + p[1] * at.img.height, width: p[2] * at.img.width, height: p[3] * at.img.height }
      : null,
  };
}

/**
 * 体と料理を合わせた範囲で四角に収めたときの、絵・体・料理の矩形（px）。`fitWear` の品だけの場合。
 */
export function fitHeld(fit: Fit, held: Held, aw: number, ah: number): { img: Rect; content: Rect; dish: Rect } {
  const at = fitWear(fit, held, null, aw, ah);
  return { img: at.img, content: at.content, dish: at.carry! };
}

/** 品の向きを react-native の形にする（CSS と同じ順: 返してから傾ける） */
const turnRn = (t: Turn) =>
  t.r || t.f
    ? { transform: [...(t.r ? [{ rotate: `${t.r}deg` }] : []), ...(t.f ? [{ scaleX: -1 }] : [])] }
    : null;

/** 測っている途中は undefined、測れなかった（読めない・画面が無い）ときは null */
const initial = (url: string): Measured | undefined =>
  cache.has(url) ? cache.get(url) : typeof document === "undefined" ? null : undefined;

export const CharFit: React.FC<Props> = ({ url, width, height, onContent, onError, carry, pet }) => {
  const [fit, setFit] = useState<Measured | undefined>(() => initial(url));
  /* 読めなかった品・子の絵。そのものだけ出さない（体は出す） */
  const [carryBad, setCarryBad] = useState<string | null>(null);
  const [petBad, setPetBad] = useState<string | null>(null);
  /* 子の絵の大きさ（枠の縦横比に使う）。測っている途中は undefined */
  const [petFit, setPetFit] = useState<Measured | undefined>(() => (pet ? initial(pet) : null));
  /* 読めなかったことを知らせるのは URL ごとに1回（測るほうと `<Image>` の両方が気づいても1回） */
  const told = useRef<string | null>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;
  const fail = useCallback(() => {
    if (told.current === url) return;
    told.current = url;
    onErrorRef.current?.(url);
  }, [url]);
  useEffect(() => {
    let alive = true;
    setFit(initial(url));
    measure(url).then((f) => {
      if (!alive) return;
      setFit(f);
      if (f === BROKEN) fail();
    });
    return () => {
      alive = false;
    };
  }, [url, fail]);
  useEffect(() => {
    if (!pet) {
      setPetFit(null);
      return;
    }
    let alive = true;
    setPetFit(initial(pet));
    measure(pet).then((f) => {
      if (alive) setPetFit(f);
    });
    return () => {
      alive = false;
    };
  }, [pet]);
  /* 品・子を重ねるか。測れた絵で、面の大きさがあって、その絵が読めているときだけ。子の側は品で決める
     （品の絵が読めなくても、子は跳ねない） */
  const measured = !!fit && fit !== BROKEN && width > 0 && height > 0;
  const holding = carry && carryBad !== carry.src ? carry : null;
  /* 子は、読めて大きさを測れた絵のときだけ（読めなかった子は出さない。名簿は読み直さない） */
  const petWant = !!pet && petBad !== pet && petFit !== BROKEN && petFit !== null;
  const petAt: PetAt | null =
    petWant && petFit ? { side: petSide(carry ?? null), ar: petFit.natW / petFit.natH } : null;
  const worn = measured && (holding || petAt) ? fitWear(fit, holding, petAt, width, height) : null;
  const contentH = worn
    ? worn.content.height
    : fit && fit !== BROKEN && width > 0 && height > 0 ? fitContent(fit, width, height).content.height : null;
  useEffect(() => {
    onContent?.(contentH);
    // 高さが変わったときだけ知らせる
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [contentH]);
  // 読めなかった絵は出さない（壊れた絵の枠を配信に出さない）
  if (fit === BROKEN) return null;
  // 面の大きさがまだ分からない（画面の外で描いている）ときは、今までどおり箱いっぱいに収める
  if (width <= 0 || height <= 0) {
    return (
      <Image
        source={{ uri: url }}
        resizeMode="contain"
        onError={fail}
        style={{ position: "absolute", left: 0, top: 0, width: "100%", height: "100%" }}
      />
    );
  }
  // 測り終わるまで出さない（先に外枠で出すと、測れた瞬間に絵が跳ぶ）。温めてあるので一瞬。子の絵も同じ
  if (fit === undefined || (petWant && petFit === undefined)) return null;
  /* 測れなかった絵は外枠で収める（上の辺を四角の上に）。中身は外枠いっぱいとみなす */
  const at = worn
    ? worn
    : fit
      ? fitContent(fit, width, height)
      : { img: { left: 0, top: 0, width, height }, content: { left: 0, top: 0, width, height } };
  const carryAt = worn?.carry ?? null;
  const petRect = worn?.pet ?? null;
  return (
    <>
      <Image
        source={{ uri: url }}
        resizeMode={fit ? "stretch" : "contain"}
        onError={fail}
        style={{ position: "absolute", ...at.img }}
      />
      {/* 連れて歩く子。持ち主の足の**前**（後ろに回すと、持ち主を向いた子の顔が足に隠れる）。絵は右向きなので、
          右に立つときだけ左右を返す。枠は子の絵の縦横比そのまま */}
      {petRect && petAt && pet ? (
        <img
          src={pet}
          alt=""
          aria-hidden
          data-pet={petAt.side}
          onError={() => setPetBad(pet)}
          style={{
            position: "absolute",
            ...petRect,
            objectFit: "contain",
            transform: petAt.side === "right" ? "scaleX(-1)" : undefined,
            pointerEvents: "none",
          }}
        />
      ) : null}
      {carryAt && holding && !holding.photo ? (
        <Image
          testID={holding.src.startsWith("/game/dish/") ? "held-dish" : "held-item"}
          source={{ uri: holding.src }}
          resizeMode="contain"
          onError={() => setCarryBad(holding.src)}
          /* 向き（#1979）。傾けず返さない品には何も足さない */
          style={{ position: "absolute", ...carryAt, ...turnRn(holding) }}
        />
      ) : null}
      {/* 外食・名所の写真は、白い縁の1枚にして持つ（品の正方形いっぱい。写真は縁の中を覆う） */}
      {carryAt && holding && holding.photo ? (
        <div
          data-held="photo"
          aria-hidden
          style={{
            position: "absolute",
            ...carryAt,
            transform: turnCss(holding),
            boxSizing: "border-box",
            padding: `${carryAt.width * PHOTO_EDGE}px ${carryAt.width * PHOTO_EDGE}px ${carryAt.width * PHOTO_EDGE_BOTTOM}px`,
            background: "#fffdf8",
            border: "1px solid rgba(60, 40, 20, 0.22)",
            borderRadius: carryAt.width * 0.03,
            pointerEvents: "none",
          }}
        >
          <img
            src={holding.src}
            alt=""
            onError={() => setCarryBad(holding.src)}
            style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }}
          />
        </div>
      ) : null}
      <div data-char="content" aria-hidden style={{ position: "absolute", ...at.content, pointerEvents: "none" }} />
      {carryAt ? <div data-char="held" aria-hidden style={{ position: "absolute", ...carryAt, pointerEvents: "none" }} /> : null}
      {petRect ? <div data-char="pet" aria-hidden style={{ position: "absolute", ...petRect, pointerEvents: "none" }} /> : null}
    </>
  );
};
