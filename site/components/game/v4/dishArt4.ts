/**
 * **お店の料理の小さな絵。**（看板・窓・図鑑の影。VU-103 の「看板の3つの面」・V-C04-13）
 *
 * 1つの形から、色つきの絵と影絵の両方を作る（看板の影絵に色がついたとき、同じ料理だと分かるように）。島の中は `world/gourmet/shop.ts`
 * が Pixi で、図鑑は `dishUrl4` の絵で描く。まだ会っていない料理は、名前も形も口が返さないので、ふたをかぶせた皿（`?`）で描く
 *
 * **影絵は、外の形だけにしない。** 茶色1色で塗りつぶすと、皿に積んだ料理はどれも山に見え、別の物（汚い物）の形にも見える。中の境目
 * （ロールの重なり・生地の層・穴）を、明るい筋（`c`）で残し、何の料理かが影のままでも分かるようにする
 */

/** 塗り1つ。`f` 塗る色・`s` 線の色・`w` 線の太さ・`o` 茶のふちどり。`thin` は影絵では塗らない細かい所。
 *  `c` は影絵のときだけの、明るい筋の太さ（`d` の線をなぞる） */
export type Ink4 = { d: string; f?: string; s?: string; w?: number; o?: 1; thin?: 1; c?: number };

const n = (v: number) => +v.toFixed(2);
const oval = (x: number, y: number, a: number, b = a) => `M${n(x - a)} ${n(y)}A${a} ${b} 0 1 0 ${n(x + a)} ${n(y)}A${a} ${b} 0 1 0 ${n(x - a)} ${n(y)}Z`;
const bar = (x: number, y: number, w: number, h: number, r: number) =>
  `M${n(x + r)} ${y}H${n(x + w - r)}Q${n(x + w)} ${y} ${n(x + w)} ${n(y + r)}V${n(y + h - r)}Q${n(x + w)} ${n(y + h)} ${n(x + w - r)} ${n(y + h)}H${n(x + r)}Q${x} ${n(y + h)} ${x} ${n(y + h - r)}V${n(y + r)}Q${x} ${y} ${n(x + r)} ${y}Z`;
/** 斜めに置いた、俵形のロール1本（`x` はまん中） */
const roll = (x: number) => `M${n(x + 0.2)} -4.2Q${n(x + 3.4)} -5.2 ${n(x + 3.2)} -1.6L${n(x + 1.8)} 5.4Q${n(x + 0.9)} 8.2 ${n(x - 1.6)} 7.4Q${n(x - 3.6)} 6.6 ${n(x - 3)} 3.8L${n(x - 1.8)} -2.2Q${n(x - 1.3)} -3.8 ${n(x + 0.2)} -4.2Z`;
const PLATE: Ink4 = { d: oval(0, 7, 11.2, 3), f: "#fffaf0", o: 1 };
/** 鉢（`y` はふちの高さ） */
const bowl = (y: number, c: string, soup: string): Ink4[] => [
  { d: `M-10 ${y}Q-8.6 10 0 10Q8.6 10 10 ${y}Z`, f: c, o: 1 },
  { d: oval(0, y, 10, 3.2), f: soup, o: 1 },
];

