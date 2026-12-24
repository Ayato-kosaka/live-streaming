/**
 * 持たせた料理をアラートの絵に重ねる（決定の記録 0057・`docs/island-character.md` C-13）。
 *
 * - 名簿の `held` は `heldOf` を通る（幅の外・絵の無い料理は重ねない）
 * - 四角に収めるのは体と料理を合わせた範囲。**料理も体も、四角からはみ出さない**（字と重ねない）
 * - `data-char="content"` に置く体の矩形は、料理を持っても体のまま（顔の穴は顔を見る）
 * - 料理が体の中に収まるなら、置き方は持っていない人と1pxも変わらない
 *
 *   npx jest app/alertbox/__tests__/held.test.ts
 */
import { fitContent, fitHeld } from "../components/CharFit";
import { toViewers } from "../matching.utils";
import { heldOf, heldRect } from "@/site/lib/held";
import type { AlertboxCharacter } from "../types";

type R = { left: number; top: number; width: number; height: number };
const inside = (c: R, aw: number, ah: number) =>
  c.left >= -1e-6 && c.top >= -1e-6 && c.left + c.width <= aw + 1e-6 && c.top + c.height <= ah + 1e-6;

const one = (held: unknown): AlertboxCharacter => ({
  id: "c-sample",
  emoji: "",
  channelName: "@sample",
  aliases: ["さんぷる"],
  plain: { full: "https://storage.example.test/c-sample/plain-full.webp", sizes: {}, w: null, h: null },
  scene: null,
  held,
});

describe("名簿の料理", () => {
  it("ふつうの値は、名前ごとの並びのどれにも乗る", () => {
    const v = toViewers([one({ dish: "biryani", x: 0.72, y: 0.58, s: 0.32 })], heldOf);
    expect(v).toHaveLength(2);
    for (const x of v) expect(x.held).toEqual({ dish: "biryani", x: 0.72, y: 0.58, s: 0.32 });
  });
  it("幅の外・絵の無い料理・欄が無いときは重ねない", () => {
    expect(toViewers([one({ dish: "biryani", x: 0.72, y: 0.58, s: 0.9 })], heldOf)[0].held).toBeNull();
    expect(toViewers([one({ dish: "nope", x: 0.72, y: 0.58, s: 0.32 })], heldOf)[0].held).toBeNull();
    expect(toViewers([one(undefined)], heldOf)[0].held).toBeNull();
    expect(toViewers([one(null)], heldOf)[0].held).toBeNull();
  });
});

describe("料理を持った絵の置き方", () => {
  /* 縦長の体（1000×1400 の台紙の真ん中に 500×1200） */
  const fit = { natW: 1000, natH: 1400, box: { x: 0.25, y: 0.1, w: 0.5, h: 0.857 } };
  const boxes: [number, number][] = [[436, 600], [664, 900], [436, 160], [1080, 300]];

  it("端に置いた大きい料理でも、体も料理も四角からはみ出さない", () => {
    for (const held of [
      { dish: "biryani", x: 1, y: 0.5, s: 0.6 },
      { dish: "biryani", x: 0, y: 0, s: 0.6 },
      { dish: "biryani", x: 0.5, y: 1, s: 0.15 },
      { dish: "biryani", x: 0.72, y: 0.58, s: 0.32 },
    ]) {
      for (const [aw, ah] of boxes) {
        const at = fitHeld(fit, held, aw, ah);
        expect(inside(at.content, aw, ah)).toBe(true);
        expect(inside(at.dish, aw, ah)).toBe(true);
      }
    }
  });

  it("料理の位置は、絵の枠に対する割合（site/lib/held.ts と同じ式）", () => {
    const held = { dish: "biryani", x: 0.72, y: 0.58, s: 0.32 };
    const at = fitHeld(fit, held, 664, 900);
    const r = heldRect(held, at.img.width, at.img.height);
    expect(at.dish.left).toBeCloseTo(at.img.left + r.x);
    expect(at.dish.top).toBeCloseTo(at.img.top + r.y);
    expect(at.dish.width).toBeCloseTo(Math.min(at.img.width, at.img.height) * 0.32);
  });

  it("体の矩形は体のまま（料理で顔の位置が変わらない）", () => {
    const at = fitHeld(fit, { dish: "biryani", x: 1, y: 0.5, s: 0.6 }, 664, 900);
    expect(at.content.width / at.content.height).toBeCloseTo((0.5 * 1000) / (0.857 * 1400));
    expect(at.content.left).toBeCloseTo(at.img.left + 0.25 * at.img.width);
  });

  it("はみ出す料理のぶんだけ体は小さくなる。体の中の料理なら、持っていない人と1pxも変わらない", () => {
    const plain = fitContent(fit, 664, 900);
    const out = fitHeld(fit, { dish: "biryani", x: 1, y: 0.5, s: 0.6 }, 664, 900);
    expect(out.content.width).toBeLessThan(plain.content.width);
    const within = fitHeld(fit, { dish: "biryani", x: 0.5, y: 0.5, s: 0.15 }, 664, 900);
    expect(within.img).toEqual(plain.img);
    expect(within.content.left).toBeCloseTo(plain.content.left);
    expect(within.content.top).toBeCloseTo(plain.content.top);
    expect(within.content.width).toBeCloseTo(plain.content.width);
    expect(within.content.height).toBeCloseTo(plain.content.height);
  });

  it("傾けた料理も箱からはみ出さない（傾けた正方形を囲む範囲で収める。#1979）。0度は前と1pxも変わらない", () => {
    const held = { dish: "biryani", x: 1, y: 0.5, s: 0.6 };
    const at = fitHeld(fit, { ...held, r: 45, f: true }, 664, 900);
    const more = (at.dish.width * (Math.SQRT2 - 1)) / 2;
    const box = { left: at.dish.left - more, top: at.dish.top - more, width: at.dish.width + more * 2, height: at.dish.height + more * 2 };
    expect(inside(box, 664, 900)).toBe(true);
    expect(fitHeld(fit, { ...held, r: 0, f: false }, 664, 900)).toEqual(fitHeld(fit, held, 664, 900));
  });
});
