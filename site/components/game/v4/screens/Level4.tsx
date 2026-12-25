"use client";

/**
 * **島民レベルの画面。**（VU-25〜VU-27。独立の全画面）
 *
 * - 上にレベルの帯（「島民レベル N」）と左右の矢印。過去・現在・将来のレベルを同じ型で切り替える。開いたときは現在のレベル
 *   （メニューのまだ開いていない趣味の影絵から来たときは、その趣味が開くレベル）
 * - 中身は縦に: 人物のイラスト（趣味が開くレベルはその趣味の先生、ほかは案内鳥）と1行 → 解放と報酬のカード（2列）→ 状態
 * - 状態: 済み＝「達成」の印（緑）・現在＝次のレベルまでの帯と分数・将来＝中身を見せて色を落とす（条件の説明は書かない）
 * - 趣味の習熟度とデイリー依頼は入れない。「いまやること」のボタンを1つ（物語の次の目的地か、デイリー依頼の画面）。上に、何をするかの1行と
 *   対象の絵
 * - 現在のレベルの下に、島のみんなで建てている名所の1段（いちばん進んだ1軒の絵・名前・帯）。押すと名所の板（VU-23）。板への
 *   入口が名所写真家の画面の3つめの札だけだと、まだ始めていない人が、自分の遊びで進む名所を見つけられない
 * - レベルの表は口が返す（`view.levels`。`functions/src/game/v4/level.ts` の `levelRows4`）。式を組み直さない
 * - 「使えるようになる機能」は口の配列（#1846 の答えまで空）。空ならカードを出さない
 * - 縦の釣り合い: 人物のイラストを大きく（画面の高さに合わせて最大 240px）、「いまやること」は画面の下に寄せる
 *   （中身が少ないレベルでも下半分が空かない。中身が多ければ下へ流れる）
 */

import { useMemo, useState } from "react";
import { UI_ART } from "../../art";
import { Help4 } from "../Help4";
import { useOpened } from "../useOpened";
import type { SendStep4 } from "../open4";
import type { Hobby4, LevelRow4, Plot4, View4, Why4 } from "../api4";
import { shownPlots4 } from "../quest4";
import { notify4 } from "../ui/layer4";
import { FullScreen4 } from "../ui/panel";
import { Done4, Meter4 } from "../ui/state";
import { MenuIcon4 } from "../Menu4";
import type { Lead4 } from "../story/lead4";
import { wrapName4 } from "../ui/ItemCell4";
import { Ph4 } from "../ui/phrase4";
import { Target4 } from "../ui/Target4";
import { featuresOf4 } from "./feature4";
import { tidyPlots4 } from "./hobby/tidy4";
import { why4 } from "../why4";
import { BIRD_FIRST4, BIRD_LINES4, HOBBY_LINE4, HOBBY_NAME4, TEACHER4, personOf } from "./table4";
import "../ui/ui4.css";
import "./screens4.css";

/**
 * そのレベルの人物と1行（趣味が1つに決まるレベルは先生、ほかは案内鳥）。
 * @param row レベルの行
 * @return 人物と1行
 */
function storyOf(row: LevelRow4): { who: ReturnType<typeof personOf>; line: string; hobby: Hobby4 | null } {
  const h = row.hobbies.length === 1 ? row.hobbies[0] : null;
  if (h) return { who: personOf(TEACHER4[h]), line: HOBBY_LINE4[h], hobby: h };
  return { who: personOf("bird"), line: row.level <= 1 ? BIRD_FIRST4 : BIRD_LINES4[(row.level - 2) % BIRD_LINES4.length], hobby: null };
}

