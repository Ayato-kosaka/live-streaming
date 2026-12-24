import Link from "next/link";
import Icon from "@/components/ui/Icon";
import Fold from "@/components/ui/Fold";
import TripNow, { type Stop } from "@/components/nordic/TripNow";
import RouteMapSvg from "@/components/nordic/RouteMapSvg";
import Days from "@/components/nordic/Days";
import Support from "@/components/nordic/Support";
import MapLegend from "@/components/nordic/MapLegend";
import Notes from "@/components/live/Notes";
import Countries from "@/components/nordic/Countries";
import TripPhotos from "@/components/nordic/TripPhotos";
import TripShorts from "@/components/nordic/TripShorts";
import {
  ARRIVE,
  DAYS,
  DAY_PAGES,
  DEPART,
  FARES,
  FARES_TOTAL,
  HITCH_KM,
  LEAVE,
  MAIN,
  NORDIC_COUNTRIES,
  NORDIC_GUIDE,
  NORDIC_GUIDE_HREF,
  ROUTE,
  THANKS,
  THEMES,
  THEME_WORD,
  UNPLANNED,
  WHY,
  dayHref,
  nordicCountry,
} from "@/content/nordic";
import { GUIDE_CHAPTERS } from "./guide/chapters";
import MAP from "@/content/nordic/map.json";
import { LINKS } from "@/content/site";
import { hrefOf } from "@/content/kinds";
import { TIP_PLACE } from "@/content/tip";
import "./themes.css";

const MOVE: Record<string, string> = {
  fly: "飛行機",
  hitch: "ヒッチハイク",
  ferry: "フェリー",
  walk: "歩き",
  van: "マシュルートカ",
};

/**
 * 北欧ヒッチハイク旅。**北欧の章の島（`/island/nordic`）の、島の下の紙。**
 *
 * ## なぜ章の島の紙に入れたか（#1201。2026-11-13）
 *
 * 前は旅そのもの（`/nordic`。旅程・地図・理由・応援）と、章の島（`/island/nordic`。
 * 歩ける島と、その章の配信・歩いた国・いた人）が**別の2枚**だった。
 * 同じ17日を2枚が別々に語っていて、日ごとの面（`/nordic/day/<n>`）のパンくずは
 * 旅の面へ、島の連なりは章の島へ、と入口も割れていた。
 *
 * 1枚にして、**章の島をそのまま旅の面にした。** 島（板）がいちばん上にあるのは
 * ほかの章の島と同じで、その下の紙の頭にこの旅の節が並び、続けて章のふりかえり
 * （`IsleReview`）が来る。旅の節を章の島の下に置いたのは、日ごとの面としおりが
 * `/island/nordic/…` に立つので、その1つ上の面に旅程表（日ごとの面への入口）が
 * 無いと、パンくずの1段上が行き止まりになるから。
 * 旅の節は前の面の中身のまま。見出しだけ、島の名前（h1）の下の段（h2）に下ろした。
 *
 * ショートは旅程表のすぐ下（`TripShorts`）に1回だけ出し、ふりかえりの紙では出さない
 * （同じ4本が1枚に2回並ぶため）。
 *
 * この企画は「ヒッチハイクで北欧を回る」ではなく、
 * **会いたい人がいるので、スウェーデンまで陸路で会いに行く**話。
 * 行為ではなく目的があるので、終わりが想像できるし、親指でつなぐ距離（`HITCH_KM`）が
 * そのまま「会えるまでの遠さ」になる。
 * その人が誰なのかは書かない。名前も写真も出さない。
 *
 * **この面は、毎晩の配信で「見てね」と言われる面になる。**
 *
 *   1. いま何が起きているか  … あと何日／いまどこ／つぎどこ（TripNow）
 *   2. **なぜ行くのか**      … 会いたい人のことと、なぜ歩くのか（WHY）
 *   3. どこを通るのか        … 地図
 *   4. 何をするのか          … **旅のよてい。1日1行。押すとその日のページへ**（Days）
 *   4'. 短いほうで見るなら    … **この旅のショート動画**（TripShorts）。
 *                              日ごとの面も1本ずつ持っているが、どの日に出ているかは
 *                              開くまで分からない。旅程表のすぐ下に一覧で置く
 *   4''. 9日ぜんぶを1本で   … **9日間のふりかえり**（`/nordic/review`）。
 *                              配信で見せた資料。日ごとの面が「その1日」を見せるのに
 *                              対して、こちらは9日をまとめたもの。**細かいほうから
 *                              粗いほうへ**並べるので、旅程表・ショートの次に置く
 *   5. どこへ行けばもっと見られるか … 通る6カ国 → 国のページ
 *   6. この旅に、言う        … やってほしいことを書く。**押して答えるわかれ道は
 *                              その日のページへ移した**（オーナーの指示）
 *   7. 応援する              … 投げ銭。**いちばん最後に、これだけで**
 *
 * **2 が長いあいだ無かった。** 面には「ヒッチハイクで行く」としか書いておらず、
 * なぜ行くのかも、なぜ歩くのかも、どこにも書いていなかった。
 * オーナーの指摘で足したのがここ。**地図より先に置く。**
 *
 * **3 に、言うことと出すことを混ぜない。** ここは長いあいだ、区間ごとの
 * カード10枚の中に「足代の席」と「道しるべの席」があって、両方そろうと
 * 区間が「つながる」という作りだった。企画に提案することと投げ銭することを
 * 1つの言い方に押し込んでいて、**読む人には通じなかった**
 * （`docs/nordic-fund.md` 「捨てた設計」）。
 * 別のことは別の区画にする。言うことは 6、出すことは 7。
 *
 * **画面に出す言葉は、説明なしで意味が分かるものだけにする。**
 * 「9月12日」「フェリー」「泊まる」「応援する」「まだ決めていないこと」は
 * 説明が要らない。要る言葉を思いついたら、それは作り直しの合図。
 *
 * 数字は意味のあるものだけ置く。読んで何も分からない数字は出さない。
 */
