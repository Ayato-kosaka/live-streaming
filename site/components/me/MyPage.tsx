"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  getMyCards,
  getMyStickies,
  type Sticky,
  type IslandCard,
} from "@/lib/api";
import { useAuth, withRead } from "@/lib/auth";
import Fold from "@/components/ui/Fold";
import Icon from "@/components/ui/IconCore";
import IslandMe from "@/components/live/IslandMe";
import MeHero from "./MeHero";
import { outfitPic, useMyShelf, wornOutfit } from "./Wardrobe";
import WearDoor from "@/components/wardrobe/WearDoor";
import { useShelfSelf } from "@/components/wardrobe/useSelfChar";
import { heldOf, wearOf } from "@/lib/held";
import MyStuff, { type Bag } from "./MyStuff";
import ReadAgain, { WaitingPanel } from "./ReadAgain";
import { TOOL_LINE } from "./tools";
import { withIcons, type PlanDays, type ShownCard } from "@/components/cards/cards";
import SignIn, { ChannelFix } from "@/components/live/SignIn";

/**
 * じぶんのこと。**ログインした人が、自分の島での立ち位置を見る1枚。**
 *
 * ## 何を置いて、何を置かないか
 *
 * 置くのは「あなたは誰で、島に何を置いてきたか」だけ。
 *   - 立ち位置（`MeHero`）… 顔・キャラクター・名前・いっしょにいた日数
 *   - じぶんのもの（`MyStuff`）… 付箋・企画・カードを札で切り替える
 *   - 島に名前を出すか（畳み）
 *   - 島から出る
 *
 * **運営の道具はここに置かない**（`/me/desk`）。旅の道具・付箋への返事・
 * 企画の段・投げ銭の紐付け・アラートボックスは、じぶんのことではなく
 * 島の管理で、用事も開く回数も違う。同じ紙に積んだ結果、あやとの画面は
 * 390px 幅で 8,336px——スマホ10画面ぶん——になっていた。
 * あやとの言葉（2026-09-10）「整理されてなさすぎる。ux 悪すぎ。縦長すぎる」。
 *
 * ## 溜まっても背が変わらない形にする
 *
 * 付箋もカードも、来てくれるほど増える。前は独立した紙で
 * 縦に積んであったので、**貼った人ほど下が遠くなる**面だった。
 * 札で切り替えて、同時に1つしか出さない（`MyStuff`）。
 */
