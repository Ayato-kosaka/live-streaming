/**
 * **美食家の、数と見え方の表。**（決定の記録 0135・VU-103・V-D05-10）気配の届く近さ・店ごとの絵の寸法・ひとことは、ここ1か所
 */

import { gameSize, town4Art } from "../../../art";
import { CARTS4, SHOPS4 } from "../../district";
import { FACILITY_HOMES, LOT_W4 } from "../../island4";

/** 気配の数（長さは島の単位。主人公は1秒に 110 歩く） */
export const AIR4 = {
  /** 音が届く・匂いの帯が画面のふちに届く・鈴・扉がひらく */
  sound: 650,
  scent: 550,
  bell: 330,
  /** 扉の前（立つ点から）。ここまで来たら、画を店の正面に収め、ひとことを出す */
  door: 110,
  /** 同じ匂いが、濃いまま流れている長さ（秒。過ぎたら薄れる） */
  wear: 14,
  /** 絵を置く・片づける近さ */
  build: 820,
  drop: 1000,
  /** 匂いの音を鳴らし直す間（秒） */
  every: 2.6,
  /** 閉まった店の前で、立ち止まってから看板を見上げるまで（秒）と、その近さ */
  peek: 0.6,
  peekNear: 58,
  /** 通りに居るとみなす、店・屋台の置き場までの近さ（出るときは `away`） */
  street: 430,
  away: 640,
  /** 通りの境目: 隣の通りの店よりこれだけ近いか、店からこの近さまで来たら、その通りに入ったとみなす */
  edge: 170,
  /** 店を出たあと、次の気配が流れてくるまで・流れている長さ（秒） */
  nextIn: 1,
  nextFor: 3,
} as const;

/**
 * 店の時刻（秒）。`hold` 戸を押さえて待つ長さ・`scent` 閉まったあとに残り香の漂う長さ（K-15。自己テストが数の表と突き合わせる）。
 * `first` は、はじめの1軒（VS-14-2）が目の前で火を入れてから開くまで
 */
export const TIME4 = { hold: 60, scent: 45, first: 4.2 } as const;

/** 匂いの種類（口の `scent`。V-C04-15）ごとの、帯の色と言葉。料理の名前は言わない。`soon`・`far` は、火を入れた店のことだけ（音がするのは本当に火を入れてから。`far` は画面の外の遠い店で、前に「西のほうから、」が付く）。`later` は、まだ火を入れていない店（前に「あとで、」が付く。その場で待たせず、ひと回りしたくなる言い方にする） */
export type Smell4 = "meat" | "dough" | "stew" | "sweet";
export const SMELL4: Readonly<Record<Smell4, { color: number; door: string; soon: string; far: string; later: string }>> = {
  meat: { color: 0xff9d55, door: "お肉の焼ける匂いがする", soon: "炭をおこす音がするね。もうすぐかな", far: "炭をおこす音がするね", later: "お肉の焼ける匂い" },
  dough: { color: 0xffc66a, door: "生地の焼ける香りがする", soon: "生地をたたく音がするね。もうすぐかな", far: "生地をたたく音がするね", later: "生地の焼ける香り" },
  stew: { color: 0xffa858, door: "ことこと煮込む匂いがする", soon: "お鍋のふたが鳴ってるね。もうすぐかな", far: "お鍋の鳴る音がするね", later: "ことこと煮込む匂い" },
  sweet: { color: 0xf7a3c4, door: "甘い匂いがする", soon: "甘い匂いがしてきたね。もうすぐかな", far: "甘い匂いがするね", later: "甘い匂い" },
};
/** 住人のひとこと: 近いうちに開く店の無い通り・灯りの落ちてきた店のある通り */
export const HUSH4 = "いまは、しずかだね";
/** 同じ静けさを、続けてもう1度言うときの言い替え */
export const HUSH4B = "どのお店も、まだ閉まってるね";
export const LATE4 = "店の灯りが減ってきたね。もう店じまいかな";

