/**
 * 配信・料理・伝説・月ごとの面の、小見出しと札に使う絵。
 *
 * `components/ui/Icon.tsx` は「記号」だけを持つ場所なので、ここには記号ではなく
 * **小さなイラスト**を置く（`docs/island-design.md`）。
 *
 * 前はここで1点ずつ SVG を手で描いていた。ページの部品を応援所・遊び方と同じ画風の絵に揃えたら、
 * 見出しの絵だけが平たく淡く残って、何の絵か読めなかった（点検 2027-01-02・0166）。
 * 絵は `sprites/mini/art-*.webp`。描き直しは `.claude/skills/chatgpt-image/sprites/world.json` の `b5`。
 */
import type { ReactElement } from "react";

type P = { size?: number; className?: string };

const art = (name: string) =>
  function Art({ size = 44, className }: P): ReactElement {
    return (
      <img
        className={`art${className ? ` ${className}` : ""}`}
        src={`/sprites/mini/art-${name}.webp`}
        alt=""
        width={size}
        height={size}
        decoding="async"
      />
    );
  };

/** 企画会議の机 */
export const ArtMeeting = art("meeting");
/** 買い出しのかご */
export const ArtBasket = art("basket");
/** 鍋 */
export const ArtPot = art("pot");
/** たき火（もう一度やり直した日） */
export const ArtFlame = art("flame");
/** 配信のカメラ */
export const ArtCam = art("cam");
/** メダル */
export const ArtMedal = art("medal");
/** スタンプ */
export const ArtStamp = art("stamp");
/** 太陽（天気がいい日） */
export const ArtSun = art("sun");
/** トロフィー */
export const ArtTrophy = art("trophy");
/** アプリ作りのパソコン */
export const ArtLaptop = art("laptop");
/** 歩いた靴 */
export const ArtBoots = art("boots");
/** アルバム */
export const ArtBook = art("book");
/** 丘の記念碑 */
export const ArtMonument = art("monument");
/** 棚 */
export const ArtShelf = art("shelf");
/** 道しるべ */
export const ArtSignpost = art("signpost");
/** ヘッドホン（ナニコレのアプリ） */
export const ArtHeadphones = art("headphones");