export default function MyPage({ planDays }: { planDays: PlanDays }) {
  /* 自分が誰か（`me`）は島じゅうで1回だけ引く。読み直しも向こうが持っている
     （`lib/auth.tsx`）。ここで別に引くと、机と数字で答えが割れる。 */
  const { user, token, signOut, me, meRead, owner, reloadMe, link, linking } = useAuth();
  /** 付箋。**待っている・読めた・読めなかったの3つを別に持つ** */
  const [stickies, setStickies] = useState<Bag<Sticky>>({ st: "wait" });
  /* カードはここで引いて持つ。**この面は付箋とカードを、札1つで
     まとめて読み直す**ので、どちらも同じ `Bag` に揃えておく。
     企画のタブは畳んだ（#1277。視聴者さんが企画を出す道は 2026-10-01 に畳んであり、声は付箋1つで受ける） */
  const [cards, setCards] = useState<Bag<IslandCard>>({ st: "wait" });
  /* 着せ替えの棚。**チャンネルを結んだ人だけ読みに行く**（結んでいなければ口は必ず
     `character: null` を返すので、1本ぶん無駄に引かない）。結び終わったら読みに行く。 */
  const shelf = useMyShelf(!!user && !!me?.channelId);
  const self = useShelfSelf(user?.uid ?? null, me?.icon, shelf.s);

  const load = useCallback(async () => {
    const t = await token();
    if (!t) {
      /* 合言葉が取れない＝ログインの道具そのものが降りてこなかった。
         これも「読めなかった」で、0枚ではない */
      setStickies({ st: "down" });
      setCards({ st: "down" });
      return;
    }
    try {
      const r = await withRead(getMyStickies(t));
      setStickies({ st: "ok", list: r.notes });
    } catch {
      setStickies({ st: "down" });
    }
    try {
      /* **絞るのはサーバー。** 自分のぶんだけが降りてくるので、
         ここで `channelId` を突き合わせ直さない（突き合わせるために
         全員ぶんを配らせていたのが、そもそもの間違いだった）。 */
      const r = await withRead(getMyCards(t));
      setCards({ st: "ok", list: r?.cards ?? [] });
    } catch {
      setCards({ st: "down" });
    }
  }, [token, user?.uid]);

  useEffect(() => {
    if (user) load();
  }, [user, load]);

  /** 「もう一度よみこむ」。**この面が引くもの全部を、まとめて読み直す。** */
  const retry = useCallback(() => {
    setStickies({ st: "wait" });
    setCards({ st: "wait" });
    reloadMe();
    load();
    shelf.reload();
  }, [load, reloadMe, shelf.reload]);

  // ログインの状態が決まるまで。ここで「入っていません」と言うと、
  // 引き継ぎの終わった人に一瞬だけ嘘をつくことになる
  if (user === undefined) return <WaitingPanel />;

  if (!user) {
    return (
      <section className="panel paper">
        <h2>ここは、入った人のところ</h2>
        <SignIn />
      </section>
    );
  }

  /* 顔は**毎晩入れ直る `channelPhoto`**。ログインした日のまま止まる
     `user.photo` は使わない（`docs/island-misses.md` #1・#2）。 */
  const face = me?.channelPhoto || "";

  /* 着ている棚の絵。**押したその場で立ち位置の絵も替える**（島の口は CDN で最大1時間古い。
     決定の記録 0040）。開き直したときも、棚が言う1枚を出す——島の口のほうを出すと、
     着替えた人がこの面を開き直したときに前の絵へ戻って見える。 */
  const worn = wornOutfit(shelf.s);
  const wornSrc = worn ? outfitPic(worn, 256) : null;

  /* 自分が誰かを読めていない。**このとき、下の3つもそろって落ちている。**
     押しどころつきの札はこの1枚だけにして、下は何が欠けているかだけ言う
     （同じボタンを縦に並べない）。 */
  const meDown = meRead === "down" && !me;

  /* カードは「自分のもの」なので、**自分のチャンネルが読めるまで数えない。**
     読めていないのに数えると、持っている人の画面が 0枚と言い切る。
     **枚数そのものはサーバーが決める**（`GET /cards/mine`）。ここが見るのは
     「まだ自分が誰か読めていない」のか「読めた」のかだけ。
     **結んでいる最中も数えない。** 入った直後は結ぶ前の自分が先に読めるので、
     そこで「0枚」に倒すと、持っている人にも一瞬「ここに並びます」と言う（#1469）。 */
  const myCards: Bag<ShownCard> =
    meRead === "down" && !me ? { st: "down" }
    : !me || (!me.channelId && linking) ? { st: "wait" }
    : !me.channelId ? { st: "ok", list: [] }
    : cards.st === "ok" ? { st: "ok", list: withIcons(cards.list, self.id) }
    : cards;

  /* このタブで入って、チャンネルが結べなかった。**理由ごとの1枚を、/tip と同じ部品で出す。**
     出さないと、結べなかった人はカードが「ここに並びます」のまま、なぜ並ばないかも
     どうすれば並ぶかも分からない。前のログインを引き継いだだけの人（`link` が無い）には出さない
     ——訊いていないことを「結べなかった」と言わない。 */
  const fix = !!me && !me.channelId && !linking && !!link && !link.ok;

  return (
    <>
      <MeHero
        name={me?.nickname || user.name}
        face={face}
        /* 棚・`POST /me`・端末の覚えの順で決めた自分。片方の口が答えられない回も、絵と日数が消えない */
        icon={self.id}
        wear={wornSrc && shelf.s.st === "ok" ? { id: shelf.s.who, src: wornSrc } : undefined}
        /* 棚が読めていれば、持つ料理もそこから（島の便りより新しい）。前の口は欄を返さない */
        held={shelf.s.st === "ok" && shelf.s.w.wearing.dish !== undefined ? heldOf(shelf.s.w.wearing.dish) : undefined}
        /* Ver.4 の着せ替えを写した人は、その品（図鑑から選んだ料理・珍品・写真）。アラートと同じ `wearOf` で決める
           （写していない人は undefined で、上の持つ料理のまま） */
        carry={shelf.s.st === "ok" && shelf.s.w.wearing.wear4 ? wearOf({ wear4: shelf.s.w.wearing.wear4 }).carry : undefined}
      />

      {/* 島の管理（`/me/desk`）。**あやとだけ。じぶんのものより上。**
          旅の途中は、ここを開くために `/me` へ来る。

          **`me` が読めたかではなく、`owner` で出す。** `me` が読めなかった
          だけで消していたころ、細い電波では入口がここから消えて、画面上に
          `/me/desk` へ行く道が1本も残らなかった（`island-standards.md` 10）。 */}
      {owner === "yes" && (
        <Link prefetch={false} className="mp-goto is-lead" href="/me/desk">
          <Icon name="signpost" size={22} />
          <span className="mp-goto-t">
            <b>島の管理</b>
            <i>{TOOL_LINE}</i>
          </span>
          <Icon name="right" size={14} />
        </Link>
      )}

      {/* 自分が誰かを読めなかったとき。**「あやとではない」に倒さない。**
          押せば読み直せるので、開き直さなくていい。 */}
      {meDown && <ReadAgain what="じぶんのこと" onRetry={retry} />}

      {fix && (
        <section className="panel paper">
          <ChannelFix name={user.name} />
        </section>
      )}

      {/* 着せ替えの入口。押すと、島のくらしと同じ着せ替えの板が開く（VU-34。`components/wardrobe/`）。
          出すのは、キャラクターを持つ人と、島のくらしを開いているときのログインした人（`WearDoor.tsx`）。
          じぶんのものより上に置くのは、着替えた絵が立ち位置の1枚に写るのを、同じ画面の中で見られるようにするため。 */}
      <WearDoor shelf={shelf} at="me" self={self} />

      <MyStuff
        stickies={stickies}
        cards={myCards}
        planDays={planDays}
        hasChannel={!!me?.channelId}
        onRetry={retry}
        quiet={meDown}
      />

      {/* 島での見え方。畳んでいいのは、決めたら滅多に触らないから。
          **見出しが中身を言っている**ので、畳んでいても探せる。 */}
      <Fold
        title="名前とアイコンを、島に出すか"
        lead={
          me
            ? me.showName || me.showPhoto
              ? "いまは出しています"
              : "いまは出していません"
            : undefined
        }
      >
        <IslandMe />
      </Fold>

      {/* ログアウトは畳まない。**畳みの向こうに置いたせいで見つからなかった**
          のが、ここへ移ってきた理由（#152・#163）。紙も見出しも要らない。
          押しどころが1つあれば、それが何をするかは字が言っている。 */}
      <div className="mp-out">
        <button className="mp-outbtn" onClick={signOut}>
          ログアウト
        </button>
      </div>
    </>
  );
}
