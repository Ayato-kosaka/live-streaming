"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  getMyWardrobe,
  wearMyOutfit,
  type Outfit,
  type Wardrobe as Shelf,
} from "@/lib/api";
import { useAuth, withRead } from "@/lib/auth";
import Icon from "@/components/ui/IconCore";
import { HeldOver } from "@/components/ui/HeldDish";
import { heldOf } from "@/lib/held";
import "./wardrobe.css";

/* 着せ替え（棚）。**本人が、自分のキャラクターの棚から「いま着る絵」を選ぶ。**
   決まりは `docs/island-character.md` 5章（C-1〜C-9）、理由は決定の記録 0040。

   ## 出すのは、選ぶものがある人にだけ

   棚が1枚以下・キャラクターが居ない・読めなかった人には**何も出さない。**
   `/me` でも `/tip` でも、ここは主役ではない。読めなかったときに札を出して場所を取ると、
   選ぶものの無い大多数の人に、使わない紙を1枚見せることになる。

   ## 2か所で同じ部品

   `/me`（`MyPage.tsx`）と応援所（`components/tip/TipWear.tsx`）は、同じ `useMyShelf` と
   同じ `Wardrobe` を使う。**並べ方・押したときの動き・断られたときの字を1か所に置く**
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

/** 選ぶものがあるか（棚が2枚以上）。**1枚以下の人には着せ替えを出さない** */
export const canPick = (s: MyShelf): s is Extract<MyShelf, { st: "ok" }> =>
  s.st === "ok" && s.w.outfits.length >= 2;

/** いま着ている1枚。選ぶものが無い人は null */
export function wornOutfit(s: MyShelf): Outfit | null {
  if (!canPick(s)) return null;
  return s.w.outfits.find((o) => o.id === s.w.wearing.outfit) ?? null;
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

/**
 * 棚の絵を並べて、押すと着替える。**選ぶものが無い人には何も描かない。**
 *
 * いま着ている1枚は、印（チェック）と字の両方で言う（色だけで言わない）。
 * 押しているあいだは、どれも押せない（1日の回数を二重押しで減らさない）。
 *
 * `stage` を付けると、棚の上に**いま着ている1枚を大きく**出す（`/me`）。
 * `/me` の名前の横の絵は 84px で、着替えても目が行かない（2026-12-03 の録画で、
 * 押した本人が変わったことに気づきにくかった）。押した手元で、大きく入れ替わるのを見せる。
 * 入れ替わったときだけ1回はずむ（開いたときは、はずまない）。
 */
export default function Wardrobe({ shelf, stage = false }: { shelf: ShelfHook; stage?: boolean }) {
  const { s, busy, say, wear } = shelf;
  const worn = wornOutfit(s);
  const wornId = worn?.id ?? null;
  /* 最初に見た1枚。これと違う1枚になったら「着替えた」 */
  const first = useRef<string | null>(null);
  if (first.current === null && wornId) first.current = wornId;
  const changed = !!wornId && first.current !== null && first.current !== wornId;
  useEffect(() => {
    if (changed) first.current = "";
  }, [changed]);
  if (!canPick(s)) return null;
  const now = s.w.wearing.outfit;
  const big = worn ? outfitPic(worn, 640) : null;
  return (
    <div className="wr">
      {stage && worn && (
        <div className="wr-stage" aria-live="polite">
          <span className="wr-stage-pic">
            {big ? (
              <img key={worn.id} src={big} alt="" decoding="async" data-pop={changed ? "" : undefined} />
            ) : null}
            {/* 持たせた料理（決定の記録 0049）。棚のマスには出さない——どの絵を着ても同じ料理なので */}
            {big ? <HeldOver key={`held-${worn.id}`} held={heldOf(s.w.wearing.dish)} /> : null}
          </span>
          <span className="wr-stage-name">
            <span className="wr-stage-k">いま着ている</span>
            {outfitName(worn)}
          </span>
        </div>
      )}
      <ul className="wr-grid">
        {s.w.outfits.map((o) => {
          const on = o.id === now;
          const src = outfitPic(o, 256);
          const going = busy === o.id;
          return (
            <li key={o.id}>
              <button
                type="button"
                className="wr-one"
                aria-pressed={on}
                disabled={!!busy}
                data-going={going ? "" : undefined}
                onClick={() => void wear(o.id)}
              >
                <span className="wr-pic">
                  {src ? <img src={src} alt="" loading="lazy" decoding="async" /> : null}
                  {on && (
                    <span className="wr-mark" aria-hidden>
                      <Icon name="check" size={14} />
                    </span>
                  )}
                </span>
                <span className="wr-name">{outfitName(o)}</span>
                <span className="wr-state">{going ? "着替えています…" : on ? "いま着ている" : "これを着る"}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {say && (
        <p className="wr-say" role="status">
          {say}
        </p>
      )}
    </div>
  );
}
