/**
 * **行き止まりの無い案内。**（何も無い・いっぱい・まだ始めていない、の3つ）
 *
 * 前は空の案内が5つの形に分かれていて、「次はここへ」と書いてあるのに道のボタンが無い画面が7つ、まだ始めていない趣味の施設へ
 * 送る画面もあった。ここでは**次に押すもの（`go`）が必ず要る**ので、1行だけの案内は型検査が通らない。
 *
 * - `empty` 何も無い → 手に入る所。`full` いっぱい → 空ける所。`locked` まだ始めていない → 始め方（字は `lockLine4`）
 * - 行き先の施設がまだ開いていないとき（口の `view.places`）は、その施設の始め方に自分で替わる。行き先を2つ渡すと、開いているものだけ出す
 * - 見る: `site/selftest/gamev4_guide_selftest.mjs`
 */
import type { ReactNode } from "react";
import { cutAfter } from "@/lib/cut";
import type { Hobby4, View4 } from "../api4";
import { PLACES4, type PlaceId4 } from "../district";
import type { Goal4 } from "../goal4";
import { HOBBY4_NAME, lockLine4 } from "../Menu4";
import { openOf4 } from "../places4";
import { TERMS4, routeTo4 } from "../terms4";
import { Ph4 } from "./phrase4";
import { LockMark4 } from "./state";
import "./ui4.css";

/** 次に押すもの: 施設への道・島に戻る・同じ板の別の札や操作 */
export type Go4 = { to: PlaceId4 } | { home: true } | { word: string; run: () => void };
export type Guide4 =
  | { why: "empty" | "full"; line: string; go: Go4 | readonly [Go4, ...Go4[]] }
  | { why: "locked"; hobby: Hobby4 };

type Road = { view: View4 | null; onRoute: (to: Goal4) => void; onHome: () => void };

/** 行き先が開いていないときの、始める趣味（開いている・まだ分からないなら null） */
const shutOf = (view: View4 | null, g: Go4): Hobby4 | null => {
  const o = "to" in g ? openOf4(view, g.to) : null;
  return o?.open === false ? o.hobby : null;
};

/** 次に押すもの1つ（開いていない施設の道は描かない） */
export function GoBtn4({ go, sub = false, view, onRoute, onHome }: Road & { go: Go4; sub?: boolean }) {
  if (shutOf(view, go)) return null;
  const cls = sub ? "u4-btn is-sub" : "u4-btn";
  if ("to" in go) {
    return (
      <button type="button" className={cls} data-route={go.to} onClick={() => onRoute({ place: go.to })}>
        {routeTo4(PLACES4[go.to].name)}
      </button>
    );
  }
  return (
    <button type="button" className={cls} onClick={"home" in go ? onHome : go.run}>
      {"home" in go ? TERMS4.home : go.word}
    </button>
  );
}

/**
 * 案内の1枚。
 * @param g 何が起きていて、次に何を押すか
 * @param art 上に出す絵（持ち物の空・全部買った祝い）
 * @param soft 画面にほかに一番の操作があるとき、押すものを白いボタンにする
 */
export function GuideTo4({ g, art, soft = false, ...road }: Road & { g: Guide4; art?: ReactNode; soft?: boolean }) {
  const gos: readonly Go4[] = g.why === "locked" ? [] : Array.isArray(g.go) ? g.go : [g.go as Go4];
  const open = gos.filter((x) => !shutOf(road.view, x));
  const shut = g.why === "locked" ? g.hobby : open.length ? null : shutOf(road.view, gos[0]);
  return (
    <div className="u4-guide" data-guide={shut ? "locked" : g.why}>
      {art}
      {shut ? (
        <p>
          <LockMark4 size={20} />
          <Ph4 t={`${HOBBY4_NAME[shut]}は、${lockLine4(road.view, shut)}`} />
        </p>
      ) : g.why !== "locked" ? (
        /* 文ごとに1行。語の途中では折らない */
        cutAfter(g.line, /[。！]\s*/g).map((t, i) => (
          <p key={i}>
            <Ph4 t={t} />
          </p>
        ))
      ) : null}
      {shut ? <GoBtn4 go={{ home: true }} sub={soft} {...road} /> : open.map((x, i) => <GoBtn4 key={i} go={x} sub={soft || i > 0} {...road} />)}
    </div>
  );
}