/** 料理 → 匂いの帯の色・店先のひとこと（`more` は、同じ料理の店に続けて来たときの、もう1つ。**在庫の `intro`・`memory` の字のまま**。自己テストが突き合わせる） */
export const DISH4: Readonly<Record<string, { color: number; call: string; more: string }>> = {
  sufllaqe: { color: 0xffab57, call: "どれもポテト入りで大きい", more: "ビッグマックを100点とすると115点" },
  byrek: { color: 0xffc061, call: "薄い生地を重ねて焼くパイ", more: "公園で食べたほうれん草のパイ" },
  qofte: { color: 0xff9d5c, call: "牛肉のミートボールのスープ", more: "歩いて1分の大衆食堂" },
  kebapi: { color: 0xff8f4d, call: "炭火で焼いた料理", more: "バーベキューのソーセージのよう" },
  tavche: { color: 0xff8a52, call: "北マケドニアの豆の料理", more: "土鍋に入れて焼き、そのまま出てくる" },
  doner: { color: 0xffa04a, call: "旧市街でいちばん安いと言われる店", more: "外側から薄くそいで出すトルコの料理" },
  bakery: { color: 0xffcf7d, call: "祝日でも開いていたパン屋", more: "小麦のおいしいパン" },
  "leca-chorba": { color: 0xffb35c, call: "パン込みで300円のスープ", more: "レンズ豆を主役に煮たスープ" },
  sarmale: { color: 0xe9b45c, call: "ルーマニアのロールキャベツ", more: "挽き肉と米を包んで煮込む" },
  banitsa: { color: 0xffcb6b, call: "ブルガリアの朝の定番", more: "白チーズと卵を挟んで焼く" },
  mekitsa: { color: 0xffc46e, call: "蜂蜜ナッツの揚げパン", more: "ヨーグルト入りの生地を揚げた、膨らんだ揚げパン" },
  papanasi: { color: 0xf7a3c4, call: "黒いジャムのパパナシ2個", more: "ジャムとサワークリームをかける" },
  musaka: { color: 0xff9b66, call: "念願のムサカ", more: "ヨーグルトと卵のソースをのせて焼く" },
};

const told = new Map<string, string[]>();
/**
 * 店先のひとこと。同じ料理の、次の席では言葉を替える（はじめの2軒が、同じ料理・同じひとことだった）
 * @param dish 料理
 * @param key 席の字（`store.ts` の `key`）
 */
export function callOf4(dish: string, key: string): string {
  const d = DISH4[dish];
  if (!d) return "";
  const keys = told.get(dish) ?? [];
  if (!keys.includes(key)) told.set(dish, [...keys, key]);
  const i = keys.includes(key) ? keys.indexOf(key) : keys.length;
  return i % 2 ? d.more : d.call;
}

type Box = { x: number; y: number; w: number; h: number };
/** 店の絵の、足元のまん中から測った寸法 */
export type Look4 = {
  /** 閉まった姿の上に重ねる、開いた絵（小さな店）／開いた絵の上に重ねる、閉まった絵（もとからある建物の1階） */
  open?: string;
  shut?: string;
  /** 描く背と、足元の位置（絵の中の割合） */
  h: number;
  anchor: [number, number];
  /** 料理の影が浮かぶ窓 */
  win: Box;
  /** 窓にガラスが無い（台所が外から見える店）。明るい板を重ねない */
  bare?: boolean;
  /** 扉のまん中の x と、扉の上のふちの高さ */
  door: { x: number; h: number };
  /** 湯気の出る所 */
  steam: { x: number; y: number };
  /** 間口の幅 */
  w: number;
  /** 店の色（光の粒・窓のふち） */
  cloth: number;
};

const SMALL: Readonly<Record<string, { win: Box; door: number; cloth: number; steam: [number, number] }>> = {
  byrek: { win: { x: -22, y: -28, w: 34, h: 20 }, door: 18, cloth: 0xd9482e, steam: [-24, -88] },
  gjelltore: { win: { x: -14, y: -32, w: 36, h: 26 }, door: 23, cloth: 0x2f7d4f, steam: [28, -98] },
  doner: { win: { x: 17, y: -35, w: 26, h: 24 }, door: -25, cloth: 0xe07b2a, steam: [24, -90] },
  chorba: { win: { x: 12, y: -33, w: 28, h: 24 }, door: -26, cloth: 0x2f6fd0, steam: [28, -92] },
  banitsa: { win: { x: -18, y: -32, w: 36, h: 22 }, door: 22, cloth: 0xe0a52b, steam: [27, -88] },
  mekitsa: { win: { x: 17, y: -37, w: 28, h: 24 }, door: -28, cloth: 0xe0629a, steam: [27, -100] },
  papanasi: { win: { x: -17, y: -32, w: 40, h: 22 }, door: 23, cloth: 0x8b55c8, steam: [-16, -58] },
  musaka: { win: { x: 14, y: -35, w: 38, h: 18 }, door: -24, cloth: 0x22957f, steam: [-32, -96] },
};
const BIG: Readonly<Record<string, { win: Box; door: [number, number]; cloth: number; steam: [number, number]; w: number; bare?: boolean }>> = {
  sufllaqe: { win: { x: 20, y: -36, w: 60, h: 34 }, door: [-47, 58], cloth: 0xd9482e, steam: [22, -58], w: 150 },
  kosmos: { win: { x: 14, y: -58, w: 60, h: 34 }, door: [-82, 86], cloth: 0xc2452d, steam: [44, -76], w: 220, bare: true },
  panpan: { win: { x: 20, y: -58, w: 62, h: 28 }, door: [-52, 84], cloth: 0x2f6fd0, steam: [30, -74], w: 150, bare: true },
  cafe: { win: { x: 82, y: -52, w: 46, h: 32 }, door: [0, 78], cloth: 0x17a2a2, steam: [70, -84], w: 220 },
};

