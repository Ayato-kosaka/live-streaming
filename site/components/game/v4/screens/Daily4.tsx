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
 *   行けばよいかが分からなかった）。達成するまで案内が続く（`errand4.ts`）。行き先は `goal4.ts` の `askGoal4`（食べる依頼は、いま空いている店のある通り。料理の依頼で
 *   材料が足りなければ、「小麦粉が あと2こ」を添えて、その材料の所へ）
 * - 受ける・受け取るボタンを置かない。達成したら帯の位置に「達成」の印（島の上の知らせは `Isle4.tsx`）
 * - 「何を」は、対象の絵（部品 `Target4`）と、図鑑の名前の入った文（`askText4`）。種類だけの字を出さない（V-G02-6）
 * - 依頼主は島の NPC（割り当てと一言は `table4.ts` の `dailyLook4`）。視聴者さんのキャラクターにしない
 * - 更新の時刻・持ち越さないことは書かない（§6）
 */

import { UI_ART } from "../../art";
import { Help4 } from "../Help4";
import { useOpened } from "../useOpened";
import type { SendStep4 } from "../open4";
import type { View4 } from "../api4";
import { FullScreen4 } from "../ui/panel";
import { Done4, Meter4 } from "../ui/state";
import { Ph4 } from "../ui/phrase4";
import { Target4 } from "../ui/Target4";
import { MenuIcon4 } from "../Menu4";
import { askGoal4, askWait4, lackLine4, type Goal4 } from "../goal4";
import { waitLeft } from "../story/left";
import { useNow4 } from "./place/Time4";
import { foodName4 } from "./place/look4";
import { dailyLook4, personOf } from "./table4";
import { TERMS4 } from "../terms4";
import { GuideTo4 } from "../ui/guide4";
import "../ui/ui4.css";
import "./screens4.css";

/** 島の日付（`2026-12-14` → 12月14日） */
const dayLabel = (day: string) => {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(day);
  return m ? `${Number(m[1])}月${Number(m[2])}日` : day;
};

export default function Daily4({ view, onBack, opened, onRoute }: { view: View4; onBack: () => void; opened: SendStep4; /** 行き方（どの依頼かも渡す。達成するまで案内を続ける。`errand4.ts`） */ onRoute: (to: Goal4, ask?: string) => void }) {
  useOpened("daily", view.story, opened);
  const d = view.daily;
  const now = useNow4(15_000);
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
            const look = dailyLook4(t);
            const who = personOf(look.who);
            const go = t.done ? null : askGoal4(view, look);
            /* 荷物・仕上がりを待っているだけなら、あと何分かを言う。届いたら、ボタンが「受け取る」になる */
            const wait = t.done ? null : askWait4(view, t, now);
            const left = wait && !wait.ready ? waitLeft(wait.until, now) : null;
            return (
              <li key={t.id} className={t.done ? "dl5-card is-done" : "dl5-card"} data-type={t.type} data-on={t.on}>
                <span className="dl5-face">
                  <img src={who.art} alt="" width={40} height={40} draggable={false} />
                </span>
                <p className="dl5-line">
                  <b>{who.name}</b>
                  <Ph4 t={look.line} />
                </p>
                <span className="dl5-art">{look.key ? <Target4 k={look.key} size={40} /> : <img src={look.art} alt="" width={40} height={40} draggable={false} />}</span>
                <b className="dl5-what">
                  <span>
                    <Ph4 t={look.what} />
                    {/* 材料が足りない依頼は、何がいくつ足りないかを言い、行き方もその材料の所へ引く（台所で「足りません」と止めない） */}
                    {go?.lack ? (
                      <small className="dl5-lack" data-lack={go.lack.food}>
                        <Target4 k={`m:${go.lack.food}`} size={20} />
                        {lackLine4(foodName4(go.lack.food, view.travel?.names?.foods), go.lack.n)}
                      </small>
                    ) : left ? (
                      <small className="dl5-lack" data-wait="1">
                        {wait!.what} {left}
                      </small>
                    ) : wait ? (
                      <small className="dl5-lack" data-wait="0">{t.type === "trip" ? "荷物が届きました" : "仕上がりました"}</small>
                    ) : null}
                  </span>
                  {go ? (
                    <button type="button" className="u4-btn is-sub dl5-go" aria-label={wait?.ready ? `${look.what}: 受け取りに行く` : `${look.what}へ${TERMS4.route}`} onClick={() => onRoute(go.goal, t.id)}>
                      {wait?.ready ? "受け取る" : TERMS4.route}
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
