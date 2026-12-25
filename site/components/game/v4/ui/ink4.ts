/**
 * **字の色と、その字が載る地の表。**（島の画面の css が `color:` に書いてよい値は、ここに在る物だけ）
 *
 * 前は、同じ「まだ使えない」の字を、画面ごとに濃い字を 0.62・0.7・0.78 で透かして薄めていた。透かした色は載る地で変わるので、
 * 濃い紙の上で 3.3:1 まで落ちても、css を読むだけでは気づけなかった（2026-12-23 の総点検 S6）。
 *
 * - 字は 4.5:1 以上。`big`（24px 以上か、太字で 19px 以上だけに使う）と `icon`（字でない印）は 3:1 以上
 * - `free` は対比を求めない物（理由を書く）
 * - 見張りは `site/selftest/gamev4_ink_selftest.mjs`。css を全部読み、表に無い色・足りない対比・同じ規則の中の地との組を赤にする
 * - React も `@/` も読まない
 */

/** 字が載る地（値は css の変数か色） */
export const GROUND4 = {
  paper: "var(--u4-ground)",
  paper2: "var(--u4-ground-2)",
  white: "#ffffff",
  main: "var(--u4-main)",
  head: "var(--u4-head)",
  /** 達成の札の明るい緑 */
  done: "var(--u4-done)",
  /** 旅の荷札（到着・出発の場面の紙） */
  tag: "#fffdf3",
  /** 思い出・会話の暗い帯 */
  dusk: "#3a2c1c",
  /** ゲームの仕様のページの番号の丸と「目次」のボタン（`rules4.css`） */
  ink: "var(--ink)",
  ink2: "var(--ink-2)",
} as const;
export type Ground4 = keyof typeof GROUND4;

export type Ink4 = { on: readonly Ground4[]; big?: true; icon?: true } | { free: string };

const PAPERS = ["paper", "paper2", "white"] as const;

export const INK4: Readonly<Record<string, Ink4>> = {
  /* 役割の名前で書く色（まずここから選ぶ） */
  "var(--u4-ink)": { on: PAPERS },
  "var(--u4-head)": { on: PAPERS },
  "var(--u4-head, #955410)": { on: PAPERS },
  "var(--u4-main)": { on: PAPERS },
  "var(--u4-dim)": { on: PAPERS },
  "var(--u4-done-ink)": { on: ["paper", "paper2", "white", "done"] },
  "#fff": { on: ["main", "head"] },
  "var(--ink)": { on: PAPERS },
  "var(--ink-2)": { on: PAPERS },
  "var(--ink-2, #5b4a36)": { on: PAPERS },
  "var(--accent-2)": { on: PAPERS },
  /* 場面だけの色 */
  "#5b3a15": { on: ["tag", "white"] },
  "#4b2f10": { on: ["tag", "white"] },
  "#8a6a3c": { on: ["tag", "white"] },
  "#a8541a": { on: ["tag", "white"] },
  "#51618c": { on: ["tag", "white"] },
  "#fffdf3": { on: ["dusk", "head"] },
  "var(--paper)": { on: ["ink", "ink2"] },
  "#4a3410": { on: ["white", "paper"] },
  "#7a5a26": { on: PAPERS },
  "#b45309": { on: ["paper", "white"] },
  "#a85100": { on: PAPERS },
  "#b35c00": { on: ["paper", "white"] },
  "#b3261e": { on: PAPERS },
  "#b03324": { on: PAPERS },
  /* 字でない印 */
  "#8a6a3a": { on: ["white"], icon: true },
  "#f4595f": { on: ["white"], icon: true },
  "rgba(122, 90, 38, 0.55)": { free: "まだ知らない品の「？」の影。名前は読み上げと、選んだあとの札が言う" },
  "rgba(91, 63, 21, 0.45)": { free: "押せないボタンの絵と、まだ撮っていない枠の番号" },
  "rgba(91, 63, 21, 0.3)": { free: "残っている回数の印（使った分を薄くする）。回数は字でも書いてある" },
  "color-mix(in srgb, var(--u4-head) 60%, transparent)": { free: "アルバムの空いた枠の点線の中の印。空いていることは、下の字が言う" },
  inherit: { free: "親の色のまま（親の行で見る）" },
  transparent: { free: "送っているあいだ、ボタンの字を隠して「送っています」を重ねる" },
  "var(--sd4-ink)": { free: "上の「送っています」の字。元のボタンの字の色をそのまま写す" },
};

/** 字を持たない箱を薄くする規則（セレクタ → 何か）。字の載る箱は薄くせず、字の色を `--u4-dim` にする */
export const FADE4: Readonly<Record<string, string>> = {
  ".ar-snow": "降る雪",
  ".m4-hobby[data-wait] .m4-ico": "待っている趣味の絵（動きを減らす設定のとき）",
  /* 台所・料理通り・塔は、島の中の遊びへの作り替えで無くなる。無くなったら、ここも赤くなって消せる */
  ".kc4-stove.is-live .kc4-dish": "煙の下の料理の絵",
  ".kc4-stove.is-wait .kc4-pot": "空くのを待つコンロの絵",
  ".tw4-shape": "霧の中の名所の影",
  ".tw4-corner": "ファインダーの四隅の線",
  ".tw4-pop.is-miss": "撮り逃したときの大きい字（0.9 で、濃い字のまま 6:1 を超える）",
  ".ea4-seat.is-wait .ea4-name b": "空いていない席の名前（0.8 で 5:1 を超える）",
  ".ea4-opt.is-off": "ヒントで外れた答え（押せない）",
};