/** 料理 → 絵（まん中が原点、幅24）。在庫の料理は全部ここに在る（自己テストが突き合わせる） */
export const DISH_ART4: Readonly<Record<string, readonly Ink4[]>> = {
  "?": [PLATE, { d: "M-9 6Q-9 -5.4 0 -5.4Q9 -5.4 9 6Z", f: "#cfd8df", o: 1 }, { d: oval(0, -7.2, 1.9), f: "#eef3f6", o: 1 }, { d: "M-6 2Q-5.4 -2 -2 -3.2", s: "#ffffff", w: 1.4, thin: 1 }],
  sufllaqe: [
    { d: bar(-4.6, -11, 2.4, 9, 0.8), f: "#ffd75e", o: 1 },
    { d: bar(-1.2, -12, 2.4, 10, 0.8), f: "#ffd75e", o: 1 },
    { d: bar(2.2, -10.6, 2.4, 9, 0.8), f: "#ffd75e", o: 1 },
    { d: oval(-4, -3.6, 3.2), f: "#a85a2c", o: 1 },
    { d: oval(0.4, -4, 3.4), f: "#e0523a", o: 1 },
    { d: oval(4.4, -3.4, 3), f: "#7fb24a", o: 1 },
    { d: "M-7.4 -2.4Q0 1 7.4 -2.4L2.8 11Q0 12 -2.8 11Z", f: "#f1c98a", o: 1 },
    { d: "M-7.2 -2.2Q0 1.2 7.2 -2.2", c: 1.2 },
    { d: "M-5.6 3.2L5.4 3.2L2.8 11Q0 12 -2.8 11Z", f: "#fff6e2", o: 1 },
    { d: "M-4.6 3.4H4.6", c: 1.2 },
  ],
  byrek: [
    PLATE,
    { d: "M-10 5.6L-10 -0.6L3.4 -7.4L10 0V5.6Z", f: "#e9a545", o: 1 },
    { d: "M-10 -0.6L3.4 -7.4L10 0Z", f: "#ffcf73", o: 1 },
    { d: "M-9.4 1.8H9.4M-9.4 3.8H9.4", s: "#fff0c0", w: 0.9, thin: 1, c: 1.2 },
    { d: "M-9.4 -0.5H9.4", c: 1.2 },
  ],
  qofte: [
    ...bowl(-1, "#c8452f", "#f0a04a"),
    { d: oval(-4.4, -3, 3.2), f: "#9a5a33", o: 1 },
    { d: oval(4.2, -3, 3.2), f: "#9a5a33", o: 1 },
    { d: oval(-0.1, -4.4, 3.4), f: "#ad6a3e", o: 1, c: 1.1 },
    { d: "M-9 0Q0 3.4 9 0", c: 1.2 },
    { d: oval(1.4, -6, 0.8), f: "#7fb24a", thin: 1 },
  ],
  kebapi: [
    PLATE,
    { d: bar(-9, 1.6, 18, 4.4, 2.2), f: "#8f4a26", o: 1 },
    { d: bar(-7.6, -2.8, 16, 4.4, 2.2), f: "#a5582e", o: 1 },
    { d: bar(-8.4, -7.2, 15.4, 4.4, 2.2), f: "#b4663a", o: 1 },
    { d: "M-4 -5.8V-4.2M0 -5.8V-4.2M-2 -1.4V0.2M3 -1.4V0.2M-4 3V4.6M2 3V4.6", s: "#5a2a12", w: 1.1, thin: 1, c: 1.2 },
    { d: "M-7.4 1.6H7.2M-6.4 -2.8H5.8M-7.6 6.2H7.6", c: 1.3 },
  ],
  tavche: [
    { d: oval(-10.6, 1.4, 2), f: "#b0562c", o: 1 },
    { d: oval(10.6, 1.4, 2), f: "#b0562c", o: 1 },
    ...bowl(-1.6, "#b0562c", "#e0703a"),
    { d: oval(-5, -2.2, 1.8, 1.2), f: "#fbe6b4", o: 1, c: 1.1 },
    { d: oval(-0.6, -1, 1.8, 1.2), f: "#fbe6b4", o: 1, c: 1.1 },
    { d: oval(4.4, -2.2, 1.8, 1.2), f: "#fbe6b4", o: 1, c: 1.1 },
    { d: "M-1 -4.4Q3 -9 8.4 -9.4Q7 -5 1 -3.6Z", f: "#d8382c", o: 1, c: 0.8 },
  ],
  doner: [
    { d: bar(-0.9, -12, 1.8, 23, 0.9), f: "#b9bec6", o: 1 },
    { d: "M-7.6 -8.6Q0 -11 7.6 -8.6L6.6 -4.4L6 0L4.2 4L2.6 8Q0 9 -2.6 8L-4.2 4L-6 0L-6.6 -4.4Z", f: "#b8683a", o: 1 },
    { d: "M-6.4 -5.2Q0 -3.4 6.4 -5.2M-5.6 -1Q0 0.6 5.6 -1M-4 3.2Q0 4.4 4 3.2", s: "#f0b070", w: 1.3, thin: 1, c: 1.3 },
    { d: oval(0, 10.6, 5.6, 1.6), f: "#8b929c", o: 1 },
  ],
  bakery: [
    { d: "M-11 5Q-12 -5.6 0 -6.4Q12 -5.6 11 5Q10.6 7.6 0 7.6Q-10.6 7.6 -11 5Z", f: "#e0953f", o: 1 },
    { d: "M-6.6 -3.4L-3.8 1.4M-1.2 -4.4L1.4 1M4.4 -3.8L6.8 1", s: "#ffe3a8", w: 2, thin: 1, c: 1.8 },
  ],
  "leca-chorba": [
    { d: "M4 -3L9.4 -11.4L11.4 -10.2L7 -1.6Z", f: "#c9ced6", o: 1 },
    ...bowl(-1, "#2f6fd0", "#e08a2e"),
    { d: oval(0, -1, 8.2, 2), c: 1 },
    { d: oval(-3.6, -1.4, 1.2, 0.8), f: "#ffd27a", thin: 1 },
    { d: oval(1, -0.4, 1.2, 0.8), f: "#ffd27a", thin: 1 },
    { d: oval(-0.4, -2.4, 1, 0.7), f: "#7fb24a", thin: 1 },
  ],
  sarmale: [
    { d: oval(0, 1.6, 12, 8.6), f: "#fffaf0", o: 1 },
    { d: oval(0, 1.8, 10, 6.8), f: "#e2703c", thin: 1 },
    { d: roll(-5.6), f: "#8fae52", o: 1, c: 1.3 },
    { d: roll(0), f: "#a3c063", o: 1, c: 1.3 },
    { d: roll(5.6), f: "#8fae52", o: 1, c: 1.3 },
    { d: "M-7.4 0.2L-3.4 -2M-1.8 0.2L2.2 -2M3.8 0.2L7.8 -2M-8 4.4L-4.2 2.2M-2.4 4.4L1.4 2.2M3.2 4.4L7 2.2", s: "#5f7e30", w: 0.9, thin: 1, c: 1 },
  ],
  banitsa: [
    { d: "M0 -10.4Q4 -11 6.6 -8Q10.6 -6 10.4 -1.6Q11.6 3 8 6Q6 10 1.4 9.8Q-3 11.4 -6.4 8Q-10.4 6 -10.2 1.4Q-11.4 -3.4 -7.6 -6.6Q-5 -10.8 0 -10.4Z", f: "#eda63e", o: 1 },
    { d: "M0.6 0.4Q2.6 -1.6 0 -2.8Q-3.6 -3.4 -4 0.4Q-3.6 4.6 1 4.8Q6.4 4 6.4 -1Q5.6 -6.8 -0.6 -7Q-7 -6.4 -7.4 -0.4", s: "#fff0bd", w: 1.5, thin: 1, c: 1.5 },
  ],
  mekitsa: [
    { d: oval(0, 0, 6.8), s: "#7a4215", w: 8.2 },
    { d: oval(0, 0, 6.8), s: "#eda24a", w: 6.2, thin: 1 },
    { d: "M-7.4 -4.4Q-3 -9 3 -8.2Q8 -6.8 8.2 -2Q6 0.4 4.6 -2.4Q2 -5 -1.6 -4.4Q-5 -2 -7.4 -4.4Z", f: "#ffffff", thin: 1 },
  ],
  papanasi: [
    { d: oval(-2.6, 0.6, 9.2, 8.6), f: "#e39a4a", o: 1 },
    { d: "M-10.2 0.2Q-9.4 -6.2 -2.6 -6.3Q4.2 -6.2 5 0.2Q5.2 3.8 2.8 3.4Q1.4 6.4 -0.8 5Q-2.6 7.2 -4.8 5Q-7.2 6.2 -7.8 3.4Q-10.2 3.6 -10.2 0.2Z", f: "#5b2f7d", thin: 1 },
    { d: oval(-2.6, -0.4, 3, 2.7), f: "#fffdf6", o: 1 },
    { d: oval(-2.6, -0.4, 1.5, 1.2), c: 3 },
    { d: oval(7.8, 5, 4.5), f: "#efae5f", o: 1, c: 1.4 },
    { d: "M4.3 3.6Q7.8 -0.4 11.3 3.6Q9.8 5.4 7.8 4.5Q5.8 5.4 4.3 3.6Z", f: "#fffdf6", thin: 1 },
  ],
  musaka: [
    PLATE,
    { d: bar(-9, -6, 18, 12, 1.6), f: "#b05a34", o: 1 },
    { d: bar(-9, -6, 18, 5, 2), f: "#ffd77a", o: 1 },
    { d: "M-8.4 2.2H8.4", s: "#6b3a78", w: 2, thin: 1, c: 1.4 },
    { d: "M-8.4 -1.2H8.4", c: 1.2 },
    { d: "M-5 -4.4H-2M1.6 -3.4H5", s: "#d98b32", w: 1.3, thin: 1, c: 1.1 },
  ],
};

