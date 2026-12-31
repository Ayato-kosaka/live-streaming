"use client";

import { useRef, useState } from "react";
import Icon from "@/components/ui/IconCore";
import Phrase from "@/components/ui/Phrase";
import { TIP_NAME, tipCount, tipYen, type TipFx } from "@/content/tip";
import type { ShelfHook } from "@/components/me/Wardrobe";
import { presetsIn, readYen, sayYen, yenProblem, type TipLimits } from "./yen";
import TipFxPick from "./TipFxPick";
import TipWear from "./TipWear";
import { useKeyboardGap } from "./kb";

/**
 * ③ 届ける数（呼び名は `content/tip.ts`）とメッセージを決める紙。
 *
 * **額の幅とメッセージの字数は、口から受けた `lim` だけを見る**（数字を画面に書かない）。
 * 幅の外では「内容を確認する」を押せない。押せなくても、正はサーバー（外れた額は 400 で断られる）。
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
 *
 * ## 並び（#1478）
 *
 * 案内鳥のひとこと（①金額 ②メッセージ ③「内容を確認する」）と同じ順に、1・2 の札を付けて並べる。
 * 配信に出る演出（`TipFxPick`。#1481）は、**メッセージと希望のあと**に置く（決定の記録 0162）。前は額のボタンのすぐ下に
 * 置いていて、札11枚ぶん（スマホで約640px）メッセージの欄が下へ送られ、金額を選ぶ画面には「内容を確認する」だけが見えて、
 * メッセージの欄が在ることが分からなかった。**金額のボタンとメッセージの欄のあいだに、ほかのものを挟まない。**
 * いちばん下は**金額と「内容を確認する」の帯**（`.tip-bar`）で、紙が見えているあいだは画面の下に貼り付く。
 * スマホの文字の板が出ても、帯は板の上に出る（`kb.ts`）。金額が外れているときは、帯も何が外れているかを字で言う。
 * 帯の上には、押すと何が起きるか（まだ払われない・次の画面で確かめる）を1行で書く。
 *
 * ## キャラクターの希望（決定の記録 0050）
 *
 * 2 の中、メッセージの下。**キャラクターがまだ島に居ない人にだけ**出す（棚の答えが「無い」のとき。`TipDesk` が決めて
 * `wishMax` を渡す。読めない・居る人には出さない）。字数は口から受けた数だけ。配信には出ない。
 */
