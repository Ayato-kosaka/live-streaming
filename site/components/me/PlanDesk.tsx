"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { API_BASE } from "@/lib/api";
import { useAuth, withRead } from "@/lib/auth";
import Icon from "@/components/ui/Icon";
import { dayAfter, nightOf, nightPlan, shapeOf, timeWord, type Sched } from "@/lib/schedule";
import { fetchSchedule } from "@/lib/useSchedule";
import type { PlanKind } from "@/content/streamPlans";
import ReadAgain, { sayable } from "./ReadAgain";

type Save = { date: string; kind: PlanKind; at: string; title: string; note: string };

async function send(method: "POST" | "DELETE", path: string, token: string, body?: Save): Promise<Sched["plans"]> {
  const r = await fetch(`${API_BASE}/schedule${path}`, {
    method,
    headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || String(r.status));
  return shapeOf(j).plans;
}

const WD = "日月火水木金土";
const wd = (d: string) => new Date(`${d}T00:00:00Z`).getUTCDay();
const md = (d: string) => `${Number(d.slice(5, 7))}/${Number(d.slice(8, 10))}`;
/** すぐ押せる時刻。ほかの時刻は下の欄で */
const TIMES = ["18:00", "19:00", "20:00", "21:00", "22:00", "23:00"];
const DAYS = 14;

/**
 * 机の道具「休み・時刻」。**あやとが、旅先のスマホから2〜3回押すだけで入れる**（決定の記録 0146。オーナー 2026-12-26）。
 *
 * 日を押す → 「お休み」「移動の日」か時刻を押す。**押したらその場で入る**（保存のボタンを置かない）。
 * 何も入れていない日は「夜10時ごろ」。YouTube に予約枠のある日は、その時刻がいちばん強いので、ここでは変えられない
 */
export default function PlanDesk() {
  const { token } = useAuth();
  const [api, setApi] = useState<Sched | null>(null);
  const [down, setDown] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ ok?: string; err?: string } | null>(null);
  const [at, setAt] = useState("");
  const [title, setTitle] = useState("");
  const [note, setNote] = useState("");

  const load = useCallback(() => {
    setDown(false);
    withRead(fetchSchedule(true))
      .then(setApi)
      .catch(() => setDown(true));
  }, []);
  useEffect(load, [load]);
  /* 日を押したら、押すものまで画面を送る（スマホでは日の札の下に隠れる） */
  const one = useRef<HTMLElement>(null);
  useEffect(() => {
    if (day) one.current?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [day]);

  if (down) return <ReadAgain what="配信の予定" onRetry={load} />;
  if (!api) return <p className="mp-now">よみこんでいます</p>;

  const today = nightOf(new Date());
  const days = Array.from({ length: DAYS }, (_, i) => dayAfter(today, i));
  const row = (d: string) => api.plans.find((p) => p.date === d);

  const pick = (d: string) => {
    const n = nightPlan(d, api);
    setDay(d);
    setSaid(null);
    setAt(n.usual ? "" : (n.at ?? ""));
    setTitle(n.title);
    setNote(n.note);
  };

  const run = async (go: (t: string) => Promise<Sched["plans"]>, done: string) => {
    if (busy) return;
    setBusy(true);
    setSaid(null);
    try {
      const t = await token();
      if (!t) throw new Error("ログインしなおしてください");
      const plans = await go(t);
      setApi((a) => a && { ...a, plans });
      setSaid({ ok: done });
    } catch (e) {
      setSaid({ err: sayable(e) });
    } finally {
      setBusy(false);
    }
  };
  const save = (kind: PlanKind, time: string, done: string) =>
    day && run((t) => send("POST", "", t, { date: day, kind, at: time, title: kind === "rest" ? "" : title.trim(), note: note.trim() }), done);

  const now = day ? nightPlan(day, api) : null;
  const locked = !!now?.video;

  return (
    <div className="dform mp-tool pd">
      <div className="pd-days">
        {days.map((d) => {
          const n = nightPlan(d, api);
          const mark = n.kind === "rest" ? "お休み" : n.at ? (n.usual ? "いつも" : n.at.replace(/^0/, "")) : n.kind === "move" ? "移動" : "未定";
          return (
            <button key={d} className={`pd-day is-${n.usual ? "usual" : n.kind}${d === day ? " is-on" : ""}`} aria-pressed={d === day} onClick={() => pick(d)}>
              <i data-wd={wd(d)}>{d === today ? "今夜" : WD[wd(d)]}</i>
              <b>{md(d)}</b>
              <span>{mark}</span>
            </button>
          );
        })}
      </div>

      {!day && <p className="pd-hint">変えたい日を押す</p>}

      {day && now && (
        <section className="pd-one" ref={one} aria-label={`${md(day)}の予定`}>
          <h4 className="pd-h">
            {md(day)}（{WD[wd(day)]}）<em>{now.kind === "rest" ? "お休み" : [now.kind === "move" && "移動の日", now.at ? timeWord(now) : "時刻は未定", now.title].filter(Boolean).join("・")}</em>
          </h4>
          {locked ? (
            <p className="mp-now">この日は YouTube に配信の枠があります。時刻と休みは、YouTube のほうで変えると、ここも変わります。</p>
          ) : (
            <>
              <div className="pd-kinds">
                <button className={`pd-b${now.kind === "rest" ? " is-on" : ""}`} disabled={busy} onClick={() => save("rest", "", `${md(day)}をお休みにしました`)}>
                  お休み
                </button>
                <button className={`pd-b${now.kind === "move" ? " is-on" : ""}`} disabled={busy} onClick={() => save("move", "", `${md(day)}を移動の日にしました`)}>
                  移動の日
                </button>
              </div>
              <p className="pd-l">始まる時刻（日本時間）</p>
              <div className="pd-times">
                {TIMES.map((t) => (
                  <button key={t} className={`pd-b${!now.usual && now.at === t ? " is-on" : ""}`} disabled={busy} onClick={() => save(now.kind === "move" ? "move" : "live", t, `${md(day)}を${t}からにしました`)}>
                    {Number(t.slice(0, 2))}時
                  </button>
                ))}
              </div>
              <details className="pd-more">
                <summary>ほかの時刻・題・ひとこと</summary>
                <label>
                  <span>時刻</span>
                  <input type="time" value={at} onChange={(e) => setAt(e.target.value)} />
                </label>
                <label>
                  <span>題</span>
                  <input value={title} maxLength={30} placeholder="年越し配信" onChange={(e) => setTitle(e.target.value)} />
                </label>
                <label>
                  <span>ひとこと</span>
                  <input value={note} maxLength={60} placeholder="夕方の便で移動します" onChange={(e) => setNote(e.target.value)} />
                </label>
                <button className="mp-send" disabled={busy} onClick={() => save(now.kind, now.kind === "rest" ? "" : at, `${md(day)}の予定を入れました`)}>
                  これで入れる
                </button>
              </details>
              {row(day) && (
                <button className="pd-back" disabled={busy} onClick={() => run((t) => send("DELETE", `/${day}`, t), `${md(day)}をもとに戻しました`)}>
                  いつもどおりに戻す
                </button>
              )}
            </>
          )}
          <div role="status">
            {said?.ok && (
              <p className="nph-ok">
                <Icon name="check" size={13} /> {said.ok}
              </p>
            )}
            {said?.err && (
              <p className="err">
                <Icon name="alert" size={13} /> 送れませんでした。{said.err}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}
