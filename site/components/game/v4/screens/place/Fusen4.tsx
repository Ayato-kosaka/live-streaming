"use client";

/**
 * **ショートの案の付箋（編集がぜんぶ終わる）。**（V-A06-4・V-A06-6。オーナーの依頼 2026-12-22・決定の記録 0111）
 *
 * ショート編集所の画面（`EditRoom4.tsx`）の中だけで使う4つ:
 *
 * | 部品 | いつ・どこに出るか |
 * | --- | --- |
 * | `FusenBand4` | いつも、施設のイラストのすぐ下。今日まだ貼っていない（誘いとボタン）・取っておいた1回がある・今日は使った、の3つの顔 |
 * | `FusenPad4` | 誘いのボタンを押したとき。ゲームの中で付箋を書いて貼る板（島の付箋 `/stickies` と同じ口） |
 * | `FusenDone4` | 特典で編集がぜんぶ終わったあと、はじめて画面に戻ったときに1回。付箋が貼られ、素材が順に仕上がる |
 * | `useFusenSeen4` | 祝いを見たか・はじめの声かけを出したかの、端末の控え |
 *
 * - **ゲームを離れない。** `/board` へ出ると、3D の島を2回読み直すことになる（重い端末ほど戻れない）。書く欄を
 *   ここに置き、送る口（`lib/api.ts` の `postSticky`）・宛先の一覧（`lib/dests.ts`）・断りの言葉（`lib/ask.ts`）は
 *   島の付箋と同じものを使う。貼った付箋は、島の付箋の板にもふつうに並ぶ
 * - 特典が付いたかは**サーバーの答えだけ**で決める（貼った答えの `perk`・編集所の欄の `tip`）。画面で数えない
 * - 宛先は `shorts` で始まる、閉じていないテーマ（サーバーの `tip4.ts` の `isShortTheme4` と同じ頭の字）。
 *   テーマの表が読めないあいだは `shorts-idea`。読めて1つも無ければ、誘いを出さない（貼れない所へ誘わない）
 * - 2枚目からも貼れる（特典は付かない。V-A06-4）。そのことは「今日のぶん」と言う
 */

import { Reading4 } from "../../ui/layer4";
import { Modal4 } from "../../ui/modal4";
import { useEffect, useRef, useState } from "react";
import { postSticky } from "@/lib/api";
import { askRefusal } from "@/lib/ask";
import { useAuth } from "@/lib/auth";
import { useDests } from "@/lib/dests";
import { useLimits } from "@/lib/liveStats";
import { holdBack } from "../../../backStack";
import { InnerBack4 } from "../../ui/inner4";
import { WorldPanel4 } from "../../ui/panel";
import type { Fusen4View } from "./fields4";

/** 貼れるショートのテーマ */
export type FusenDest4 = { id: string; name: string; lead: string; placeholder: string };

const FALLBACK: FusenDest4 = {
  id: "shorts-idea",
  name: "こんなショート動画作って！",
  lead: "",
  placeholder: "例）海外の街灯のない山道下ってみた！",
};

/**
 * 貼れるショートのテーマの並び（読めないあいだは、いつものテーマ1つ）。
 * @return 並び（読めて1つも無ければ空）
 */
export function useFusenDests4(): FusenDest4[] {
  const { added, read } = useDests();
  if (read !== "ok" || !added) return [FALLBACK];
  return added.filter((d) => /^shorts(-|$)/.test(d.id) && !d.closed);
}

const SEEN = "ayato-v4-fusen";

/** 端末の控え（祝いを見た時刻・声をかけたか。読めない端末では、開くたびに1回） */
export function useFusenSeen4() {
  const [seen, setSeen] = useState<{ at: number; hint: boolean } | null>(null);
  useEffect(() => {
    try {
      const o = JSON.parse(window.localStorage.getItem(SEEN) ?? "{}") as { at?: number; hint?: boolean };
      setSeen({ at: Number(o.at) || 0, hint: o.hint === true });
    } catch {
      setSeen({ at: 0, hint: false });
    }
  }, []);
  const keep = (p: Partial<{ at: number; hint: boolean }>) => {
    const next = { ...(seen ?? { at: 0, hint: false }), ...p };
    setSeen(next);
    try {
      window.localStorage.setItem(SEEN, JSON.stringify(next));
    } catch {
      /* 控えられない端末では、次に開いたときにもう一度出る */
    }
  };
  return { seen, keep };
}

