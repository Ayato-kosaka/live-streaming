/**
 * **遊ぶ島の絵の表。絵を差し替えるときは、ここだけを直す。**
 *
 * 遊ぶ島の絵（#1635）は `site/public/game/` に在り、目録 `site/public/game/art.json` が
 * 1枚ごとの道・寸法・足元（`anchor`。`components/island/Sprite.tsx` と同じ決まり）を持つ。
 * 足りないもの（広場の噴水・茂み・花・岩・島の住人）は、表紙の島のスプライト
 * （`site/public/sprites/`）を借りる。**画面のほかの所は、鍵でしか絵を呼ばない**
 * （`scene.ts` も板も、ファイル名を持たない）。
 *
 * ## 1行の形（`Art`）
 *
 * - `src`  … 絵の道
 * - `foot` … 足元が絵のどこか（0〜1。左上が 0,0）
 * - `k`    … 絵の 1px が、ワールドの何単位か（あやとの背が 60）
 *
 * 大きさは**同じ仲間で同じ縮尺**にそろえる（かまど8口・建物の予定地・小物）。
 * 1枚ずつ背を決めると、描いた大きさの違い（例: 大鍋は背が高い）が消えて、
 * どれも同じ箱に見える。
 */

import MANIFEST from "@/public/game/art.json";
import SPRITE_META from "@/content/spritesPast.json";
import type { MaterialId } from "@/content/game";
import { dishSrc } from "@/lib/held";
import type { HouseDef } from "./islands/types";

/**
 * - `sortUp` … 前後を決める線が、足元より上（奥）にある絵だけが持つ。絵の背（px）に対する割合。
 *   左右に長くて斜めに置いた1枚（いまの市場の通り）は、手前の角を足元にすると、通りの上に立つ人が
 *   まるごと絵のうしろに隠れる。傘を吊る綱の線で前後を決めるために、その高さを持つ
 * - `provisional` … 目録の絵がまだ届かず、似た絵を借りて仮に描いている
 */
export type Art = { src: string; foot: readonly [number, number]; k: number; sortUp?: number; provisional?: boolean };

/**
 * `k` は目録が持てば、それを使う（描き直した絵の縮尺が仲間の既定と違うとき。0053 の絵の仕事）。
 * `lo` は建物の絵（1単位 10px。G-130）の小さい写し（1単位 2.5px 前後。`tools/game/art_lo.py` が焼く。`w` `h` は写しの画素）。
 * `md` は中くらいの写し（1単位 5px。スマホの近景で元の絵の代わりに読む。G-156）
 */
type Entry = {
  src: string;
  w: number;
  h: number;
  anchor: [number, number];
  state?: string;
  provisional?: boolean;
  k?: number;
  xs?: { src: string; w: number; h: number };
  lo?: { src: string; w: number; h: number };
  md?: { src: string; w: number; h: number };
};
const GAME = MANIFEST as unknown as Record<string, Entry>;

/** 絵の道 → 小さい写しの道と、元の絵の 1px に対する写しの画素の割合 */
const LO = new Map<string, { src: string; f: number }>();
for (const e of Object.values(GAME)) if (e.src && e.lo?.src && !LO.has(e.src)) LO.set(e.src, { src: e.lo.src, f: e.lo.w / e.w });
/**
 * 建物の絵の小さい写し（無ければ null）。島の描き手は、引きと遠くの建物をこれで描き、近景のカメラの周りに入った
 * 建物だけ元の絵に差し替える（`scene.ts` の `stepSharp`。元の絵 62枚は 25MB あり、島に入るたびに全部は読めない）
 */
export const loOf = (src: string) => LO.get(src) ?? null;
/** 絵の道 → 中くらいの写し（1単位 5px）の道・元の絵の 1px に対する画素の割合・開いた大きさ（バイト）・元の絵の高さ（px） */
const MD = new Map<string, { src: string; f: number; bytes: number; full: number }>();
for (const e of Object.values(GAME)) if (e.src && e.md?.src && !MD.has(e.src)) MD.set(e.src, { src: e.md.src, f: e.md.w / e.w, bytes: e.md.w * e.md.h * 4, full: e.h });
/**
 * 建物の絵の中くらいの写し（無ければ null）。近景の細かさが1単位 5px で足りる端末（スマホ）は、近景の周りの建物を
 * 元の絵ではなくこれに差し替える（元の絵は開くと1枚 31〜42MB で、スマホで近景を歩くと落ちた。#375・G-156）
 */
export const mdOf = (src: string) => MD.get(src) ?? null;
/** 絵の道 → 極小の写し（1単位 1.6px）の道と、元の絵の 1px に対する画素の割合 */
const XS = new Map<string, { src: string; f: number }>();
for (const e of Object.values(GAME)) if (e.src && e.xs?.src && !XS.has(e.src)) XS.set(e.src, { src: e.xs.src, f: e.xs.w / e.w });
/**
 * 中くらいの写し（1単位 5px）で足りるとみなす、映る細かさとの比。スマホ（横幅 440px まで・画素比 2）の近景は
 * 写しの 1.1〜1.25倍の細かさで映すが、その拡大は見分けがつかない。足りない端末（PC の画素比 2・タブレット）は元の絵
 */
export const MD_SLACK = 1.25;
/** 中くらいの写しの細かさ（1単位あたりの px。`tools/game/art_lo.py` の `MD_PPU`） */
const MD_PPU = 5;
/**
 * 描き手がはじめに読む写し（写しの無い絵は null）。`pxMax` は近景でワールド1単位が画面の何画素になるか。
 * 近景が中くらいの写しで足りる端末（スマホ）は極小の写しから始める——引きと見わたすはこれで足り、近景のカメラの周りは
 * 差し替わる。Ver.4 の島は建物が 33枚あり、小さい写しでも全部開くと 78MB になる（記録 #410）。
 * 足りない端末（PC・タブレット）は近景に入る建物が多く、差し替える枚数の上限を越えるので、小さい写しから
 */
