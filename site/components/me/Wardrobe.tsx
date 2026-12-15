"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getMyWardrobe,
  wearMyOutfit,
  type Outfit,
  type Wardrobe as Shelf,
} from "@/lib/api";
import { useAuth, withRead } from "@/lib/auth";

/* 着せ替えの棚（キャラクターの絵）を読んで、着替える。**本人が、自分のキャラクターの棚から「いま着る絵」を選ぶ。**
   決まりは `docs/island-character.md` 5章（C-1〜C-9）、理由は決定の記録 0040。

   ## 並べるのは、着せ替えの板（1か所）

   棚を並べて押させるのは、着せ替えの板（`components/wardrobe/WearPanel.tsx` の「姿」の札）だけ。
   島のくらし・`/me`（`MyPage.tsx`）・応援所（`components/tip/TipWear.tsx`）の3つの入口が同じ板を開く（VU-34）。
   ここは棚の読み（`useMyShelf`）と、絵・名前の引き方だけを持つ。**押したときの動き・断られたときの字を1か所に置く**
   （`docs/island-standards.md` 33.1）。 */

/** 棚の読み。`none` は「読めたが、選ぶものが無い」 */
export type MyShelf =
  | { st: "wait" }
  | { st: "down" }
  | { st: "none" }
  | { st: "ok"; who: string; w: Shelf };

/** 棚の1枚の絵。背景なしを先に、無ければ背景あり。幅が無ければ近いほうへ */
export function outfitPic(o: Outfit, width: 128 | 256 | 640 = 256): string | null {
  const p = o.plain ?? o.scene;
  if (!p) return null;
  const s = p.sizes ?? {};
  return s[String(width)] ?? s["256"] ?? s["128"] ?? s["640"] ?? p.full ?? null;
}

/** 名前の無い1枚は、足した月で呼ぶ（棚に同じ字の札が2枚並ばないように） */
export function outfitName(o: Outfit): string {
  const n = o.name?.trim();
  if (n) return n;
  const d = new Date(o.addedAt);
  return Number.isNaN(d.getTime()) ? "この絵" : `${d.getFullYear()}年${d.getMonth() + 1}月の絵`;
}

/**
 * 棚に絵があるか（1枚でも）。着せ替えの板（`WearPanel.tsx`）と入口の札（`WearDoor.tsx`・`TipWear.tsx`）と同じ条件。
 * `/me` の立ち位置の絵を、棚の「いま着ている1枚」から引くか（`MyPage.tsx`）
 */
export const canPick = (s: MyShelf): s is Extract<MyShelf, { st: "ok" }> =>
  s.st === "ok" && s.w.outfits.length >= 1;

/** いま着ている1枚。棚が1枚だけなら、その1枚（板も、その1枚に印を付ける）。絵の無い人は null */
export function wornOutfit(s: MyShelf): Outfit | null {
  if (!canPick(s)) return null;
  const os = s.w.outfits;
  return os.find((o) => o.id === s.w.wearing.outfit) ?? (os.length === 1 ? os[0] : null);
}

const SAY = {
  today: "今日の着替えはここまで。また明日、えらんでね。",
  signin: "ログインが切れていました。入りなおしてから、もう一度押してください。",
  moved: "棚が変わっていました。もう一度えらんでください。",
  again: "いま着替えられませんでした。少し待って、もう一度押してください。",
};

export type ShelfHook = {
  s: MyShelf;
  /** 着替えている最中の1枚。**このあいだは、どれも押せない** */
  busy: string | null;
  say: string;
  wear: (outfit: string) => Promise<void>;
  /** 読み直す（面の「もう一度よみこむ」から） */
  reload: () => void;
};

/**
 * 自分の棚を読んで、着替える。
 *
 * @param on 読みに行ってよいか（ログインしてチャンネルを結んでいるとき）
 */
export function useMyShelf(on: boolean): ShelfHook {
  const { token } = useAuth();
  const [s, setS] = useState<MyShelf>({ st: "wait" });
  const [busy, setBusy] = useState<string | null>(null);
  const [say, setSay] = useState("");
  /** 二重押しの関所。state は描き直すまで古いので、同じ瞬間の2回目はこちらで止める */
  const going = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    try {
      const t = await token();
      if (!t) {
        if (alive.current) setS({ st: "down" });
        return;
      }
      const r = await withRead(getMyWardrobe(t));
      if (!alive.current) return;
      setS(
        r.character
          ? { st: "ok", who: r.character.id, w: { wearing: r.wearing, outfits: r.outfits ?? [] } }
          : { st: "none" },
      );
    } catch {
      if (alive.current) setS({ st: "down" });
    }
  }, [token]);

  useEffect(() => {
    if (on) void load();
  }, [on, load]);

  const wear = useCallback(
    async (outfit: string) => {
      if (going.current) return;
      if (s.st === "ok" && s.w.wearing.outfit === outfit) return;
      going.current = true;
      setBusy(outfit);
      setSay("");
      try {
        const t = await token();
        if (!t) throw new Error("401");
        const r = await wearMyOutfit(outfit, t);
        if (!alive.current) return;
        setS({ st: "ok", who: r.character.id, w: { wearing: r.wearing, outfits: r.outfits ?? [] } });
      } catch (e) {
        if (!alive.current) return;
        const code = String(e instanceof Error ? e.message : e).slice(0, 3);
        setSay(code === "429" ? SAY.today : code === "401" ? SAY.signin : code === "404" ? SAY.moved : SAY.again);
        /* 消された1枚を押した（あやとが机で棚を直した）。並びを読み直して、押せるものだけにする */
        if (code === "404") void load();
      } finally {
        going.current = false;
        if (alive.current) setBusy(null);
      }
    },
    [token, s, load],
  );

  const reload = useCallback(() => {
    if (on) void load();
  }, [on, load]);

  return { s, busy, say, wear, reload };
}
