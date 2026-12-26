import DoorName from "@/components/ui/DoorName";
import { walkedDoor } from "@/content/walked";
import Link from "next/link";
import type { ReactNode } from "react";
import Icon, { type IconName } from "@/components/ui/Icon";
import Walked from "@/components/atlas/Walked";
import Flag from "@/components/ui/Flag";
import { LiveNumber } from "@/lib/liveStats";
import { COUNTRIES } from "@/content/countries";
import { RECIPES } from "@/content/recipes";
import { LEGENDS } from "@/content/legends";
import { STREAM_TYPES } from "@/content/streamTypes";
import { ALL_APPS } from "@/content/apps";
import { STATS_FALLBACK } from "@/content/site";
import { ACTIVE_FRIENDS } from "@/content/residents";
import { PLACES, placeById, type SpotId } from "@/components/island/layout";

/**
 * これまでの棚。「これまで」の章の顔。
 *
 * ## 何を消したか
 *
 * 前はここに、行き先カード3枚（道しるべ・キッチン・伝説）と、
 * 国旗18個の一覧と、料理12品の帯があった。国旗18は `/map` の1画面目そのもので、
 * 料理12品は `/kitchen` の1画面目そのもの（`docs/island-ux.md` 3.4）。
 * **行き先のページを開く前に、そのページを読ませていた。**
 * それだけで 2,000px 近くあって、しかも押しどころは 36px と 21px だった。
 *
 * ## 何に置き換えたか
 *
 * 格子。1マスに「数・場所の名前・1行・中身の見本」を入れる。
 * 見本は一覧ではなく**手前の数個だけ**。全部出すのが行き先のページの仕事で、
 * ここの仕事は「何がどれだけあるか」を1目で見せること。
 *
 * 縦に並ぶ横長カードを積むのをやめて格子にしたのは、
 * 章ごとに違う顔をさせるため。上の章は名刺（横組み1枚）、ここは棚（格子）。
 * 同じ形が4章つづくと、看板の文字しか変わらない面になる。
 */

/** 「旅した◯カ国」の数。すぐ上の `<Walked />` と同じ答えになる */
const WALKED = walkedDoor();

type Box = {
  /** 軒の鍵。**名前と行き先は入口の表から引く**（`components/island/layout.ts` の `PLACES`。R-22）。
      前はここに手で「愉快な仲間達」と書いてあって、同じ `/friends` が島では「住んでる人」だった（#1279） */
  id: SpotId;
  /**
   * その場所の絵。**6マスとも別のもの。**
   *
   * 棚は島の入口を6つ並べたところなので、島の中の看板と同じ絵が付いていないと
   * 「どこへ行くマスなのか」が名前を読むまで分からない。
   * 大きく出すぶん（面の見出し）は焼いたスプライトのままで、
   * ここは 26px なので `Icon.tsx` の絵を使う（`components/ui/Icon.tsx` の注）。
   */
  mark: IconName;
  note: string;
  /** 数。Firestore から届くものは LiveNumber を渡して、静かに差し替えさせる */
  n: ReactNode;
  unit: string;
  /** マスの中に置く見本。数個だけ */
  sample: ReactNode;
};

