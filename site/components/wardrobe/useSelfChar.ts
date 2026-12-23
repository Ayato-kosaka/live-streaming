"use client";

/**
 * **自分のキャラクターを引く。**（決まりは `self.ts` の `selfCharOf`）
 *
 * 島を歩く姿（`Isle4.tsx`）と、`/me`・`/tip` の着せ替え（`PageWear.tsx`）が使う。
 *
 * - 口が届かなかったときは、間を空けて聞き直す。電波が戻った・画面に戻ってきたときも聞き直す
 * - 結んだチャンネルは、ログインのあとから入る（`POST /me` の答え）。入ったら名簿をもう一度引く
 * - 引けた答えを端末に覚え、次に開いたときは最初から自分の姿を出す（人ごと。居ないと分かったら消す）
 */

import { useEffect, useMemo, useState } from "react";
import { RESIDENTS } from "@/content/residents";
import { selfCharOf, type Answer, type SelfChar } from "./self";

/** 聞き直すまでの間（ミリ秒）。使い切ったら、電波が戻る・画面に戻るのを待つ */
const RETRY_MS = [2000, 6000, 15000, 45000];

const KEY = "ayato-island-self";

function lastOf(uid: string): string | null {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "null");
    return v && v.uid === uid && typeof v.id === "string" ? v.id : null;
  } catch {
    return null;
  }
}

function keep(uid: string, id: string | null) {
  try {
    if (id) localStorage.setItem(KEY, JSON.stringify({ uid, id }));
    else localStorage.removeItem(KEY);
  } catch {
    /* 覚えられない端末では、開くたびに口の答えを待つ */
  }
}

/**
 * 自分のキャラクター。
 * @param uid ログインしている人（していなければ null）
 * @param channelId 結んだチャンネル（まだなら undefined）
 * @param ask 口に聞く（id・居ない `null`・届かなかった `undefined`）
 */
export function useSelfChar(uid: string | null, channelId: string | undefined, ask: () => Promise<Answer>): SelfChar {
  const [got, setGot] = useState<{ uid: string; answer: Answer; last: string | null } | null>(null);
  useEffect(() => {
    if (!uid) return setGot(null);
    let alive = true;
    let done = false;
    let busy = false;
    let turn = 0;
    let timer = 0;
    setGot({ uid, answer: undefined, last: lastOf(uid) });
    const go = async () => {
      if (done || busy || !alive) return;
      busy = true;
      window.clearTimeout(timer);
      const answer = await ask().catch(() => undefined);
      busy = false;
      if (!alive) return;
      if (answer === undefined) {
        if (turn < RETRY_MS.length) timer = window.setTimeout(() => void go(), RETRY_MS[turn++]);
        return;
      }
      done = true;
      keep(uid, answer);
      setGot({ uid, answer, last: answer });
    };
    const back = () => {
      if (document.visibilityState === "visible") void go();
    };
    void go();
    window.addEventListener("online", back);
    document.addEventListener("visibilitychange", back);
    return () => {
      alive = false;
      window.clearTimeout(timer);
      window.removeEventListener("online", back);
      document.removeEventListener("visibilitychange", back);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 聞き直すのは、人か、結んだチャンネルが替わったとき
  }, [uid, channelId]);
  const g = uid && got?.uid === uid ? got : null;
  return useKnown(uid, channelId, g?.answer, g?.last ?? null);
}

/** 口の答え・名簿・端末の覚えから、1つに決める */
function useKnown(uid: string | null, channelId: string | undefined, answer: Answer, last: string | null): SelfChar {
  const known = useMemo(() => (channelId ? (RESIDENTS.find((r) => r.channel === channelId)?.icon ?? null) : null), [channelId]);
  return useMemo(() => (uid ? selfCharOf(answer, known, last) : { id: null, wait: false }), [uid, answer, known, last]);
}

/**
 * 自分のキャラクター（棚をもう読んでいる面。`/me` の札）。口には聞かず、棚の読みを答えにする
 * @param uid ログインしている人
 * @param channelId 結んだチャンネル
 * @param shelf 棚の読み（`none` は居ない。`wait`・`down` はまだ言えない）
 */
export function useShelfSelf(uid: string | null, channelId: string | undefined, shelf: { st: string; who?: string }): SelfChar {
  const [last, setLast] = useState<string | null>(null);
  useEffect(() => setLast(uid ? lastOf(uid) : null), [uid]);
  return useKnown(uid, channelId, shelf.st === "ok" ? shelf.who : shelf.st === "none" ? null : undefined, last);
}
