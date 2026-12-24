/**
 * **手に入れた品の並び（受け取りの札・できあがりの欄）。**
 *
 * 編集所の受け取りは8つか6つで黙って切れ、星も本数も無かった。乗り場の荷物は押しても何も起きないボタンで並んでいた。
 * ここでは1つの品に**名前・絵・星・数を全部渡さないと型検査が通らず**（星の無い品は `star: null`）、入りきらない分は必ず
 * 「ほか n 種類」と言う。見る: `site/selftest/gamev4_item_selftest.mjs`
 */
import { brName4 } from "./ItemCell4";
import { Badge4 } from "../screens/place/Marks4";
import { Count4, Stars4 } from "./state";
import "./ui4.css";

export type Got4 = {
  key: string;
  art: string;
  name: string;
  n: number;
  /** 星（食材・珍品・アプリのように星の無い品は null） */
  star: number | null;
  /** 動画か写真か（どちらでもなければ書かない） */
  media?: "video" | "camera";
};

/**
 * @param items 品
 * @param max 出す種類の数。残りは「ほか n 種類」
 * @param label 読み上げの題
 * @param done 1つずつ、済みの印をつけながら出す（編集がまとめて終わった祝い）
 */
export function GotList4({ items, max, label, done = false }: { items: readonly Got4[]; max: number; label: string; done?: boolean }) {
  if (!items.length) return null;
  const rest = items.length - max;
  return (
    <ul className={done ? "u4-gotlist is-done" : "u4-gotlist"} aria-label={label}>
      {items.slice(0, max).map((x, i) => (
        <li key={x.key} style={done ? { animationDelay: `${0.35 + i * 0.12}s` } : undefined}>
          <span className="u4-cell" role="img" aria-label={`${x.name}${x.star ? ` 星${x.star}` : ""}${x.n > 1 ? ` ${x.n}こ` : ""}`}>
            <img src={x.art} alt="" width={64} height={64} draggable={false} className={x.media ? "is-photo" : undefined} />
            <Stars4 n={x.star ?? 0} />
            <Count4 n={x.n} />
            {x.media ? <Badge4 k={x.media} size={12} /> : null}
            {done ? (
              <i style={{ animationDelay: `${0.6 + i * 0.12}s` }} aria-hidden="true">
                <svg viewBox="0 0 24 24" width="16" height="16">
                  <path d="m5 12.5 4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </i>
            ) : null}
          </span>
          <small>{brName4(x.name)}</small>
        </li>
      ))}
      {rest > 0 ? <li className="u4-gotlist-more">ほか {rest} 種類</li> : null}
    </ul>
  );
}

/** 珍しさの字（ふつうの料理には付けない） */
const RARE_WORD: Record<"common" | "uncommon" | "rare", string | null> = { common: null, uncommon: "やや珍しい", rare: "珍しい" };
/** 珍しい品の印（レシピ屋の棚と、選んだ品の帯。料理通りの席と同じ字） */
export function RareMark4({ rarity }: { rarity: string | undefined }) {
  const word = RARE_WORD[(rarity ?? "common") as keyof typeof RARE_WORD] ?? null;
  return word ? <span className={`u4-rare is-${rarity}`}>{word}</span> : null;
}