export const baseOf = (src: string, pxMax: number) => (pxMax <= MD_PPU * MD_SLACK ? XS.get(src) : undefined) ?? LO.get(src) ?? null;
/** 板・一覧に出す建物の絵の道（背 210px までの枠なので、写しで足りる）。写しの無い絵は元の道 */
export const smallSrc = (src: string) => LO.get(src)?.src ?? src;
/**
 * 目録の鍵から、板・一覧に出す絵の道（建物は小さい写し）。目録に無ければ null。島の建物の元の絵は1枚 3,000〜5,000px あり、
 * 画面の1枚に元の絵を渡すと、開いただけで 30〜50MB を使う（行き方・行き先の一覧が元の絵を読んでいた。2026-12-22）
 */
export const picSrc = (key: string): string | null => {
  const src = GAME[key]?.src;
  return src ? smallSrc(src) : null;
};
/** 絵の道 → 元の絵の高さ（px）。寸法で縮尺が決まる絵を、開く前に縮めるかどうか決めるのに使う（`scene.ts` の `need0`） */
const TALL = new Map<string, number>();
for (const e of Object.values(GAME)) if (e.src && !TALL.has(e.src)) TALL.set(e.src, e.h);
export const tallOf = (src: string) => TALL.get(src) ?? null;
const META = SPRITE_META as Record<string, { w: number; h: number; ox: number; oy: number; ow: number; oh: number }>;

/** 目録の1枚。縮尺は `k`（1px あたりのワールド単位）で渡す */
function game(key: string, k: number): Art {
  const e = GAME[key];
  return { src: e?.src ?? "", foot: e?.anchor ?? [0.5, 1], k: e?.k ?? k };
}
/** 目録にその鍵の絵があるか */
export const hasGameArt = (key: string) => !!GAME[key]?.src;
/** 目録の1枚の、絵の寸法（px） */
export const gameSize = (key: string) => GAME[key] ?? null;

/**
 * 表紙の島のスプライト。`h` は物そのものの背（影を含まない）。
 * 足元は焼いたときに測った範囲から出す——**接地影は絵の下にはみ出している**ので、
 * 絵の下端を足元にすると浮く（`components/island/Sprite.tsx` と同じ決まり）
 */
export function spriteArt(name: string, h: number): Art {
  const m = META[name];
  if (!m) return { src: `/sprites/past/${name}.webp`, foot: [0.5, 1], k: 1 };
  return { src: `/sprites/past/${name}.webp`, foot: [(m.ox + m.ow / 2) / m.w, (m.oy + m.oh) / m.h], k: h / m.oh };
}

/* 縮尺（1px あたりのワールド単位）。仲間ごとに1つ */
/** かまど。いちばん小さい口（パンがま）で、あやとの腰の上くらい */
const K_STOVE = 0.1;
/**
 * **建物は2倍**（G-130・決定の記録 0068）。家・施設・名所は、島の定義の背（`HouseDef.h`・`PlotSite.h`）に合わせて描く
 * （縮尺は絵の背から決まる。`townArt`・`plotArt`）。背を持たずに呼ばれたときの名所の縮尺は、前の 0.17 の2倍
 */
export const BUILD_SCALE = 2;
/** 建物の予定地（建ったあと）の、背を持たないときの縮尺（板の中の一覧は縮尺を使わない） */
const K_PLOT = 0.17 * BUILD_SCALE;
/** 予定地の足場 */
const K_SCAFFOLD = 0.125 * BUILD_SCALE;

/** 絵の鍵 → 絵。鍵は `scene.ts` と `layout.ts` が呼ぶ名前 */
export const ART: Record<string, Art> = {
  /* 遊び場 */
  "recipe-shop": game("recipe-shop", 0.135),
  "errand-post": game("errand-post", 0.105),
  "errand-bird": game("errand-bird-perch", 0.062),
  "errand-bird-fly": game("errand-bird", 0.085),
  "kitchen-plaza": game("kitchen-plaza", 0.64),
  /* 斜めの通りを1枚に焼いた絵。手前の左の角が足元で、傘の綱はそこから絵の背の 27% 奥を通る（前後はそこで決める） */
  "market-street": { ...game("market-street", 0.36), sortUp: 0.27 },
  "market-stall-1": game("market-stall-1", 0.15),
  "market-stall-2": game("market-stall-2", 0.15),
  "market-stall-3": game("market-stall-3", 0.15),

  /* 小物（#1635） */
  bench: game("bench", 0.118),
  "flower-box": game("flower-box", 0.1),
  lamp: game("lamp", 0.12),
  "paving-1": game("paving-1", 0.15),
  "paving-2": game("paving-2", 0.15),
  "paving-3": game("paving-3", 0.15),
  pergola: game("pergola", 0.17),
  "river-edge": game("river-edge", 0.24),
  "string-lights": game("string-lights", 0.19),
  /* オリーブ・すもも・ポプラの木の背は G-130 の木の帯（主人公の背の 2.5〜4 倍）に入れる（Ver.4 の島の林と公園と並木。VU-54） */
  "tree-olive": game("tree-olive", 0.26),
  "tree-plum": game("tree-plum", 0.25),
  "tree-poplar": game("tree-poplar", 0.19),
  /* 上の3本の雪の姿（Ver.4 の冬の島。背は夏の絵とそろえる。前は雪の島に夏の木が混ざっていた。レビュー 2026-12-22） */
  "tree-olive-snow": game("tree-olive-snow", 0.2425),
  "tree-berry-snow": game("tree-berry-snow", 0.2415),
  "tree-cypress-snow": game("tree-cypress-snow", 0.185),
  /* 降り立つ広場の冬の市の小物（焼き栗の屋台・雪だるま・鉢の樅） */
  "chestnut-cart": game("chestnut-cart", 0.125),
  snowman: game("snowman", 0.125),
  "pot-fir": game("pot-fir", 0.125),

  /* 広場と飾り（表紙の島から借りる） */
  fountain: spriteArt("fountain", 50),
  bridge: spriteArt("bridge-stone", 36),
  /* 冒険の入口の道しるべ（旗つき。表紙の島から借りる） */
  "signpost-flags": spriteArt("signpost-flags", 56),
  "bush-a": spriteArt("bush", 26),
  "bush-b": spriteArt("bush-large", 34),
  "flower-a": spriteArt("flower-red", 16),
  "flower-b": spriteArt("flower-yellow", 16),
  "flower-c": spriteArt("flower-purple", 16),
  "flower-d": spriteArt("flower-red-tall", 22),
  "rock-a": spriteArt("rock-large", 30),
  "rock-b": spriteArt("rock-small", 14),
  "pot-plant": spriteArt("pot-plant", 24),
  /* 前の島の箱型の人形（`/sprites/villager-*`）は、歩く画面では借りない。人の姿は描いた絵か視聴者さんのキャラクターの絵だけ
     （ベンチに座る人は下の `WINTER` の `sit-*`。見本の歩く人は名簿の絵。`walkers.ts` の `mockBotIcons`） */
};

