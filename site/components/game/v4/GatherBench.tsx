"use client";

/**
 * **島のくらし Ver.4 の確かめ台の、基本採集の欄。**（#1764。`/me/game-v4` だけが使う）
 *
 * 口が返す `gather`（`functions/src/game/v4/gather.ts` の `gatherView`）を、場所の枠の上に並べる。
 * 出ているポイントだけを押せる形で置き、戻るのを待っているポイントは数と時刻だけを出す（どこに戻るかは
 * 戻ってから出す。V-D01-3）。押すと `{type: "gather", point}` を1つ送るだけで、ミニゲームは無い（V-D01-7）。
 *
 * 見た目の作り込みはあとの段（島の上の採集）。ここは、決まりどおりに採れるかを運営とテスターが見るための台。
 */

import { MATERIALS } from "@/content/game";
import type { Gather4, PointKind4, View4 } from "./api4";
import "./gather4.css";

const KINDS: PointKind4[] = ["pick", "shake"];
const KIND_NAME: Record<PointKind4, string> = { pick: "拾う", shake: "揺する・掘る" };
const VERB: Record<string, string> = { pick: "拾う", shake: "揺する", dig: "掘る" };

/** 食材の名前（決まりの表 `content/game.ts`。無ければ口が返す名前の表 `travel.names.foods`） */
export function foodName(id: string, more?: Record<string, string>): string {
  return MATERIALS.find((m) => m.id === id)?.name ?? more?.[id] ?? id;
}

/** 時刻を「14:05」に（島の時計は日本時間） */
export function clock(at: number): string {
  return new Date(at).toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Tokyo" });
}

type Props = {
  g: Gather4;
  stamina: View4["stamina"];
  busy: boolean;
  onTake: (point: string) => void;
};

export default function GatherBench({ g, stamina, busy, onTake }: Props) {
  const held = Object.entries(g.have).filter(([, n]) => n > 0);
  return (
    <section className="lv4-card ga4" aria-labelledby="ga4-h">
      <h2 id="ga4-h" className="lv4-h">基本採集</h2>
      {KINDS.map((kind) => {
        const at = new Map(g.points.filter((p) => p.kind === kind).map((p) => [p.spot, p]));
        const w = g.waiting[kind];
        const cost = kind === "shake" ? g.points.find((p) => p.kind === "shake")?.cost : 0;
        const off = kind === "shake" && !g.canShake;
        return (
          <div key={kind} className={`ga4-kind is-${kind}`}>
            <p className="ga4-kh">
              <span className="ga4-kn">{KIND_NAME[kind]}</span>
              {cost ? <span className="ga4-cost">スタミナ {cost}</span> : null}
              <span className="ga4-wait">
                {w.n ? `戻り待ち ${w.n}（次は ${clock(w.nextAt ?? 0)}）` : "全部出ています"}
              </span>
            </p>
            {off ? (
              <p className="lv4-sub">
                スタミナが足りません{stamina.nextAt ? `（次の1つは ${clock(stamina.nextAt)}）` : ""}
              </p>
            ) : null}
            <div className="ga4-spots" role="group" aria-label={KIND_NAME[kind]}>
              {Array.from({ length: g.spots[kind] }, (_, x) => {
                const p = at.get(x);
                if (!p) return <span key={x} className="ga4-spot is-empty" aria-hidden="true" />;
                return (
                  <button key={x} type="button" className="ga4-spot" disabled={busy || off}
                    onClick={() => onTake(p.id)}>
                    <span className="ga4-food">{foodName(p.food)}</span>
                    <span className="ga4-verb">{VERB[p.verb]}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      <p className="lv4-sub ga4-have">
        持ち物: {held.length ? held.map(([f, n]) => `${foodName(f)} ${n}`).join("・") : "まだありません"}
      </p>
      {g.points.length ? null : <p className="lv4-sub">いまは全部のポイントが戻り待ちです。</p>}
    </section>
  );
}
