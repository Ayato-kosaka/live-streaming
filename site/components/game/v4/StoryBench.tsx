"use client";

/**
 * **島のくらし Ver.4 の確かめ台の、物語の欄。**（#1810。`/me/game-v4` だけが使う）
 *
 * 口が返す `story`（`functions/src/game/v4/story.ts` の `storyView`）を読み、始まっている章（メインと
 * ほったらかしパン）ごとに、いまの手順を台本（`story/script.ts`）で出す。画面が送るのは
 * `{type: "story.step", step, pick?}` だけ（`functions/src/game/v4/parts/story.ts`）。
 *
 * - 話す・歩く・思い出を見る・押す・3択・待つ・品をそろえる・レシピを受け取る・画面を開く・着せ替えで付ける、は
 *   押したら手順を送る。画面を開く手順は「〇〇を開く」を押すと開いたことにする（本物の画面は開かない）。着せ替えの
 *   手順は、着せ替えの欄で付けてから「着せ替えで付けたら押す」を押す（口が `not-worn` で断ったら付けかたを出す）
 * - 導入クエストの手順（`k77:`）と趣味を選ぶ手順は送らない。「つぎ」の一言と、口が返した進みだけ出す
 *   （行動はほかの欄で本物の操作をすると、口が読んで進む）
 * - 3択の正解は画面に無い。選んだ字を送り、口が `wrong` で断ったらヒントを出す
 * - 待つ手順は、口が返した締め切りの時刻から残りを出す。口が `not-yet` で断ったら残りを添える
 * - 断られたときは、相手に分かる言葉で次にすることを出す（仕組みの話はしない）
 *
 * 遊ぶ島の画面ではない。運営とテスターが、第1話〜第9話とパンを本物の口で通せるかを見るための台。
 * 島の上の会話の板・上の帯・目的地の印（VS-2・VS-3）は、あとの段で島の画面に載せる。
 */

import { useState } from "react";
import type { Api4, StoryStep4, Stepped4, Story4, View4 } from "./api4";
import { STORY_WHY, goLead, guideAct, waitChooseLine } from "./story/script";
import { stepOf, storyLabel } from "./story/items";
import { withNames } from "./story/named";
import type { StepNow } from "./story/aim";
import { waitLeft } from "./story/left";
import Talk, { Say } from "./story/Talk";
import MemoryCard from "./story/MemoryCard";
import { OpenStep, Quiz3, TapStep, WaitStep, WearStep } from "./story/Steps";
import "./story/story4.css";

/** 章の進みの札（第5話は2通りのどちらか） */
const ROW: { id: string; label: string; of: string[] }[] = [
  { id: "c1", label: "1", of: ["c1"] },
  { id: "c2", label: "2", of: ["c2"] },
  { id: "c3", label: "3", of: ["c3"] },
  { id: "c4", label: "4", of: ["c4"] },
  { id: "c5", label: "5", of: ["c5g", "c5p"] },
  { id: "c6", label: "6", of: ["c6"] },
  { id: "c7", label: "7", of: ["c7"] },
  { id: "c8", label: "8", of: ["c8"] },
  { id: "c9", label: "9", of: ["c9"] },
  { id: "bread", label: "パン", of: ["recipe:hottarakashi-bread"] },
];

type Props = {
  v: View4;
  busy: boolean;
  setBusy: (b: boolean) => void;
  api: Api4;
  setView: (v: View4) => void;
};

/** 進めたあとの一言（レシピが開いた・章を読み終えた。ほかは次の手順が出るだけ） */
function doneLine(got: Stepped4 | undefined): string | null {
  if (!got) return null;
  if (got.recipe) {
    const r = stepOf(`reward:recipe:${got.recipe}`);
    return `${r && r.kind === "reward" ? r.recipe : got.recipe}のレシピが開きました。`;
  }
  if (got.finished) return `${storyLabel(got.chapter)}、おしまい。`;
  return null;
}

/** 断られたときの一言 */
function whyLine(why: string, st: StoryStep4, story: Story4 | undefined): string {
  if (why === "no-item") {
    const s = stepOf(st.step)!;
    return s && s.kind === "own" ? s.lack : STORY_WHY["no-item"];
  }
  if (why === "not-worn") {
    const s = stepOf(st.step)!;
    return s && s.kind === "wear" ? s.lack : STORY_WHY["not-worn"];
  }
  if (why === "not-yet") {
    const now = story?.open.find((x) => x.chapter === st.chapter);
    const left = waitLeft(now?.until ?? st.until, Date.now());
    return left ? `${STORY_WHY["not-yet"]}（${left}）` : STORY_WHY["not-yet"];
  }
  return STORY_WHY[why] ?? STORY_WHY["bad-request"];
}

