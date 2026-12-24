/**
 * @jest-environment jsdom
 */

/**
 * 投げ銭のアラートに、Ver.4 の着せ替え（手に持つ品と、連れて歩く子）を重ねる（VU-36・V-A06-1・V-C09-4）。
 * 重ね方の式は `site/lib/held.ts` の1か所、描くのは `components/CharFit.tsx`。
 *
 *   npx jest app/alertbox/__tests__/wear4.test.tsx
 *
 * 守りたいもの:
 *   W1 絵の道は目録（`site/public/game/art.json`）と同じ（料理・珍品・子）
 *   W2 名簿の品は、形の崩れたもの・外の道の写真・幅の外を重ねない
 *   W3 Ver.4 が写した人は Ver.4 の品と子、まだの人はいまの版の料理（R55）。Ver.4 で外した人に古い料理を戻さない
 *   W4 箱に収める範囲は体・品・子の全部（箱からはみ出さない）。子は体の足もとの横・体の背の 0.4・品と反対の側・
 *      枠は子の絵の縦横比そのまま（余白のぶん体を縮めない）
 *   W5 **持たせていない人・料理だけの人は、前と1画素も変わらない**（前の式と同じ答え）
 *   W6 子の絵は迎えられる子だけ
 *   R1〜R4 本物の `CharFit` を描いて、要素と置き場を見る（持たない人は前と同じ2つの要素だけ・料理は前の式の四角・
 *   子は持ち主の足の前・子の絵を測り終わるまで全体を出さない・写真は白い縁の1枚）
 *
 * ## 対照
 *
 * W1〜W6 は、`site/lib/held.ts` の守りを1つずつ字で外した写し（TypeScript で剥がして読み込む）でも回し、
 * **狙った確かめだけが落ちる**ことを見る（`docs/island-standards.md` §15）。R は、比べる道具が違いを言えること
 * （子を連れると体の置き方が変わる）を対照に置く。
 */
import * as fs from "fs";
import * as path from "path";
import * as ts from "typescript";
import React from "react";
import renderer, { act } from "react-test-renderer";
import * as real from "@/site/lib/held";
import { PETS } from "@/site/content/game";
import { CharFit, fitContent, fitWear } from "../components/CharFit";

type Held4 = typeof real;
type Box4 = [number, number, number, number];

const HELD_TS = path.join(__dirname, "../../../site/lib/held.ts");
const ART = JSON.parse(fs.readFileSync(path.join(__dirname, "../../../site/public/game/art.json"), "utf8")) as Record<
  string,
  { src: string }
>;