/*
 * ---------------------------------------------------------------- 0053 の絵の目録の鍵（冬のバルカンの旧市街）
 *
 * 鍵の名前と背（ワールド単位）は絵の目録（`redesign/assets.json`）に合わせる。島の定義（`islands/*.ts`）は
 * この鍵で絵を呼ぶ。**絵が `art.json` に届けばその絵を、届くまでは似た絵を借りて同じ背で仮に描く**
 * ——並び・カメラ・前後は絵の到着を待たずに確かめられ、絵が届いた日に定義も描き手も直さずに済む。
 *
 * 縮尺は仲間ごとに1つ（目録の families）。目録が `k` を持てばそちらを使う。
 */
/** 街の家・レシピ屋・冒険の入口・かまどの広場の部品・橋 */
export const K_TOWN = 0.18;
/** 名所（建った・建つ前）・空き地・市場の傘 */
export const K_LANDMARK = 0.2;
/** 木（G-130: 主人公の背の 2.5〜4 倍。樅で約 170・ポプラで約 235） */
export const K_TREE = 0.23;
/** 小物・屋台・茂み・岩 */
export const K_PROP = 0.125;
/** 駐車場のワゴン（絵の幅 480px → 122 単位） */
const K_VAN = 0.255;
/** 島に立つ大人（施設の主と物語の先生）。描かれた部分の背が主人公とそろう（前は小物の縮尺で主人公の7割の背になり、大人が子どもに見えた。2026-12-22） */
const K_NPC = 0.162;
/** 案内鳥（`npc-guide`）。背 36 前後（施設の主の 44 と、おつかいの小鳥の 29 のあいだ） */
const K_GUIDE = 0.14;

/**
 * **島のくらし Ver.4 の島だけが置く店構えと乗り場のバスの背**（足元まで。ワールド単位）。主人公の背（60。以下 P）を物差しにする
 * （決定の記録 0095・`docs/island-design.md` 2章 表2-1）。縮尺は背から決める（描き直して画素が変わっても、映る背はこのまま）。
 * いまの島（`islands/balkans.ts`）はどれも置かない。
 *
 * - 焼き場の店構え（スコピエの2軒。幅の狭い焼き台の小屋）: 背 1.97P。軒の下の縁が 1.18P・売り口の上の梁が 0.98P。幅 53 で、
 *   西の店は市場の橋のたもとと店の戸口のあいだ（82）、東の店は戸口に立つ主人公と市場の札のあいだ（56）に収まる
 * - 大通りの店構え（環状の大通り・大通りのカフェ）: 戸口の無いテラス席と看板（背 0.77P）。後ろの建物の1階の戸口と窓を隠さない低さ
 * - 乗り場の前に停めるバス: 背 2.17P。そばに立つ主人公の頭が窓の段の下の縁に届く（窓の段を下げた Ver.4 の絵。
 *   おつかいの演出と板の絵の `errand-coach` は前の絵のまま）
 */
export const H4: Readonly<Record<string, number>> = {
  "eatery-bazaar": 118,
  "eatery-newtown": 46,
  "eatery-oldtown": 46,
  "errand-coach-v4": 130,
};

