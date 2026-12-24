/**
 * **効いているアプリの印。**（名前・あと何回）
 *
 * 展望の塔にだけ「あと◯回」があり、料理通りと乗り場では、使ったアプリが効いているのか分からなかった。どのアプリがどの施設に
 * 効くかは口の `shop.buffs[].places`（`functions/src/game/v4/shop.ts` の `BUFF_PLACES4`）だけから読み、施設の全画面
 * （`PlaceScreen4`）の頭に自分で出る。施設は何も書かない。
 */
import { createContext, useContext } from "react";
import { appBySlug } from "@/content/apps";
import type { Hobby4, View4 } from "../../api4";
import type { PlaceId4 } from "../../district";

/** アプリのバフ1つ（`functions/src/game/v4/shop.ts` の `BuffView4`） */
export type Buff4 = {
  app: string;
  hobby: Hobby4;
  on: "trip" | "seat" | "shot";
  /** 効く施設（前の口は返さない） */
  places?: readonly PlaceId4[];
  price: number;
  uses: number;
  open: boolean;
  have: number;
  active: { at: number; left: number; trip: string | null } | null;
};

/** いま開いている板のくらし（施設の全画面の頭が、効いているアプリを読む）。島の画面が渡す */
export const BoardView4 = createContext<View4 | null>(null);

/** 自分の印を持つ画面（島の中の遊びへの作り替えで消えたら、ここも空にする） */
const OWN_MARK: ReadonlySet<string> = new Set(["tower"]);

/** 残りの字（旅のアプリは、出かけた旅が終わるまで効く） */
export const buffLeft4 = (b: Buff4): string => (b.active?.trip ? "この旅に効いています" : `あと${b.active?.left ?? 0}回`);

/**
 * @param place 施設（`all` は売店の棚。効いているもの全部）
 */
export function Buffs4({ place, view }: { place: string; view?: View4 | null }) {
  const held = useContext(BoardView4);
  const all = ((view ?? held) as (View4 & { shop?: { buffs?: Buff4[] } }) | null)?.shop?.buffs ?? [];
  const on = OWN_MARK.has(place) ? [] : all.filter((b) => b.active && (place === "all" || b.places?.includes(place as PlaceId4)));
  if (!on.length) return null;
  return (
    <ul className="pl4-buffs" aria-label="効いているアプリ">
      {on.map((b) => {
        const app = appBySlug(b.app);
        return (
          <li key={b.app} data-buff={b.app}>
            {app?.logo ? <img src={app.logo} alt="" width={22} height={22} draggable={false} /> : null}
            <span>{app?.name ?? b.app}</span>
            <b>{buffLeft4(b)}</b>
          </li>
        );
      })}
    </ul>
  );
}
