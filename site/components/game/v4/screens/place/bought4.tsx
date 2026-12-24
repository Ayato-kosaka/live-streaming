/**
 * **買った（始めた）が、まだ使えない品の行。**（VU-61 の注・VU-66）
 *
 * 買うと物語が始まる品は5種（レシピ・行き先・外食の料理・ペット・布を外した名所）。前は画面ごとに行を組んでいて、図鑑の外食は絵の
 * 引き方を取り違えて空、乗り場は「物語を見る」と材料が無く、迎えた子は図鑑で「？？？」に戻っていた。
 *
 * - 絵と名前の引き方は `LOOK` の1か所（種類を足すと、全部書くまで型検査が通らない）
 * - 行は `boughtRows4` だけが作る。手がかり（`hint`）・材料（`needs`）・物語（`story`）・押す所（`go`）を必ず持つ
 * - `Bought4`（`facility4.tsx`）を直に使ってよいのは、島の中の遊びに作り替えている台所と料理通りだけ（`gamev4_bought_selftest.mjs`）
 */
import type { ComponentProps } from "react";
import { gameSize } from "../../../art";
import type { Hobby4, View4 } from "../../api4";
import { artOfKey4, canName4, nameOfKey4 } from "../../name4";
import { dishPic4, mediaPic4 } from "../../pics";
import { boughtOf, type Bought, type BoughtKind4 } from "../../story/bought";
import { writeFollow } from "../../story/follow";
import { storyLabel } from "../../story/items";
import { CHAPTERS } from "../../story/script";
import { iconSrc4 } from "../table4";
import { Bought4 } from "./facility4";
import { petHouseOf } from "./fields4";
import { cityArt4, foodName4 } from "./look4";

/** 画面が読む欄（図鑑は、くらしの一部だけを渡す） */
export type BoughtView4 = Pick<View4, "story" | "travel" | "shelf"> & Partial<View4>;
type Look = { name: string | null; art: string | null };

/** 種類ごとの、名前と絵（引けないときは、物語の題と趣味の印） */
const LOOK = {
  recipe: { hobby: "cook", of: (id) => ({ name: canName4(`d:${id}`) ? nameOfKey4(`d:${id}`) : null, art: dishPic4(id) }) },
  trip: { hobby: "travel", of: (id, v) => ({ name: v.travel?.cities.find((c) => c.id === id)?.name ?? null, art: cityArt4(id) }) },
  /* 外食の料理の絵は、口が返す配信の写真（自炊の絵の表には無い） */
  dish: {
    hobby: "gourmet",
    of: (id, v) => {
      const d = v.shelf?.gourmetBought?.find((x) => x.id === id);
      return { name: d?.name ?? null, art: mediaPic4(d?.photo ?? null) ?? dishPic4(id) };
    },
  },
  pet: {
    hobby: "pet",
    of: (id, v) => {
      const p = petHouseOf(v as View4)?.shop.find((x) => x.id === id);
      return { name: p?.name ?? null, art: p?.art ? (gameSize(p.art)?.src ?? null) : null };
    },
  },
  landmark: { hobby: "photo", of: (id) => ({ name: null, art: artOfKey4(`l:${id}`, null) }) },
} satisfies Record<BoughtKind4, { hobby: Hobby4; of: (id: string, v: BoughtView4) => Look }>;

/** 趣味の図鑑に出る種類（5つの趣味とも1つずつ） */
export const BOUGHT_OF4 = { cook: "recipe", travel: "trip", gourmet: "dish", pet: "pet", photo: "landmark" } satisfies Record<Hobby4, BoughtKind4>;

export type BoughtRow4 = Omit<Bought, "needs"> & { art: string; name: string; needs: Bought["needs"] | null; go: { word: string; run: () => void } };

/**
 * 買ったがまだ使えない品の行（買った順）。
 * @param v くらし
 * @param kind 種類
 * @param now いま
 * @param toIsland 島に戻る（「物語を見る」を押すと、その物語を追う形にして戻る。左上の札が次にすることを出す）
 * @return 行
 */
export function boughtRows4(v: BoughtView4, kind: BoughtKind4, now: number, toIsland: () => void): BoughtRow4[] {
  const names = { name: (f: string) => foodName4(f, v.travel?.names?.foods), city: (id: string) => v.travel?.cities.find((c) => c.id === id)?.name ?? null };
  return boughtOf(v.story, kind, now, names).map((b) => {
    const look: Look = LOOK[kind].of(b.id, v);
    return {
      ...b,
      needs: b.needs ?? null,
      name: look.name ?? CHAPTERS[b.story]?.title ?? storyLabel(b.story),
      art: look.art ?? iconSrc4(LOOK[kind].hobby),
      go: {
        word: kind === "pet" ? "会いに行く" : "物語を見る",
        run: () => {
          writeFollow(b.story);
          toIsland();
        },
      },
    };
  });
}

/** 行の並び（受け取った料理のように、買ったあとの行も同じ形で並べてよい。押す所の無い行は作れない） */
export function BoughtList4({ rows, label }: { rows: readonly (Pick<BoughtRow4, "id" | "name" | "line" | "hint" | "needs" | "go"> & { art: string | null; soon?: string; story?: string; tag?: string })[]; label: string }) {
  return <Bought4 rows={rows.map((r) => ({ ...r, needs: r.needs ?? undefined })) as ComponentProps<typeof Bought4>["rows"]} label={label} />;
}