export default function Shelf() {
  const s = STATS_FALLBACK;
  // 新しく行った国から。古い順に出すと、いま追いかけている旅がいちばん後ろになる
  const flags = [...COUNTRIES].sort((a, b) => b.order - a.order).slice(0, 6);
  const dishes = [...RECIPES].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 4);

  const boxes: Box[] = [
    {
      id: "map",
      mark: "flagpost",
      /* **終点の街を書かない。** 旅は毎日進むので、書いた翌日から嘘になる
         （`app/travel/page.tsx` の同じ注）。出発した日はもう動かないので、そこだけ言う */
      note: "日本を出てから、どこをどう通ってきたか",
      /* **焼いた数を出さない。** ここは `STATS_FALLBACK.countries`（＝毎晩焼く
         `COUNTRIES_WALKED`）を出していて、**同じ表紙の名刺の帯が 23、この札が 22**
         だった。どちらも押した先は `/map` で、あちらの章の合計は 23。
         **1つの面の中で、同じものを指す数が2つあった**（`docs/island-misses.md` #165）。

         焼き込みでは足りないのは、この数が**日付で変わる**から。
         静的書き出し（`output: "export"`）なので焼いた日の数が固まるのに対して、
         中身は旅程を今日で切って数える（`content/walked.ts` の「なぜ焼き込みでは
         だめか」）。国境を越えた日の 00:00 から、その晩の焼き直しが配られるまで、
         焼いた数は1つ少ないままになる。**画面が出てから数え直すしかない。**

         帯（`components/home/Meishi.tsx`）と**同じ `<Walked />`** を使う。
         出どころを同じにしないと、片方だけ直したときに今回と同じことが起きる。 */
      n: <Walked />,
      unit: "カ国",
      sample: (
        <span className="shelf-flags">
          {flags.map((c) => (
            <Flag key={c.slug} slug={c.slug} size={22} />
          ))}
        </span>
      ),
    },
    {
      id: "kitchen",
      /* 小屋そのものの絵（`kitchen`）は上の帯と面の見出しに既に2回出ている。
         ここが数えているのは小屋ではなく**押したスタンプの数**なので、帳面のほうを出す */
      mark: "stampbook",
      note: "その土地のものを、買い出しから作って食べる",
      n: RECIPES.length,
      unit: "品",
      sample: (
        <span className="shelf-dishes">
          {dishes.map((r) => (
            <img key={r.slug} src={`/sprites/${r.icon}.webp`} alt="" loading="lazy" />
          ))}
        </span>
      ),
    },
    {
      id: "streams",
      mark: "tower",
      note: "クッキング、おさんぽ、アプリ作り、企画会議、月末",
      n: <LiveNumber statKey="streams" fallback={s.streams} />,
      unit: "本",
      sample: (
        <span className="shelf-types">
          {STREAM_TYPES.map((t) => (
            <em key={t.slug} style={{ ["--hb" as string]: t.color }}>
              {t.name.replace(/配信$/, "")}
            </em>
          ))}
        </span>
      ),
    },
    {
      id: "legends",
      mark: "hill",
      note: LEGENDS[0]?.title ?? "いまも話に出てくる企画",
      n: LEGENDS.length,
      unit: "つの伝説",
      sample: (
        <span className="shelf-line">
          {LEGENDS.slice(0, 3).map((l) => (
            <em key={l.slug}>{l.title}</em>
          ))}
        </span>
      ),
    },
    {
      id: "apps",
      mark: "workshop",
      note: "旅先で、配信しながら作っている",
      /* **手で数えない。** ここは配信で作った2本（`APPS`）だけを数えていて、
         `/apps` も `/about` も3本（日本を出る理由になった1本目を含む）を出していた。
         同じ数は1か所から（`content/apps.ts`）。 */
      n: ALL_APPS.length,
      unit: "つのアプリ",
      sample: (
        <span className="shelf-apps">
          {ALL_APPS.map((a) => (
            <em key={a.slug}>{a.name}</em>
          ))}
        </span>
      ),
    },
    {
      id: "friends",
      mark: "friends",
      note: "配信に来てくれる人が、そのまま島の住人になる",
      n: <LiveNumber statKey="activeFriends" fallback={ACTIVE_FRIENDS} />,
      unit: "人",
      sample: <span className="shelf-line"><em>キャラクターも作れる</em></span>,
    },
  ];

  /* **並びも入口の表のまま**（R-20 の順）。マスの中身（数・見本）だけがここの仕事 */
  const rank = (id: SpotId) => PLACES.findIndex((p) => p.id === id);
  const sorted = [...boxes].sort((a, b) => rank(a.id) - rank(b.id));

  return (
    <div className="shelf">
      {sorted.map((b) => {
        const door = placeById(b.id);
        return (
        <Link prefetch={false} className="shelf-box" key={b.id} href={door.href}>
          <span className="shelf-mark" aria-hidden>
            <Icon name={b.mark} size={26} />
          </span>
          <span className="shelf-n">
            <em>{b.n}</em>
            <i>{b.unit}</i>
          </span>
          <b className="shelf-name"><DoorName label={door.label} door={WALKED} /></b>
          <span className="shelf-note">{b.note}</span>
          {b.sample}
          <span className="shelf-go" aria-hidden>
            <Icon name="right" size={14} />
          </span>
        </Link>
        );
      })}
    </div>
  );
}
