"use client";

import { firstLetter } from "@/lib/firstLetter";
import { RESIDENTS } from "@/content/residents";
import { charFit } from "@/content/characterBox";
import { useResidentDays } from "@/lib/residentDays";
import { charImg } from "@/lib/charImg";
import { useHeld } from "@/lib/liveStats";
import type { Carry, Held } from "@/lib/held";
import { HeldOver } from "@/components/ui/HeldDish";

/* キャラクターの絵は `lib/charImg.ts`（口ごしに置き場から）。
   ドライブから移した（#284）ので、URL を組み立てるところはもう無い。 */

/**
 * 開いた瞬間に、じぶんの島での立ち位置が分かる1枚。
 *
 * ## なぜ1枚にまとめたか
 *
 * 前はこれが3か所に割れていた。看板の下の「いま入っている人」の1行、
 * 面のまん中の「島にいる、じぶん」の紙、そのどちらにも書いてあった
 * 「島に名前を出しています」。**同じ人のことを3回言って 700px 使っていた。**
 * 顔・キャラクター・名前・いた日数は、ぜんぶ「あなたは誰か」の答えなので、
 * 1枚に寄せる。
 *
 * ## 顔は2つ出す。役目が違う
 *
 * 島を歩いているのはキャラクターの絵で、投げ銭やコメントに付いてくるのは
 * YouTube の顔。**どちらも「島でのあなた」**なので、キャラクターの上に
 * 顔を小さく重ねて1つの絵にする。並べると、どちらが自分なのか読ませることになる。
 *
 * 顔に出すのは `channelPhoto`（毎晩 islandChannels から入れ直る）。
 * ログインした日のまま止まる `photo` は使わない（`docs/island-misses.md` #1）。
 *
 * キャラクターは**枠ではなく、中に描かれた部分**でそろえる
 * （`content/characterBox.ts`。島・図鑑・台所と同じ）。枠に合わせて詰めると、
 * 同じ 84px の器でも、描かれた大きさが人によって 1.50 倍ちがう
 * （寝そべった絵は枠の高さの 59% しか使っていない）。
 *
 * ## 数字は1つだけ
 *
 * 「一緒にいた日数」は、この島で唯一「積み上がったもの」を言える数字
 * （#91。毎晩 BigQuery から数え直す）。付箋やカードの数は下の札が持っている
 * ので、ここで二度言わない（`docs/island-design.md` 4章「飾りの数字を置かない」）。
 */
export default function MeHero({
  name,
  face,
  channelId,
  wear,
  held,
  carry,
}: {
  /** 島に出す名前。決めていなければログインの名前 */
  name: string;
  /** 毎晩入れ直る顔。まだ入っていない人は空 */
  face: string;
  channelId?: string;
  /**
   * いま着ている棚の絵（着せ替え。`Wardrobe.tsx`）。**渡されたら、こちらを出す。**
   *
   * 島の口（`charImg`）は手前の CDN で最大1時間古いまま残るので、着替えた本人に
   * 前の絵を見せ続けることになる。棚の絵の URL は着替えたその場で正しい
   * （決定の記録 0040）。`id` はキャラクターの書類ID（そろえ方の表を引く鍵）。
   */
  wear?: { id: string; src: string };
  /**
   * 持たせている料理（決定の記録 0057）。**渡されたら、こちらを出す**（null は「持っていない」）。
   * 着替えの口が返した `wearing.dish` で、島の便り（`/state`）より新しい。
   * 渡されなければ島の便りのほうを見る。
   */
  held?: Held | null;
  /**
   * Ver.4 の着せ替えで手に持つ品（`lib/held.ts` の `wearOf` の `carry`。アラートと同じ）。**渡されたら、`held` より先に出す**
   * （null は「持っていない」。Ver.4 で外した人に、古い料理を出さない）。Ver.4 がまだ写していない人には渡さない
   */
  carry?: Carry | null;
}) {
  const live = useResidentDays();
  const island = useHeld();
  const chara = channelId ? RESIDENTS.find((r) => r.channel === channelId) : undefined;
  /* 出す絵。**棚の絵があればそれ、無ければ島の口。** 焼き込み（`RESIDENTS`）に
     まだ載っていない人でも、棚が読めていれば自分の絵が出る。 */
  const pic = wear
    ? { id: wear.id, src: wear.src }
    : chara?.icon
      ? { id: chara.icon, src: charImg(chara.icon, 256) }
      : null;
  /* 焼き込みの `days` は Git を出さないと変わらない。毎晩数え直したほうが
     読めていれば、そちらを出す（`lib/residentDays.ts`）。

     **引くのはキャラクターの書類ID（`chara.icon`）。** 口の鍵が
     チャンネルIDから書類IDに変わった（`functions/src/islandApi.ts` の
     `residentDays`）。`chara` はその書類IDとチャンネルIDの対応そのものなので、
     ここで引き直せる。
     **`||` で畳まない。** 0 と「数が無い」は別もので、`0 || chara.days` は
     いちばん言ってはいけない値（古い焼き込み）を通す（#115 の決めごと1）。 */
  const days = (chara ? live[chara.icon ?? ""] : undefined) ?? chara?.days ?? 0;

  return (
    <div className="mh">
      <span className="mh-pics">
        {pic ? (
          <img
            className="mh-chara"
            src={pic.src}
            alt=""
            /* 0.72 は、84px の器から**誰も出ない**上限（0.73）のすぐ下。
               ここを 0.8 にすると、寝そべった絵（横に 1.37 倍広い）が
               紙の左の縁まで届いて、切れているように見える。撮って戻した。 */
            style={charFit(pic.id, 0.72, true)}
          />
        ) : null}
        {pic ? (carry !== undefined ? <HeldOver carry={carry} /> : <HeldOver held={held !== undefined ? held : island.get(pic.id)} />) : null}
        {face ? (
          <img className={`mh-face${pic ? " is-badge" : ""}`} src={face} alt="" />
        ) : (
          <span
            className={`mh-face mh-face-none${pic ? " is-badge" : ""}`}
            aria-hidden
          >
            {firstLetter(name)}
          </span>
        )}
      </span>
      <span className="mh-t">
        <b>{name}</b>
        {days > 0 && (
          <i>
            <em>{days}</em>日、いっしょにいる
          </i>
        )}
      </span>
    </div>
  );
}
