"use client";

import { useEffect, useState } from "react";
import Phrase from "@/components/ui/Phrase";
import { BUILT_AT } from "@/lib/builtAt";
import { stayHere, stayNext } from "@/lib/stayHere";
import { clockWord, dayAfter, jstDay, startOf, timeWord, tonight, type Night, type Tonight as T } from "@/lib/schedule";
import { useSchedule } from "@/lib/useSchedule";
import { LINKS } from "@/content/site";

/** チャンネルの「いま配信中」。配信していなければ、つぎの枠かチャンネルが開く */
const YT = LINKS.find((l) => l.id === "youtube")?.href ?? "https://youtube.com";
const CHANNEL = `${YT}/live`;
/** 終わった配信の一覧。お休みの日のボタンの先（島の `/streams` へ送ると、同じ札の在る面で同じボタンに戻ってくる） */
const PAST = `${YT}/streams`;
const watch = (id: string) => `https://www.youtube.com/watch?v=${id}`;

const WD = "日月火水木金土";
/** 「12/28(月)」 */
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}(${WD[new Date(`${d}T00:00:00Z`).getUTCDay()]})`;

/** 「夜10時ごろ」→「今夜10時ごろ」。夜でない時刻は「今日の夕方5時半」 */
const todayTime = (n: Night) => {
  const w = timeWord(n);
  return w.startsWith("夜") ? `今${w}` : w.startsWith("深夜") ? `今夜 ${w}` : `今日の${w}`;
};

/** 「あと約3時間」「あと3時間12分」。いつもの時刻は「ごろ」なので、分まで言わない */
function left(mins: number, usual: boolean): string {
  const h = Math.floor(mins / 60);
  if (usual) return mins >= 90 ? `あと約${Math.round(mins / 60)}時間` : mins >= 45 ? "あと約1時間" : "もうすぐ";
  return h ? `あと${h}時間${mins % 60 ? `${mins % 60}分` : ""}` : `あと${mins}分`;
}

type Words = { tag: string; hot?: boolean; more?: string; title: string[]; go: string; href: string };

const parts = (place: string, tail: string): string[] => {
  const i = place.indexOf("・");
  return i < 0 ? [`${place}${tail}`] : [place.slice(0, i + 1), `${place.slice(i + 1)}${tail}`];
};

export function wordsOf(t: T, now: Date | null): Words {
  const n = t.night;
  const noon = n ? new Date(startOf(n.date, "12:00")) : BUILT_AT;
  const here = stayHere(noon)?.place || "旅先";
  const go = { href: t.video ? watch(t.video) : CHANNEL };
  const on = n?.title ? [n.title] : null;
  /* 0時を過ぎたら「あした」と言わない。暦ではもう当日なので、1日先に読まれる */
  const eve = !!now && !!n && jstDay(now) === n.date;
  const next = t.next && n ? `つぎは${eve && t.next.date === dayAfter(n.date, 1) ? "あした" : md(t.next.date)} ${timeWord(t.next)}`.trim() : "";
  switch (t.state) {
    case "live":
      return { tag: "いま配信中", hot: true, title: on ?? parts(here, "から生配信中"), go: "配信を見る", ...go };
    case "soon":
      return { tag: "まもなく始まります", hot: true, title: on ?? parts(here, "から生配信"), go: "今夜の配信を見る", ...go };
    case "after":
      return { tag: "今夜の配信は終わりました", title: next ? [next] : ["また、つぎの夜に"], go: "さっきの配信を見る", ...go };
    case "rest":
      return { tag: "今夜はお休み", more: n?.note, title: next ? [next] : ["またすぐ、旅先から"], go: "これまでの配信を見る", href: PAST };
    case "move":
    case "free": {
      /* 移動の日は、着く先を言う。滞在の表に、あしたまでに着く行があれば */
      const to = t.state === "move" ? stayNext(noon) : undefined;
      const near = to && n && to.from <= dayAfter(n.date, 1) ? to.place : null;
      return {
        tag: t.state === "move" ? "今日は移動の日" : "今日も旅のとちゅう",
        title: near ? parts(near, "へ") : parts(here, "から生配信"),
        more: n?.note || "時刻は決まったらここに",
        go: "YouTubeを開く",
        ...go,
      };
    }
    default: {
      const passed = !!now && !!n?.at && t.mins === null;
      return {
        tag: !n || !now ? `毎晩${clockWord("22:00").slice(1)}ごろから` : passed ? "今夜の配信" : `${todayTime(n)}から`,
        more: t.mins !== null && n ? left(t.mins, n.usual) : undefined,
        title: on ?? parts(here, "から生配信"),
        go: "今夜の配信を見る",
        ...go,
      };
    }
  }
}

/** 今夜の中身。分ごとに引き直す */
export function useTonight(): { t: T; now: Date | null } {
  const { now, api } = useSchedule();
  const idle: T = { state: "idle", night: null, mins: null, video: null, next: null };
  return { t: now ? tonight(now, api) : idle, now };
}

/** 今夜の配信の札1枚。表紙の島の下と、「どんな配信？」の頭（`app/streams/page.tsx`）で同じものを出す */
export function TonightCard() {
  const { t, now } = useTonight();
  const w = wordsOf(t, now);
  /* 画面が出たあとの差し替えで、ボタンが読み上げの途中で替わらないように、字だけを差し替える */
  const [seen, setSeen] = useState(false);
  useEffect(() => setSeen(true), []);
  return (
    <section className="tn-card" data-state={seen ? t.state : "idle"} aria-label="今夜の配信">
      <span className="tn-face">
        <img src="/home/ayato-live.webp" alt="配信中のあやと" width={240} height={311} decoding="async" />
      </span>
      <div className="tn-body">
        <p className="tn-top">
          <b className={w.hot ? "tn-tag is-hot" : "tn-tag"}>{w.tag}</b>
          {w.more && <i className="tn-more">{w.more}</i>}
        </p>
        <p className="tn-title">
          <Phrase parts={w.title} />
        </p>
        <a className="tn-go" href={w.href} target="_blank" rel="noopener noreferrer">
          {/* 再生の三角。赤いボタンの上なので、絵の印（回転灯）ではなく白の一色 */}
          <svg className="tn-play" viewBox="0 0 16 16" width="16" height="16" aria-hidden focusable="false">
            <path d="M4 2.6c0-1 1-1.5 1.8-1l7.6 5.2c.8.5.8 1.8 0 2.4l-7.6 5.2c-.8.5-1.8 0-1.8-1z" fill="currentColor" />
          </svg>
          <span>{w.go}</span>
        </a>
      </div>
    </section>
  );
}

/**
 * 表紙のいちばん上の「今夜の配信」（決定の記録 0146。A案）。**島の絵の下の海辺に置く。**
 *
 * - 島の枠（`.gi-frame`）の兄弟で、箱の大きさは `farLayout.ts` の表の `tonight` と同じ。札と家はこの箱をよけて並ぶ
 * - 「島を歩く」は枠の中のボタンのまま、この箱の左下に座る（`gameisle.css` の `[data-cover]`）
 * - 最初の描画は、時刻に頼らない中立の字（焼いた HTML と同じ）。画面が出てから今夜の字に替える。**箱の大きさは変えない**
 */
export default function Tonight() {
  return (
    <div className="hero-tn" data-spot="tonight">
      <TonightCard />
      <a className="tn-new" href="#hajimete">
        <img src="/home/ayato-face.webp" alt="" width={84} height={84} decoding="async" />
        <span>はじめての方へ</span>
      </a>
    </div>
  );
}
