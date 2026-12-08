"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { ReadAgainPanel } from "@/components/me/ReadAgain";
import {
  keepDraft,
  makeGate,
  newAttempt,
  postTipCheckout,
  readDraft,
  useTipLimits,
  type CheckoutResult,
  type Draft,
} from "./api";
import { readYen, yenProblem } from "./yen";
import Phrase from "@/components/ui/Phrase";
import { TIP_EFFECTS, TIP_PLACE, tipYen, type TipFx } from "@/content/tip";
import { useMyShelf } from "@/components/me/Wardrobe";
import TipForm from "./TipForm";
import { fxFor } from "./TipFxPick";
import TipCheck from "./TipCheck";
import TipGains from "./TipGains";
import TipBack from "./TipBack";
import TipFrame from "./TipFrame";
import { spotOf } from "./route";
import { mark } from "./mark";
import { TipClosed, TipLoading, TipNoChannel, TipSignIn, TipWaiting } from "./TipPanels";

type Why = Extract<CheckoutResult, { ok: false }>["why"];

/** 口に断られたとき、紙に出す1行（**次に何をすればいいか**だけ。仕組みの話はしない） */
const FAIL: Record<Why, string[]> = {
  /* 折ってよいのは塊のあいだだけ（`components/ui/Phrase.tsx`。390px で「度。」が1行に落ちていた） */
  signin: ["入りなおしてから、", "もう一度。"],
  channel: [],
  /* どの語かは言わない（言うと、言い換えて通すための答えになる） */
  ngword: ["使えない言葉が", "入っています"],
  range: ["額かメッセージを、", "なおしてもう一度。"],
  today: ["今日はここまで。", "また明日、届けてね。"],
  closed: [],
  again: ["いま、つなげなかった。", "少し待って、", "もう一度。"],
  down: ["いま、つなげなかった。", "少し待って、", "もう一度。"],
};

/**
 * 断られて入力の紙に戻ったときの、案内鳥のひとこと（**どこを直して、次に何を押すか**）。
 * 紙の中の1行（`FAIL`）は「何が起きたか」、こちらは「次に何をするか」
 */
const FORM_SAY: Record<"ngword" | "range", string[]> = {
  ngword: ["メッセージに、", "使えない言葉が", "入っています。", "②のメッセージを直してから、", "「内容を確認する」を", "押してください。"],
  range: ["金額かメッセージを、", "受け付けられませんでした。", "直してから、", "「内容を確認する」を", "押してください。"],
};

/** 最終確認の紙の、案内鳥のひとこと。断られたときは、次に押すところを言う（払う額は押しどころの字のまま） */
const CHECK_SAY: Record<Why | "none", (yen: string) => string[]> = {
  none: (y) => ["金額とメッセージを", "確かめてください。", `よければ「${y}を払う」を`, "押してください。", "直すときは「なおす」を", "押してください。"],
  signin: (y) => ["ログインが切れていました。", "「YouTubeで入りなおす」を押してから、", `もう一度「${y}を払う」を`, "押してください。"],
  today: () => ["今日の受け付けは、", "ここまでです。", "また明日、", "届けてください。"],
  again: (y) => ["いま、つながりませんでした。", "少し待ってから、", `もう一度「${y}を払う」を`, "押してください。", "まだお支払いはされていません。"],
  down: (y) => ["いま、つながりませんでした。", "少し待ってから、", `もう一度「${y}を払う」を`, "押してください。", "まだお支払いはされていません。"],
  /* 下の3つは最終確認の紙には出ない（入力の紙・チャンネル・お休みへ移る）。型をそろえるためだけに置く */
  ngword: (y) => CHECK_SAY.none(y),
  range: (y) => CHECK_SAY.none(y),
  channel: (y) => CHECK_SAY.none(y),
  closed: (y) => CHECK_SAY.none(y),
};