/** 借りる絵: 表紙の島のスプライト（`sprite`）か、遊ぶ島の目録のいまの絵（`game`）。`flat` は幅で合わせる平らな絵 */
type Borrow = { sprite: string } | { game: string; flat?: boolean };
/** [鍵, 縮尺, 背（平らな絵は奥行き）, 幅, 借りる絵] */
const WINTER: readonly [string, number, number, number, Borrow][] = [
  /* 街の家（9軒）とレシピ屋。借りるのは、いまの家の絵（どれも別の形） */
  ["walked-countries-han", K_TOWN, 165, 156, { sprite: "hut-home" }],
  ["cooked-dishes-mehana", K_TOWN, 150, 146, { sprite: "hut-kitchen" }],
  ["streams-clock-tower", K_TOWN, 175, 80, { sprite: "tower-studio" }],
  ["apps-workshop", K_TOWN, 120, 132, { sprite: "hut-workshop" }],
  ["residents-ohrid-house", K_TOWN, 158, 100, { sprite: "hut-home" }],
  ["legends-rotunda", K_TOWN, 148, 124, { sprite: "hall-museum" }],
  ["about-ayato-house", K_TOWN, 135, 140, { sprite: "hut-ayato" }],
  ["goods-xmas-chalet", K_TOWN, 105, 118, { sprite: "hut-workshop" }],
  ["requests-board", K_TOWN, 95, 104, { sprite: "signboard" }],
  /* 市場・かまどの広場・冒険の入口 */
  ["market-canopy", K_LANDMARK, 110, 250, { game: "market-street" }],
  ["market-stall-veg", K_PROP, 70, 50, { game: "market-stall-1" }],
  ["market-stall-dairy-honey", K_PROP, 70, 50, { game: "market-stall-2" }],
  ["market-stall-bakery", K_PROP, 70, 50, { game: "market-stall-3" }],
  ["kitchen-arcade-w", K_TOWN, 70, 130, { sprite: "hall-museum" }],
  ["kitchen-arcade-e", K_TOWN, 70, 90, { sprite: "hall-museum" }],
  ["pergola-winter", K_TOWN, 88, 64, { game: "pergola" }],
  ["courtyard-well", K_TOWN, 64, 46, { sprite: "fountain" }],
  ["adventure-gate", K_TOWN, 110, 120, { sprite: "fence-gate" }],
  ["adventure-signpost", K_PROP, 72, 40, { sprite: "signpost-flags" }],
  ["errand-birdhouse", K_TOWN, 122, 44, { game: "errand-post" }],
  /* 売店（市場の買い取り台を置く建物。LIDL 風の平屋の箱型の店で、看板はあやとステッカーのロゴ。会社の名前・ロゴは描かない）。届くまでは街の家の絵を借りる */
  ["discount-store", K_TOWN, 120, 140, { sprite: "hall-museum" }],
  /* 施設の主（実際に出会った2人）と物語の先生2人（`keepers.ts`。描かれた背は主人公と同じ 56 前後）。借りる絵は無い（目録の行が
     消えたら描かない。案内鳥と同じ）。前は前の島の箱型の人形を借りていて、本番に出ない姿の控えが残っていた（2026-12-16） */
  ["npc-fred", K_NPC, 60, 30, { game: "npc-fred" }],
  ["npc-nextlevel", K_NPC, 60, 30, { game: "npc-nextlevel" }],
  ["npc-takashi", K_NPC, 60, 30, { game: "npc-takashi" }],
  ["npc-chef", K_NPC, 60, 30, { game: "npc-chef" }],
  /* ベンチに座る人（にぎわい。`scene.ts` の座る人）。冬服の2頭身の座り姿が目録に届いた日から置く。借りる絵は無い
     （前は前の島の夏服の箱型の人形を表に持ち、置かないのに歩く画面の先読みで読んでいた） */
  ["sit-a", K_PROP, 40, 26, { game: "sit-a" }],
  ["sit-b", K_PROP, 40, 26, { game: "sit-b" }],
  /* 案内鳥（乗り場の広場。`keepers.ts`）。絵は送り状の案内鳥（`/tip/bird-receive.webp`。名札の `/tip/bird-s.webp` と同じ立ち姿）。
     借りる絵は無い（おつかいの小鳥は別の役。目録の行が消えたら描かない。G-79） */
  ["npc-guide", K_GUIDE, 36, 39, { game: "npc-guide" }],
  /* 子猫2匹（物語の第7話。料理通りの奥の店の前に座る島の立ち姿。会話の顔は `npc-kitten`）。人物と同じ縮尺で背 20 前後。
     借りる絵は無い（目録の行が消えたら描かない） */
  ["npc-kittens", K_PROP, 20, 22, { game: "npc-kittens" }],
  /* Ver.4 の島の宿の中庭のコンロ（開いた姿・布をかぶせた姿）。V3 のかまどと同じ絵と縮尺（K_STOVE）で、置き場は島の定義の飾り */
  ["court-stove-open", K_STOVE, 75, 71, { game: "stove-1:open" }],
  ["court-stove-closed", K_STOVE, 76, 70, { game: "stove-1:closed" }],
  /* 空き地（割り当てたときに描く。いまは描かない） */
  ...(["lot-a", "lot-b", "lot-c", ...Array.from({ length: 15 }, (_, i) => `lot-r${String(i + 1).padStart(2, "0")}`)].map(
    (k): [string, number, number, number, Borrow] => [k, K_LANDMARK, 54, 110, { game: "plot-scaffold" }],
  ) as [string, number, number, number, Borrow][]),
  /* 木と広場の大きなツリー */
  /* 広場のツリーは、主人公（背 60）の3倍ほどに抑える。200 だと寄りの出だしの画角がツリーで埋まり、広場が見えない（D1）。
     木6種と広場のツリー（金の玉・星・電球）は描いた絵が `art.json` に在り、`hasGameArt` で借りより先に使う。借りは絵が消えたときの控え */
  ["xmas-tree-plaza", 0.17, 230, 124, { sprite: "tree-snow-tall" }],
  ["tree-fir-snow", K_TREE, 172, 110, { sprite: "tree-snow" }],
  ["tree-fir-plain", K_TREE, 172, 110, { sprite: "tree-snow" }],
  ["tree-fir-lights", K_TREE, 172, 110, { sprite: "tree-pine" }],
  ["tree-birch-snow", K_TREE, 188, 88, { sprite: "tree-thin" }],
  ["tree-poplar-winter", K_TREE, 235, 64, { game: "tree-poplar" }],
  ["tree-linden-lights", K_TREE, 190, 140, { sprite: "tree-round" }],
  ["tree-walnut-bare", K_TREE, 204, 190, { sprite: "tree-default" }],
  /* 小物・茂み・岩 */
  ["bush-rosehip", K_PROP, 26, 44, { sprite: "bush" }],
  ["bush-box-snow", K_PROP, 30, 36, { sprite: "bush-large" }],
  ["flower-hellebore", K_PROP, 14, 24, { sprite: "flower-purple" }],
  ["rock-snow-a", K_PROP, 30, 44, { sprite: "rocks-snow" }],
  ["rock-snow-b", K_PROP, 14, 22, { sprite: "rock-small" }],
  /* 街灯は主人公の背の 1.5 倍前後（G-130） */
  ["lamp-gas-snow", K_PROP, 90, 30, { game: "lamp" }],
  ["bench-snow", K_PROP, 34, 56, { game: "bench" }],
  ["planter-fir", K_PROP, 18, 40, { game: "flower-box" }],
  /* 駐車場に止まっているワゴン（空き区画。`ground.ts` の `lotProps`）。背は乗り場のバス（130）の 0.65 倍 */
  ["parked-van-a", K_VAN, 84, 122, { game: "errand-minibus" }],
  ["parked-van-b", K_VAN, 84, 122, { game: "errand-minibus" }],
  ["parked-van-c", K_VAN, 84, 122, { game: "errand-minibus" }],
  /* 戸口の左右の花の箱（近景の作り込み）。絵は花の箱を借り、少し小さく置く */
  ["planter-door", K_PROP, 15, 32, { game: "flower-box" }],
  ["string-lights-warm", K_PROP, 60, 90, { game: "string-lights" }],
  /* 鉢の樅も広場の出だしの画角に入る。借りた鉢は中身の無い石の六角に見えたので、描いた花箱で代える（D1） */
  ["pot-fir", K_PROP, 24, 30, { game: "flower-box" }],
  /* 広場（寄りの出だしの画角）の4つは、描くまで同じ絵柄の描いた絵で代える。借りたスプライトは絵柄が違い、最初の1枚で浮く（D1） */
  ["cheshma", K_PROP, 52, 44, { game: "courtyard-well" }],
  ["hotwine-barrel", K_PROP, 30, 40, { game: "flower-box" }],
  ["firewood-stack", K_PROP, 26, 40, { sprite: "firewood" }],
  ["kilim-rail", K_PROP, 34, 60, { sprite: "fence" }],
  ["pepper-rack", K_PROP, 48, 40, { sprite: "stall-stool" }],
  ["snowman", K_PROP, 30, 40, { game: "flower-box" }],
  ["boat-snow", K_PROP, 20, 70, { sprite: "canoe" }],
  ["xmas-chalet-small", K_PROP, 70, 64, { sprite: "stall-green" }],
  ["garden-fountain", K_PROP, 40, 70, { sprite: "fountain" }],
  ["spring-tap", K_PROP, 40, 70, { sprite: "fountain-square" }],
  ["chestnut-cart", K_PROP, 34, 50, { game: "bench" }],
  ["sled", K_PROP, 14, 36, { sprite: "sled" }],
  ["beehive-snow", K_PROP, 30, 24, { sprite: "barrel" }],
  ["pottery-stack", K_PROP, 26, 30, { sprite: "pot-plant-small" }],
  ["badnjak-bundle", K_PROP, 40, 20, { sprite: "firewood-large" }],
  ["waterfall", K_TOWN, 90, 44, { sprite: "rock-tall" }],
  ["cliff-rock-a", K_LANDMARK, 70, 120, { sprite: "rock-wide" }],
  ["cliff-rock-b", K_LANDMARK, 70, 120, { sprite: "rock-large-b" }],
  ["mountain-ridge-1", K_LANDMARK, 180, 270, { sprite: "rock-tall-b" }],
  ["string-lights-depth", K_PROP, 80, 30, { sprite: "lantern" }],
  /* 島のくらし Ver.4 の島（`v4/island4.ts`）だけが置く物。飲食店の店構え（地区ごと）・休む場所のベンチ・乗り場の停留所・
     展望台・揺する木・掘る所（V-D05-9）。いまの島（`islands/balkans.ts`）は置かない */
  ["eatery-bazaar", K_PROP, H4["eatery-bazaar"], 55, { game: "market-stall-1" }],
  ["eatery-newtown", K_PROP, H4["eatery-newtown"], 95, { game: "market-stall-2" }],
  ["eatery-oldtown", K_PROP, H4["eatery-oldtown"], 91, { game: "market-stall-3" }],
  ["rest-bench", K_PROP, 46, 60, { game: "bench" }],
  ["bus-stop", K_PROP, 84, 70, { sprite: "signpost-flags" }],
  ["lookout-deck", K_PROP, 70, 84, { game: "pergola" }],
  ["gather-shake-tree", K_PROP, 110, 80, { game: "tree-olive" }],
  ["gather-dig-spot", K_PROP, 30, 56, { sprite: "rock-small" }],
  /* 平らな地面の絵（flat の層。奥行きを背の欄に） */
  ["pond-ice", K_TOWN, 76, 156, { game: "paving-1", flat: true }],
  ["paving-yellow-1", K_TOWN, 50, 100, { game: "paving-1", flat: true }],
  ["paving-yellow-2", K_TOWN, 50, 100, { game: "paving-2", flat: true }],
  ["paving-grey-1", K_TOWN, 50, 100, { game: "paving-3", flat: true }],
];

