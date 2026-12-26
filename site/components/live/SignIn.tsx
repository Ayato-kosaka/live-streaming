"use client";

import { Suspense, lazy, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { readySignIn, useAuth, type LinkWhy, type Prompt } from "@/lib/auth";
import Icon from "@/components/ui/IconCore";
import Phrase from "@/components/ui/Phrase";

const SignInHow = lazy(() => import("./SignInHow"));

/**
 * 島へのログイン。
 *
 * 押すと Google の画面が開く。はじめての人は、そこで YouTube の行にチェックを入れないと
 * チャンネルが結べない（結べなかったときの1枚は `ChannelFix`）。押す前に言うのは選ぶアカウントの1行だけにし、
 * チェックの話は手順の絵（`SignInHowGo`）に置く（決定の記録 0139。前は全部を1文で言っていて、読む前に離れられた）。
 * 「確認されていないアプリ」の警告は、Google の審査が通って出なくなった（2026-12-24。#147）。
 *
 * **ログアウトと「島での見え方」は、ここから出ていった（#163）。**
 * 掲示板の折りたたみの中にあって、あやとにもレビューでも
 * 「見つからない」と言われ続けた（#152）。行き先は
 * じぶんのこと（`/me`）で、そこへは看板の自分のアイコンから1タップで着く。
 * ここが持つのは**入る道だけ**にする。
 */
/**
 * 押す前の一言（開いた画面で選ぶもの）。**島でログインのボタンを出すところは、どこもこれを出す**
 * （投げ銭の `/tip` も。同じ意味の字を2か所に書かない。`docs/island-standards.md` 33.1）。
 */
export function SignInNote() {
  return (
    <p className="signin-note">
      <Phrase parts={["いつもコメントしている", "アカウントを選んでね。"]} />
    </p>
  );
}

/**
 * 「うまくいかない人はこちら」。押すと、ログインの手順を絵で1枚ずつ見せる（`SignInHow.tsx`。押すまで読まない）。
 * **ログインのボタンのすぐ下に、どこでも同じものを出す。**
 */
export function SignInHowGo() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="signin-how" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        うまくいかない人はこちら
      </button>
      {open ? (
        <Suspense fallback={null}>
          <SignInHow onClose={() => setOpen(false)} />
        </Suspense>
      ) : null}
    </>
  );
}

/** 押したら何をするか。Google の画面を開いて入りなおすか、`/me` だけ送り直すか */
type FixGo = { signIn: true; prompt?: Prompt } | { signIn: false };

/** 結べなかった理由ごとの、札・文・ボタン・ボタンの先で起きること。 */
type Fix = {
  /** 紙の札。**折ってよいところで切る**（390px で「ア／カウント」と折れた） */
  head: string[];
  /** 折ってよいところで切った文（`components/ui/Phrase.tsx`） */
  lead: string[];
  /** 「いまの ◯◯ には、」を頭に付けるか（どのアカウントで入ったかを見せる） */
  who?: true;
  go: string;
  /** ボタンの先（開いた Google の画面）で何をするか。**「チャンネル」が分からない人にも、何を選べばいいかが分かる1行** */
  note?: string[];
  act: FixGo;
};

/**
 * 理由ごとの1枚。**`none` は、このタブで結ぶところを見ていない人**（前のログインを引き継いだだけ）。
 * 理由が分からないので「見つからなかった」とは言わず、アカウントと許可の両方を選び直してもらう。
 *
 * 書くのは**その人がこれから何をするか**だけ（`docs/island-standards.md` §6）。
 * 割り当て・合言葉・発行先の話はしない。
 */
export const FIX: Record<LinkWhy | "none", Fix> = {
  scope: {
    head: ["YouTube のチェックを", "入れよう"],
    lead: ["YouTube のチェックが、", "入っていなかったよ。"],
    go: "チェックを入れて、もう一度",
    note: ["開いた画面で", "「YouTube」と書いてある行に", "チェックを入れて、続けてね。"],
    act: { signIn: true, prompt: "consent" },
  },
  "no-channel": {
    head: ["チャンネルのある", "アカウントを選ぼう"],
    who: true,
    lead: ["YouTube のチャンネルが", "なかったよ。"],
    go: "アカウントを選びなおす",
    note: ["開いた画面で、", "配信にコメントしている", "アカウントを選んでね。"],
    act: { signIn: true, prompt: "select_account" },
  },
  quota: {
    head: ["いま確かめられなかった"],
    lead: ["YouTube のチャンネルを、", "少し待って", "もう一度たしかめよう。"],
    go: "もう一度たしかめる",
    act: { signIn: false },
  },
  down: {
    head: ["いま確かめられなかった"],
    lead: ["YouTube のチャンネルを、", "少し待って", "もう一度たしかめよう。"],
    go: "もう一度たしかめる",
    act: { signIn: false },
  },
  "bad-token": {
    head: ["入りなおそう"],
    lead: ["うまくつながらなかった。", "もう一度、", "入りなおしてね。"],
    go: "YouTubeで入りなおす",
    act: { signIn: true },
  },
  none: {
    head: ["YouTube とつなごう"],
    lead: ["YouTube のチャンネルと、", "まだつながっていないよ。"],
    go: "アカウントを選んで入りなおす",
    note: ["開いた画面で、", "配信にコメントしている", "アカウントを選んで、", "「YouTube」の行にも", "チェックを入れてね。"],
    act: { signIn: true, prompt: "select_account consent" },
  },
};

