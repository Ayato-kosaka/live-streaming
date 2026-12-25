/**
 * **絵の中身を測って、箱に置く。**（着せ替えの見本と、アラートでの見え方。VU-35）
 *
 * アラート（`app/alertbox/components/CharFit.tsx`）と**同じ測り方・同じ置き方**を、ブラウザの部品で使う。
 * アラートは react-native の部品なので、ここから読めない。式（`wearUnion`・`heldRect`・`petBox`）は
 * `site/lib/held.ts` の1か所を両方が読み、ここは測る手順と `fitContent`・`fitWear` の写しだけを持つ。
 *
 * - 測る: 絵を 256px 以下に縮めて、不透明（α>24）の外接矩形を割合で取る。縮めたぶんの1画素を外へ
 * - 画素を読ませてもらえない置き場は、許し無しで読み直して外枠を中身とみなす。読めない絵は `null`（覚えない）
 * - `fitWear`: 体・品・子を合わせた範囲（`wearUnion`）を箱に収める。アラートの置き方そのもの
 * - `fitBody`: 体だけを箱に収め、足を床に付ける（大きな見本。品を指で動かしても体が跳ねない）
 */

import { useEffect, useState } from "react";
import { heldRect, petBox, wearUnion, type PetAt, type Turn } from "@/lib/held";

export type Box = { x: number; y: number; w: number; h: number };
/** 絵の大きさ（px）と、中身の外接矩形（割合） */
export type Fit = { natW: number; natH: number; box: Box };
export type Rect = { left: number; top: number; width: number; height: number };

const cache = new Map<string, Fit>();
const pending = new Map<string, Promise<Fit | null>>();

/** 絵を読んで、中身の外接矩形を測る（アラートの `measure` と同じ手順）。読めなければ null */
export function measure(url: string): Promise<Fit | null> {
  const hit = cache.get(url);
  if (hit) return Promise.resolve(hit);
  const p0 = pending.get(url);
  if (p0) return p0;
  const p = new Promise<Fit | null>((resolve) => {
    if (typeof document === "undefined") return resolve(null);
    const img = new window.Image();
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
          if (x1 >= x0 && y1 >= y0) {
            const l = Math.max(0, (x0 - 1) / w);
            const t = Math.max(0, (y0 - 1) / h);
            box = { x: l, y: t, w: Math.min(1, (x1 + 2) / w) - l, h: Math.min(1, (y1 + 2) / h) - t };
          }
        }
      } catch {
        /* 画素を読ませてもらえない絵は、外枠を中身とみなす */
      }
      const fit = { natW, natH, box };
      cache.set(url, fit);
      resolve(fit);
    };
    img.onerror = () => {
      const plain = new window.Image();
      plain.onload = () => {
        const fit = { natW: plain.naturalWidth || 1, natH: plain.naturalHeight || 1, box: { x: 0, y: 0, w: 1, h: 1 } };
        cache.set(url, fit);
        resolve(fit);
      };
      plain.onerror = () => resolve(null);
      plain.src = url;
    };
    img.src = url;
  });
  pending.set(url, p);
  return p.finally(() => pending.delete(url));
}

/**
 * 絵を測る。測っている途中は undefined、読めなければ null。
 * @param url 絵（無ければ null を返す）
 */
export function useFit(url: string | null): Fit | null | undefined {
  const [got, setGot] = useState<{ url: string; fit: Fit | null } | null>(() => (url && cache.has(url) ? { url, fit: cache.get(url)! } : null));
  useEffect(() => {
    if (!url) return;
    let alive = true;
    void measure(url).then((fit) => {
      if (alive) setGot({ url, fit });
    });
    return () => {
      alive = false;
    };
  }, [url]);
  if (!url) return null;
  return got && got.url === url ? got.fit : undefined;
}

/** 中身の矩形が (aw × ah) に収まる置き方（アラートの `fitContent` と同じ。縦も横も真ん中） */
export function fitContent(fit: Fit, aw: number, ah: number): { img: Rect; content: Rect } {
  const cw = fit.box.w * fit.natW;
  const ch = fit.box.h * fit.natH;
  const s = Math.max(0, Math.min(aw / cw, ah / ch));
  const cl = (aw - cw * s) / 2;
  const ct = (ah - ch * s) / 2;
  return {
    img: { left: cl - fit.box.x * fit.natW * s, top: ct - fit.box.y * fit.natH * s, width: fit.natW * s, height: fit.natH * s },
    content: { left: cl, top: ct, width: cw * s, height: ch * s },
  };
}

/** 絵の矩形（px）から、品の正方形と子の矩形を出す */
function partsAt(fit: Fit, img: Rect, carry: ({ x: number; y: number; s: number } & Turn) | null, pet: PetAt | null) {
  const ar = fit.natW / fit.natH;
  const body0 = [fit.box.x, fit.box.y, fit.box.w, fit.box.h] as const;
  const r = carry ? heldRect({ dish: "", ...carry }, img.width, img.height) : null;
  const p = pet ? petBox(body0, ar, pet.side, pet.ar) : null;
  return {
    carry: r ? { left: img.left + r.x, top: img.top + r.y, width: r.w, height: r.h } : null,
    pet: p ? { left: img.left + p[0] * img.width, top: img.top + p[1] * img.height, width: p[2] * img.width, height: p[3] * img.height } : null,
  };
}

/**
 * 体・品・子を合わせた範囲で箱に収める（アラートの `fitWear` と同じ式）。
 * @param fit 体の絵
 * @param carry 品の位置と大きさ（無ければ null）
 * @param pet 子の側と絵の縦横比（連れていなければ null）
 * @param aw 箱の幅
 * @param ah 箱の高さ
 */
export function fitWear(fit: Fit, carry: ({ x: number; y: number; s: number } & Turn) | null, pet: PetAt | null, aw: number, ah: number) {
  const ar = fit.natW / fit.natH;
  const body0 = [fit.box.x, fit.box.y, fit.box.w, fit.box.h] as const;
  const [x, y, w, h] = wearUnion(body0, ar, carry, pet);
  const at = fitContent({ ...fit, box: { x, y, w, h } }, aw, ah);
  return { img: at.img, ...partsAt(fit, at.img, carry, pet) };
}

/**
 * 体だけで箱に収め、足を床（箱の下）に付ける。品と子は体に合わせて置き、箱からはみ出してよい。
 * 品を指で動かしているあいだも、体の大きさと位置は変わらない。
 * @param fit 体の絵
 * @param carry 品の位置と大きさ（無ければ null）
 * @param pet 子の側と絵の縦横比
 * @param aw 箱の幅
 * @param ah 箱の高さ
 */
export function fitBody(fit: Fit, carry: ({ x: number; y: number; s: number } & Turn) | null, pet: PetAt | null, aw: number, ah: number) {
  const at = fitContent(fit, aw, ah);
  const drop = ah - (at.content.top + at.content.height);
  const img = { ...at.img, top: at.img.top + drop };
  return { img, ...partsAt(fit, img, carry, pet) };
}