/** 借りた絵を、目録の背（平らな絵は幅）に合わせる */
function borrow(b: Borrow, h: number, w: number): Art {
  if ("sprite" in b) return { ...spriteArt(b.sprite, h), provisional: true };
  const e = GAME[b.game];
  if (!e) return { src: "", foot: [0.5, 1], k: 1, provisional: true };
  /* 目録の絵は切り抜いてあるので、足元（anchor）までの高さが物の背にほぼ等しい */
  const k = b.flat ? w / e.w : h / (e.h * e.anchor[1]);
  return { src: e.src, foot: e.anchor, k, provisional: true, ...(b.game === "market-street" ? { sortUp: 0.27 } : {}) };
}
/** 目録の背と幅（ワールド単位）。仮の絵を、届いた絵と同じ大きさで置くため */
const WINTER_SIZE = new Map<string, { h: number; w: number }>();
for (const [key, k, h, w, b] of WINTER) {
  WINTER_SIZE.set(key, { h, w });
  ART[key] = hasGameArt(key) ? game(key, k) : borrow(b, h, w);
}

/**
 * 島のくらし Ver.4 の市場の屋台（`v4/island4.ts` の `STALLS`）。幕の下の縁が主人公の背の 1.1 倍より上に来る縮尺
 * （主人公の背の約 1.9 倍。決定の記録 0095）。いまの島（`islands/balkans.ts`）は同じ絵を前の縮尺のまま置くので、鍵を分ける
 */