/**
 * あやと配信の応援所（`/tip`。島の投げ銭。決定の記録 0017・#1405）。**どの紙を出すかは、ここだけが決める。**
 *
 * | 順 | いま | 出す紙 |
 * | --- | --- | --- |
 * | 0 | `?session=…` で戻ってきた | 入っていなければ①、入っていれば ⑤ 口に聞いた答えの紙（`TipBack`） |
 * | 1 | 入っているか分からない | 形だけの板 |
 * | 2 | 入っていない | ① YouTube で入る |
 * | 3 | 自分（`POST /me`）が読めない | 読めなかった（もう一度） |
 * | 4 | チャンネルが結ばれていない（口の 403 も）。**結んでいる最中は形だけの板** | ② 理由ごとの1枚 |
 * | 5 | 幅（`GET /state` の `limits`）が読めない／入っていない（口の 503 も） | 読めなかった／⑥ お休み |
 * | 6 | それ以外 | ③ 入力 → ④ 最終確認 → 支払いの画面へ |
 *
 * **チャンネルは `/me` の答え（サーバーが結んだもの）で見る。** 結べなかった理由も、口が返した
 * `link` だけで決める（画面は YouTube を自分で引かない）。
 *
 * **結んでいる最中（`linking`）は「無い」と言わない。** 入った直後は、結ぶ前の自分が先に
 * 読めることがある。そこで②を出すと、結べている人にも一瞬「入りなおして」と言うことになる。
 *
 * **`?done=1` は読まない。** Stripe の戻り先に付いてくる字で、払ったことも記録に入ったことも言っていない
 * （決定の記録 0023。前はこれだけで「届きました」を出していた）。届いたかは `session` で口に聞く（`TipBack`）。
 *
 * **打ちかけ（額とメッセージと、自分で選んだ演出）は、打つたびに控える**（`keepDraft`）。読み直し・ログインの行き来・
 * 支払いの画面から戻る（やめた・ブラウザの戻る）で、打ち直させない。捨てるのは、届いたと口が答えたときだけ。
 *
 * **どの紙も枠（`TipFrame`）に入れて出す**: 上に道のり（いまどこ・あと何をすれば届くか）と「困ったときはこちら」、
 * 案内鳥のひとこと（その紙で何をすればいいか）、下に安心の案内。案内鳥の字は、紙ごとにここで決める。
 */
export default function TipDesk() {
  const session = useSearchParams().get("session");
  const { user } = useAuth();
  /* 支払いの画面から戻ってきた。**届いたかは口に聞く**（入っていないと聞けない） */
  if (session) {
    if (user === undefined) return <TipLoading />;
    if (!user) return <TipSignIn />;
    return <TipBack key={session} session={session} />;
  }
  /* 入力の紙は、戻ってきた紙のあとに**開き直す**（届いたあとの「もう一回届ける」で、捨てた打ちかけを
     前の紙の中身から出し直さない。払われていなかったときは、残した打ちかけから始まる） */
  return <TipPay />;
}