export default function Level4({
  view,
  at,
  onBack,
  onNow,
  now,
  opened,
  choose,
  onQuest,
}: {
  view: View4;
  /** 開くレベル（無ければ現在） */
  at: number | null;
  onBack: () => void;
  /** 「いまやること」 */
  onNow: () => void;
  /** 「いまやること」の中身（島の帯と同じ1つ。`story/lead4.ts` の `todo`） */
  now: Lead4["todo"];
  /** 物語の「開く」手順を送る口（`open4.ts`） */
  opened: SendStep4;
  /** 選ぶ段で趣味を1つ選ぶ口（`choose`。V-A05-2「その場で美食家か名所写真家を選ぶ」）。無ければ選ぶボタンを出さない */
  choose?: (hobby: Hobby4) => Promise<{ ok: boolean; why?: string }>;
  /** 建てている名所の板を開く（名所写真家を始めていない人も、進みを見に行ける入口。VU-23） */
  onQuest?: () => void;
}) {
  useOpened("level", view.story, opened);
  const rows = useMemo(() => view.levels ?? [], [view.levels]);
  const cur = view.resident.level;
  const first = rows[0]?.level ?? 1;
  const last = rows[rows.length - 1]?.level ?? cur;
  const clamp = (n: number) => Math.max(first, Math.min(last, n));
  const [lv, setLv] = useState(() => clamp(at ?? cur));
  const row = rows.find((r) => r.level === lv) ?? null;
  const state = lv < cur ? "past" : lv === cur ? "now" : "future";
  /*
   * 選ぶ段（V-A05-2）: 届いたレベルで候補が2つ並び、まだどちらも開いていなければ、その場で選ぶ。選んだ趣味を「始める」が
   * 一番の操作（VU-7。「いまやること」と並べない）。物語の第4話の終わり「美食家か名所写真家を選ぶ」の手順はここで済む
   */
  const open = new Set(view.hobbies.filter((h) => h.open).map((h) => h.id));
  const pickable = !!choose && !!row && lv <= cur && row.hobbies.length === 2 && row.hobbies.every((h) => !open.has(h));
  const [pick, setPick] = useState<Hobby4 | null>(null);
  const [sending, setSending] = useState(false);
  const start = async () => {
    if (!pick || !choose || sending) return;
    setSending(true);
    const r = await choose(pick).catch(() => null);
    setSending(false);
    /* 断られた・届かなかったときも、必ず1行返す（前はボタンが元に戻るだけだった） */
    if (!r?.ok) notify4({ text: why4("choose", (r?.why as Why4 | undefined) ?? "down") });
  };

  /* 島のみんなで建てている名所のうち、いちばん進んだ1軒（前の口は返さない） */
  const top = shownPlots4(tidyPlots4(view.coop?.plots)).reduce<Plot4 | null>((a, p) => (!a || p.have / p.need > a.have / a.need ? p : a), null);

  return (
    <FullScreen4 title="島民レベル" onBack={onBack} help={<Help4 id="level" />} id="level" wide>
      <div className="lv5-wrap">
      <div className="lv5-ribbon">
        <button type="button" className="lv5-arrow" data-quick4="" aria-label="前のレベル" disabled={lv <= first} onClick={() => setLv(clamp(lv - 1))}>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <p className="lv5-title" aria-live="polite">
          島民レベル <b>{lv}</b>
        </p>
        <button type="button" className="lv5-arrow" data-quick4="" aria-label="次のレベル" disabled={lv >= last} onClick={() => setLv(clamp(lv + 1))}>
          <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
            <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      </div>
      {row ? <LevelPage row={row} state={state} view={view} /> : null}
      {top && onQuest && state === "now" && !pickable ? (
        <button type="button" className="lv5-quest" data-plot={top.id} onClick={onQuest}>
          <Target4 k={`l:${top.id}`} size={48} />
          <span>
            <small>島のみんなで建てています</small>
            <b>{wrapName4(top.name)}</b>
            <Meter4 n={top.have} need={top.need} label={`${top.name}の進み`} />
          </span>
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="m9 6 6 6-6 6" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      ) : null}
      {pickable && row ? (
        <div className="lv5-choose" role="radiogroup" aria-label="つぎに始める趣味">
          {row.hobbies.map((h) => (
            <button key={h} type="button" role="radio" aria-checked={pick === h} className={pick === h ? "lv5-pick is-on" : "lv5-pick"} onClick={() => setPick(h)}>
              <MenuIcon4 k={h} size={56} />
              <b>{HOBBY_NAME4[h]}</b>
            </button>
          ))}
        </div>
      ) : null}
      <div className="lv5-now">
        {pickable ? (
          <button type="button" className="u4-btn" disabled={!pick || sending} onClick={() => void start()}>
            {pick ? `${HOBBY_NAME4[pick]}を始める` : "始める趣味を選んでね"}
          </button>
        ) : (
          <>
            {now.text ? (
              <p className="lv5-next">
                {now.key ? <Target4 k={now.key} size={40} /> : null}
                <span>
                  <Ph4 t={now.text} />
                </span>
              </p>
            ) : null}
            <button type="button" className="u4-btn" onClick={onNow}>
              いまやること
            </button>
          </>
        )}
      </div>
      </div>
    </FullScreen4>
  );
}