export const K_STALL4 = 0.2;
/** いまの島の屋台の鍵 → Ver.4 の島の屋台の鍵 */
export const STALL4: Readonly<Record<string, string>> = {
  "market-stall-veg": "market-stall-veg-v4",
  "market-stall-dairy-honey": "market-stall-dairy-honey-v4",
  "market-stall-bakery": "market-stall-bakery-v4",
};
for (const [key, v4] of Object.entries(STALL4)) ART[v4] = { ...ART[key], k: (ART[key].k * K_STALL4) / K_PROP };
/* Ver.4 の島の店構えと乗り場のバス（`H4`）。絵が届いていない鍵は、借りた絵（`WINTER`）のまま */
for (const [key, h] of Object.entries(H4)) {
  const e = GAME[key];
  if (e?.src) ART[key] = { ...game(key, K_PROP), k: h / (e.h * e.anchor[1]) };
}

/** 表の背と幅（ワールド単位。表に無い鍵は null）。飾りの背を見る道具（`tools/sprites/gamedef.mjs` の畑の南の帯）が読む */
export const artSize = (key: string): { h: number; w: number } | null => WINTER_SIZE.get(key) ?? null;

/**
 * **意味の違う絵で代えている小物は、絵が届くまで島に置かない**（レビュー第2周・デザインの高「近景の借り物の低ポリの小物」）。
 * 雪だるま→花箱・ホットワインの樽→花箱・焼き栗の車→ベンチ・パプリカの干し台→茶色の箱・キリムの竿→柵・巣箱→樽、
 * 中身の無い鉢・灰色の箱に見える水場・緑の結晶に見える茂みは、寄ると「作りかけ」に見える。雑に見える物は置かないほうが良い。
 * 鍵の絵が `art.json` に届いた日から、定義を直さずにそのまま置かれる（`hasGameArt`）。遊び場の物（`spot` つき）は外さない
 */
const UNPLACED_UNTIL_DRAWN = new Set([
  "snowman",
  "hotwine-barrel",
  "chestnut-cart",
  "pepper-rack",
  "kilim-rail",
  "beehive-snow",
  "pot-fir",
  "planter-fir",
  "pottery-stack",
  "spring-tap",
  "garden-fountain",
  "bush-rosehip",
  "bush-box-snow",
  "xmas-chalet-small",
  "waterfall",
  /* 第3周: 木・橋・広場のツリーが描いた絵に替わったあと、まだ前の島の低ポリのまま並ぶ小物（小石・薪の山・
     バドニャクの束・小舟・そり）。かまどの広場の床の薪の山もここで消える（デザインの高「かまどの広場が物置」）。
     大きい岩（rock-snow-a）は島の縁の形を作るので残し、描き直しは art_requests.md */
  "rock-snow-b",
  "firewood-stack",
  "badnjak-bundle",
  "boat-snow",
  "sled",
]);
/** この鍵の物を、いまは島に置かないか（意味の違う借り物で、絵がまだ届いていない） */
export function unplaced(key: string): boolean {
  return UNPLACED_UNTIL_DRAWN.has(key) && !hasGameArt(key);
}

/**
 * 街の家・レシピ屋（・着せ替えの家）の絵。目録の鍵（`HouseDef.art`）の絵が届いていればその絵、
 * 届くまでは借りた絵を**その家の背（`h`）に合わせて**描く（引きの家の矩形 `[x − w/2, y − h, x + w/2, y]` と食い違わない）。
 * 鍵が目録に無い家は、いまの家のスプライト（`sprite`。統合の最後に消える欄）で描く
 */
export function townArt(h: HouseDef, fitW?: number): Art {
  /* 絵の背（足元まで）を、定義の背 `h` に合わせる（G-130。建物は2倍で、背は定義が持つ） */
  if (hasGameArt(h.art)) {
    const e = GAME[h.art];
    /*
     * 縮尺は背から決まる（目録の `k` より先。絵を描き直して画素が変わっても、映る背は定義の `h` のまま）。
     * 区画の幅（`fitW`。Ver.4 の島の `LOT_W4`）を持つ家は、幅がそれを超えるとき区画に収まるまで縮める（`town4Art` と同じ）
     */
    const k = Math.min(h.h / (e.h * e.anchor[1]), fitW ? fitW / e.w : Infinity);
    return { ...game(h.art, k), k };
  }
  const b = WINTER.find((r) => r[0] === h.art)?.[4];
  if (b) return borrow(b, h.h, h.footprint.w);
  return { ...spriteArt(h.sprite, h.h), provisional: true };
}

