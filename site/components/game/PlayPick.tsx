"use client";

/**
 * **島を歩く画面の分かれ道（いまの版の島か、Ver.4 の島か）。**（#1713・#1810 の A-2）
 *
 * 島の枠（`GameLive.tsx`）が呼ぶ歩く画面の束はここ。いまの版の遊ぶ層（`PlayLayer.tsx`）はそのまま束に入れ、
 * Ver.4 の島（`v4/Isle4.tsx`）は**描くと決まったときだけ**取りにいく（いまの版の人は読み込まない）。
 * どちらを描くかは切り替えの目印1つで決まる（`v4/gate4.ts` の表）。テスターではない人の島は、目印が
 * Ver.4 になるまで、いまの版のまま1画素も変わらない。
 *
 * - ログインしている人: Ver.4 の口（`GET /game/v4/me`）に聞く。`closed`（目印の前でテスターではない）は
 *   このタブのあいだ覚えて、聞き直さない。届かない・合言葉が取れないときは Ver.4 を描いたまま、間を空けて聞き直す
 * - ログインしていない人: 誰でも読む島の開き（`GET /game/island`）の `v4` を読む（いまの版の層も同じ答えを読む）
 * - 見本の口（`?gamemock=`）と最初の1枚（`?poster=`）は、いつもいまの版。手元の配りで `?v4mock=1` のときだけ、
 *   ログインを待たずに Ver.4 の口に聞く（撮影の台が口の答えを差し込む。`local.ts` の `onLocal`）
 */

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAuth } from "@/lib/auth";
import { API_BASE } from "@/lib/api";
import PlayLayer, { type PlayProps } from "./PlayLayer";
import { realApi } from "./api";
import { mockFlagOf, onLocal } from "./local";
import { ASK_AGAIN_MS, knownOf, layerOf, probe4, readHint, waitOf, writeHint } from "./v4/gate4";

const Isle4 = dynamic(() => import("./v4/Isle4"), { ssr: false });

/** `closed` を覚えておく鍵（このタブのあいだだけ。人ごと） */
const CLOSED_KEY = "island-game:v4-closed";

function closedFor(uid: string): boolean {
  try {
    return sessionStorage.getItem(CLOSED_KEY) === uid;
  } catch {
    return false;
  }
}

function rememberClosed(uid: string | null) {
  try {
    if (uid) sessionStorage.setItem(CLOSED_KEY, uid);
    else sessionStorage.removeItem(CLOSED_KEY);
  } catch {
    /* 覚えられない端末では、開くたびに聞き直すだけ */
  }
}

/** 合言葉を待つ上限（電波の谷では、返ってこないことがある） */
const TOKEN_MS = 12_000;
const soon = <T,>(p: Promise<T>, ms: number): Promise<T | null> => Promise.race([p.catch(() => null), new Promise<null>((ok) => setTimeout(() => ok(null), ms))]);

export default function PlayPick(props: PlayProps) {
  const auth = useAuth();
  /* 見本の口と最初の1枚は、いつもいまの版（聞きにいかない） */
  const still = useMemo(() => !!props.poster || mockFlagOf() !== null, [props.poster]);
  const v4mock = useMemo(() => !still && onLocal() && new URLSearchParams(window.location.search).has("v4mock"), [still]);
  const [hint] = useState(readHint);
  const signedIn = v4mock ? true : auth.user === undefined ? undefined : !!auth.user;
  const uid = v4mock ? "mock" : (auth.user?.uid ?? null);
  /** Ver.4 の口の答え（聞いた人と組で持つ。人が替わったら聞き直す） */
  const [probe, setProbe] = useState<{ uid: string; why: string; me: unknown } | null>(null);
  const [open, setOpen] = useState<boolean | null>(null);
  /** 島の開きを読みにいって、届かなかった（待つのをやめて Ver.4 を描き、聞き直す） */
  const [openMiss, setOpenMiss] = useState(false);

  /* 合言葉はいちばん新しい口から取る（ログインの口が描き直しで替わっても、聞き直さない） */
  const tokenRef = useRef(auth.token);
  tokenRef.current = auth.token;
  /** 聞きにいった人（同じ人に、並べて2本聞かない） */
  const asked = useRef<string | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => void (alive.current = false);
  }, []);
  useEffect(() => {
    if (still || signedIn !== true || !uid || asked.current === uid) return;
    asked.current = uid;
    if (closedFor(uid)) {
      setProbe({ uid, why: "closed", me: null });
      return;
    }
    void (async () => {
      for (let n = 0; alive.current && asked.current === uid; n++) {
        /* ログインしている人の合言葉が取れないのは、電波のせい。合言葉なしで聞かない（「ログインしていない」と答えるだけ） */
        const token = v4mock ? "mock" : await soon(tokenRef.current(), TOKEN_MS);
        const r = token ? await probe4(API_BASE, token) : { why: "down", me: null };
        /* 聞いているあいだに人が替わったら、捨てる（替わった人には、替わった回が聞く） */
        if (!alive.current || asked.current !== uid) return;
        rememberClosed(r.why === "closed" ? uid : null);
        setProbe({ uid, ...r });
        if (r.why === "ok" || r.why === "closed" || n >= ASK_AGAIN_MS.length) return;
        await new Promise((ok) => setTimeout(ok, ASK_AGAIN_MS[n]));
      }
    })();
  }, [still, signedIn, uid, v4mock]);

  useEffect(() => {
    if (still || signedIn !== false || open !== null) return;
    let on = true;
    void (async () => {
      for (let n = 0; on; n++) {
        const s = await realApi(async () => null).island();
        if (!on) return;
        if (s) return setOpen((s as { v4?: boolean }).v4 === true);
        setOpenMiss(true);
        if (n >= ASK_AGAIN_MS.length) return;
        await new Promise((ok) => setTimeout(ok, ASK_AGAIN_MS[n]));
      }
    })();
    return () => {
      on = false;
    };
  }, [still, signedIn, open]);

  const gate = {
    poster: still,
    signedIn,
    probe: probe && probe.uid === uid ? probe.why : null,
    open,
    openMiss,
    hint,
  };
  const known = knownOf(gate);
  useEffect(() => {
    if (known) writeHint(known);
  }, [known]);

  /* 前に決めたことの無い端末で答えを待つあいだは、どちらも描かない（表紙のまま。島の枠は描き手の onReady まで表紙を
     出している）。いまの版の島を作ってから捨てて、Ver.4 の島を作り直さない */
  if (waitOf(gate)) return null;
  if (layerOf(gate) === "v4") return <Isle4 {...props} first={probe?.uid === uid && probe.why === "ok" ? probe.me : null} mock={v4mock} />;
  return <PlayLayer {...props} />;
}