/** 章のいまの手順1つ */
function StepView({ st, busy, wrong, send }: {
  st: StoryStep4;
  busy: boolean;
  wrong: boolean;
  send: (st: StoryStep4, pick?: string) => void;
}) {
  const s = stepOf(st.step)!;
  if (!s) return null;
  const done = () => send(st);
  switch (s.kind) {
    case "guide":
      return (
        <p className="st4-next">
          <span className="st4-k">つぎ</span>
          <span className="lv4-grow">{guideAct(s, (st as StepNow).say)}</span>
          {st.progress && st.progress.need > 1 ? <b className="lv4-n">{st.progress.n} / {st.progress.need}</b> : null}
        </p>
      );
    case "talk":
      return <Talk key={st.step} who={s.who} lines={s.lines} busy={busy} onDone={done} />;
    case "go": {
      const lead = goLead(s, st.chapter);
      return (
        <>
          {lead ? <Say line={lead} /> : null}
          <button type="button" className="lv4-btn is-gold st4-go" disabled={busy} onClick={done}>{s.act}</button>
        </>
      );
    }
    case "memory":
      return <MemoryCard key={st.step} m={s.memory} busy={busy} onDone={done} />;
    case "tap":
      return <TapStep key={st.step} s={s} busy={busy} onDone={done} />;
    case "quiz":
      return <Quiz3 s={s} choices={st.choices ?? []} busy={busy} wrong={wrong} onPick={(p) => send(st, p)} />;
    case "wait":
      return <WaitStep s={s} until={st.until} busy={busy} onDone={done} />;
    case "own":
      return (
        <>
          {s.lead ? <Say line={s.lead} /> : null}
          <button type="button" className="lv4-btn is-gold st4-go" disabled={busy} onClick={done}>{s.act}</button>
        </>
      );
    case "reward":
      return <button type="button" className="lv4-btn is-gold st4-go" disabled={busy} onClick={done}>{s.act}</button>;
    case "open":
      return <OpenStep s={s} busy={busy} onDone={done} />;
    case "wear":
      return <WearStep s={s} busy={busy} onDone={done} />;
  }
}

export default function StoryBench({ v, busy, setBusy, api, setView }: Props) {
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);
  const [wrong, setWrong] = useState<string | null>(null);
  const s = withNames(v.story ?? null, v);
  if (!s) return null;

  const send = async (st: StoryStep4, pick?: string) => {
    setBusy(true);
    try {
      const r = await api.act({ type: "story.step", step: st.step, ...(pick === undefined ? {} : { pick }) });
      if (r.me) setView(r.me);
      if (r.ok) {
        setWrong(null);
        const line = doneLine(r.got?.story as Stepped4 | undefined);
        setMsg(line ? { text: line, bad: false } : null);
        return;
      }
      setWrong(r.why === "wrong" ? st.step : null);
      setMsg({ text: whyLine(r.why, st, r.me?.story), bad: true });
      /* 手順が古かった（ほかの端末で進めた）ときは、読み直して今の手順を出す */
      if (r.why === "not-now" && !r.me) {
        const m = await api.me();
        if (m.ok) setView(m.me);
      }
    } finally {
      setBusy(false);
    }
  };

  const doneOf = (of: string[]) => of.some((id) => s.done.includes(id));
  const nowOf = (of: string[]) => s.open.some((x) => of.includes(x.chapter)) || (s.chapter !== null && of.includes(s.chapter));

  return (
    <section className="lv4-card st4" aria-labelledby="st4-h">
      <h2 id="st4-h" className="lv4-h">物語</h2>
      <ol className="st4-row" aria-label="話の進み">
        {ROW.map((c) => {
          const done = doneOf(c.of);
          const now = !done && nowOf(c.of);
          return (
            <li key={c.id} className={done ? "is-done" : now ? "is-now" : ""}>
              <span>{c.label}</span>
            </li>
          );
        })}
      </ol>
      {msg ? <p className={`st4-msg${msg.bad ? " is-bad" : ""}`} role="status">{msg.text}</p> : null}

      {s.chapter === null ? (
        <p className="lv4-sub">いまある話は、全部読み終えました。つぎの話は、これから届きます。</p>
      ) : !s.ready ? (
        <div className="st4-chap is-wait">
          <p className="st4-ch">{storyLabel(s.chapter)}</p>
          <p className="lv4-sub">{s.chooseAt ? `${waitChooseLine(s.chooseAt)}。` : s.level !== null ? `島民レベル ${s.level} になると始まります。` : "前の話を読み終えると始まります。"}</p>
        </div>
      ) : null}

      {s.open.map((st) => (
        <div key={st.chapter} className="st4-chap">
          <p className="st4-ch">{storyLabel(st.chapter)}</p>
          <StepView key={st.step} st={st} busy={busy} wrong={wrong === st.step} send={(x, p) => void send(x, p)} />
        </div>
      ))}
    </section>
  );
}