/**
 * 入ったのに、YouTube のチャンネルが結べていないときの1枚の中身（`/tip` と `/me`）。
 * **理由はサーバーの答え（`useAuth().link`）だけで決める。** 紙（`.panel.paper`）は置く側が持つ。
 *
 * 混んでいた・届かなかった（`quota`/`down`）は**入りなおさせない。** 手元の合言葉が
 * 生きていれば `/me` だけ送り直す（`retryLink`）。開いた画面で選ぶものは、理由ごとの `note` が言う
 * （押す前の一言 `SignInNote` を重ねない）。
 */
export function ChannelFix({ name }: { name: string }) {
  const { link, signIn, busy, error, retryLink, linkFresh, linking } = useAuth();
  const go = useRef<HTMLButtonElement>(null);
  const f = FIX[link && !link.ok ? link.why : "none"];
  /* Google の画面が開くか。送り直しでも、合言葉が切れていれば入りなおすことになる */
  const google = f.act.signIn || !linkFresh();
  useEffect(() => {
    if (go.current && google) void readySignIn().catch(() => {});
  }, [google]);
  const act = f.act;
  const press = () => {
    if (!act.signIn) retryLink();
    else void signIn(act.prompt);
  };
  const wait = busy || linking;
  return (
    <>
      <h2>
        <Phrase parts={f.head} />
      </h2>
      <p className="fix-lead">
        {f.who && (
          <>
            いまの <b>{name}</b> には、
          </>
        )}
        <Phrase parts={f.lead} />
      </p>
      <button
        ref={go}
        type="button"
        className="signin-go fix-go"
        data-prompt={act.signIn ? act.prompt ?? "" : "retry"}
        onClick={press}
        disabled={wait}
      >
        {wait ? "つないでいます…" : f.go}
      </button>
      {f.note && (
        <p className="fix-note">
          <Phrase parts={f.note} />
        </p>
      )}
      {error && <p className="err">{error}</p>}
    </>
  );
}

export default function SignIn({ compact = false }: { compact?: boolean }) {
  const { user, signIn, error, busy } = useAuth();
  const [open, setOpen] = useState(false);
  const go = useRef<HTMLButtonElement>(null);

  /* **ボタンが画面に出たら、ログインの一式を先に取っておく。**
     押されてから取りに行くと、押した瞬間からポップアップまでに通信が挟まって
     iPhone が塞ぐ（`lib/auth.tsx` の `readySignIn`）。
     出たとき、にするのは**畳みの中や画面の外では取らない**ため。掲示板では
     この部品が閉じた畳みの中に置いてあり、開かない人には何も乗らない。 */
  useEffect(() => {
    const b = go.current;
    if (!b) return;
    const take = () => void readySignIn().catch(() => {});
    if (typeof IntersectionObserver === "undefined") {
      take();
      return;
    }
    const seen = new IntersectionObserver((es) => {
      if (!es.some((e) => e.isIntersecting)) return;
      seen.disconnect();
      take();
    });
    seen.observe(b);
    return () => seen.disconnect();
  }, [user, compact, open]);

  if (user === undefined) return null;

  /* 入っている人には、行き先だけ出す。出したり消したりの操作はここでしない。
     （じぶんのことへ行けば、まとめて1か所にある） */
  if (user) {
    return (
      <Link prefetch={false} className="tile" href="/me">
        {/* 顔は**毎晩入れ直る `channelPhoto`**。ログインした日のまま止まる
            `photo` を出すと、ここだけ古い顔になる（`docs/island-misses.md` #1）。 */}
        {user.channelPhoto ? (
          <img className="tile-icon is-round" src={user.channelPhoto} alt="" />
        ) : (
          <img className="tile-icon" src="/sprites/hut-home.webp" alt="" />
        )}
        <span className="tile-text">
          <b>{user.name} として島にいます</b>
          <i>じぶんのことへ。島での見え方・貼った付箋・ログアウト</i>
        </span>
        <Icon name="right" size={15} className="tile-go" />
      </Link>
    );
  }

  if (compact && !open) {
    return (
      <button className="signin-link" data-to="signin" data-fold="" onClick={() => setOpen(true)}>
        YouTubeでログインする
      </button>
    );
  }

  return (
    <div className="signin">
      <b>YouTubeのアカウントでログインすると</b>
      <ul>
        <li>島のくらしで遊べて、続きが残る</li>
        <li>じぶんのキャラクターとカードを見られる</li>
        <li>出した企画が、自分のものになる</li>
        <li>名前を毎回書かなくていい</li>
        {/* 2026-10-08 から。**ログインでできることが1つ増えた**ので、
            ここに足す（入る理由は、この一覧にしか書いていない） */}
        <li>付箋に絵を貼れる</li>
      </ul>
      <SignInNote />
      <button ref={go} className="signin-go" data-to="signin" onClick={() => void signIn()} disabled={busy}>
        {busy ? "つないでいます…" : "YouTubeでログイン"}
      </button>
      {error && <p className="err">{error}</p>}
      <SignInHowGo />
      {!compact && (
        <p className="signin-skip">ログインしなくても、企画は出せます。</p>
      )}
    </div>
  );
}
