"use client";

import { useRef, useState } from "react";
import Icon from "@/components/ui/IconCore";
import Phrase from "@/components/ui/Phrase";
import { TIP_NAME } from "@/content/tip";
import { presetsIn, readYen, sayYen, yenProblem, type TipLimits } from "./yen";

/**
 * ③ 届ける数（呼び名は `content/tip.ts`）とメッセージを決める紙。
 *
 * **額の幅とメッセージの字数は、口から受けた `lim` だけを見る**（数字を画面に書かない）。
 * 幅の外では「たしかめる」を押せない。押せなくても、正はサーバー（外れた額は 400 で断られる）。
 *
 * ## 数の欄（#1477）
 *
 * | こうしたい | どうしているか |
 * | --- | --- |
 * | 入れた数を打ち直す | 欄に入ったら**中の数を全部選ぶ**（打てば上書き）。2回目に触ったときは選ばない（途中を直せる） |
 * | 消す | 欄の右の「消す」。押すと空にして、欄に戻る（キーボードを閉じない）。空のあいだは場所だけ取って見せない |
 * | ボタンで選ぶ | 押すと欄に入り、そのボタンが**沈んで印が付く**（色だけで言わない）。打った数がボタンと同じでも付く |
 * | 打つ | スマホでは数字のキーボード（`inputMode="numeric"`）。全角の数字・カンマ・`¥`・`円` も読む（`readYen`） |
 * | 打っている途中 | **欄の字を書き換えない**（区切りを足す・全角を半角にするのは、読むときだけ） |
 * | 外れたとき | 欄の下の1行が、何が外れているかとどう直すかを**字で**言い、印を付ける（`sayYen`） |
 *
 * 増やす・減らすボタンは作らない（あやと 2026-11-28）。押すところは、どれも 44px 以上（`tip.css`）。
 */
export default function TipForm({
  lim,
  who,
  face,
  yen,
  message,
  onYen,
  onMessage,
  onNext,
  fail,
  msgFail,
}: {
  lim: TipLimits;
  /** 島での名前（看板の「じぶんのこと」と同じ字） */
  who: string;
  /** 毎晩入れ直る YouTube の顔。無ければ出さない */
  face?: string | null;
  yen: string;
  message: string;
  onYen: (v: string) => void;
  onMessage: (v: string) => void;
  onNext: () => void;
  /** 口に断られて戻ってきたときの1行（折ってよい塊ごと） */
  fail?: string[] | null;
  /** メッセージのほうを直してほしいときの1行（メッセージの欄のすぐ下に出す） */
  msgFail?: string | null;
}) {
  const problem = yenProblem(yen, lim);
  const say = sayYen(yen, lim);
  const picked = readYen(yen);
  const left = lim.tipMessageMax - message.length;
  /* 顔が落ちたら外す（旅先の電波では顔の置き場が落ちてくるとは限らない。`MeButton` と同じ） */
  const [noFace, setNoFace] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  /**
   * 欄に入ったばかりか。入った直後の指・マウスを離したときに、ブラウザがカーソルを置き直して
   * 選んだのを外すことがある（Safari と Chrome）。**入った直後の1回だけ**それを止めて、選び直す
   */
  const fresh = useRef(false);
  const selectAll = (el: HTMLInputElement) => {
    try {
      el.setSelectionRange(0, el.value.length);
    } catch {
      /* 選べない欄（無いはず）。打てば足されるだけで、壊れはしない */
    }
  };
  return (
    <section className="panel paper tip-paper">
      <h2>何{TIP_NAME}届ける？</h2>
      <p className="tip-who">
        {face && !noFace && <img src={face} alt="" onError={() => setNoFace(true)} />}
        <span>
          <b>{who}</b> として届ける
        </span>
      </p>

      <div className="tip-yen" data-bad={say.tone === "bad" ? "" : undefined}>
        <label className="tip-yen-in">
          <input
            ref={box}
            id="tip-yen"
            inputMode="numeric"
            autoComplete="off"
            enterKeyHint="next"
            aria-label={`届ける${TIP_NAME}の数`}
            aria-invalid={problem !== null}
            aria-describedby="tip-yen-hint"
            value={yen}
            onChange={(e) => onYen(e.target.value)}
            onFocus={(e) => {
              fresh.current = true;
              selectAll(e.currentTarget);
            }}
            onMouseUp={(e) => {
              if (!fresh.current) return;
              fresh.current = false;
              e.preventDefault();
              selectAll(e.currentTarget);
            }}
            onBlur={() => {
              fresh.current = false;
            }}
            onKeyDown={() => {
              fresh.current = false;
            }}
          />
          <span className="tip-unit" aria-hidden>
            {TIP_NAME}
          </span>
        </label>
        <button
          type="button"
          className="tip-clear"
          data-off={yen ? undefined : ""}
          aria-hidden={yen ? undefined : true}
          tabIndex={yen ? undefined : -1}
          /* 押しても欄から出ない（スマホのキーボードを一度閉じて開き直さない） */
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            onYen("");
            box.current?.focus();
          }}
        >
          <Icon name="close" size={14} />
          消す
        </button>
      </div>
      <p id="tip-yen-hint" className="tip-hint" data-tone={say.tone}>
        {say.tone !== "ok" && (
          <span className="tip-hint-mark" aria-hidden>
            !
          </span>
        )}
        <span>{say.text}</span>
      </p>

      <div className="tip-presets" role="group" aria-label={`よく届ける${TIP_NAME}の数`}>
        {presetsIn(lim).map((v) => (
          <button
            key={v}
            type="button"
            className="tip-preset"
            aria-pressed={picked === v}
            onClick={() => onYen(v.toLocaleString("ja-JP"))}
          >
            {picked === v && <Icon name="check" size={14} className="tip-preset-on" />}
            <b>{v.toLocaleString("ja-JP")}</b>
            <small>{TIP_NAME}</small>
          </button>
        ))}
      </div>

      <h3>なんて伝える？</h3>
      <textarea
        className="bin tip-msg"
        rows={4}
        maxLength={lim.tipMessageMax}
        placeholder="あやとへのメッセージ"
        aria-label="メッセージ"
        aria-invalid={msgFail ? true : undefined}
        aria-describedby={msgFail ? "tip-msg-fail" : undefined}
        value={message}
        onChange={(e) => onMessage(e.target.value)}
      />
      <p className="tip-left" aria-live="polite">
        {msgFail && (
          <b id="tip-msg-fail" className="tip-msg-fail">
            {msgFail}
          </b>
        )}
        <span>あと {Math.max(0, left).toLocaleString("ja-JP")}字</span>
      </p>

      {fail?.length ? (
        <p className="err">
          <Phrase parts={fail} />
        </p>
      ) : null}
      <button type="button" className="bbtn tip-go" disabled={problem !== null} onClick={onNext}>
        たしかめる
      </button>
    </section>
  );
}
