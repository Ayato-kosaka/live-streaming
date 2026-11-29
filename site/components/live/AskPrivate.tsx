"use client";

import { useEffect, useRef, useState } from "react";
import { postSticky } from "@/lib/api";
import { askRefusal, envLine, envOfThisDevice, type AskScreen } from "@/lib/ask";
import { useAuth } from "@/lib/auth";
import { useLimits } from "@/lib/liveStats";
import { step } from "@/lib/steps";
import Icon from "@/components/ui/IconCore";

/**
 * **あやとにだけ送る**（非公開の付箋。#1480。決定の記録 0024）。
 *
 * 支払い・返金・二重の支払い・アカウント・メールアドレスの困りごとは、公開の付箋に
 * 書くと誰でも読めてしまう。ここから送ったものは**あやとの机（`/me/desk` の「付箋に返事」）
 * にしか出ない。** ログインしていなくても送れる。
 *
 * ## 集めないもの
 *
 * パスワード・カードの番号・確認コード・鍵（トークン）。書いてあれば口が断り
 * （`functions/src/askGuard.ts`）、ここはその理由を言い分ける（`lib/ask.ts` の `askRefusal`）。
 * 画面写しも受けない（絵の欄が無い）。
 *
 * ## 添える手がかりは、本人が選ぶ
 *
 * 端末の種類・ブラウザ・困っていた画面・エラーの種類。**はじめは添えない**（同意の範囲を
 * こちらで広げない。`docs/island-standards.md` §29.5）。添える前に、何を添えるかを字で見せる。
 *
 * ## 罠
 *
 * 人には見えない欄（`hp`）と、開いてから送るまでの時間（`t`）を口に渡す。
 * 埋まっていたり速すぎたりすると口が断る。1人1日5通・島ぜんぶで1日100通の枠も口にある。
 */
export default function AskPrivate({
  screen,
  error,
  onSent,
}: {
  /** 困っていた画面（応援所の画面が知っていれば） */
  screen?: AskScreen;
  /** エラーの種類（応援所の画面が名付けたもの。小文字の英数字と `_`） */
  error?: string;
  /** 送れたあとに呼ぶ。**送った字は渡さない** */
  onSent?: () => void;
}) {
  const limits = useLimits();
  const { user, token } = useAuth();
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [mail, setMail] = useState("");
  const [withEnv, setWithEnv] = useState(false);
  const [hp, setHp] = useState("");
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  /** 送れた。**送ったあとの1行を、書く欄の代わりに出す** */
  const [sent, setSent] = useState<null | { mail: boolean }>(null);
  /** 開いた時刻。口へは「開いてから何ミリ秒か」だけを渡す */
  const opened = useRef(0);
  /** 添える手がかり。**画面が出てから組む**（焼いた HTML に UA は無い） */
  const [env, setEnv] = useState<ReturnType<typeof envOfThisDevice> | null>(null);

  useEffect(() => {
    opened.current = Date.now();
    setEnv(envOfThisDevice(screen, error));
  }, [screen, error]);

  const submit = async () => {
    const t = text.trim();
    if (t.length < 2) {
      setErr("もう少しだけ書いてほしいな");
      return;
    }
    const m = mail.trim();
    if (m && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(m)) {
      setErr("メールアドレスの形を、もう一度たしかめてね。");
      return;
    }
    setSending(true);
    setErr(null);
    try {
      await postSticky(
        {
          theme: "tip",
          text: t,
          by: name.trim() || undefined,
          private: true,
          contact: m || undefined,
          env: withEnv && env ? env : undefined,
          hp,
          t: Date.now() - opened.current,
        },
        await token(),
      );
      setSent({ mail: !!m });
      setText("");
      step("ask");
      onSent?.();
    } catch (e) {
      setErr(askRefusal(String(e)) ?? "いま送れなかった。少し待って、もう一度。");
    } finally {
      setSending(false);
    }
  };

  if (sent)
    return (
      <div className="ap ap-done" role="status">
        <p className="ap-h">あやとに届いたよ</p>
        <p className="muted">
          {sent.mail ?
            "返事は、書いてくれたメールアドレスに届くよ。" :
            user ?
              "返事は「じぶんのこと」の付箋に出るよ。" :
              "返事がほしいときは、メールアドレスを添えてもう一度送ってね。"}
        </p>
        <button type="button" className="nt-open" onClick={() => setSent(null)}>
          もう1通書く
          <Icon name="chevron" size={13} />
        </button>
      </div>
    );

  return (
    <div className="ap">
      <p className="ap-h">あやとにだけ送る</p>
      <p className="muted">支払い・返金・アカウント・メールアドレスのことは、ここから。ほかの人には見えないよ。</p>
      <label className="nt-field">
        <span>名前（書かなくてもいい）</span>
        {user ? (
          <span className="bin bin-locked">{user.name} として送ります</span>
        ) : (
          <input
            className="bin"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={limits.name}
            placeholder="呼ばれたい名前"
            autoComplete="off"
          />
        )}
      </label>
      <label className="nt-field">
        <span>こまっていること</span>
        <textarea
          className="bin"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          maxLength={limits.note}
          placeholder="例）PayPay で払ったのに、応援所に出てこない"
        />
      </label>
      <p className="ap-no">
        <Icon name="alert" size={13} /> パスワード・カードの番号・確認コードは書かないでね。
      </p>
      <label className="nt-field">
        <span>返事を受け取るメール（なくてもいい）</span>
        <input
          className="bin"
          type="email"
          inputMode="email"
          autoComplete="email"
          value={mail}
          onChange={(e) => setMail(e.target.value)}
          maxLength={254}
          placeholder="you@example.com"
        />
      </label>
      {env && (
        <label className="ap-env">
          <input type="checkbox" checked={withEnv} onChange={(e) => setWithEnv(e.target.checked)} />
          <span>
            この端末のようすを添える
            <i>{envLine(env)}</i>
          </span>
        </label>
      )}
      {/* 罠の欄。**人には見えない**（`.ap-hp` は画面の外）。読み上げにも出さない */}
      <label className="ap-hp" aria-hidden="true">
        <span>この欄は空のまま</span>
        <input tabIndex={-1} autoComplete="off" value={hp} onChange={(e) => setHp(e.target.value)} />
      </label>
      <div className="brow">
        <button className="bbtn" onClick={submit} disabled={sending}>
          {sending ? "送っています…" : "あやとにだけ送る"}
        </button>
      </div>
      {err && (
        <p className="err">
          <Icon name="alert" size={13} /> {err}
        </p>
      )}
    </div>
  );
}