/** 付箋の絵（黄色い紙・めくれた角・フィルムの印）。使ったあとは、できあがりの印 */
export function FusenMark4({ size = 52, done = false }: { size?: number; done?: boolean }) {
  return (
    <svg className="fs4-mark" viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false">
      <path d="M9 11h46v32L43 55H9z" fill="rgba(91,63,21,.18)" transform="translate(1 3)" />
      <path d="M9 9h46v32L43 53H9z" fill="#ffe169" />
      <path d="M55 41 43 53V43.5a2.5 2.5 0 0 1 2.5-2.5z" fill="#e8b93a" />
      <path d="M22 4h20v9H22z" fill="#8fd3e6" opacity=".9" transform="rotate(-4 32 8)" />
      {done ? (
        <path d="m19 31 9 9 17-19" fill="none" stroke="#3f8f3a" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
      ) : (
        <>
          <rect x="17" y="19" width="30" height="21" rx="3.5" fill="#5b3f15" />
          <path d="M20 22h3v3h-3zm0 6h3v3h-3zm0 6h3v3h-3zm21-12h3v3h-3zm0 6h3v3h-3zm0 6h3v3h-3z" fill="#ffe169" />
          <path d="m29 24.5 8 5-8 5z" fill="#fff" />
        </>
      )}
    </svg>
  );
}

/**
 * いつも見える入口。
 * @param tip 特典の欄（口の `edit.tip`）
 * @param work 編集中と順番待ちの数（0 なら、次に入れる素材の話にする）
 * @param onWrite 付箋を書く
 */
export function FusenBand4({ tip, work, onWrite }: { tip: Fusen4View; work: number; onWrite: () => void }) {
  if (tip.held) {
    return (
      <section className="fs4-band is-held" data-fusen="held" aria-label="ショートの案の付箋">
        <FusenMark4 done />
        <p className="fs4-t">
          <b>付箋の準備はばっちり！</b>
          <span>
            <i className="fs4-ph">つぎに入れた素材は、</i>
            <i className="fs4-ph">ぜんぶすぐ仕上がるよ。</i>
            <i className="fs4-ph">まとめて入れてね。</i>
          </span>
        </p>
      </section>
    );
  }
  if (tip.today >= tip.perDay) {
    return (
      <section className="fs4-band is-used" data-fusen="used" aria-label="ショートの案の付箋">
        <FusenMark4 done size={48} />
        <p className="fs4-t">
          <b>今日の付箋は貼ったよ</b>
          <span>
            <i className="fs4-ph">ぜんぶ終わらせるのは、</i>
            <i className="fs4-ph">また明日。</i>
          </span>
        </p>
        <button type="button" className="fs4-more" aria-label="もう1枚書く" onClick={onWrite}>
          もう1枚
        </button>
      </section>
    );
  }
  return (
    <section className="fs4-band" data-fusen="open" aria-label="ショートの案の付箋">
      <FusenMark4 />
      <p className="fs4-t">
        <b>
          <i className="fs4-ph">ショートの案を付箋に貼ると、</i>
          <i className="fs4-ph">{work ? "いまの編集がぜんぶ終わる！" : "編集がぜんぶ終わる！"}</i>
        </b>
      </p>
      <div className="fs4-row">
        <span className="fs4-once">1日1回</span>
        <button type="button" className="u4-btn fs4-go" onClick={onWrite}>
          付箋を貼る
        </button>
      </div>
    </section>
  );
}

/** 貼ってよいリンクか（島の付箋の `okLink` と同じ。守りはサーバーの `safeLink`） */
const okLink = (s: string): boolean => {
  try {
    return /^https?:$/.test(new URL(s).protocol);
  } catch {
    return false;
  }
};

/** 断りの言葉（島の付箋 `Notes.tsx` と同じ分け方） */
const refused = (err: string): string =>
  askRefusal(err) ??
  (err.includes("409")
    ? "この話の付箋は、もう締め切りました。"
    : err.includes("429")
      ? "今日はたくさん貼ってくれた。また明日おねがい。"
      : "いま貼れなかった。少し待って、もう一度。");

/**
 * 付箋を書いて貼る板。
 * @param dests 貼れるテーマ（1つなら選ぶ札を出さない）
 * @param work 編集中と順番待ちの数
 * @param perk 今日の特典がまだ残っているか（書く前の言い方だけに使う。付いたかはサーバーの答え）
 * @param onClose とじる
 * @param onPosted 貼れた（特典が付いたか）
 */
