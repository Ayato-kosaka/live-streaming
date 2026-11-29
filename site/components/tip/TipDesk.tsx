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
import { TIP_PLACE } from "@/content/tip";
import TipForm from "./TipForm";
import TipCheck from "./TipCheck";
import TipBack from "./TipBack";
import { TipClosed, TipNoChannel, TipSignIn, TipWaiting } from "./TipPanels";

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
 * **打ちかけ（額とメッセージ）は、打つたびに控える**（`keepDraft`）。読み直し・ログインの行き来・
 * 支払いの画面から戻る（やめた・ブラウザの戻る）で、打ち直させない。捨てるのは、届いたと口が答えたときだけ。
 */
export default function TipDesk() {
  const session = useSearchParams().get("session");
  const { user } = useAuth();
  /* 支払いの画面から戻ってきた。**届いたかは口に聞く**（入っていないと聞けない） */
  if (session) {
    if (user === undefined) return <TipWaiting />;
    if (!user) return <TipSignIn />;
    return <TipBack key={session} session={session} />;
  }
  /* 入力の紙は、戻ってきた紙のあとに**開き直す**（届いたあとの「もう一回届ける」で、捨てた打ちかけを
     前の紙の中身から出し直さない。払われていなかったときは、残した打ちかけから始まる） */
  return <TipPay />;
}

/** 入力 → 最終確認 → 支払いの画面へ（上の表の 1〜6） */
function TipPay() {
  const { user, me, meRead, reloadMe, token, linking } = useAuth();
  const [lim, retryLim] = useTipLimits();
  const [step, setStep] = useState<"form" | "check">("form");
  /** 開いたときの打ちかけ。**描く前に読む**（効果で読むと、1回目の紙が既定の額で出てから替わる） */
  const [saved] = useState<Draft | null>(readDraft);
  /** 打った額（字のまま）。まだ打っていなければ `null`——出すのは幅のいちばん下（口が決める。下の `yen`） */
  const [typed, setYen] = useState<string | null>(saved?.yen ?? null);
  const [typedMessage, setMessage] = useState(saved?.message ?? "");
  const [sending, setSending] = useState(false);
  const [why, setWhy] = useState<Why | null>(null);
  /** この最終確認の紙の合言葉。紙を開くたびに作り、その紙で何回押しても同じ字を送る */
  const attempt = useRef<string | null>(null);
  /** 「払う」を1本にする（同じ瞬間の2回目の押下を、描き直しより先に止める） */
  const [gate] = useState(makeGate);

  /* 紙に出す額とメッセージ。**描くときに決める**（幅が届いてから効果で置くと、1回目の紙が形だけの板になる）。
     打っていなければ幅のいちばん下。打ちかけのメッセージは、いまの字数に収める */
  const yen = typed ?? (lim.st === "ok" ? lim.lim.tipYenMin.toLocaleString("ja-JP") : null);
  const message = lim.st === "ok" ? typedMessage.slice(0, lim.lim.tipMessageMax) : typedMessage;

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
  }, []);

  const pay = useCallback(
    () =>
      gate.run(async () => {
        const n = yen === null ? null : readYen(yen);
        if (n === null || lim.st !== "ok" || yenProblem(yen ?? "", lim.lim) !== null) return false;
        setSending(true);
        setWhy(null);
        attempt.current = attempt.current ?? newAttempt();
        const t = await token();
        const got: CheckoutResult = t
          ? await postTipCheckout(n, message, attempt.current, t)
          : { ok: false, why: "signin" };
        if (got.ok) {
          /* 戻るを押されたときのために、打ちかけを残してから移る。**移るあいだは押せないまま** */
          keepDraft({ yen: yen ?? "", message });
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
    [gate, yen, message, lim, token],
  );

  if (user === undefined) return <TipWaiting />;
  if (!user) return <TipSignIn />;
  if (!me) return meRead === "down" && !linking ? <ReadAgainPanel what="じぶんのこと" onRetry={reloadMe} /> : <TipWaiting />;
  if (!me.channelId || why === "channel") return linking ? <TipWaiting /> : <TipNoChannel name={user.name} />;
  if (lim.st === "wait") return <TipWaiting />;
  if (lim.st === "down") return <ReadAgainPanel what={TIP_PLACE} onRetry={retryLim} />;
  if (lim.st === "off" || why === "closed") return <TipClosed />;

  const n = readYen(yen ?? "");
  if (step === "check" && n !== null) {
    return (
      <TipCheck
        yen={n}
        message={message}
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
    );
  }
  return (
    <TipForm
      lim={lim.lim}
      who={user.name}
      face={me.channelPhoto}
      yen={yen ?? ""}
      message={message}
      onYen={(v) => {
        edit({ yen: v, message });
        if (why !== "ngword") setWhy(null);
      }}
      onMessage={(v) => {
        edit({ yen: yen ?? "", message: v });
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
    />
  );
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
