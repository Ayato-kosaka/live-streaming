import type { ReactNode } from "react";
import { ART_AR, Ayato, HERO_AR, Stand } from "@/app/play/Stand";
import { PLAY4_CHAPTERS, type Play4Id } from "./play4";

/**
 * **遊び方の面（`/play`）の Ver.4 の章の絵と、頭の絵。**（V-X03-1。切り替えまでは出さない）
 *
 * 字は `play4.ts`、ここは章の id ごとの絵だけ。絵は島のくらしの絵の小さい写し（`app/play/art.ts`。いまの版の章と同じ
 * 置き方 `Stand`）。**いまの版にしか無いもの（畑・野鳥・冒険の巣箱）の絵は使わない。** 画面の写し（`Shot`）は
 * Ver.4 の島の画面ができてから撮る（V4 仕様 表4-2 X03「画面の写しは8段目」）。写しの無い絵の鍵を呼ぶと、
 * 書き出しで止まる（`app/play/art.ts` の `pic`）。
 */

/** 章の絵（どの章にも1枚。G-142 と同じ） */
const ART4: Readonly<Record<Play4Id, ReactNode>> = {
  level: (
    <div className="pl-art" role="img" aria-label="広場の花のそばに立つあやとと、もらったコイン">
      <Stand k="xmas-tree-plaza" x={0.24} y={0.78} w={0.2} ar={ART_AR} z={1} />
      <Stand k="tree-poplar" x={0.82} y={0.7} w={0.13} ar={ART_AR} z={1} />
      <Ayato x={0.52} y={0.94} w={0.22} ar={ART_AR} z={3} />
      <Stand k="flower-box" x={0.78} y={0.97} w={0.17} ar={ART_AR} z={4} />
      <Stand k="coin" x={0.68} y={0.5} w={0.07} ar={ART_AR} z={5} />
    </div>
  ),
  hobby: (
    <div className="pl-art" role="img" aria-label="コンロと飲食店と名所。趣味ごとに遊ぶところ">
      <Stand k="sarmale-diner:built" x={0.24} y={0.72} w={0.36} ar={ART_AR} z={1} />
      <Stand k="white-stairs:built" x={0.76} y={0.7} w={0.34} ar={ART_AR} z={1} />
      <Stand k="stove-1:open" x={0.36} y={0.97} w={0.2} ar={ART_AR} z={3} />
      <Ayato x={0.6} y={0.97} w={0.16} ar={ART_AR} z={4} />
      <Stand k="raisin-walnut-bread" x={0.82} y={0.97} w={0.14} ar={ART_AR} z={5} />
    </div>
  ),
  gather: (
    <div className="pl-art" role="img" aria-label="オリーブの木のまわりで拾った食材">
      <Stand k="tree-olive" x={0.28} y={0.82} w={0.3} ar={ART_AR} z={1} />
      <Ayato x={0.56} y={0.92} w={0.18} ar={ART_AR} z={2} />
      <Stand k="olive" x={0.3} y={0.97} w={0.1} ar={ART_AR} z={3} />
      <Stand k="tomato" x={0.78} y={0.9} w={0.1} ar={ART_AR} z={3} />
      <Stand k="flour" x={0.88} y={0.98} w={0.1} ar={ART_AR} z={4} />
    </div>
  ),
  book: (
    <div className="pl-art" role="img" aria-label="図鑑に載った料理">
      <Stand k="hottarakashi-bread" x={0.2} y={0.6} w={0.24} ar={ART_AR} z={1} />
      <Stand k="tavce-gravce" x={0.5} y={0.6} w={0.24} ar={ART_AR} z={1} />
      <Stand k="biryani" x={0.8} y={0.6} w={0.24} ar={ART_AR} z={1} />
      <Stand k="chicken-sukiyaki" x={0.35} y={0.97} w={0.24} ar={ART_AR} z={2} />
      <Stand k="assassins-pasta" x={0.65} y={0.97} w={0.24} ar={ART_AR} z={2} />
    </div>
  ),
  wear: (
    <div className="pl-art" role="img" aria-label="作った料理を手に持って歩くあやと">
      <Stand k="tree-poplar" x={0.18} y={0.78} w={0.14} ar={ART_AR} z={1} />
      <Stand k="terrace-cafe:built" x={0.8} y={0.74} w={0.34} ar={ART_AR} z={1} />
      <Ayato x={0.46} y={0.95} w={0.22} ar={ART_AR} z={3} />
      <Stand k="olive-margherita" x={0.6} y={0.7} w={0.13} ar={ART_AR} z={4} />
    </div>
  ),
  economy: (
    <div className="pl-art" role="img" aria-label="傘の通りに並んだ、市場の台">
      <Stand k="market-street" x={0.5} y={0.8} w={0.74} ar={ART_AR} z={1} />
      <Stand k="market-stall-1" x={0.2} y={0.95} w={0.17} ar={ART_AR} z={3} />
      <Stand k="market-stall-2" x={0.5} y={0.99} w={0.17} ar={ART_AR} z={4} />
      <Stand k="market-stall-3" x={0.8} y={0.95} w={0.17} ar={ART_AR} z={3} />
      <Stand k="coin" x={0.64} y={0.66} w={0.05} ar={ART_AR} z={5} />
    </div>
  ),
  coop: (
    <div className="pl-art" role="img" aria-label="島のみんなで建てた名所">
      <Stand k="xmas-market-big:built" x={0.27} y={0.8} w={0.42} ar={ART_AR} z={1} />
      <Stand k="city-arch:built" x={0.73} y={0.76} w={0.36} ar={ART_AR} z={1} />
      <Stand k="statue-bridge:built" x={0.52} y={0.99} w={0.3} ar={ART_AR} z={2} />
    </div>
  ),
};

/** Ver.4 の章（いまの版の章と同じ形。`app/play/page.tsx` が版で選ぶ） */
export const CHAPTERS4: readonly { id: string; title: string; lines: string[][]; art: ReactNode }[] = PLAY4_CHAPTERS.map((c) => ({
  ...c,
  art: ART4[c.id],
}));

/** Ver.4 の頭の絵。コンロの広場に立つあやと（いまの版の頭から、冒険から戻る鳥を外した形） */
export function Hero4() {
  return (
    <div className="pl-hero-art" role="img" aria-label="コンロの広場に立つあやと">
      <Stand k="kitchen-plaza" x={0.5} y={0.99} w={0.86} ar={HERO_AR} eager z={1} />
      <Stand k="tree-olive" x={0.1} y={0.52} w={0.13} ar={HERO_AR} eager z={2} />
      <Stand k="recipe-shop" x={0.25} y={0.55} w={0.26} ar={HERO_AR} eager z={3} />
      <Stand k="xmas-tree-plaza" x={0.87} y={0.6} w={0.13} ar={HERO_AR} eager z={3} />
      <Stand k="stove-1:open" x={0.42} y={0.78} w={0.17} ar={HERO_AR} eager z={5} />
      <Ayato x={0.63} y={0.86} w={0.16} ar={HERO_AR} eager z={6} />
      <Stand k="flower-box" x={0.85} y={0.95} w={0.11} ar={HERO_AR} eager z={7} />
    </div>
  );
}