/**
 * Ver.4 の街並みの1つ（一般住宅・施設の建物・採集の置き物・町の門と城壁。目録 `town4.json` の鍵）の絵。
 * **目録に同じ鍵の絵が届いていればその絵、届くまでは null**（描き手は `town4.ts` の型で描く）。
 * 縮尺は背から決まる（`townArt` と同じ。絵を描き直して画素が変わっても、映る背は定義の `h` のまま）。
 * 絵の担当が目録に行を足すだけで、その鍵の物だけが絵に替わる（コードは直さない）
 */
export function town4Art(key: string, h: number, fitW?: number): Art | null {
  if (!hasGameArt(key)) return null;
  const e = GAME[key];
  /*
   * 区画の幅（`fitW`。`island4.ts` の `LOT_W4`）を持つ施設は、背から決めた幅がそれを超えるとき、その幅に収まるまで縮める。
   * 縦横の比が注文より横に長い絵（第3便のカフェ・乗り場）が、隣の建物と通りに重ならないように（背が低くなる）
   */
  const k = Math.min(h / (e.h * e.anchor[1]), fitW ? fitW / e.w : Infinity);
  return { ...game(key, k), k };
}

/**
 * 初日から在る橋の絵の鍵（`BridgeDef.id` → 目録）。絵が届くまでは描き手が板を並べて描く。
 * 銅像の橋は予定地なので、ここではなく予定地の絵（`statue-bridge:built` / `:plan`）
 */
export const BRIDGE_ART: Record<string, string> = {
  "town-bridge": "bridge-town-wood",
  /* 市場の通りの橋も、街の橋と同じ木の橋（幅に合わせて小さく）。前はこの1本だけ板の図形で、隣の絵の橋と別の物に見えた */
  "market-bridge": "bridge-town-wood",
  "north-footbridge": "bridge-mountain-log",
};
/** 橋の絵（届いていなければ null） */
export const bridgeArt = (id: string, artW = 62): Art | null => {
  const key = BRIDGE_ART[id];
  /* 板の帯の幅（`artW`）に比べた絵の大きさを前の島（幅 62 で街の縮尺）と同じにする。大通りの橋は板が広いぶん大きい */
  return key && hasGameArt(key) ? game(key, K_TOWN * (artW / 62)) : null;
};

/**
 * おつかいの乗り物の絵の鍵（小・中・大の冒険。`rides.ts`）。届いた絵があれば島の上と板でその絵、
 * 届くまでは描き手と `Ride.tsx` が形の分かる簡単な描きで出す（借りる絵が無いので、ここでは表に入れない）
 */
export const RIDE_KEYS = ["errand-tram", "errand-minibus", "errand-coach"] as const;
/** 乗り物の絵（届いていなければ null）。縮尺は街の仲間 */
export const rideArt = (key: string): Art | null => (hasGameArt(key) ? game(key, K_TOWN) : null);

/**
 * メニューのタイルの絵（鍵 `menu-<タイルの id>`。届いていなければ null）。4枚を1つの会話で同じ視点・光・縁で描いた
 * （第4周のレビュー: ハンドバッグ・パン・斜めの畑・大階段の4つの描き方が混ざっていた）。縮尺は使わない
 */
export const menuTileArt = (id: string): string | null => (hasGameArt(`menu-${id}`) ? GAME[`menu-${id}`].src : null);

/** 売店の板の頭に敷く棚の帯（市場の板と見分ける。届いていなければ null）。縮尺は使わない */
export const storeShelfArt = (): { src: string; w: number; h: number } | null =>
  hasGameArt("store-shelf") ? { src: GAME["store-shelf"].src, w: GAME["store-shelf"].w, h: GAME["store-shelf"].h } : null;

/** かまどの絵（開いた・閉じた）。1口に1枚ずつ（#1635） */
export const stoveArt = (id: string, open: boolean): Art => game(`${id}:${open ? "open" : "closed"}`, K_STOVE);
/**
 * 予定地の絵（建った・まだ）。`h` を渡せば、建った絵の背（足元まで）がその背になる縮尺で描く（G-130。島の定義の
 * `PlotSite.h`）。建つ前の絵（`:plan`）は建った絵と同じ寸法なので同じ縮尺、寸法の違う足場は幅をそろえる
 */
export function plotArt(id: string, built: boolean, h?: number): Art {
  const b = GAME[`${id}:built`];
  if (h && b) {
    /* 背を渡されたら、縮尺は背から決まる（目録の `k` より先）。目録の `k` は背を持たずに呼ばれたとき（前の島の縮尺）の
       ためのもので、ここで目録の `k` を使うと、銅像の橋・川の帆船・2つのクリスマスマーケットが定義の背の 3〜6 割で描かれ、足元の箱（絵の幅の約 9 割）と食い違う */
    const k = h / (b.h * b.anchor[1]);
    if (built) return { ...game(`${id}:built`, k), k };
    const p = GAME[`${id}:plan`];
    if (!p?.src) return game(`${id}:plan`, K_SCAFFOLD);
    return { src: p.src, foot: p.anchor, k: p.w === b.w ? k : (b.w * k) / p.w };
  }
  return built ? game(`${id}:built`, K_PLOT) : game(`${id}:plan`, K_SCAFFOLD);
}
/** 名所の建った絵の寸法（画素。絵が無ければ null）。布で包む大きさを、名所の外形から決める（`scene.ts` の `dressPlot`） */
export function plotSize(id: string): { w: number; h: number } | null {
  const b = GAME[`${id}:built`];
  return b ? { w: b.w, h: b.h } : null;
}
/**
 * 工事まえ（まだ島に置かれていない）の区画に置く、布をかけた足場の一式（`plot-scaffold`。工事中の姿に重ねてある足場と同じ絵）。
 * `h` は置き物の背（単位）。建つ物の姿は見せない（工事中から見せる。G-117・G-154）
 */