export function FusenPad4({ dests, work, perk, onClose, onPosted }: { dests: FusenDest4[]; work: number; perk: boolean; onClose: () => void; onPosted: (perk: boolean) => void }) {
  const { user, token } = useAuth();
  const limits = useLimits();
  const [to, setTo] = useState(dests[0]?.id ?? "");
  const [text, setText] = useState("");
  const [link, setLink] = useState("");
  const [sending, setSending] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const dest = dests.find((d) => d.id === to) ?? dests[0];
  const close = useRef(onClose);
  close.current = onClose;

  /* 端末の戻ると Esc は、この板だけを閉じる（編集所の画面は残す） */
  useEffect(() => holdBack(() => close.current(), "fusen"), []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.isComposing) return;
      e.preventDefault();
      e.stopPropagation();
      close.current();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, []);

  if (!dest) return null;
  const post = async () => {
    const t = text.trim();
    const u = link.trim();
    if (t.length < 2) return setErr("もう少しだけ書いてほしいな");
    if (u && !okLink(u)) return setErr("リンクは http から始まるものだけ貼れるよ");
    setSending(true);
    setErr(null);
    try {
      const r = await postSticky({ theme: dest.id, text: t, link: u || undefined }, await token());
      onPosted(r.perk === true);
    } catch (e) {
      setErr(refused(String(e)));
      setSending(false);
    }
  };

  return (
    <WorldPanel4 title="ショートの案を貼る" id="fusen" onClose={onClose}>
      <form
        className="fs4-pad"
        onSubmit={(e) => {
          e.preventDefault();
          if (!sending) void post();
        }}
      >
        {dests.length > 1 ? (
          <div className="fs4-dests" role="group" aria-label="どこへ">
            {dests.map((d) => (
              <button key={d.id} type="button" className="fs4-dest" aria-pressed={d.id === dest.id} onClick={() => setTo(d.id)}>
                {d.name}
              </button>
            ))}
          </div>
        ) : (
          <p className="fs4-name">{dest.name}</p>
        )}
        <label className="fs4-paper">
          <span className="g-sr">書くこと</span>
          <textarea value={text} onChange={(e) => (setText(e.target.value), setErr(null))} rows={4} maxLength={limits.note} placeholder={dest.placeholder} />
          {user ? <span className="fs4-by">{user.name}</span> : null}
        </label>
        <label className="fs4-link">
          <span>アーカイブのリンク（なくてもいい）</span>
          <input type="url" inputMode="url" value={link} onChange={(e) => (setLink(e.target.value), setErr(null))} maxLength={limits.link} placeholder="https://" />
        </label>
        {err ? (
          <p className="fs4-err" role="alert">
            {err}
          </p>
        ) : null}
        <button type="submit" className="u4-btn" disabled={sending}>
          {sending ? "貼っているよ…" : perk && work ? "貼って、編集をぜんぶ終わらせる" : "貼る"}
        </button>
      </form>
    </WorldPanel4>
  );
}

/**
 * 編集がぜんぶ終わった祝い（受け取りの板と同じ型）。付箋がぺたっと貼られ、素材が順に仕上がる。
 * @param n 終わった本数
 * @param photos 仕上がった素材の写真
 * @param coins 受け取れるコイン
 * @param busy 送っている
 * @param onTake まとめて受け取る
 * @param onClose あとで受け取る
 */
export function FusenDone4({ n, photos, coins, busy, onTake, onClose }: { n: number; photos: { key: string; src: string }[]; coins: number; busy: boolean; onTake: () => void; onClose: () => void }) {
  return (
    <>
      <Reading4 />
      <div className="st4-got-scrim" onClick={onClose} aria-hidden="true" />
      <div className="st4-got fs4-done" role="dialog" aria-modal="true" aria-label="編集がぜんぶ終わった" data-got="fusen">
        <Modal4 />
        <InnerBack4 onClose={onClose} />
        <FusenMark4 size={76} />
        <h3>編集がぜんぶ終わった！</h3>
        <ul className="fs4-done-list" aria-label={`${n}本`}>
          {photos.slice(0, 8).map((p, i) => (
            <li key={p.key} style={{ animationDelay: `${0.35 + i * 0.12}s` }}>
              <img src={p.src} alt="" width={64} height={64} draggable={false} />
              <i style={{ animationDelay: `${0.6 + i * 0.12}s` }} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16">
                  <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </i>
            </li>
          ))}
        </ul>
        <p className="fs4-done-n">
          付箋をありがとう。<b>{n}本</b>が仕上がったよ
        </p>
        <button type="button" className="u4-btn" disabled={busy} onClick={onTake} autoFocus>
          <img src="/game/ui/coin.webp" alt="" width={24} height={24} draggable={false} />
          まとめて受け取る（+{coins.toLocaleString("ja-JP")}）
        </button>
      </div>
    </>
  );
}