/** 入力 → 最終確認 → 支払いの画面へ（上の表の 1〜6） */
function TipPay() {
  const { user, me, meRead, reloadMe, token, linking, link } = useAuth();
  const [lim, retryLim] = useTipLimits();
  const [step, setStep] = useState<"form" | "check">("form");
  /** 開いたときの打ちかけ。**描く前に読む**（効果で読むと、1回目の紙が既定の額で出てから替わる） */
  const [saved] = useState<Draft | null>(readDraft);
  /** 打った額（字のまま）。まだ打っていなければ `null`——出すのは幅のいちばん下（口が決める。下の `yen`） */
  const [typed, setYen] = useState<string | null>(saved?.yen ?? null);
  const [typedMessage, setMessage] = useState(saved?.message ?? "");
  /** 自分で選んだ演出（選んでいなければ `null`）。**出す演出は `fxFor` で額と合わせて決める**（下の `effect`） */
  const [picked, setPicked] = useState<TipFx | null>(saved?.effect ?? null);
  /** キャラクターの希望（打ったまま。決定の記録 0049） */
  const [typedWish, setWish] = useState(saved?.wish ?? "");
  /* 着せ替えの棚。**チャンネルを結んだ人だけ引く**（`TipWear` と、希望の欄を出すかの両方がこれを読む） */
  const shelf = useMyShelf(!!me?.channelId);
  const [sending, setSending] = useState(false);
  const [why, setWhy] = useState<Why | null>(null);
  /** 金額とメッセージの紙で、メッセージの欄に入ったか（道のりのピポが「メッセージ」へ歩く） */
  const [inMsg, setInMsg] = useState(false);
  /** この最終確認の紙の合言葉。紙を開くたびに作り、その紙で何回押しても同じ字を送る */
  const attempt = useRef<string | null>(null);
  /** 「払う」を1本にする（同じ瞬間の2回目の押下を、描き直しより先に止める） */
  const [gate] = useState(makeGate);

  /* 紙に出す額とメッセージ。**描くときに決める**（幅が届いてから効果で置くと、1回目の紙が形だけの板になる）。
     打っていなければ幅のいちばん下。打ちかけのメッセージは、いまの字数に収める */
  const yen = typed ?? (lim.st === "ok" ? lim.lim.tipYenMin.toLocaleString("ja-JP") : null);
  const message = lim.st === "ok" ? typedMessage.slice(0, lim.lim.tipMessageMax) : typedMessage;
  /* 送る演出。**幅に入っている額のときだけ**決める（入力の紙の並びと同じ額で決める。100〜199 は `null` で、送らない） */
  const okYen = yen !== null && lim.st === "ok" && yenProblem(yen, lim.lim) === null ? readYen(yen) : null;
  const effect = fxFor(okYen, picked);
  /* 希望の欄の字数。**キャラクターがまだ居ないと棚が答えた人だけ**（読めない・居る・口が配っていないなら欄ごと出さない） */
  const wishMax = shelf.s.st === "none" && lim.st === "ok" && lim.lim.tipWishMax ? lim.lim.tipWishMax : null;
  /* 送る希望。欄を出していない人のは送らない（前に打った控えが残っていても） */
  const wish = wishMax === null ? "" : typedWish.slice(0, wishMax);

  /* 道のりを数える（#1488 の口が入るまでは何もしない。`mark.ts`）。入っていなかった人が、この面で入れたか */
  const wasOut = useRef(false);
  useEffect(() => {
    if (user === null) wasOut.current = true;
    else if (user && wasOut.current) {
      wasOut.current = false;
      mark("login_ok");
    }
  }, [user]);
  const at = paperOf(user, me, lim.st, why, step);
  useEffect(() => {
    if (at === "form") mark("channel_ok");
    if (at === "form") mark("amount");
    if (at === "check") mark("confirm");
  }, [at]);

  /* 入りなおした（自分を読み直した）ら、前に断られた理由は捨てる */
  useEffect(() => {
    setWhy(null);
  }, [me]);

  /* ブラウザの戻るで、**支払いの画面へ移る直前の形のまま**この面が戻ってくることがある（控えからの復帰）。
     そのままだと「つないでいます…」で押せない。押せる形に戻す（合言葉は同じ紙なので、そのまま） */
  useEffect(() => {
    const back = (e: PageTransitionEvent) => {
      if (!e.persisted) return;
      gate.open();
      setSending(false);
    };
    window.addEventListener("pageshow", back);
    return () => window.removeEventListener("pageshow", back);
  }, [gate]);

  /** 打ったものを控えてから、紙に入れる */
  const edit = useCallback((d: Draft) => {
    keepDraft(d);
    setYen(d.yen);
    setMessage(d.message);
    setPicked(d.effect ?? null);
    setWish(d.wish ?? "");
  }, []);

  const pay = useCallback(
    () =>
      gate.run(async () => {
        const n = yen === null ? null : readYen(yen);
        if (n === null || lim.st !== "ok" || yenProblem(yen ?? "", lim.lim) !== null) return false;
        mark("pay");
        setSending(true);
        setWhy(null);
        attempt.current = attempt.current ?? newAttempt();
        const t = await token();
        const got: CheckoutResult = t
          ? await postTipCheckout(n, message, attempt.current, t, fxFor(n, picked), wish)
          : { ok: false, why: "signin" };
        if (got.ok) {
          /* 戻るを押されたときのために、打ちかけを残してから移る。**移るあいだは押せないまま** */
          keepDraft({ yen: yen ?? "", message, effect: picked, wish: typedWish });
          window.location.assign(got.url);
          return true;
        }
        /* 同じ合言葉で別の中身と言われた。次に押したときは新しい合言葉で頼む */
        if (got.why === "again") attempt.current = null;
        setSending(false);
        setWhy(got.why);
        /* 直すのは入力の紙の上。最終確認の紙では直せない */
        if (got.why === "range" || got.why === "ngword") setStep("form");
        return false;
      }),
    [gate, yen, message, picked, wish, typedWish, lim, token],
  );

  if (user === undefined) return <TipLoading />;
  if (!user) return <TipSignIn />;
  if (!me)
    return (
      <TipFrame at="enter" waiting={!(meRead === "down" && !linking)}>
        {meRead === "down" && !linking ? <ReadAgainPanel what="じぶんのこと" onRetry={reloadMe} /> : <TipWaiting />}
      </TipFrame>
    );
  if (!me.channelId || why === "channel") {
    const fix = link && !link.ok ? link.why : "none";
    return (
      <TipFrame
        at="channel"
        waiting={linking}
        fix={fix}
        err={linking ? undefined : `channel_${fix.replace("-", "_")}`}
        guide={
          <p>
            {linking ? (
              <Phrase parts={["YouTube のチャンネルを", "確かめています。", "少しお待ちください。"]} />
            ) : (
              <Phrase parts={["あと少しです。", "下の説明のとおりに、", "ボタンを押してください。"]} />
            )}
          </p>
        }
      >
        {linking ? <TipWaiting /> : <TipNoChannel name={user.name} />}
      </TipFrame>
    );
  }
  if (lim.st === "wait")
    return (
      <TipFrame at="form" waiting>
        <TipWaiting />
      </TipFrame>
    );
  if (lim.st === "down")
    return (
      <TipFrame at="enter">
        <ReadAgainPanel what={TIP_PLACE} onRetry={retryLim} />
      </TipFrame>
    );
  if (lim.st === "off" || why === "closed")
    return (
      <TipFrame at="closed">
        <TipClosed />
      </TipFrame>
    );

  const n = readYen(yen ?? "");
  const err = why ? `pay_${why}` : undefined;
  if (step === "check" && n !== null) {
    return (
      <TipFrame
        at="check"
        err={err}
        spot={spotOf("check", { sending })}
        guide={
          <p>
            <Phrase parts={why ? CHECK_SAY[why](tipYen(n)) : CHECK_SAY.none(tipYen(n))} />
          </p>
        }
      >
      <TipCheck
        yen={n}
        message={message}
        effect={TIP_EFFECTS.find((e) => e.id === effect)?.name ?? null}
        wish={wish}
        who={user.name}
        sending={sending}
        fail={why ? FAIL[why] : null}
        canPay={why !== "today"}
        onPay={() => void pay()}
        onBack={() => {
          setWhy(null);
          attempt.current = null;
          setStep("form");
        }}
        signInAgain={why === "signin" ? <TipSignInAgain /> : null}
      />
      </TipFrame>
    );
  }
  return (
    <TipFrame
      at="form"
      err={err}
      spot={spotOf("form", { msg: inMsg || !!message.trim() })}
      beat={n === null ? "" : String(n)}
      guide={
        why === "ngword" || why === "range" ? (
          <p>
            <Phrase parts={FORM_SAY[why]} />
          </p>
        ) : (
        <>
          <p>
            <Phrase parts={["お越しいただき", "ありがとうございます！"]} />
          </p>
          <ol className="tip-guide-do">
            <li>
              <Phrase parts={["① 応援する金額を", "選んでください。"]} />
            </li>
            <li>
              <Phrase parts={["② あやとへのメッセージを", "書いてください。", "（書かなくても送れます）"]} />
            </li>
            <li>
              <Phrase parts={["③「内容を確認する」を", "押してください。"]} />
            </li>
          </ol>
        </>
        )
      }
    >
    <TipForm
      lim={lim.lim}
      who={user.name}
      face={me.channelPhoto}
      yen={yen ?? ""}
      message={message}
      effect={effect}
      onYen={(v) => {
        edit({ yen: v, message, effect: picked, wish: typedWish });
        if (why !== "ngword") setWhy(null);
      }}
      onEffect={(id) => edit({ yen: yen ?? "", message, effect: id, wish: typedWish })}
      onMessage={(v) => {
        edit({ yen: yen ?? "", message: v, effect: picked, wish: typedWish });
        setWhy(null);
      }}
      shelf={shelf}
      wish={wish}
      wishMax={wishMax}
      onWish={(v) => {
        edit({ yen: yen ?? "", message, effect: picked, wish: v });
        setWhy(null);
      }}
      onNext={() => {
        setWhy(null);
        /* 最終確認の紙を開くたびに、合言葉を1つ作る */
        attempt.current = newAttempt();
        setStep("check");
      }}
      fail={why && why !== "ngword" ? FAIL[why] : null}
      msgFail={why === "ngword" ? FAIL.ngword.join("") : null}
      onWhere={(w) => setInMsg(w === "message")}
    />
    <TipGains />
    </TipFrame>
  );
}

/** いまどの紙か（道のりを数える段の鍵）。上の分かれ道と同じ順で決める */
function paperOf(
  user: unknown,
  me: { channelId?: string | null } | null | undefined,
  lim: string,
  why: Why | null,
  step: "form" | "check",
): "enter" | "signin" | "channel" | "form" | "check" | "closed" {
  if (user === undefined) return "enter";
  if (!user) return "signin";
  if (!me) return "enter";
  if (!me.channelId || why === "channel") return "channel";
  if (lim === "wait" || lim === "down") return "enter";
  if (lim === "off" || why === "closed") return "closed";
  return step;
}

/** 合言葉が切れていたとき。最終確認の紙のまま、入りなおせるようにする */
function TipSignInAgain() {
  const { signIn, busy } = useAuth();
  return (
    <button type="button" className="signin-go tip-signin" onClick={() => void signIn()} disabled={busy}>
      {busy ? "つないでいます…" : "YouTubeで入りなおす"}
    </button>
  );
}