export default function TipForm({
  lim,
  who,
  face,
  yen,
  message,
  effect,
  onYen,
  onEffect,
  onMessage,
  onNext,
  fail,
  msgFail,
  onWhere,
  shelf,
  wish,
  wishMax,
  onWish,
}: {
  lim: TipLimits;
  /** 島での名前（看板の「じぶんのこと」と同じ字） */
  who: string;
  /** 毎晩入れ直る YouTube の顔。無ければ出さない */
  face?: string | null;
  yen: string;
  message: string;
  /** いま選ばれている演出（`TipFxPick` の `fxFor`）。選べるものが無い額では `null`。「なし」は `TIP_FX_NONE` */
  effect: TipFx | null;
  onYen: (v: string) => void;
  onEffect: (id: TipFx) => void;
  onMessage: (v: string) => void;
  onNext: () => void;
  /** 口に断られて戻ってきたときの1行（折ってよい塊ごと） */
  fail?: string[] | null;
  /** メッセージのほうを直してほしいときの1行（メッセージの欄のすぐ下に出す） */
  msgFail?: string | null;
  /** 金額の欄とメッセージの欄の、どちらに入ったか（道のりのピポが歩く） */
  onWhere?: (w: "amount" | "message") => void;
  /** 着せ替えの棚（`TipDesk` が1回だけ引く） */
  shelf: ShelfHook;
  /** キャラクターの希望（打ったまま） */
  wish: string;
  /** 希望の字数。**欄を出さないときは `null`**（キャラクターが居る・まだ分からない・口が配っていない） */
  wishMax: number | null;
  onWish: (v: string) => void;
}) {
  const problem = yenProblem(yen, lim);
  const say = sayYen(yen, lim);
  const picked = readYen(yen);
  const left = lim.tipMessageMax - message.length;
  /* 顔が落ちたら外す（旅先の電波では顔の置き場が落ちてくるとは限らない。`MeButton` と同じ） */
  const [noFace, setNoFace] = useState(false);
  const box = useRef<HTMLInputElement>(null);
  const paper = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  useKeyboardGap(paper, bar);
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
    <section ref={paper} className="panel paper tip-paper tip-form">
      <h2>何{TIP_NAME}届ける？</h2>
      {/* 誰として届けるか。右端に着せ替えの札（キャラクターの棚に絵が1枚でもある人だけ。押すと、島のくらし・/me と
          同じ着せ替えの板が開く。`TipWear.tsx`）。札はボタンなので、ここは p ではなく div */}
      <div className="tip-who">
        {face && !noFace && <img src={face} alt="" onError={() => setNoFace(true)} />}
        <span>
          <b>{who}</b> として届ける
        </span>
        <TipWear shelf={shelf} />
      </div>

      <h3 className="tip-part">
        <span className="tip-num" aria-hidden>
          1
        </span>
        金額
      </h3>
      <div className="tip-yen" data-bad={say.tone === "bad" ? "" : undefined}>
        <img className="tip-yen-treat" src="/tip/treat-s.webp" alt="" width={60} height={17} />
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
              onWhere?.("amount");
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

      <h3 className="tip-part">
        <span className="tip-num" aria-hidden>
          2
        </span>
        メッセージ
        <small>（書かなくても送れます）</small>
      </h3>
      <textarea
        className="bin tip-msg"
        rows={4}
        maxLength={lim.tipMessageMax}
        placeholder="あやとへのメッセージ"
        aria-label="あやとへのメッセージ（書かなくても送れます）"
        aria-invalid={msgFail ? true : undefined}
        aria-describedby={msgFail ? "tip-msg-fail" : undefined}
        value={message}
        onChange={(e) => onMessage(e.target.value)}
        onFocus={() => onWhere?.("message")}
      />
      <p className="tip-left" aria-live="polite">
        {msgFail && (
          <b id="tip-msg-fail" className="tip-msg-fail">
            {msgFail}
          </b>
        )}
        <span>あと {Math.max(0, left).toLocaleString("ja-JP")}字</span>
      </p>
      {wishMax !== null && (
        <div className="tip-wish">
          {/* 題は字だけ（押すところにしない。欄の名前は aria-label で同じ字を持つ。メッセージの欄と同じ形） */}
          <p className="tip-wish-head" aria-hidden>
            キャラクターの希望
            <small>（なくてもOK）</small>
          </p>
          <textarea
            id="tip-wish"
            className="bin tip-wish-in"
            aria-label="キャラクターの希望（なくてもOK）"
            rows={2}
            maxLength={wishMax}
            placeholder="好きな動物、映画、食べ物、趣味など"
            value={wish}
            onChange={(e) => onWish(e.target.value)}
            onFocus={() => onWhere?.("message")}
          />
          <p className="tip-left" aria-live="polite">
            <span>あと {Math.max(0, wishMax - wish.length).toLocaleString("ja-JP")}字</span>
          </p>
        </div>
      )}

      <TipFxPick yen={problem === null ? picked : null} effect={effect} onPick={onEffect} />

      {fail?.length ? (
        <p className="err">
          <Phrase parts={fail} />
        </p>
      ) : null}
      <p className="tip-next tip-next-form">
        <Phrase parts={["「内容を確認する」を押しても、", "まだお支払いはされません。", "次の画面で、", "金額とメッセージを確かめます。"]} />
      </p>
      <div ref={bar} className="tip-bar">
        <p className="tip-bar-sum" data-tone={say.tone} aria-hidden>
          {problem === null && picked !== null ? (
            <>
              <b>{tipCount(picked)}</b>
              <span>（{tipYen(picked)}）を届ける</span>
            </>
          ) : (
            <>
              <span className="tip-hint-mark">!</span>
              <span>{say.text}</span>
            </>
          )}
        </p>
        <button type="button" className="bbtn tip-go" disabled={problem !== null} onClick={onNext}>
          内容を確認する
        </button>
      </div>
    </section>
  );
}
