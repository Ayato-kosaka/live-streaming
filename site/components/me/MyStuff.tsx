"use client";

import Link from "next/link";
import { useState } from "react";
import type { Sticky } from "@/lib/api";
import { destById, useDests } from "@/lib/dests";
import { jstDay } from "@/lib/nightly";
import { replyName } from "@/lib/replyName";
import Icon from "@/components/ui/IconCore";
import Longer from "@/components/ui/Longer";
import { Pin } from "@/components/live/art";
import NotePic from "@/components/live/NotePic";
import CardPeek from "@/components/cards/CardPeek";
import type { PlanDays, ShownCard } from "@/components/cards/cards";
import ReadAgain, { Waiting } from "./ReadAgain";
import WroteFold from "@/components/ui/WroteFold";

/**
 * 取りに行った結果。**3つを別のものとして持つ。**
 *
 * 前は「取りに行っている最中は `null`、それ以外は配列」の2つしか無くて、
 * 読めなかったときに空の配列を入れていた。すると札の数が **0** と出て、
 * 中身は「まだ1枚も貼っていません」になる。20枚貼ってくれた人の画面が、
 * 電波の細い日に「0枚」と言い切る（`docs/island-standards.md` 10）。
 */
export type Bag<T> = { st: "wait" } | { st: "ok"; list: T[] } | { st: "down" };

/* 日付は `lib/nightly.ts` の `jstDay` で切る。**写しを作らない。**
   ここは前に字をそのまま切っていて、UTC の日付が出ていた */

type Tab = "note" | "card";

/**
 * じぶんが島に置いてきたもの。**紙を、1つの棚に寄せた。**
 *
 * ## なぜ札で切り替えるのか
 *
 * 付箋・カードは（企画も、#1277 で畳むまでは）、前はそれぞれ独立した紙で、上から順に積んであった。
 * **どれも「溜まるほど伸びる」もの**なので、よく来てくれている人ほど
 * 下の紙が遠くなる。付箋を20枚貼った人は、カードを見るまでにスマホ4画面ぶん
 * 送ることになっていた。溜まっても背が変わらない形にするには、
 * **同時に1つしか出さない**のがいちばん確実で、押す回数も1回しか増えない。
 *
 * ## 数は札が持つ
 *
 * どれに何枚あるかは、開かなくても札に出ている。「開いてみないと分からない」
 * のは、畳んだのではなく隠したのと同じ。
 *
 * ## 出す枚数
 *
 * 1件の背が高い順に、付箋3・カード4。押せば最後まで出る
 * （`components/ui/Longer.tsx`）。
 */
export default function MyStuff({
  stickies,
  cards,
  planDays,
  hasChannel,
  onRetry,
  quiet = false,
}: {
  stickies: Bag<Sticky>;
  cards: Bag<ShownCard>;
  planDays: PlanDays;
  /** YouTube のチャンネルが結び付いているか。カードの持ち主はこれで決まる */
  hasChannel: boolean;
  onRetry: () => void;
  /** 面のうえに、押しどころつきの「もう一度よみこむ」がもう出ているか */
  quiet?: boolean;
}) {
  const [tab, setTab] = useState<Tab>("note");
  /** **読めた数しか出さない。** 待っているあいだも、読めなかったときも空欄 */
  const count = (b: Bag<unknown>) => (b.st === "ok" ? String(b.list.length) : "");

  return (
    <section className="panel paper">
      <h2>じぶんのもの</h2>
      <div className="mp-tabs is-2" role="tablist" aria-label="じぶんのもの">
        {(
          [
            ["note", "付箋", count(stickies)],
            ["card", "カード", hasChannel ? count(cards) : ""],
          ] as const
        ).map(([id, label, n]) => (
          <button
            key={id}
            role="tab"
            aria-selected={tab === id}
            className={`mp-tab${tab === id ? " is-on" : ""}`}
            onClick={() => setTab(id as Tab)}
          >
            <span className="mp-tab-l">{label}</span>
            <span className="mp-tab-n">{n}</span>
          </button>
        ))}
      </div>

      <div className="mp-stuff">
        {tab === "note" && <Notes notes={stickies} onRetry={onRetry} quiet={quiet} />}
        {tab === "card" && (
          <Cards
            cards={cards}
            planDays={planDays}
            hasChannel={hasChannel}
            onRetry={onRetry}
            quiet={quiet}
          />
        )}
      </div>
    </section>
  );
}