export function plotKitArt(h: number): Art {
  const e = GAME["plot-scaffold"];
  const src = e?.src ?? "/game/plot/scaffold.webp";
  const foot: readonly [number, number] = e?.anchor ?? [0.479, 0.982];
  const tall = (e?.h ?? 1024) * foot[1];
  return { src, foot, k: h / tall };
}
/** 予定地の建った絵が在るか。**無い予定地は島に出さない**（一覧では足場の絵。建てられる順で後ろ） */
export const hasPlotArt = (id: string) => hasGameArt(`${id}:built`);
/**
 * 建設クエストの一覧の「まだ」の札の絵: 建った絵から焼いた影絵（`tools/sprites/plotbefore.mjs`）。
 * 建った絵がまだ無い予定地は足場の絵
 */
export const plotBeforeSrc = (id: string): string =>
  hasGameArt(`${id}:before`) ? game(`${id}:before`, K_PLOT).src : hasGameArt("plot-scaffold") ? game("plot-scaffold", K_SCAFFOLD).src : "/game/plot/scaffold.webp";

/** 料理の絵（島の上・板・持たせる見本・図鑑・アラートで同じもの）。引くのは `lib/held.ts` の `dishSrc` */
export const dishArt = (slug: string) => dishSrc(slug) ?? "";
/** 素材の絵 */
export const materialArt = (id: MaterialId) => `/game/material/${id}.webp`;
/**
 * 畑の区画の絵（板の中。空き・芽・実り）。絵の鍵は `farm-plot-empty`・`farm-plot-sprout`・`farm-plot-ripe`（絵の作業が描く）。
 * 届くまでは仮の絵（`/game/farm/plot-*.webp`）
 */
export const farmPlotArt = (state: "empty" | "sprout" | "ripe") => `/game/farm/plot-${state}.webp`;
/** 作物の絵（絵の鍵 `crop-<art>`。届くまでは素材の絵と同じもの） */
export const cropArt = (id: MaterialId) => materialArt(id);

/** 島の畑の区画の幅（ワールド単位。決定の記録 0066 段2）。区画の絵と、区画に重ねる育ちかけ・実りの絵はこの幅に合わせる */
export const FARM_BED_W = 72;
/** 島の畑の小物の背（ワールド単位）。柵の1区切り・門・かかし（決定の記録 0066 表3。建物2倍で区画を 1.5 倍に、かかしを主人公の背に） */
const FARM_H: Record<string, number> = { "farm-fence-wattle": 26, "farm-gate-wattle": 40, "farm-scarecrow-snow": 60 };
/** 区画に重ねて使う作物の小さな絵の幅（育ちかけ・実りの絵が届くまでの代わり。0066 の残り） */
export const FARM_ICON_W = 27;
/**
 * 島の畑の絵（決定の記録 0066 表3）。**鍵が目録に無ければ null**（似た別の絵で埋めない。G-79）。絵が届いた日から、
 * 定義を直さずにそのまま描かれる。縮尺: 小物は背、区画の仲間（`farm-plot-*`・`farm-ridge-snow`）は幅を区画にそろえ、
 * 育ちかけ・実り（`crop-<art>-grow`・`crop-<art>-ripe`）は `farm-plot-empty` と同じ大きさの透明な地なので、その縮尺で重ねる。
 * 作物の絵（`crop-<art>`）は小さな絵の幅
 */
export function farmArt(key: string): Art | null {
  const e = GAME[key];
  if (!e?.src) return null;
  const h = FARM_H[key];
  const plotW = GAME["farm-plot-empty"]?.w ?? e.w;
  const k = h
    ? h / (e.h * e.anchor[1])
    : /-(grow|ripe)$/.test(key)
      ? FARM_BED_W / plotW
      : key.startsWith("crop-")
        ? FARM_ICON_W / e.w
        : FARM_BED_W / e.w;
  return game(key, k);
}
/** コイン・ジュエル・小鳥の絵（板の中） */
export const UI_ART = {
  coin: "/game/ui/coin.webp",
  jewel: "/game/ui/jewel.webp",
  birdPerch: "/game/ui/errand-bird-perch.webp",
  birdFly: "/game/ui/errand-bird-fly.webp",
} as const;

/**
 * **島の上に置く料理の小さい写し**（長辺 128px。`tools/game/scenedish.py` が焼く）。
 * 島の上の料理は、寄せても 40〜60px にしかならない。512px の元の絵を住人の数だけ読むと、
 * 料理だけでスマホの GPU と回線を食う。板・図鑑・持たせる見本は元の絵（`dishArt`）のまま
 */
export const sceneDish = (slug: string) => (dishSrc(slug) ? `/game/dish-128/${slug}.webp` : "");

/** 家（表紙の島のスプライト）の絵と、絵の横幅（ワールド単位）。`h` は屋根のてっぺんまでの背 */
export function houseArt(sprite: string, h: number): Art & { w: number } {
  const a = spriteArt(sprite, h);
  const m = META[sprite];
  return { ...a, w: m ? m.ow * a.k : h };
}

/**
 * カメラの物差し（主人公の横幅）。数の置き場は `layout.ts`（カメラの数は1か所。interaction.md 0章）。
 * いままでここから読んでいた所のために、同じものを渡す
 */
export { FIGURE_W } from "./layout";
