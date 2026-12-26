"use client";

/** 配信の予定の口（`GET /island-api/schedule`）を引く。何を言うかは `lib/schedule.ts` が決める */
import { useEffect, useState } from "react";
import { API_BASE } from "@/lib/api";
import { shapeOf, type Sched } from "@/lib/schedule";

const MIN = 60_000;
let got: Sched | null = null;
let at = 0;
let flight: Promise<Sched | null> | null = null;
const ears = new Set<() => void>();
/** 開いているあいだ、これより詰めて引かない */
const EVERY = 2 * MIN;

export async function fetchSchedule(fresh = false): Promise<Sched> {
  /* 机は、いま入れたものを見たい。島の面は配られている控えで足りる */
  const r = await fetch(`${API_BASE}/schedule${fresh ? `?t=${Date.now()}` : ""}`, { credentials: "omit" });
  if (!r.ok) throw new Error(String(r.status));
  return shapeOf(await r.json());
}

function pull(): Promise<Sched | null> {
  if (flight) return flight;
  if (at && Date.now() - at < EVERY - 1000) return Promise.resolve(got);
  flight = fetchSchedule()
    .then(
      (s) => ((got = s), s),
      /* 落ちたら、前の答えの「配信中」は捨てる（終わった配信へ送らない）。休みと時刻は残す */
      () => (got = got && { ...got, known: false, live: null, booked: got.booked, last: null }),
    )
    .finally(() => {
      at = Date.now();
      flight = null;
      ears.forEach((f) => f());
    });
  return flight;
}

/**
 * いまの時刻と、口の返事。**最初の描画は `now` が `null`**（焼いた HTML と同じ中立の字を出す。水あわせ）。
 * `now` は30秒ごとに進む。口は、画面が見えているあいだ2分ごとに引き直す
 */
export function useSchedule(): { now: Date | null; api: Sched | null } {
  const [now, setNow] = useState<Date | null>(null);
  const [api, setApi] = useState<Sched | null>(null);
  useEffect(() => {
    const hear = () => setApi(got);
    ears.add(hear);
    const tick = () => {
      if (document.hidden) return;
      setNow(new Date());
      void pull();
    };
    setApi(got);
    tick();
    const id = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      ears.delete(hear);
      clearInterval(id);
      document.removeEventListener("visibilitychange", tick);
    };
  }, []);
  return { now, api };
}