/** `site/lib/held.ts` を、字を1か所差し替えて読み込む（対照）。差し替えが当たらなければ投げる */
function heldWith(patch: [string, string] | null): Held4 {
  let src = fs.readFileSync(HELD_TS, "utf8");
  if (patch) {
    if (!src.includes(patch[0])) throw new Error(`外す字が無い: ${patch[0]}`);
    src = src.split(patch[0]).join(patch[1]);
  }
  const js = ts.transpileModule(src, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const mod = { exports: {} as Record<string, unknown> };
  const req = (id: string) =>
    id === "../content/game" ? require("@/site/content/game") : id === "./heldBox" ? require("@/site/lib/heldBox") : require(id);
  new Function("require", "exports", "module", js)(req, mod.exports, mod);
  return mod.exports as unknown as Held4;
}

/** 体の形（枠に対する割合）。縦長・横長・余白の多い・枠いっぱい */
const BODIES: Box4[] = [
  [0.25, 0.1, 0.5, 0.857],
  [0.05, 0.3, 0.9, 0.4],
  [0.075, 0.673, 0.236, 0.297],
  [0, 0, 1, 1],
];
const ARS = [1000 / 1400, 1024 / 400, 1, 400 / 1254];
const CARRIES = [
  null,
  { x: 0.72, y: 0.58, s: 0.32 },
  { x: 1, y: 0.5, s: 0.6 },
  { x: 0, y: 0, s: 0.6 },
  { x: 0.3, y: 0.6, s: 0.15 },
];
/** 子の絵の縦横比（いまの子の絵の 0.76〜1.48 と、読めないときの代わり 1 を挟む） */
const PET_ARS = [121 / 160, 157 / 160, 1, 237 / 160];
const near = (a: number, b: number) => Math.abs(a - b) < 1e-9;
const sameBox = (a: readonly number[], b: readonly number[]) => a.length === b.length && a.every((v, i) => v === b[i]);
/** a が b を含む（割合。誤差ぶんだけゆるく） */
const holds = (a: Box4, b: readonly number[]) =>
  a[0] <= b[0] + 1e-9 && a[1] <= b[1] + 1e-9 && a[0] + a[2] >= b[0] + b[2] - 1e-9 && a[1] + a[3] >= b[1] + b[3] - 1e-9;

/* ================================================================ 確かめ（W） */

type Check = { name: string; run: (m: Held4) => true | string };
const checks: Check[] = [
  {
    name: "W1 絵の道は目録と同じ（料理・珍品・子）",
    run: (m) => {
      for (const [k, v] of Object.entries(ART)) {
        if (v.src.startsWith("/game/dish/") && m.dish4Src(k) !== v.src) return `料理 ${k}: ${m.dish4Src(k)} ≠ ${v.src}`;
        if (/^rare-/.test(k) && m.rareSrc(k) !== v.src) return `珍品 ${k}: ${m.rareSrc(k)} ≠ ${v.src}`;
      }
      for (const p of PETS) {
        const want = ART[p.art]?.src;
        if (!want || m.petSrc(p.id) !== want) return `子 ${p.id}: ${m.petSrc(p.id)} ≠ ${want}`;
      }
      return true;
    },
  },
  {
    name: "W2 名簿の品は、崩れたもの・外の道の写真・幅の外を重ねない",
    run: (m) => {
      const at = { x: 0.6, y: 0.5, s: 0.3 };
      /* 絵の道そのものは W1 が目録と突き合わせる。ここは読み方だけ（道は同じ式から引く） */
      const ok = [
        [{ kind: "dish", recipe: "biryani" }, m.dish4Src("biryani"), false],
        [{ kind: "dish", recipe: "okonomiyaki" }, m.dish4Src("okonomiyaki"), false],
        [{ kind: "rare", art: "rare-gear" }, m.rareSrc("rare-gear"), false],
        [{ kind: "media", photo: "/guide/albania/tirana/food-byrek-400.webp" }, "/guide/albania/tirana/food-byrek-400.webp", true],
      ] as const;
      for (const [hold, src, photo] of ok) {
        const c = m.carryOf({ hold, ...at });
        if (!c || c.src !== src || c.photo !== photo || c.x !== 0.6) return `ふつうの品が読めない: ${JSON.stringify(hold)} → ${JSON.stringify(c)}`;
      }
      for (const hold of [
        { kind: "media", photo: "https://evil.example/x.webp" },
        { kind: "media", photo: "//evil.example/x.webp" },
        { kind: "media", photo: "/guide/../x.webp" },
        { kind: "media", photo: "/guide/x.webp?k=1" },
        { kind: "media", photo: "javascript:alert(1)" },
        { kind: "rare", art: "gear" },
        { kind: "dish", recipe: "../x" },
        { kind: "video", src: "/x.webp" },
      ]) {
        if (m.carryOf({ hold, ...at }) !== null) return `崩れた品を重ねる: ${JSON.stringify(hold)}`;
      }
      const hold = { kind: "rare", art: "rare-gear" };
      for (const bad of [{ ...at, s: 0.9 }, { ...at, s: 0.1 }, { ...at, x: 1.2 }, { y: 0.5, s: 0.3 }, null, "x"]) {
        if (m.carryOf(bad && typeof bad === "object" ? { hold, ...bad } : bad) !== null) return `幅の外・崩れた位置を重ねる: ${JSON.stringify(bad)}`;
      }
      return true;
    },
  },
  {
    name: "W3 Ver.4 が写した人は Ver.4 の品と子、まだの人はいまの版の料理。Ver.4 で外した人に古い料理を戻さない",
    run: (m) => {
      const held = { dish: "biryani", x: 0.72, y: 0.58, s: 0.32 };
      const v4 = m.wearOf({ held, wear4: { item: { hold: { kind: "rare", art: "rare-gear" }, x: 0.3, y: 0.6, s: 0.3 }, pet: "kuro" } });
      if (!v4.carry || v4.carry.src !== m.rareSrc("rare-gear") || !v4.pet || v4.pet !== m.petSrc("kuro")) return `Ver.4 の品と子にならない: ${JSON.stringify(v4)}`;
      const off = m.wearOf({ held, wear4: { item: null, pet: null } });
      if (off.carry !== null || off.pet !== null) return `Ver.4 で外したのに古い料理を描く: ${JSON.stringify(off)}`;
      for (const w4 of [undefined, null]) {
        const v3 = m.wearOf({ held, wear4: w4 });
        if (!v3.carry || v3.carry.src !== m.dishSrc("biryani") || v3.carry.photo || v3.carry.s !== 0.32 || v3.pet !== null)
          return `まだ写していない人に、いまの版の料理が出ない: ${JSON.stringify(v3)}`;
      }
      const none = m.wearOf({});
      return (none.carry === null && none.pet === null) || `何も無い人に何かを重ねる: ${JSON.stringify(none)}`;
    },
  },
  {
    name: "W4 箱に収める範囲は体・品・子の全部。子は体の足もとの横・背は体の 0.4・品と反対の側・枠は子の絵の縦横比",
    run: (m) => {
      for (const body of BODIES) {
        for (const ar of ARS) {
          for (const carry of CARRIES) {
           for (const pa of PET_ARS) {
            const side = m.petSide(carry);
            if (side !== (carry && carry.x < 0.5 ? "right" : "left")) return `子の側が違う: ${JSON.stringify(carry)} → ${side}`;
            const u = m.wearUnion(body, ar, carry, { side, ar: pa });
            const p = m.petBox(body, ar, side, pa);
            /* 枠の幅（割合 × 絵の枠の縦横比）÷ 高さ が子の絵の縦横比（contain の余白が無い） */
            if (!near((p[2] * ar) / p[3], pa)) return `子の枠が子の絵の縦横比でない: ${JSON.stringify({ ar, pa, p })}`;
            if (!holds(u, body) || !holds(u, p)) return `体か子が範囲の外: ${JSON.stringify({ body, ar, carry, u, p })}`;
            if (carry) {
              const r = m.heldRect({ dish: "", ...carry }, ar, 1);
              if (!holds(u, [r.x / ar, r.y, r.w / ar, r.h])) return `品が範囲の外: ${JSON.stringify({ body, ar, carry, u })}`;
            }
            if (!near(p[1] + p[3], body[1] + body[3])) return `子が足もとに立たない: ${JSON.stringify({ body, p })}`;
            if (!near(p[3], m.PET_SHARE * body[3])) return `子の背が体の ${m.PET_SHARE} でない: ${JSON.stringify({ body, p })}`;
            const touch = side === "left" ? p[0] + p[2] > body[0] && p[0] < body[0] : p[0] < body[0] + body[2] && p[0] + p[2] > body[0] + body[2];
            if (!touch) return `子が体の横に寄っていない: ${JSON.stringify({ body, side, p })}`;
           }
          }
        }
      }
      return true;
    },
  },
  {
    name: "W5 持たせていない人・料理だけの人は、前と同じ範囲（1画素も変わらない）",
    run: (m) => {
      for (const body of BODIES) {
        for (const ar of ARS) {
          if (!sameBox(m.wearUnion(body, ar, null, null), body)) return `何も持たない人の範囲が体と違う: ${JSON.stringify(body)}`;
          for (const carry of CARRIES) {
            if (!carry) continue;
            const was = real.heldUnion(body, { dish: "biryani", ...carry }, ar);
            if (!sameBox(m.wearUnion(body, ar, carry, null), was)) return `料理だけの人の範囲が前の式と違う: ${JSON.stringify({ body, carry })}`;
          }
        }
      }
      return true;
    },
  },
  {
    name: "W6 子の絵は迎えられる子だけ",
    run: (m) => {
      for (const bad of ["nope", "../pipo-castle", "", null, 3, "pet-kuro"]) {
        if (m.petSrc(bad) !== null) return `迎えられない子の絵を返す: ${JSON.stringify(bad)}`;
      }
      return true;
    },
  },
];

/** 対照: 外す字と、落ちるはずの確かめ */
const BREAKS: { why: string; patch: [string, string]; red: string[] }[] = [
  { why: "珍品の絵の置き場を間違える", patch: ["`/game/item/${art}.webp`", "`/game/rare/${art}.webp`"], red: ["W1"] },
  { why: "写真の道を確かめない", patch: ['h.kind === "media" && typeof h.photo === "string" && PHOTO_PATH.test(h.photo)', 'h.kind === "media" && typeof h.photo === "string"'], red: ["W2"] },
  { why: "幅（WEAR_RANGE）を確かめない", patch: ["if (!within(o.x, WEAR_RANGE.x) || !within(o.y, WEAR_RANGE.y) || !within(o.s, WEAR_RANGE.s)) return null;\n  return { src, photo", "return { src, photo"], red: ["W2"] },
  { why: "Ver.4 の写しを読まない（いつもいまの版の料理）", patch: ['if (w && typeof w === "object") {', "if (false) {"], red: ["W3"] },
  { why: "子を箱に収める範囲に入れない", patch: ["  if (!pet) return u;\n  const p = petBox", "  return u;\n  const p = petBox"], red: ["W4"] },
  { why: "子を足もとでなく体の上の端に立たせる", patch: ["const y = body[1] + body[3] - h;", "const y = body[1];"], red: ["W4"] },
  { why: "子の絵の縦横比を見ずに、いつも同じ幅の枠にする", patch: ["const w = (h * pa) / a;", "const w = (h * 1.5) / a;"], red: ["W4"] },
  { why: "何も持たない人の範囲を少し広げる", patch: ["([...body] as [number, number, number, number])", "([body[0], body[1], body[2], body[3] * 1.001] as [number, number, number, number])"], red: ["W5"] },
  { why: "迎えられない子にも絵を返す", patch: ['const def = typeof id === "string" ? findPet(id) : undefined;', 'const def = typeof id === "string" ? findPet(id) ?? { art: `pet-${id}` } : undefined;'], red: ["W6"] },
];

const failing = (m: Held4) =>
  checks
    .filter((c) => {
      try {
        return c.run(m) !== true;
      } catch {
        return true;
      }
    })
    .map((c) => c.name.split(" ")[0]);

describe("Ver.4 の品と子の重ね方（site/lib/held.ts）", () => {
  for (const c of checks) {
    it(c.name, () => {
      expect(c.run(real)).toBe(true);
    });
  }
  it("剥がして読み込んだ写し（細工なし）でも全部通る（対照の道具が本物と同じに動く）", () => {
    expect(failing(heldWith(null))).toEqual([]);
  });
  for (const b of BREAKS) {
    it(`対照: ${b.why} → ${b.red.join("・")} だけが落ちる`, () => {
      expect(failing(heldWith(b.patch))).toEqual(b.red);
    });
  }
  it("どの確かめにも対照がある", () => {
    for (const c of checks) expect(BREAKS.some((b) => b.red.includes(c.name.split(" ")[0]))).toBe(true);
  });
});

/* ================================================================ 本物の CharFit を描く（R） */

/** 前の版の料理の置き方（Ver.4 を足す前の `fitHeld`。1画素も変えないことの物差し） */
function oldFitHeld(fit: { natW: number; natH: number; box: { x: number; y: number; w: number; h: number } }, held: real.Held, aw: number, ah: number) {
  const [x, y, w, h] = real.heldUnion([fit.box.x, fit.box.y, fit.box.w, fit.box.h], held, fit.natW / fit.natH);
  const at = fitContent({ ...fit, box: { x, y, w, h } }, aw, ah);
  const r = real.heldRect(held, at.img.width, at.img.height);
  return { img: at.img, dish: { left: at.img.left + r.x, top: at.img.top + r.y, width: r.w, height: r.h } };
}

/** 絵を読んだことにする（jsdom は絵を読まない。中身は測れないので外枠いっぱい＝本番の「測れない絵」と同じ道） */
const NAT: Record<string, [number, number]> = {
  "/c/tall.webp": [1000, 1400],
  "/c/wide.webp": [1024, 400],
  "/game/pet/kuro.webp": [237, 160],
  "/game/pet/pipo-castle.webp": [157, 160],
};
/** 絵が届くまでの時間（ms）。既定は次の一巡。子の絵を遅らせて「測り終わるまで出さない」を見る */
const DELAY: Record<string, number> = {};
beforeAll(() => {
  class FakeImage {
    onload: (() => void) | null = null;
    onerror: (() => void) | null = null;
    naturalWidth = 0;
    naturalHeight = 0;
    crossOrigin = "";
    set src(v: string) {
      const n = NAT[v];
      setTimeout(() => {
        if (!n) return this.onerror?.();
        [this.naturalWidth, this.naturalHeight] = n;
        this.onload?.();
      }, DELAY[v] ?? 0);
    }
  }
  (window as unknown as { Image: unknown }).Image = FakeImage;
  /* jsdom は canvas を持たない（本番の「画素を読めない絵」と同じく、外枠を中身とみなす道へ） */
  HTMLCanvasElement.prototype.getContext = (() => null) as unknown as HTMLCanvasElement["getContext"];
});

type Node = renderer.ReactTestRendererJSON;
async function draw(el: React.ReactElement, waitMs = 5): Promise<Node[]> {
  let r: renderer.ReactTestRenderer | null = null;
  await act(async () => {
    r = renderer.create(el);
  });
  await act(async () => {
    await new Promise((ok) => setTimeout(ok, waitMs));
  });
  const out = r!.toJSON();
  return out === null ? [] : Array.isArray(out) ? out : [out];
}
const styleOf = (n: Node) => {
  const s = n.props.style;
  return (Array.isArray(s) ? Object.assign({}, ...s.flat(4).filter(Boolean)) : s) as Record<string, unknown>;
};
const box = (n: Node) => {
  const s = styleOf(n);
  return { left: s.left as number, top: s.top as number, width: s.width as number, height: s.height as number };
};
const inside = (c: { left: number; top: number; width: number; height: number }, aw: number, ah: number) =>
  c.left >= -1e-6 && c.top >= -1e-6 && c.left + c.width <= aw + 1e-6 && c.top + c.height <= ah + 1e-6;
const FULL = (u: string) => ({ natW: NAT[u][0], natH: NAT[u][1], box: { x: 0, y: 0, w: 1, h: 1 } });
const W = 436;
const H = 600;

describe("本物の CharFit", () => {
  it("R1 品も子も無い人は、前と同じ2つの要素だけ（絵と体の印）。絵の置き方は前の式のまま", async () => {
    const out = await draw(<CharFit url="/c/tall.webp" width={W} height={H} carry={null} pet={null} />);
    expect(out.map((n) => n.type)).toEqual(["Image", "div"]);
    expect(box(out[0])).toEqual(fitContent(FULL("/c/tall.webp"), W, H).img);
    expect(out[1].props["data-char"]).toBe("content");
  });

  it("R2 いまの版の料理だけの人は、前と同じ要素・同じ四角（料理は前の式の四角に1枚）", async () => {
    const held = { dish: "biryani", x: 1, y: 0.5, s: 0.6 };
    const w = real.wearOf({ held });
    const out = await draw(<CharFit url="/c/tall.webp" width={W} height={H} carry={w.carry} pet={w.pet} />);
    const was = oldFitHeld(FULL("/c/tall.webp"), held, W, H);
    expect(out.map((n) => n.type)).toEqual(["Image", "Image", "div", "div"]);
    expect(box(out[0])).toEqual(was.img);
    expect(out[1].props.testID).toBe("held-dish");
    expect(box(out[1])).toEqual(was.dish);
    expect(out[3].props["data-char"]).toBe("held");
  });

  it("R3 子は持ち主の足の前・足もと・品と反対の側で持ち主を向く。枠は子の絵の縦横比。体・品・子は箱からはみ出さない。体の印は体のまま", async () => {
    const cases: [string, real.Carry | null, "left" | "right", string][] = [
      ["/c/tall.webp", { src: "/game/item/rare-gear.webp", photo: false, x: 0.75, y: 0.6, s: 0.3 }, "left", "/game/pet/kuro.webp"],
      ["/c/wide.webp", { src: "/game/item/rare-gear.webp", photo: false, x: 0.2, y: 0.6, s: 0.3 }, "right", "/game/pet/pipo-castle.webp"],
      ["/c/tall.webp", null, "left", "/game/pet/pipo-castle.webp"],
    ];
    for (const [url, carry, side, petUrl] of cases) {
      const out = await draw(<CharFit url={url} width={W} height={H} carry={carry} pet={petUrl} />);
      expect(out[0].type).toBe("Image");
      const pet = out[1];
      expect(pet.type).toBe("img");
      expect(pet.props["data-pet"]).toBe(side);
      expect(styleOf(pet).transform).toBe(side === "right" ? "scaleX(-1)" : undefined);
      const at = fitWear(FULL(url), carry, { side, ar: NAT[petUrl][0] / NAT[petUrl][1] }, W, H);
      expect(at.pet!.width / at.pet!.height).toBeCloseTo(NAT[petUrl][0] / NAT[petUrl][1]);
      expect(box(pet)).toEqual(at.pet);
      const content = out.find((n) => n.props["data-char"] === "content")!;
      expect(box(content)).toEqual(at.content);
      expect(at.content.width / at.content.height).toBeCloseTo(at.img.width / at.img.height);
      for (const r of [at.content, at.pet!, ...(at.carry ? [at.carry] : [])]) expect(inside(r, W, H)).toBe(true);
      expect(at.pet!.top + at.pet!.height).toBeCloseTo(at.content.top + at.content.height);
    }
  });

  it("R4 写真は白い縁の1枚（中に写真）、珍品は絵を1枚", async () => {
    const photo = { src: "/guide/a/b-400.webp", photo: true, x: 0.7, y: 0.6, s: 0.34 };
    const out = await draw(<CharFit url="/c/tall.webp" width={W} height={H} carry={photo} pet={null} />);
    const frame = out.find((n) => n.props["data-held"] === "photo")!;
    expect(frame.type).toBe("div");
    expect(box(frame)).toEqual(fitWear(FULL("/c/tall.webp"), photo, null, W, H).carry);
    const inner = (frame.children as Node[])[0];
    expect(inner.type).toBe("img");
    expect(inner.props.src).toBe(photo.src);
    const rare = await draw(
      <CharFit url="/c/tall.webp" width={W} height={H} carry={{ ...photo, src: "/game/item/rare-gear.webp", photo: false }} pet={null} />
    );
    expect(rare.find((n) => n.props.testID === "held-item")).toBeTruthy();
    expect(rare.find((n) => n.props["data-held"] === "photo")).toBeUndefined();
  });

  it("R4b 品の傾きと左右の反転（#1979）は、写真にも珍品にも掛かる。向きの無い品には transform を付けない", async () => {
    const at = { src: "/guide/a/b-400.webp", photo: true, x: 0.7, y: 0.6, s: 0.34 };
    const gear = { ...at, src: "/game/item/rare-gear.webp", photo: false };
    const one = async (carry: typeof at & { r?: number; f?: boolean }) =>
      (await draw(<CharFit url="/c/tall.webp" width={W} height={H} carry={carry} pet={null} />)).find(
        (n) => n.props["data-held"] === "photo" || n.props.testID === "held-item"
      )!;
    expect(styleOf(await one(at)).transform).toBeUndefined();
    expect(styleOf(await one(gear)).transform).toBeUndefined();
    expect(styleOf(await one({ ...at, r: -45, f: true })).transform).toBe("rotate(-45deg) scaleX(-1)");
    expect(styleOf(await one({ ...gear, r: -45, f: true })).transform).toEqual([{ rotate: "-45deg" }, { scaleX: -1 }]);
  });

  it("R5 子の絵を測り終わるまでは全体を出さない（体だけ先に出して、子が来た瞬間に縮ませない）。読めない子は出さず、体は出す", async () => {
    DELAY["/game/pet/kuro-bell.webp"] = 60;
    NAT["/game/pet/kuro-bell.webp"] = [171, 160];
    try {
      const early = await draw(<CharFit url="/c/tall.webp" width={W} height={H} carry={null} pet="/game/pet/kuro-bell.webp" />);
      expect(early).toEqual([]);
      const late = await draw(<CharFit url="/c/tall.webp" width={W} height={H} carry={null} pet="/game/pet/kuro-bell.webp" />, 120);
      expect(late.map((n) => n.type)).toEqual(["Image", "img", "div", "div"]);
    } finally {
      delete DELAY["/game/pet/kuro-bell.webp"];
    }
    const gone = await draw(<CharFit url="/c/tall.webp" width={W} height={H} carry={null} pet="/game/pet/nope.webp" />);
    expect(gone.map((n) => n.type)).toEqual(["Image", "div"]);
    expect(box(gone[0])).toEqual(fitContent(FULL("/c/tall.webp"), W, H).img);
  });

  it("対照: 比べる道具は違いを言える（子を連れると、体の置き方が持たない人と変わる）", async () => {
    const plain = await draw(<CharFit url="/c/tall.webp" width={W} height={H} carry={null} pet={null} />);
    const withPet = await draw(<CharFit url="/c/tall.webp" width={W} height={H} carry={null} pet="/game/pet/kuro.webp" />);
    expect(withPet.map((n) => n.type)).not.toEqual(plain.map((n) => n.type));
    expect(box(withPet[0])).not.toEqual(box(plain[0]));
  });
});