export default function NordicTrip() {
  const doneru = LINKS.find((l) => l.id === "doneru")!;
  const cityId = Object.fromEntries(MAP.cities.map((c) => [c.name, c.id]));

  /* 一本道の止まる場所。寄り道は数えない（行って戻ってくるので旅は進まない）。

     **日付を一緒に渡す。** いる場所の一次情報はここ（旅程表と同じ日付）で、
     手で打つ `current.place` は上書きに降りている。人が毎日タイプしないと
     動かない作りだったころ、旅の17日間ずっと「いま ジョージア・トビリシ」と
     出ていた（`components/nordic/where.ts`）。
     `stops[i]` を発つのが `MAIN[i]`、`stops[i]` へ着くのが `MAIN[i-1]`。 */
  const stops: Stop[] = [
    { name: MAIN[0].from, country: "ジョージア" },
    ...MAIN.map((l) => {
      const nm = l.to.replace(/（.*$/, "");
      const c = l.enters ? nordicCountry(l.enters) : undefined;
      return {
        name: nm,
        id: cityId[nm],
        country: c?.name,
        how: `${MOVE[l.move]}${l.km ? ` ${l.km.toLocaleString()}km` : ""}${l.time ? ` / ${l.time}` : ""}`,
        art: l.art,
        hitch: l.move === "hitch" ? (l.km ?? 0) : 0,
        arriveOn: l.date,
      };
    }),
  ];
  for (let i = 0; i < stops.length; i++) stops[i].leaveOn = MAIN[i]?.date;
  // 国が変わらない区間は、直前の国をそのまま引き継ぐ。
  for (let i = 1; i < stops.length; i++) {
    if (!stops[i].country) stops[i].country = stops[i - 1].country;
  }
  // 寄り道ぶんの距離は、その日を過ごす街に足す。
  // 一本道に並べないだけで、親指を上げる距離には入っている（HITCH_KM と合わせる）。
  for (const l of ROUTE) {
    if (!l.side || l.move !== "hitch" || !l.km) continue;
    const s = stops.find((x) => x.name === l.from.replace(/（.*$/, ""));
    if (s) s.hitch = (s.hitch ?? 0) + l.km;
  }

  /* 日付 → 旅程表のどの行か。**旅程表の行は、これだけで引く。**
     行は1行=1日で日付を持っているので、今日の行を決めるのは暦の問い。
     前は区間から引く表も渡していたが、**動かない日には区間が無い**ので
     休息日が翌日の行を指していた（9/15 に休むヴィリニュスを発つのは 9/16）。
     いる街を引くのは地図の仕事で、あちらは別に居どころから引いている。
     同じ日付の行が2つあるときは先に来るほうを採る（9/20 は「9日目」で、
     そのあとに続く「ストックホルムで7泊」ではない）。 */
  const dayByDate: Record<string, string> = {};
  for (const d of DAYS) if (d.date && !(d.date in dayByDate)) dayByDate[d.date] = d.id;

  /* 旅程表の行 → その日1日ぶんのページ。上の司令塔の「今日のところへ」が使う。
     **面のある日だけ入れる。** 入っていない行は、今までどおり同じページの錨へ送る
     （`DAY_PAGES` は区間のある日と休息日。旅程が変われば中身も変わる）。 */
  const dayPage: Record<string, string> = Object.fromEntries(
    DAY_PAGES.map((d) => [d.id, dayHref(d)]),
  );

  return (
    <>
      <TripNow
        id="trip"
        stops={stops}
        mainLegs={MAIN.map((l) => l.id)}
        legOrder={ROUTE.map((l) => l.id)}
        dayByDate={dayByDate}
        dayPage={dayPage}
        depart={DEPART}
        departWhen="2026年9月11日(金) 23:30 ジョージア時間 / 日本時間 9月12日 04:30。この日は配信2周年"
        hitchKm={HITCH_KM}
        arriveOn={ARRIVE}
        until={LEAVE.date}
      />

      {/* 何をしに行く旅なのか。**「なぜ行くのか」より先。**

          この面は長いあいだ、いちばん上が「あと何日・いまどこ」で、その次が
          「会いに行く理由」だった。**行き先と理由はあるのに、道中に何をするのかが
          どこにも無かった。** 本人は投稿で3語に決めている（人との交流・綺麗な景色・
          ご当地グルメ）ので、そのまま、いちばん上に置く。

          押せない。3つとも行き先ではなく、この旅がどんな旅かを言っているだけなので、
          厚みは付けない（`docs/island-design.md` 3-3）。
          下の1段は本人の言葉そのまま（`content/nordic.ts` の `THEME_WORD`）。
          **ここに2段目を置かない。** 地図はこの面の主役で、テーマの節ぶんだけ下がる。
          ヒッチハイクで予定が崩れる話（`UNPLANNED`）は、それが要る旅程表の頭へ置いた。 */}
      <section className="panel paper" id="themes">
        <h2>旅のテーマは、3つ</h2>
        <ul className="nthemes">
          {THEMES.map((t) => (
            <li key={t.name}>
              <Icon name={t.icon} size={26} />
              <b>{t.name}</b>
            </li>
          ))}
        </ul>
        <div className="nwords">
          <p>{THEME_WORD}</p>
        </div>
      </section>

      {/* なぜこの旅が起きるのか。**地図より先。**
          ここが無いあいだ、面には「ヒッチハイクで行く」としか書いていなかった。
          会いたい人がいることも、スウェーデン行きの飛行機が高いから
          ポーランドから歩くことも、どこにも書いていなかった。

          **箇条書きにしない。** 出会って、帰ってしまって、何度も近くまで来て、
          呼んでもらえた、という順に読めることに意味がある。
          相手の名前も素性も出さない（`docs/nordic-fund.md` 1章・GitHub #106）。
          出していいと分かったら `FRIEND.name` に入れるだけで、文は変えなくていい。

          **1段目だけ出して、残りは畳んだ。** 開いたまま4段並べると 531px あって、
          この面の主役であるルート地図が 1,315px 下＝1.6画面目に押し出されていた
          （`docs/island-ux.md` 5.11「地図とカウントダウン以外は畳む」）。
          **順番は変えていない。** 理由は地図より先のまま。
          いちばん短い理由（「スウェーデンに、会いたい人がいます。ポーランドから
          そこまで、人の車だけで 1,377km」＝`HITCH_KM`）は h1 のすぐ下にいつも出ているので、
          畳んでも「なぜ行くのか」が画面から消えることはない。 */}
      <section className="panel paper" id="why">
        <h2>会いに行く理由</h2>
        <div className="nwhy">
          <p>{WHY[0]}</p>
        </div>
        <div className="folds">
          <Fold
            title="そのあと、どうなったか"
            lead="帰ってしまった人から「会いに来てよ」。飛行機が高いので、ポーランドから北へ"
          >
            <div className="nwhy">
              {WHY.slice(1).map((t, i) => (
                <p key={i}>{t}</p>
              ))}
            </div>
          </Fold>
        </div>
      </section>

      {/* 地図。このページの主役なので、いちばん上に、いちばん大きく。
          面は紙（`docs/island-world.md` 2章）。`Panel` は id を取らないので、
          ここは class を直に書く。 */}
      <section className="panel paper is-map" id="map">
        <h2>会いに行く道</h2>
        {/* 地図の上の街は、紙の上では押せない（390px だと的が 28px 角にしかならない。
            `components/atlas/MapZoom.tsx`）。押せるのは「大きく見る」と、下の6カ国。
            **その断りをここに書かない。** 「大きく見ると、街を押してその国の
            ページへ行けます」と置いていたが、`MapZoom` の hint がすぐ下で
            同じことを言っている（実測 57px、まるごと二度読み）。 */}
        <RouteMapSvg />
        {/* 句点のうしろで改行しない。JSX が改行と字下げを半角空白1つに畳むので、
            和文の途中に空きが1つ入る（書き出した HTML の画素で拾った）。 */}
        {/* 「いちばん上のストックホルムが終点。そこまでの線は、ぜんぶ誰かの車と船です」
            を書いていた。**すぐ上の説明が同じことを言っている**（飛行機はポーランドまで、
            そこから先は人の車）。地図の下でもう一度言わない。 */}
        {/* 線の読み方と、国ごとの見どころ。**どちらも畳んである。**
            6種類の線の見本は、地図を読むために要るものではあるが、
            初めて開いた人が最初に読むものではない（開いたままだと 200px）。

            **見どころの畳みは、ここへ寄せた。** 前は「通る6カ国」という紙を
            もう1枚立てて、その中に置いていた。地図のすぐ下に同じ6カ国への
            入口（`.nmgo`）があるのに、見出しと紙のふちだけで 83px 使っていた。
            国の話は、その国が描いてある地図と同じ紙に置く。 */}
        <div className="folds">
          <Fold
            title="線の読み方"
            lead="ヒッチハイク・フェリー・寄り道・飛行機・国境・通ったところ"
          >
            <MapLegend />
          </Fold>
          <Fold
            title="国ごとの見どころ"
            lead={`ポーランド / リトアニア / ラトビア / エストニア / フィンランド / スウェーデン。${NORDIC_COUNTRIES.reduce((a, c) => a + c.spots, 0)}件`}
          >
            <Countries />
          </Fold>
        </div>
      </section>

      {/* 旅のよてい。**1日1行だけ。中身は `/island/nordic/day/[n]` にある。**
          9日ぶんの区間・注記・国境・わかれ道をここに全部並べていたころ、
          旅程表だけで 1,764px、面ぜんぶの3割近くを使っていた。
          「1日1日はシンプルにしながら、押せば詳しく見るページに入れる」
          というオーナーの言い方に合わせて、行は押す前に知りたいことで止める。 */}
      <section className="panel paper" id="plan">
        <h2>旅のよてい</h2>
        {/* 9日ぶんの時刻と距離で組んであるが、ヒッチハイクなので**その通りには進まない。**
            ずれることをどう思っているかを、本人の言葉で先に置く。
            ここが無いと、旅程表が「守れなかった約束の表」に見える。 */}
        <div className="nwords">
          <p>{UNPLANNED}</p>
        </div>
        {/* 「1日押すと、その日だけのページに入れます」を置いていた。
            行はぜんぶ板で、右に矢印まで付いている。押せることを字で言い足しても、
            分かることが増えない（`docs/island-design.md` 3章）。 */}
        <Days />
        {/* その日の写真（`docs/nordic-photos.md`）。**貼られたときだけ出る1行。**
            写真そのものは `/nordic/photos` にある。旅は10日で1日に何枚でも
            貼るので、旅程表の中に並べると旅程表が写真置き場になる。 */}
        <TripPhotos />
      </section>

      {/* この旅のショート動画。**旅程表のすぐ下。**
          日ごとの面が1本ずつ持っているが、どの日に出ているかは開くまで
          分からない（`components/nordic/TripShorts.tsx`）。
          扱っているものが旅程表と同じ「その日」なので、並びを離さない。
          1本も出ていないうちは、区画そのものが出ない。 */}
      <TripShorts />

      {/* 9日間のふりかえり。**旅程表とショートのすぐ下。**
          日ごとの面が「その1日」を見せるのに対して、これは「9日ぜんぶ」を
          1本にしたもの。並びは、細かいほうから粗いほうへ。

          **`<Link>` ではなく `<a>`。** 行き先は Next の外（`public/nordic/review.html`）に
          あって、Firebase が配っている。`<Link>` だと道の無い先へ画面の中だけで
          飛ぼうとして落ちる。

          **横向きで見てね、と先に言う。** あれは配信の画面（1920x1080）に出すために
          作ったもので、縦のスマホでは開いた先が「横にしてください」の1枚になる。
          押す前に分かっているほうが、面を1つ余計に踏まずに済む。 */}
      <a className="tile" href="/nordic/review" style={{ marginBottom: "var(--sp-6)" }}>
        <span className="tile-mark">
          <Icon name="theater" size={26} />
        </span>
        <span className="tile-text">
          <b>9日間のふりかえり</b>
          <i>配信で見せた資料。日ごとの道のりと、止まってくれた車と、クイズ。横向きで見てね</i>
        </span>
        <Icon name="right" size={16} className="tile-go" />
      </a>

      {/* 旅のしおり。**紙で囲まない。** 中身が行き先1つしか無い紙は、
          見出しとふちのほうが中身より大きくなる。タイルは板なので、
          紙の上に置かなくてもそれだけで押せるものに見える。 */}
      {/* 紙どうしのあいだは 32px 空く決まりなので、板1枚のときは自分で空ける。
          空けないと、すぐ下の紙の見出し（貼り紙）がこの板に乗り上げる。 */}
      <Link prefetch={false} className="tile" href={NORDIC_GUIDE_HREF} style={{ marginBottom: "var(--sp-6)" }}>
        <span className="tile-mark">
          <Icon name="book" size={26} />
        </span>
        <span className="tile-text">
          <b>旅のしおり</b>
          <i>
            お金・通信・服・サウナ・食べもの{NORDIC_GUIDE.food.length}品・おみやげ
            {/* **コーナーの数を手で書かない。** 「10のコーナー」と書いてあって、
                しおりは11本あった。数える先はしおりの並びひとつ。 */}
            {NORDIC_GUIDE.souvenir.length}品。{GUIDE_CHAPTERS.length}のコーナー
          </i>
        </span>
        <Icon name="right" size={16} className="tile-go" />
      </Link>

      {/* 言う。**旅のよていには混ぜない。** */}
      <section className="panel paper" id="say">
        <h2>この旅に、言う</h2>
        {/* 押すだけで答えられるわかれ道は、**その日のページの中へ移した**
            （オーナーの指示）。ここに5つ並べていたころは、問いごとに
            「何日目の、どこからどこへ」を1行足さないと通じなかった。
            その日の面の中なら、面ぜんぶが「どこの話か」を言っている。
            **入口が消えないように、旅程表の行に「答えられることが◯つ」と出す。** */}
        {/* 前置きは1つだけにする。`Notes` が `content/themes.ts` の
            `lead` で一行を出すので、ここに `p.muted` を重ねると
            57px の帯が2本並ぶ（実測）。
            **宛先はもう決まっている。** ここから書く人は「北欧旅ぜんぶ」に
            貼るので、テーマを選ぶ札は出さない（#160）。 */}
        <Notes bare theme="nordic" />
      </section>

      {/* 応援。**いちばん最後に、これだけで。**
          旅は集まっても集まらなくても行く。ヒッチハイクは元々ただだし、
          飛行機はもう取ってある。だから「集まらないと行けません」とは書かない。 */}
      <section className="panel paper" id="back">
        <h2>応援する</h2>
        <p className="muted">出さなくても旅は行きます。要るのは船と飛行機と、泊まるところだけ。</p>
        <Support />
        {/* **畳んである。** 何にいくら要るのかは、出すかどうかを決める人が
            開けば全部ある。開いたまま並べると 209px あって、面のいちばん下で
            「投げ銭で応援する」のボタンが1画面ぶん遠くなっていた。 */}
        <div className="folds">
          {/* 件数ではなく額を出す（#107）。開くかどうかを決める人が知りたいのは
              「ぜんぶでいくら」で、「9件」では何も分からない。 */}
          <Fold
            title="何に、お金が要るのか"
            lead={`飛行機と船と、泊まるところ。ぜんぶで ${FARES_TOTAL.toLocaleString()}円`}
          >
            <ul className="nback-what">
              {FARES.map((f) => (
                <li key={f.what}>
                  <b>{f.what}</b>
                  <i>{f.src}</i>
                </li>
              ))}
            </ul>
          </Fold>
        </div>
        {/* 出す人がいちばん最後に読むところ。**本人の言葉で終える。**
            すぐ上の「何に、お金が要るのか」は要るものの話で、ここは
            この2年ぶんの礼。`content/nordic.ts` の `THANKS`。1字も直さない。 */}
        <div className="nwords is-thanks">
          {THANKS.map((t, i) => (
            <p key={i}>{t}</p>
          ))}
        </div>
        <div className="carry-gos">
          <a className="carry-go" href={doneru.href} target="_blank" rel="noopener noreferrer">
            投げ銭で応援する（Doneru）
            <Icon name="external" size={14} />
          </a>
          {/* 島で受ける投げ銭。同じ貯金箱に入る（2026-12-24。決定の記録 0035） */}
          <Link prefetch={false} className="carry-go" href={hrefOf("/tip")}>
            {TIP_PLACE}で応援する
            <Icon name="right" size={14} />
          </Link>
        </div>
      </section>
    </>
  );
}