function LevelPage({ row, state, view }: { row: LevelRow4; state: "past" | "now" | "future"; view: View4 }) {
  const s = storyOf(row);
  /* 選ぶ段は、選ぶ前なら候補の2つ・選んだあとは選んだ1つを口が返す */
  const hobbies = row.hobbies.filter((h) => Object.hasOwn(HOBBY_NAME4, h));
  const features = featuresOf4(row.features);
  const st = row.stamina;
  return (
    <div className={`lv5-page is-${state}`} data-state={state}>
      <figure className="lv5-who">
        <span className="lv5-art">
          <img src={s.who.art} alt="" width={176} height={240} draggable={false} />
        </span>
        <figcaption>
          <b className="lv5-name">{s.who.name}</b>
          <p className="lv5-line">{s.line}</p>
        </figcaption>
      </figure>
      <ul className="lv5-cards">
        {hobbies.length ? (
          <li className="lv5-card">
            <span className="lv5-card-h">趣味</span>
            <span className="lv5-card-v">
              {hobbies.map((h) => (
                <span key={h} className="lv5-hobby">
                  <MenuIcon4 k={h} size={44} />
                  <b>{HOBBY_NAME4[h]}</b>
                </span>
              ))}
            </span>
          </li>
        ) : null}
        {features.length ? (
          <li className="lv5-card lv5-card-wide">
            <span className="lv5-card-h">使えるようになる機能</span>
            <span className="lv5-card-v">
              {features.map((f) => (
                <span key={f.id} className="lv5-feat">
                  <span className="lv5-feat-art">{f.art ? <img src={f.art} alt="" width={44} height={44} draggable={false} /> : null}</span>
                  <b>{f.name}</b>
                </span>
              ))}
            </span>
          </li>
        ) : null}
        <li className="lv5-card">
          <span className="lv5-card-h">スタミナの上限</span>
          <span className="lv5-card-v lv5-num">
            {st.from !== st.to ? (
              <>
                <span>{st.from}</span>
                <svg viewBox="0 0 24 24" width="18" height="18" aria-label="から">
                  <path d="M5 12h12M12 6l6 6-6 6" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <b>{st.to}</b>
              </>
            ) : (
              <b>{st.to}</b>
            )}
          </span>
        </li>
        {row.coins > 0 ? (
          <li className="lv5-card">
            <span className="lv5-card-h">コイン</span>
            <span className="lv5-card-v lv5-num">
              <img src={UI_ART.coin} alt="" width={28} height={28} />
              <b>+{row.coins.toLocaleString("ja-JP")}</b>
            </span>
          </li>
        ) : null}
      </ul>
      <div className="lv5-state">
        {state === "past" ? <Done4 /> : null}
        {state === "now" ? (
          <>
            <span className="lv5-state-h">次のレベルまで</span>
            <Meter4 n={view.resident.into} need={view.resident.need} label="次のレベルまで" />
          </>
        ) : null}
      </div>
    </div>
  );
}
