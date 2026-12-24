"use client";

/**
 * **島のくらし Ver.4 の確かめ台の、ショート編集所の欄。**（#1769。`/me/game-v4` だけが使う）
 *
 * 口が返す `edit`（`functions/src/game/v4/studio.ts` の `editView`）を並べ、本物の操作を送る:
 * 素材を予約の列に入れる（`edit.add`）・始まる前の分を持ち物に戻す（`edit.back`）・できた分をまとめて受け取る（`edit.take`）。
 *
 * - 並ぶ時刻は、口が返した「始めた時刻・終わる時刻」だけから出す（画面で数え直さない。V-B08-4）
 * - 1本の時間・同時に進む本数・予約の上限・報酬・付せんの特典は、口が返した数をそのまま出す（ここに値を書き写さない）
 * - 編集中の1本があれば、時間短縮のボタン（`Boost`。ジュエル・広告）を出す（V-B08-9）
 *
 * 遊ぶ島の画面ではない。運営とテスターが、決まりどおりに列が進んで受け取れるかを本物の口で見るための台。
 */

import type { Res4, View4 } from "./api4";
import Boost, { boostOf } from "./Boost";
import { clock } from "./GatherBench";
import { Stars } from "./ui";
import { Head4 } from "./Help4";
import "./studio4.css";

type Kind = "video" | "photo";
type Line = { key: string; kind: Kind; name: string; star: number };

/** 編集所の欄（`studio.ts` の `EditView4`） */
export type Edit4 = {
  lanes: number;
  maxLanes: number;
  cap: number;
  used: number;
  min: number;
  baseMin: number;
  gourmetLv: number;
  busy: (Line & { lane: number; startedAt: number; endsAt: number })[];
  queue: (Line & { n: number })[];
  lastAt: number | null;
  done: { n: number; coins: number; items: (Line & { n: number; coins: number })[] };
  media: (Line & { n: number; coins: number; direct: number })[];
  boostMin: number;
  tip: { today: number; perDay: number; held: boolean; swept: { at: number; n: number } | null };
};