function Notes({
  notes,
  onRetry,
  quiet,
}: {
  notes: Bag<Sticky>;
  onRetry: () => void;
  quiet: boolean;
}) {
  /* 貼り先の名前は、机で直したぶんが勝つ（`lib/dests.ts`）。焼き込みだけを
     引いていると、名前を直した日から**ここだけ**古い名前を出し続ける。
     読めなかった日は焼き込みの名前に落ちるので、空にはならない。 */
  const { dests } = useDests();
  if (notes.st === "wait") return <Waiting />;
  if (notes.st === "down") return <ReadAgain what="付箋" onRetry={onRetry} quiet={quiet} />;
  if (notes.list.length === 0)
    return (
      <div className="blank">
        <b>まだ1枚も貼っていません</b>
        <p>むちゃな注文ほど、だいたい通ります。</p>
        <Link prefetch={false} className="blank-go" href="/board">
          板に貼りにいく
          <Icon name="right" size={14} />
        </Link>
      </div>
    );
  return (
    <Longer items={notes.list} first={3} step={8} unit="枚" className="mp-notes">
      {(n, i) => {
        const th = destById(dests, n.theme);
        return (
          <li key={n.id}>
            <Pin tone={["#e8879a", "#5fbde0", "#8dd06a", "#f2b53d"][i % 4]} />
            {/* **自分が書いたまま出す**（#83）。長いときは6行で畳む（`WroteFold.tsx`）。
                1件の背が伸びると、3件で止めている一覧（`Longer`）が意味をなさない */}
            <WroteFold t={n.text} lines={6} as="p" className="mp-note-text" />
            {/* 貼った絵。**ここにも出す**——自分の付箋を見に来た人の手元で
                絵が消えていると、貼れていないように読める（`NotePic.tsx`） */}
            {n.pic && <NotePic pic={n.pic} />}
            {/* テーマと日付は札にしない。**枠と余白のぶんだけ背が伸びる**し、
                押せない札が押しどころの隣に並ぶと、合図が濁る。 */}
            <p className="mp-note-foot">
              <span>{th?.name ?? n.theme}</span>
              {/* あやとにだけ送った1枚（応援所の問い合わせ）。板には出ていないので、そう分かるように */}
              {n.private && <span>あやとにだけ</span>}
              {jstDay(n.createdAt) && <span>{jstDay(n.createdAt)}</span>}
              {n.hearts > 0 && (
                <span className="mp-hearts">
                  <svg viewBox="0 0 24 22" aria-hidden>
                    <path
                      d="M12 20.6C6.2 16.6 2 13 2 8.6 2 5.5 4.4 3 7.5 3c1.8 0 3.5.9 4.5 2.3C13 3.9 14.7 3 16.5 3 19.6 3 22 5.5 22 8.6c0 4.4-4.2 8-10 12z"
                      fill="currentColor"
                    />
                  </svg>
                  {n.hearts}
                </span>
              )}
            </p>
            {/* あやとからの返信。**本文と同じ6行で畳む**（2026-12-08 に返信の字数の上限を外した）。
                畳みの箱は `div` なので、包みも `div` にする（`p` の中に `div` は置けない） */}
            {n.reply && (
              <div className="mp-reply">
                {/* 名前は名義から（決定の記録 0104）。運営が見回りで返した1枚は「あやと島案内鳥から」 */}
                <b>{replyName(n)}から</b>
                <WroteFold t={n.reply} lines={6} />
              </div>
            )}
          </li>
        );
      }}
    </Longer>
  );
}

/**
 * もらったカード。
 *
 * カードは配られておらず、その日の写真とその日の名簿から引くたびに
 * 組み立てられている（`functions/src/cards.ts`）。だから、あとから名簿が
 * 入った日のカードも、次に開いたときには並んでいる。
 *
 * チャンネルが結び付いていない人には「無い」と言わない（本人のせいではないし、
 * 実際にはもらっているかもしれない）。全部の並びへの行き先だけを出す。
 */
function Cards({
  cards,
  planDays,
  hasChannel,
  onRetry,
  quiet,
}: {
  cards: Bag<ShownCard>;
  planDays: PlanDays;
  hasChannel: boolean;
  onRetry: () => void;
  quiet: boolean;
}) {
  if (cards.st === "down")
    return <ReadAgain what="カード" onRetry={onRetry} quiet={quiet} />;
  if (cards.st === "wait")
    return (
      <div className="wait is-card" aria-hidden>
        <span />
        <span />
      </div>
    );
  if (cards.list.length === 0)
    return (
      <div className="blank">
        <b>{hasChannel ? "まだ1枚もありません" : "ここに、もらったカードが並びます"}</b>
        {/* **枚数を言わない。** 1つの企画にカード画像は何枚でも貼れるので
            （`functions/src/streamEvents.ts` の `mintCards`。画像 × 投げ銭）、
            「1枚とどきます」は貼られた枚数だけ嘘になる。「翌朝」も古い——
            投げ銭は投げられたその日に台帳へ入るので、貼られた時点で配られる
            （`functions/src/cards.ts` 冒頭）。 */}
        <p>配信で投げ銭すると、その日の写真がカードになって増えていきます。</p>
        <Link prefetch={false} className="blank-go" href="/cards">
          配られたカードを見る
          <Icon name="right" size={14} />
        </Link>
      </div>
    );
  return <CardPeek cards={cards.list} planDays={planDays} first={4} step={8} />;
}