/** ふちどりの色 */
export const INK4 = "#5a3214";
/** 影絵の中の、明るい筋の色（窓の灯りと看板の板の、どちらの上でも抜けて見える） */
export const SLIT4 = "#f7dfae";

/** 料理の絵（知らない料理は、ふたをかぶせた皿） */
export const dishArt4 = (id: string | null | undefined): readonly Ink4[] => DISH_ART4[id ?? "?"] ?? DISH_ART4["?"];

/** 影絵のときの、塗り1つの描きかた（`fill` 塗るか・`edge` 影の色でなぞる太さ・`slit` 明るい筋の太さ）。島の中と図鑑が同じこれを読む */
export const shadeOf4 = (x: Ink4): { fill: boolean; edge: number; slit: number } => ({ fill: !!x.f && !x.thin, edge: x.thin ? 0 : x.s ? (x.w ?? 0) : x.o ? 1 : 0, slit: x.c ?? 0 });
const shadeUrl = (x: Ink4, shade: string): string => {
  const { fill, edge, slit } = shadeOf4(x);
  const one = (f: string, s: string, w: number) => `<path d='${x.d}' fill='${f}'${w ? ` stroke='${s}' stroke-width='${w}'` : ""} stroke-linecap='round' stroke-linejoin='round'/>`;
  return (fill || edge ? one(fill ? shade : "none", shade, edge) : "") + (slit ? one("none", SLIT4, slit) : "");
};

const urls = new Map<string, string>();
/**
 * 料理の絵を、画像の置き場の字にする（図鑑のマス・図鑑へ飛ぶ影）。
 * @param id 料理（無い・知らないなら、ふたをかぶせた皿）
 * @param shade 影絵の色（渡さなければ色つき）
 */
export function dishUrl4(id: string | null | undefined, shade?: string): string {
  const key = `${id}:${shade ?? ""}`;
  const had = urls.get(key);
  if (had) return had;
  const body = dishArt4(id)
    .map((x) => {
      if (shade) return shadeUrl(x, shade);
      const line = x.s ? ` stroke='${x.s}' stroke-width='${x.w}'` : x.o ? ` stroke='${INK4}' stroke-width='1'` : "";
      return `<path d='${x.d}' fill='${x.f ?? "none"}'${line} stroke-linecap='round' stroke-linejoin='round'/>`;
    })
    .join("");
  const url = `data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='-13 -13 26 26'>${body}</svg>`)}`;
  urls.set(key, url);
  return url;
}
