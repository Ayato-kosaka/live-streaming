"use client";

/**
 * **板（下から出る紙）と、板の中で何度も使う小さな部品。**
 *
 * 板は親指の届く下半分に出し、押せるものは 48px 以上（`docs/island-design.md` 3-2）。
 * 押せるものだけが厚み（下の影）を持つ。押せない数字・名前には厚みを付けない。
 */

import { Modal4 } from "./v4/ui/modal4";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/ui/IconCore";
import type { ActBody, MarketBody } from "./api";
import type { ActResult, IslandState, MarketBoard, Me } from "@/content/game";
import type { SeenKey, Step } from "./tutorial";
import type { Look } from "./look";
import { UI_ART } from "./art";

/**
 * 板の名前。`needlogin` はログインしていない人が遊び場を押したときの1行だけの板（G-86。ログインのボタンは置かない。
 * ログインしているのに持ち物が読めていないときは、ログインではなく、その理由の1行）、
 * `landmark` は建った建物の板（名前と「記事を読む」。G-37）。`island` は建築観察（名所の図鑑。G-139）
 */
export type SheetId =
  | "bag"
  | "wear"
  | "island"
  | "kitchen"
  | "farm"
  | "recipe"
  | "market"
  | "errand"
  | "needlogin"
  | "landmark"
  | "petshop"
  /** 趣味のメニュー（`arg` は趣味の id。G-139） */
  | "hobby"
  /** 種の小屋・動物病院（G-112・G-127） */
  | "seed"
  | "vet"
  /** 行き方（G-128） */
  | "route";

/** 板が受け取るもの。遊ぶ層（`PlayLayer.tsx`）が1つ作って配る */
export type Play = {
  me: Me;
  island: IslandState | null;
  board: MarketBoard | null;
  /** 口の時計でのいま（ミリ秒） */
  now: () => number;
  busy: boolean;
  act: (body: ActBody) => Promise<ActResult>;
  trade: (body: MarketBody) => Promise<ActResult>;
  /** 上の帯に1行出す */
  say: (text: string) => void;
  open: (s: SheetId, arg?: string) => void;
  close: () => void;
  /** 島を出て、ほかの面へ */
  leave: (href: string) => void;
  loadBoard: () => void;
  step: Step | null;
  /** 案内の「見た」を覚える（図鑑・レシピ屋・手に持った・建設クエスト。`tutorial.ts`） */
  seen: (k: SeenKey) => void;
  /** いま歩いている姿（自分のキャラクターか、あやとの決まった姿） */
  look: Look;
  /** きょう島を歩いている住人の絵の鍵（注文の板の顔。名前は出さない） */
  folk?: readonly string[];
  /**
   * 行き方（G-128）。板を閉じて、足元からその遊び場の戸口まで足あとを出す（画面の外なら、ふちに向きの矢印）。
   * 歩くのは本人で、自動では歩かない・ワープしない。帯の「行き方」と同じ
   */
  guideTo?: (spot: string) => void;
  /**
   * その遊び場が島に在るか（種の小屋・動物病院のように、絵が届いた日から島に建つものがある）。
   * 無いあいだは、隣の板（畑・ペット屋）から開く
   */
  has?: (spot: string) => boolean;
};

export function Sheet({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <>
      <div className="g-scrim" onClick={onClose} aria-hidden />
      <section className={wide ? "g-sheet is-wide" : "g-sheet"} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <Modal4 kind="sheet" />
        <header className="g-sheet-head">
          <h2>{title}</h2>
          <button className="g-close" onClick={onClose} aria-label="とじる">
            <Icon name="close" size={20} />
          </button>
        </header>
        <div className="g-sheet-body">{children}</div>
      </section>
    </>
  );
}

/** 絵1枚（素材・料理）。字は横に別で置く */
export function Pic({ src, size = 40, dim }: { src: string; size?: number; dim?: boolean }) {
  return <img className={dim ? "g-pic is-dim" : "g-pic"} src={src} alt="" width={size} height={size} loading="lazy" draggable={false} />;
}

export function Coin({ n, size = 16 }: { n: number | string; size?: number }) {
  return (
    <span className="g-coin">
      <img className="g-coin-dot" src={UI_ART.coin} alt="" width={size} height={size} draggable={false} />
      <b>{typeof n === "number" ? n.toLocaleString("ja-JP") : n}</b>
      <span className="g-sr">コイン</span>
    </span>
  );
}

export function Jewel({ n, size = 16 }: { n: number; size?: number }) {
  return (
    <span className="g-jewel">
      <img className="g-jewel-dot" src={UI_ART.jewel} alt="" width={size} height={size} draggable={false} />
      <b>{n.toLocaleString("ja-JP")}</b>
      <span className="g-sr">ジュエル</span>
    </span>
  );
}

/** 進み具合の棒。押せないので厚みを付けない */
export function Bar({ have, need }: { have: number; need: number }) {
  const k = need > 0 ? Math.min(1, have / need) : 1;
  return (
    <span className="g-bar" role="progressbar" aria-valuemin={0} aria-valuemax={need} aria-valuenow={Math.min(have, need)}>
      <i style={{ width: `${(k * 100).toFixed(1)}%` }} />
    </span>
  );
}

/** 難度の★（建築観察の名所。G-117・G-119）。押せないので厚みを付けない */
export function Stars({ n, of = 3 }: { n: number; of?: number }) {
  return (
    <span className="g-stars" aria-label={`難度 ★${n}`}>
      {Array.from({ length: of }, (_, i) => (
        <i key={i} className={i < n ? "is-on" : undefined} />
      ))}
    </span>
  );
}

/** 口の時計で、いまを1秒ごとに数え直す（残り時間の字のため） */
export function useClock(now: () => number, every = 1000): number {
  const [t, setT] = useState(now);
  useEffect(() => {
    const id = window.setInterval(() => setT(now()), every);
    return () => window.clearInterval(id);
  }, [now, every]);
  return t;
}

/** 押せるボタン。押した直後は口の答えが来るまで押せない */
export function Go({
  children,
  onClick,
  disabled,
  tone = "main",
  small,
  guide,
}: {
  children: ReactNode;
  onClick: () => void;
  disabled?: boolean;
  tone?: "main" | "sub" | "gold";
  small?: boolean;
  /** 案内が指しているボタン（輪が広がる） */
  guide?: boolean;
}) {
  return (
    <button className={`g-go is-${tone}${small ? " is-small" : ""}${guide ? " is-guide" : ""}`} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  );
}
