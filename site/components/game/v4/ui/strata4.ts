/**
 * **重なりの段の表。** ゲームの画面に載るものの前後は、ここの並びだけで決める。（決まりは `docs/island-game-v4-screens.md` の VU-100）
 *
 * 前は css と tsx に数が60か所ほど散らばり、どれが上かは目で比べるしかなかった。「上に出すつもりの 9000」が枠の中の数だったり、
 * 板の中に描いた「+9」が、body 直下の「+8」の下に隠れたりした（受け取りの札が、思い出の1枚の裏に出ていた）。
 *
 * | 表 | どこの前後か | css |
 * | --- | --- | --- |
 * | `STRATA4` | 画面ぜんぶ（`body` の直下に出す箱と、島の枠そのもの） | `--z4-<名前>` |
 * | `ISLE4` | 島の枠 `.gi-frame` の中 | `--z4i-<名前>` |
 * | `PLAY4` | 島の上の層 `.gi-play` の中 | `--z4p-<名前>` |
 * | `INNER4` | 1つの箱の中だけの前後（絵の上の札・送っても残る行） | `--in4-under`（箱の下）・`--in4-0` 〜 `--in4-9` |
 *
 * - css の変数は `app/css/strata.css`。**この表から作る**（`node site/selftest/gamev4_strata_selftest.mjs --write`）。手で直さない
 * - 足すときは、並びに1つ入れて作り直す。生の数を書くと `gamev4_strata_selftest.mjs` が赤くなる
 * - 同時に出たときに、どちらが勝つ・待つ・閉じるかは、ここではなく `layer4.ts` の `RULE4`
 * - React も `@/` も読まない（落ちたときの面 `components/fresh/Fallen.tsx` も使う）
 */

/** 画面ぜんぶの段（下から上へ） */
export const STRATA4 = [
  /** 島の枠（近景の全画面） */
  "isle",
  /** 島に着くまでの場面 */
  "arrive",
  /** 板とその幕（施設・メニュー・持ち物・ログイン） */
  "board",
  /** 思い出の1枚 */
  "moment",
  /** 受け取りの札・確かめの札（板の中から開き、板の上に出る） */
  "got",
  /** 獲得・レベルが上がった祝い */
  "gain",
  /** 画面の上の1行（電波・案内鳥・知らせ） */
  "line",
  /** 旅に出る場面 */
  "depart",
  /** 落ちたときの面。いつもいちばん上（ほかの何が残っていても、ひらきなおせる） */
  "safe",
] as const;
export type Stratum4 = (typeof STRATA4)[number];

/** サイトのどの段（看板 30・付箋の壁 60・地図の拡大 300 など）よりも上から始める。int の上限 2147483647 を超えない */
const BASE = 2147482000;
const STEP = 100;

/** 画面ぜんぶの段の数（css の読めない所＝落ちたときの面だけが、数のまま使う） */
export const zOf4 = (s: Stratum4): number => BASE + STRATA4.indexOf(s) * STEP;

/** 島の枠の中（全景の枠は重なりの箱を作らないので、表紙の看板・今日の島の札とも、この数で並ぶ） */
export const ISLE4 = {
  /** 島の絵・止まった1枚 */
  world: 0,
  /** 押す面・下ぎわの波 */
  surface: 1,
  /** 入口の名札 */
  doors: 2,
  /** 島の名前の札・表紙の看板 */
  sign: 3,
  /** スティック・見わたす・今日の島の札 */
  tool: 4,
  /** 島の上の層（帯・HUD・決めるボタン） */
  play: 7,
  /** 前の版のメニューの幕と板 */
  scrim: 8,
  panel: 9,
} as const;

/** 島の上の層の中 */
export const PLAY4 = {
  /** 島の中の遊びの泡と、店先のひとこと（`world/`） */
  world: 1,
  /** 住人との立ち話 */
  talk: 2,
  /** 物語の会話・手順の板 */
  story: 3,
  /** HUD・飛んで来る案内鳥 */
  hud: 4,
  /** 画面の上の1行（電波・案内鳥・小さい写真・コインの +N。`line4.tsx`）・遊びの1行と名前（`world4.css`） */
  line: 5,
  /** 遊びの選び口（外を押す面が、HUD の上に要る）・食べているあいだ・材料の札 */
  play: 6,
  /** 選び口が出ていても押せる、合図の鳴っている台の泡・「火を見る」・飛ぶ1枚 */
  act: 7,
  /** いま一番に押してほしい1つの泡 */
  top: 8,
} as const;

/** 1つの箱の中で使える数の上限 */
export const INNER4 = 9;

/** css の変数ぜんぶ（`strata.css` の中身） */
export function strataCss4(): string {
  const of = (o: Record<string, number>, p: string) => Object.entries(o).map(([k, n]) => `  --${p}-${k}: ${n};`);
  return [
    ":root {",
    ...STRATA4.map((s) => `  --z4-${s}: ${zOf4(s)};`),
    ...of(ISLE4, "z4i"),
    ...of(PLAY4, "z4p"),
    /* 箱の地の下に敷く絵（`:before`）と、それを箱の中に閉じる 0 */
    "  --in4-under: -1;",
    ...Array.from({ length: INNER4 + 1 }, (_, i) => `  --in4-${i}: ${i};`),
    "}",
    "",
  ].join("\n");
}