const KIND: Record<Kind, string> = { video: "動画素材", photo: "写真素材" };
const what = (x: Line) => `${x.name}の${KIND[x.kind] ?? "素材"}`;
/** 分を「1時間20分」の形に */
function span(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m}分`;
  return m % 60 ? `${Math.floor(m / 60)}時間${m % 60}分` : `${m / 60}時間`;
}

const editOf = (v: View4) => (v as View4 & { edit?: Edit4 }).edit;

/** 次に1本が仕上がる時刻（開いたままでも、仕上がったら読み直す合図） */
export function editNext(v: View4): number | null {
  const e = editOf(v);
  if (!e?.busy.length) return null;
  return Math.min(...e.busy.map((b) => b.endsAt));
}

/** 編集所の操作で起きたことを1行に（確かめ台の上の知らせ） */
export function studioLine(got: Record<string, unknown> | undefined): string | null {
  const e = got?.edit as { added?: number; back?: number; taken?: { n: number; coins: number } } | undefined;
  if (!e) return null;
  if (e.added) return `素材を ${e.added} 本、編集の列に入れました`;
  if (e.back) return `素材を ${e.back} 本、持ち物に戻しました`;
  if (e.taken) return `編集 ${e.taken.n} 本を受け取りました（コイン +${e.taken.coins}）`;
  return null;
}

type Props = {
  v: View4;
  busy: boolean;
  /** 送って、口の答えを返す */
  onSend: (body: { type: string } & Record<string, unknown>) => Promise<Res4>;
};

export default function StudioBench({ v, busy, onSend }: Props) {
  const e = editOf(v);
  if (!e) return null;
  const room = e.cap - e.used;
  const now = Date.now();
  const lanes = Array.from({ length: e.lanes }, (_, i) => e.busy.find((b) => b.lane === i + 1) ?? null);
  const short = e.min < e.baseMin;
  const boost = boostOf(v);

  return (
    <section className="lv4-card st4" aria-labelledby="sd4-h">
      <Head4 id="sd4-h" help="studio">ショート編集所</Head4>
      <p className="lv4-sub">
        同時に進む編集 {e.lanes} 本・1本 {span(e.min)}
        {short ? `（美食家 Lv${e.gourmetLv} で、${span(e.baseMin)}から短縮）` : ""}
      </p>

      <h3 className="st4-h">編集中</h3>
      <ul className="st4-lanes">
        {lanes.map((b, i) => {
          const pct = b ? Math.min(100, Math.max(0, Math.round(((now - b.startedAt) / Math.max(1, b.endsAt - b.startedAt)) * 100))) : 0;
          return (
            <li key={i} className={b ? "is-on" : ""}>
              <span className="st4-no" aria-hidden="true">{i + 1}</span>
              {b ? (
                <span className="st4-grow">
                  <span className="st4-what"><b>{what(b)}</b><Stars n={b.star} size={12} /></span>
                  <span className="st4-bar" role="progressbar" aria-label={`${what(b)}の進み`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                    <span style={{ width: `${pct}%` }} />
                  </span>
                  <span className="lv4-sub">{clock(b.endsAt)} に仕上がる</span>
                </span>
              ) : (
                <span className="st4-grow lv4-sub">空いています</span>
              )}
            </li>
          );
        })}
      </ul>
      {boost && boost.edit ? (
        <Boost b={boost} aim={{ target: "edit" }} cost={boost.edit} label="次の1本をいますぐ仕上げる"
          busy={busy} onSend={onSend} />
      ) : null}

      <h3 className="st4-h">予約の列</h3>
      <p className="lv4-sub">編集中と合わせて {e.used} / {e.cap} 本</p>
      {e.queue.length ? (
        <ul className="st4-items">
          {e.queue.map((q, i) => (
            <li key={`${q.key}-${i}`}>
              <span className="st4-grow">
                <span className="st4-what"><b>{what(q)}</b><Stars n={q.star} size={12} /></span>
                <span className="lv4-sub">×{q.n}</span>
              </span>
              <button type="button" className="lv4-btn is-sub" disabled={busy}
                onClick={() => void onSend({ type: "edit.back", key: q.key, n: 1 })}>
                1本戻す
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="lv4-sub">待っている素材はありません。</p>
      )}
      {e.lastAt ? <p className="st4-last">全部仕上がるのは {clock(e.lastAt)}（あと {span((e.lastAt - now) / 60_000)}）</p> : null}

      <div className={`st4-done${e.done.n ? " is-on" : ""}`}>
        <p className="st4-done-t">
          {e.done.n ? <>仕上がった編集 <b>{e.done.n}</b> 本・コイン <b>{e.done.coins}</b></> : "仕上がった編集はまだありません。"}
        </p>
        <button type="button" className="lv4-btn is-gold" disabled={busy || !e.done.n}
          onClick={() => void onSend({ type: "edit.take" })}>
          まとめて受け取る
        </button>
      </div>

      <h3 className="st4-h">持っている素材</h3>
      {e.media.length ? (
        <ul className="st4-items">
          {e.media.map((m) => (
            <li key={m.key}>
              <span className="st4-grow">
                <span className="st4-what"><b>{what(m)}</b><Stars n={m.star} size={12} /></span>
                <span className="lv4-sub">×{m.n}・編集でコイン {m.coins}（そのまま売ると {m.direct}）</span>
              </span>
              <span className="st4-btns">
                <button type="button" className="lv4-btn" disabled={busy || room < 1}
                  onClick={() => void onSend({ type: "edit.add", items: { [m.key]: 1 } })}>
                  1本入れる
                </button>
                {m.n > 1 ? (
                  <button type="button" className="lv4-btn" disabled={busy || room < m.n}
                    onClick={() => void onSend({ type: "edit.add", items: { [m.key]: m.n } })}>
                    全部入れる
                  </button>
                ) : null}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="lv4-sub">動画素材と写真素材は、美食家と名所写真家で手に入ります。</p>
      )}

      <div className="st4-tip">
        <p className="st4-tip-t">
          島の付せんで、ショートのテーマに提案を貼ると、入っている素材の編集がぜんぶ終わります（1日{e.tip.perDay}回）。
        </p>
        <p className="lv4-sub">
          今日の特典 {e.tip.today} / {e.tip.perDay}
          {e.tip.held ? "・次に入れた素材で使う1回あり" : ""}
          {e.boostMin > 0 ? `・次の編集に使う短縮 ${span(e.boostMin)}` : ""}
        </p>
        <a className="st4-link" href="/board">島の付せんへ</a>
      </div>
    </section>
  );
}