/** 小さな店・屋台の絵の縮尺（目録の `k`） */
const K = 0.1818;
const lookOf = (id: string, home: string): Look4 => {
  const s = SMALL[id];
  if (s) {
    const e = gameSize(`eat-${id}`)!;
    return { open: e.src, h: e.h * K, anchor: e.anchor as [number, number], win: s.win, door: { x: s.door, h: 42 }, steam: { x: s.steam[0], y: s.steam[1] }, w: 98, cloth: s.cloth };
  }
  const b = BIG[id];
  const def = FACILITY_HOMES.find((h) => h.id === home)!;
  const e = gameSize(`eat-shut-${def.kind}`)!;
  /* 重ね絵は、もとの建物の絵の半分の細かさで描いてある（同じ所を、同じ大きさで覆う） */
  const k = town4Art(def.kind, def.h, LOT_W4[home])!.k * 2;
  return { shut: e.src, h: e.h * k, anchor: e.anchor as [number, number], win: b.win, door: { x: b.door[0], h: b.door[1] }, steam: { x: b.steam[0], y: b.steam[1] }, w: b.w, cloth: b.cloth, bare: b.bare };
};

let looks: Map<string, Look4> | null = null;
/** 店・屋台の見え方（`at` の字から） */
export function look4(at: string, rare: boolean): Look4 {
  looks ??= new Map(SHOPS4.map((s) => [s.at, lookOf(s.id, s.home)]));
  const had = looks.get(at);
  if (had) return had;
  const e = gameSize(rare ? "eat-cart-rare" : "eat-cart")!;
  return { open: e.src, h: e.h * K, anchor: e.anchor as [number, number], win: { x: -4, y: -36, w: 34, h: 16 }, door: { x: 0, h: 0 }, steam: { x: -4, y: -46 }, w: 74, cloth: 0xd9482e };
}

/** 軒の灯りを吊るす高さ（足元から上へ。負） */
export const eaveOf4 = (at: string, l: Look4): number => (at.startsWith("cart:") ? -60 : l.win.y - l.win.h / 2 - 10);

/** 看板（軒から通りへ突き出した板）の置き場。扉の側の壁の外。屋台は、置き場の杭 */
export const signAt4 = (at: string, l: Look4, i: number): { x: number; y: number; arm: number } => {
  if (at.startsWith("cart:")) return { x: -46, y: -34, arm: 0 };
  const side = l.door.x < 0 ? -1 : 1;
  return { x: side * (l.w / 2 + 11), y: (l.w > 120 ? -62 : -48) + i * 27, arm: side };
};

/** 店か屋台の置き場（`at` の字から。無い字は null） */
export const placeAt4 = (at: string) => SHOPS4.find((s) => s.at === at) ?? CARTS4.find((c) => c.at === at) ?? null;

/** 店の足元の広さ（`reach.ts` が読む）。もとからある建物の1階の店は、間口の半分だけ（隣の扉の前まで取らない） */
export const footOf4 = (at: string, foot: readonly [number, number]): { at: readonly [number, number]; w: number; d: number } => {
  const l = look4(at, false);
  return at.startsWith("cart:") ? { at: foot, w: l.w, d: 30 } : { at: foot, w: l.w > 120 ? l.w * 0.5 : l.w, d: 38 };
};

/** 席の寸法（扉の前の立つ所から測る）。`me` 主人公・`table` 机・`plate` 皿の幅・`desk` 机の背・`front` 画に入れる手前のふち・`h` 画に入れる背・`up` `down` 木札を重ねない、足元から上と下（`fit.ts`） */
export const SEAT4 = { w: 134, h: 116, front: 16, up: 68, down: 10, me: -30, table: 27, plate: 34, desk: 44 } as const;
