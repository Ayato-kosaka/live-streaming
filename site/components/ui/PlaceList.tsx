"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { DOORS, spotOfPath, tidyPath } from "../island/layout";
import Icon from "./Icon";
import TripDoor from "./TripDoor";

/** 行き先を全部並べた面。 */
export const ALL_HREF = "/all";
export const ALL_LABEL = "島のなか ぜんぶ";

/** 1行に入らない名前の、折ってよい所。語の途中（「やってほし｜いこと」）で折らない */
const FOLD: Record<string, string[]> = { やってほしいこと: ["やって", "ほしいこと"] };

const Name = ({ label }: { label: string }) => (
  <span>{FOLD[label] ? FOLD[label].map((w) => <i key={w}>{w}</i>) : label}</span>
);

/**
 * 島に建っている軒ぜんぶ ＋「ぜんぶ」の一覧。
 *
 * **数を書かない。** ここは「10軒」と書いてあって、13軒になった日から
 * 嘘になっていた（`docs/island-standards.md` 8章と同じ形。`/all` も同じ日に
 * 直した）。軒は `layout.ts` の `PLACES` が持っているので、数えるのはそちら。
 *
 * **一覧を書くのはここだけ。** 9月5日まで、行き先の一覧は
 * ヘッダーの帯（6つ）・現在地の行の「ぜんぶ」の札・砂浜（12リンク）の
 * 3か所に別々に書いてあり、狭い画面ではヘッダーと砂浜だけで 613px、
 * 面の 12〜30% を使っていた（`docs/island-ux.md` 5.2 が「部品を1つ作って
 * 使い回す」と決めているのに、実物は3か所に散っていた）。
 *
 * いま一覧が開いたまま出る場所は砂浜だけで、看板は `/all` への板1枚に
 * なった（`PageShell` の但し書き）。行き先が増えても減っても、
 * 直すのは `layout.ts` の `PLACES` 1か所。
 *
 * ## 「いま居る場所」は、受け取らずに自分で引く
 *
 * 前はここが `current` を受け取っていた。**渡すのは面の側**だったので、
 * 面を建てた人が1行書き忘れると、その面だけ印が消える——そして気づけない
 * （型も巡回も通る。画面にも何も出ない。軒の板がどの面でも同じ絵になるだけ）。
 * 実際に軒の半分以上が落ちていた（#718 / `docs/island-misses.md` #234）。
 *
 * いまは `usePathname()` を自分で読んで、`spotOfPath` に当てる。
 * **渡す口が無いので、渡し忘れようがない。** 面を1枚建てても、
 * その面が軒の道の下にあるなら何も書かなくて印が出る。
 */
export default function PlaceList() {
  const path = usePathname();
  const current = spotOfPath(path);
  /* 自分への口は出さない。「ぜんぶ」の面そのものに居るときの `/all` がそれ。
     ここも道から引く——面に名乗らせると、軒と同じ忘れ方をする。 */
  const atAll = tidyPath(path) === ALL_HREF;
  return (
    <ul className="ifoot-doors">
      {/* **いま歩いている旅**は、島に建っていないので `DOORS` に入らない。
          それで、出発したあとの砂浜には「伝説の企画」も「作った料理」も
          並んでいるのに、**いま起きていることだけが常設の外**にあった。
          先頭に置くのは、そこがいちばん見せたいものだから。
          旅のあいだだけ出る（`components/ui/TripDoor.tsx`）。 */}
      <TripDoor />
      {DOORS.map((d) => (
        <li key={d.id}>
          {current === d.id ? (
            // いま居る場所は押させない。押しても同じ紙が出てくる板は、
            // 厚みが「どこかへ行ける」と嘘をつく（`docs/island-design.md` 3-3）。
            <span className="ifoot-door is-here" aria-current="page">
              <img src={`/sprites/${d.icon}.webp`} alt="" loading="lazy" />
              <Name label={d.label} />
            </span>
          ) : (
            <Link href={d.href} prefetch={false} className="ifoot-door">
              <img src={`/sprites/${d.icon}.webp`} alt="" loading="lazy" />
              <Name label={d.label} />
            </Link>
          )}
        </li>
      ))}
      {!atAll && (
        <li className="is-all">
          <Link href={ALL_HREF} prefetch={false} className="ifoot-door is-all">
            <Icon name="signpost" size={18} />
            {ALL_LABEL}
          </Link>
        </li>
      )}
    </ul>
  );
}
