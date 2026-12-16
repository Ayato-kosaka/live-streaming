"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { sayable } from "@/components/me/ReadAgain";
import { useAuth, withRead } from "@/lib/auth";
import { getJob, type ImportItem, type ImportJob } from "@/lib/cardImport";
import { cardWhen } from "./cards";
import ImportImg from "./ImportImg";

/** 進み具合を読み直す間隔。動いている間 / 止まっているように見える間 */
const EVERY = 4000;
const EVERY_STALLED = 15000;

/**
 * 裏の登録1回を、開いているあいだだけ追いかける（`GET /cardimport/job`。1書類）。
 *
 * 登録は Cloud Tasks の係が回すので、画面を閉じても進む（`docs/card-import.md`
 * 3章「裏で登録する」）。ここは見に来たときに、いまの数を出すだけ。
 * 動いている回が終わったら `reload` で一覧を読み直す（登録した写真が並びから消える）。
 *
 * 読めなかった回は、前の数を出したまま、同じ間隔でもう一度読む
 * （読めていないことを「止まった」と言わない）。
 */
export function useJob(batch: string | null, initial: ImportJob | null, reload: () => void) {
  const { token } = useAuth();
  const [job, setJob] = useState<ImportJob | null>(initial);
  /** この画面で、動いているところを見たか（終わったあとに結果を出すかどうか） */
  const [seen, setSeen] = useState(false);
  useEffect(() => setJob(initial), [initial]);
  useEffect(() => {
    if (!batch || !job || job.state !== "running") return;
    setSeen(true);
    let gone = false;
    const t = setTimeout(
      async () => {
        try {
          const tk = await withRead(token());
          if (!tk) throw new Error("no-token");
          const j = await withRead(getJob(tk, batch), 12000);
          if (gone) return;
          setJob(j ?? { ...job });
          if (j && j.state !== "running") reload();
        } catch {
          /* 読めなかった。数は前のまま、もう一度 */
          if (!gone) setJob({ ...job });
        }
      },
      job.stalled ? EVERY_STALLED : EVERY,
    );
    return () => {
      gone = true;
      clearTimeout(t);
    };
  }, [batch, job, token, reload]);
  return { job, setJob, seen };
}

/**
 * 机の上に出す、裏の登録の板。
 *
 * - 動いている: 「登録中 n / N枚」と棒。閉じても進むことだけを言う
 * - 15分動いていない: 「止まっています」と「つづきから」
 * - 始められなかった: 「もう一度」
 * - 終わった: 登録した数。落ちた写真があれば並べて「失敗したものだけもう一度」
 */
export default function ImportProgress({
  job,
  items,
  start,
}: {
  job: ImportJob;
  /** この回の候補ぜんぶ（落ちた写真を並べる） */
  items: ImportItem[];
  /** 裏の登録を始める。始まったら null、始められなければ言う字 */
  start: (retryFailed: boolean) => Promise<string | null>;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async (retryFailed: boolean) => {
    setBusy(true);
    setErr(null);
    const e = await start(retryFailed);
    setBusy(false);
    setErr(e);
  };
  const failed = items.filter((i) => i.status === "failed");
  const pct = job.total ? Math.min(100, ((job.done + job.failed) / job.total) * 100) : 0;

  return (
    <section className="panel paper cim-prog" aria-label="あやと島カードに登録">
      <div className="cim-reg">
        {job.state === "running" && (
          <>
            <p className="cim-reg-big" aria-live="polite">
              登録中 <b>{job.done.toLocaleString()}</b> / {job.total.toLocaleString()}枚
            </p>
            <div className="cim-reg-bar" aria-hidden>
              <span style={{ width: `${pct}%` }} />
            </div>
            {job.stalled ? (
              <>
                <p className="err">止まっています。</p>
                <div className="cim-reg-row">
                  <button className="cim-btn is-go" onClick={() => go(job.retryFailed)} disabled={busy}>
                    {busy ? "はじめています…" : "つづきから"}
                  </button>
                </div>
              </>
            ) : (
              <p className="cim-done">このページを閉じても、登録は続きます。</p>
            )}
          </>
        )}

        {job.state === "stopped" && (
          <>
            <p className="err">登録を始められませんでした。</p>
            <div className="cim-reg-row">
              <button className="cim-btn is-go" onClick={() => go(job.retryFailed)} disabled={busy}>
                {busy ? "はじめています…" : "もう一度おす"}
              </button>
            </div>
          </>
        )}

        {job.state === "done" && (
          <>
            <p className="cim-reg-big">
              <b>{job.done.toLocaleString()}</b>枚を登録しました
            </p>
            {failed.length > 0 ? (
              <>
                <p className="cim-reg-fail">登録できなかった写真 {failed.length}枚</p>
                <ul className="cim-fails">
                  {failed.map((f) => (
                    <li key={f.sha}>
                      <ImportImg sha={f.sha} thumb w={f.tw ?? f.w} h={f.th ?? f.h} eager />
                      <span>
                        <b>{cardWhen(f.day)}</b>
                        {/* 口の字は日本語のときだけ出す（英語の例外は読む人に何も足さない） */}
                        {sayable(f.error) && <i>{sayable(f.error)}</i>}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="cim-reg-row">
                  <button className="cim-btn is-go" onClick={() => go(true)} disabled={busy}>
                    {busy ? "はじめています…" : "失敗したものだけもう一度"}
                  </button>
                </div>
              </>
            ) : (
              <div className="cim-reg-row">
                <Link prefetch={false} className="cim-btn is-go" href="/cards">
                  あやと島カードを見る
                </Link>
              </div>
            )}
          </>
        )}

        {err && (
          <p className="err" role="alert">
            {err}
          </p>
        )}
      </div>
    </section>
  );
}
