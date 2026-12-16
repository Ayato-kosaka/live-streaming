"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Waiting } from "@/components/me/ReadAgain";
import Icon from "@/components/ui/IconCore";
import { useAuth, withRead, type Read } from "@/lib/auth";
import { planRegister, type RegisterPlan } from "@/lib/cardImport";
import { cardWhen } from "./cards";

type Phase =
  | { k: "plan"; read: Read; plan?: RegisterPlan }
  | { k: "go"; plan?: RegisterPlan; err?: string };

/**
 * 「残り N 枚をあやと島カードに登録」の確認 → 始める。
 *
 * **確認では、写真の数だけでなく、カードが渡る人の数を出す。** 登録した写真は
 * その日に投げ銭してくれた人へカードとして渡る（過去の日でも、さかのぼって）。
 * 押す前に知らないと決められないのはそちら（`DropPhoto` の確認と同じ考え）。
 * 数は口の下見（`dryRun`）が出す。**読めなかったら登録を押させない**
 * （`docs/island-misses.md` 決めごと9の6。読めていない相手に、書ける口を開かない）。
 *
 * **押したら、登録は裏の係が回す**（`docs/card-import.md` 3章「裏で登録する」・
 * 決定の記録 0093）。始まったらこの窓を閉じ、進み具合は机の上の板
 * （`ImportProgress`）が出す。画面を閉じても登録は進む。
 */
export default function ImportRegister({
  batch,
  keep,
  flush,
  start,
  onClose,
}: {
  batch: string;
  /** いまの登録予定の枚数 */
  keep: number;
  /** 送っていない「外す」を送り切る */
  flush: () => Promise<boolean>;
  /** 裏の登録を始める。始まったら null、始められなければ言う字 */
  start: () => Promise<string | null>;
  onClose: () => void;
}) {
  const { token } = useAuth();
  const [phase, setPhase] = useState<Phase>({ k: "plan", read: "wait" });
  const [askAgain, setAskAgain] = useState(0);
  const closeRef = useRef<HTMLButtonElement>(null);

  /* ---------- 下見 ---------- */
  useEffect(() => {
    let gone = false;
    setPhase({ k: "plan", read: "wait" });
    (async () => {
      try {
        /* 外したのを送り切ってから数える。送れていないと、外したものまで数に入る */
        if (!(await flush())) throw new Error("flush");
        const t = await withRead(token());
        if (!t) throw new Error("no-token");
        const plan = await withRead(planRegister(t, batch), 30000);
        if (!gone) setPhase({ k: "plan", read: "ok", plan });
      } catch {
        if (!gone) setPhase({ k: "plan", read: "down" });
      }
    })();
    return () => {
      gone = true;
    };
  }, [batch, token, flush, askAgain]);

  const starting = phase.k === "go" && !phase.err;
  useEffect(() => {
    closeRef.current?.focus();
  }, [phase.k]);
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !starting) onClose();
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose, starting]);

  /* ---------- 始める ---------- */
  const go = useCallback(
    async (plan?: RegisterPlan) => {
      setPhase({ k: "go", plan });
      const err = await start();
      if (err === null) onClose();
      else setPhase({ k: "go", plan, err });
    },
    [start, onClose],
  );

  const plan = phase.plan;
  const total = plan?.total ?? keep;

  return (
    <div className="cim-modal" role="dialog" aria-modal="true" aria-label="あやと島カードに登録">
      <button
        className="cim-back"
        aria-label="閉じる"
        tabIndex={-1}
        onClick={() => {
          if (!starting) onClose();
        }}
      />
      <div className="cim-look is-reg">
        <div className="cim-look-head">
          <p>
            <b>あやと島カードに登録</b>
          </p>
          {!starting && (
            <button ref={closeRef} className="cim-close" onClick={onClose} aria-label="閉じる">
              <Icon name="close" size={18} />
            </button>
          )}
        </div>

        <div className="cim-reg">
          <p className="cim-reg-big">
            <b>{total.toLocaleString()}</b>枚を登録します
          </p>
          {phase.k === "plan" && phase.read === "wait" && <Waiting />}
          {phase.k === "plan" && phase.read === "down" && (
            <div className="blank is-off">
              <b>いま、登録する写真の数を読みに行けなかった</b>
              <p>少し待ってから、もう一度。</p>
              <button className="blank-go" onClick={() => setAskAgain((n) => n + 1)}>
                もう一度よみこむ
                <Icon name="refresh" size={14} />
              </button>
            </div>
          )}
          {plan && (
            <>
              {plan.people !== undefined && (
                <p className="cim-reg-who">
                  カードが渡る人 <b>{plan.people.toLocaleString()}</b>人
                </p>
              )}
              {plan.days.length > 0 && (
                <ul className="cim-reg-days" aria-label="日ごとの枚数">
                  {plan.days.map((d) => (
                    <li key={d.day}>
                      <span>{cardWhen(d.day)}</span>
                      <b>{d.count}枚</b>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
          {phase.k === "go" && phase.err && (
            <p className="err" role="alert">
              登録を始められませんでした。{phase.err}
            </p>
          )}
          <div className="cim-reg-row">
            <button className="cim-btn is-sub" onClick={onClose} disabled={starting}>
              やめる
            </button>
            {(phase.k === "go" || (phase.k === "plan" && phase.read === "ok")) && (
              <button className="cim-btn is-go" onClick={() => go(plan)} disabled={starting || total === 0}>
                {starting ? "はじめています…" : phase.k === "go" ? "もう一度おす" : "登録する"}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
