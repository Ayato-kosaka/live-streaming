"use client";

/**
 * **デイリー依頼の画面。**（VU-28〜VU-30。島民レベルと別の全画面）
 *
 * - 上に島の日付と「達成 n / 件数」（この画面の中だけ。HUD のボタンには数を出さない）
 * - 依頼はカードの縦の並び。全件同じ型・同じ背。カードの中は「誰の頼みか（顔と一言）→ 何を（イラストと名前）→
 *   どこまで（帯と分数）→ 何がもらえるか（コインと島民経験値のアイコンと数）」の順
 * - **縦持ち 390×844 で5件が1画面に収まる背**（カード1枚 約132px）。顔と品の絵を左の1列にそろえ、名前は一言の頭に
 *   並べて1行を浮かせる。字は 16px のまま（名前のラベルだけ 13px）
 * - まだの依頼に「行き方」。押すと画面を閉じて、その依頼をする所への道を引く（行き方の画面と同じ道案内。依頼を読んでも、どこへ
 *   行けばよいかが分からなかった）。食べる依頼は、いま空いている店のある通りへ
 * - 受ける・受け取るボタンを置かない。達成したら帯の位置に「達成」の印（島の上の知らせは `Isle4.tsx`）
 * - 依頼主は島の NPC（型ごとの割り当てと一言は `table4.ts` の `dailyLook4`）。視聴者さんのキャラクターにしない
 * - 更新の時刻・持ち越さないことは書かない（§6）
 */

import { UI_ART } from "../../art";
import { Help4 } from "../Help4";
import { useOpened } from "../useOpened";
import type { SendStep4 } from "../open4";
import type { View4 } from "../api4";
import { FullScreen4 } from "../ui/panel";
import { Done4, Meter4 } from "../ui/state";
import { MenuIcon4 } from "../Menu4";
import { EATS4 } from "../district";
import { eateryOf } from "./place/fields4";
import { dailyLook4, dailyPlace4, personOf } from "./table4";
import { TERMS4 } from "../terms4";
import { GuideTo4 } from "../ui/guide4";
import "../ui/ui4.css";
import "./screens4.css";

/** 島の日付（`2026-12-14` → 12月14日） */
const dayLabel = (day: string) => {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(day);
  return m ? `${Number(m[1])}月${Number(m[2])}日` : day;
};

/** 依頼をしに行く所（食べる依頼は、いま空いている店のある通りの扉の前。空きが無ければ料理通り） */
function goalOf(view: View4, type: string): string | null {
  const to = dailyPlace4(type);
  if (to !== "diner") return to;
  const open = eateryOf(view)?.streets.find((s) => s.seats.some((x) => x.free && x.dish));
  return EATS4.find((e) => e.street === open?.id)?.doors[0].id ?? to;
}

export default function Daily4({ view, onBack, opened, onRoute }: { view: View4; onBack: () => void; opened: SendStep4; onRoute: (to: string, kind?: string | null) => void }) {
  useOpened("daily", view.story, opened);
  const d = view.daily;
  const tasks = d?.tasks ?? [];
  const done = tasks.filter((t) => t.done).length;
  return (
    <FullScreen4 title="デイリー依頼" onBack={onBack} help={<Help4 id="daily" />} id="daily" wide>
      <div className="dl5-top">
        <span className="dl5-day">{dayLabel(d?.day ?? view.day)}</span>
        <span className="dl5-sum">
          達成 <b>{done}</b> / {tasks.length}
        </span>
      </div>
      {tasks.length ? (
        <ul className="dl5-list">
          {tasks.map((t) => {
            const look = dailyLook4(t.type, t.target);
            const who = personOf(look.who);
            const goal = t.done ? null : goalOf(view, t.type);
            return (
              <li key={t.id} className={t.done ? "dl5-card is-done" : "dl5-card"} data-type={t.type}>
                <span className="dl5-face">
                  <img src={who.art} alt="" width={44} height={44} draggable={false} />
                </span>
                <p className="dl5-line">
                  <b>{who.name}</b>
                  {look.line}
                </p>
                <img className="dl5-art" src={look.art} alt="" width={36} height={36} draggable={false} />
                <b className="dl5-what">
                  {look.what}
                  {goal ? (
                    <button type="button" className="u4-btn is-sub dl5-go" aria-label={`${look.what}へ${TERMS4.route}`} onClick={() => onRoute(goal, t.target)}>
                      {TERMS4.route}
                    </button>
                  ) : null}
                </b>
                <div className="dl5-foot">
                  <span className="dl5-prog">{t.done ? <Done4 /> : <Meter4 n={t.n} need={t.need} label={look.what} />}</span>
                  <span className="dl5-reward" aria-label={`コイン ${d.reward.coins}・島民経験値 ${d.reward.xp}`}>
                    <span>
                      <img src={UI_ART.coin} alt="" width={24} height={24} />
                      {d.reward.coins}
                    </span>
                    <span>
                      <MenuIcon4 k="level" size={26} />
                      {d.reward.xp}
                    </span>
                  </span>
                </div>
              </li>
            );
          })}
        </ul>
      ) : (
        <GuideTo4 g={{ why: "empty", line: "今日の依頼は、まだ届いていないよ", go: { home: true } }} view={view} onRoute={onRoute} onHome={onBack} />
      )}
      {tasks.length && done === tasks.length ? (
        <p className="dl5-end">
          <img src="/tip/bird-s.webp" alt="" width={40} height={40} draggable={false} />
          <span>
            <b>案内鳥</b>
            ありがとう！ 今日の分は、これでおしまい。また明日ね
          </span>
        </p>
      ) : null}
    </FullScreen4>
  );
}
