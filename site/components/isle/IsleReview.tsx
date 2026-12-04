import Link from "next/link";

import { H, Rec, Sheet, Zone } from "@/components/streams/Sheet";
import { StreamCard } from "@/components/ui/Bits";
import Flag from "@/components/ui/Flag";
import Icon from "@/components/ui/Icon";
import { CHAPTER_STATS } from "@/content/chapterStats";
import { CHAPTER_STREAMS } from "@/content/chapterStreams";
import { chapterDays, type Chapter } from "@/content/chapters";
import { shortsOf } from "@/content/shorts";
import { chapterCountries } from "@/content/walked";
import ChapDays from "./ChapDays";
import ChapCountries from "./ChapCountries";
import IsleSpan from "./IsleSpan";
import { MarkList, ShortGrid } from "./IsleLists";
import { isleSpanNote } from "./span";
import { appsOf } from "./spec";
import { LEGENDS } from "@/content/legends";
import { tagsOfTrip } from "@/lib/tags";
import Tags from "@/components/ui/Tags";
import { stayClosedOn } from "@/lib/stay";
import { charImg } from "@/lib/charImg";

/**
 * 島の下の紙 — **その章を、その島の中で振り返る。**
 *
 * あやとの言葉（2026-09-10）:
 *
 * > この島の画面の中身の本部の部分が一切なくて、2024年10月から2025年3月まで
 * > いた島だけになってて。さすがにこれは、デザインレベルが低すぎてて。
 * > **一番初めのデフォルトの島ぐらいのなんかリッチさにはしてほしい**なと
 * > 思ってます。そこからいろいろこうヨーロッパ周遊のことを振り返りたりとか
 * > できればいい
 *
 * > このコーカサス周遊の島は**ジョージアのこと**とか、この島で歩いた国とか、
 * > **この島でやったアプリ**のこととか、**この島でやった配信**のこととか、
 * > **この島でやった配信の企画**とかみたいなのを
 * > **アーカイブとして置いとかないといけない**
 *
 * ## 島は板、その下は紙
 *
 * トップと同じ形（`docs/island-world.md` 1.5）。島がまず画面いっぱいに出て、
 * 下に紙が続く。デフォルトの島の下に4章あるのと同じ役目を、ここでは
 * **その章のアーカイブ**が持つ。
 *
 * ## 段は、中身のあるものだけ出す
 *
 * 島に建つものと同じ決まり（`docs/island-atlas.md` 4章）。
 * **その章に無かったものの段は出さない。** アプリを1本も触っていない章に
 * 「この島で作っていたアプリ（0本）」を出すと、島が嘘をつく。
 * 空の段を「まだありません」で埋めるのは、無かった事実を隠すのと同じ。
 *
 * ## 溜まっても背が変わらない形にする
 *
 * `docs/island-standards.md` 7。コーカサスの配信は 440本ある。
 * 全部を縦に積むと、この面だけで 3万px になる。並びは `Longer` で畳んで、
 * **押せば最後まで出る**（上限で切らない）。
 */
export default function IsleReview({
  chapter: c,
  shorts: withShorts = true,
}: {
  chapter: Chapter;
  /**
   * ショートの段を出すか。**旅の節（`app/island/[chapter]/nordic.tsx`）を持つ章では出さない**
   * ——あちらが旅程表のすぐ下に同じショートを並べているので、1枚に2回並ぶ（#1201）
   */
  shorts?: boolean;
}) {
  const days = chapterDays(c);
  const st = CHAPTER_STATS[c.slug];
  /* **歩いている最中の国も数える**（`content/walked.ts` の `chapterCountries`）。
     章の `countries` は歩き終わってからしか埋まらないので、ここだけ見ていると
     歩いている島が「0カ国 歩いた」と言う。 */
  const countries = chapterCountries(c);
  /* 札（回った国・この旅の企画・この旅で作った料理・月）は `lib/tags.ts` の1か所から。
     企画は図鑑の札（数字つき）で出すので、どの企画かだけを札から引く。料理と月はそのまま札の段で */
  const tags = tagsOfTrip(c.slug);
  const legendKeys = new Set(tags.find((r) => r.kind === "project")?.tags.map((t) => t.key));
  const legends = LEGENDS.filter((l) => legendKeys.has(l.slug));
  const more = tags.filter((r) => r.kind === "dish" || r.kind === "month");
  const apps = appsOf(c);
  /* 配信。**人の集まった順**に出す。新しい順にすると、440本のうち
     いちばん上に来るのが「移動します」のような短い1本になる */
  const streams = CHAPTER_STREAMS[c.slug] ?? [];
  const best = [...streams].sort((a, b) => b[3] - a[3]);
  const shorts = shortsOf(c.slug);

  /* まだ何も起きていない島（出発前の次の島）。**紙を出さない。**
     数字も国も配信も無いので、段が全部消えて罫線だけが残る。

     **ショートも数える。** 旅に出た島は、配信の集計（`chapterStats.ts` /
     `chapterStreams.ts`）が章の閉じたあとにしか入らないので、歩いている最中は
     この3つがぜんぶ空になる。そのあいだショートだけは増えていくので、
     ここで数えないと**いま出したばかりのショートが、その島の紙から丸ごと消える**
     （北欧の3本が実際にそうなっていた）。 */
  if (!st && !countries.length && !streams.length && !shorts.length) return null;

  return (
    <Sheet>
      {st && (
        <Zone>
          {/* 「2025年6月 〜 いま」は、次の島へ出発した日に閉じる。焼いたままにすると、
              出発したあとも過去の島が「いま」と言い続ける（`./span.ts`） */}
          <H note={<IsleSpan chapter={c} kind="note" baked={isleSpanNote(c)} />}>この島のこと</H>
          <p className="isle-note">{c.note}。</p>
          <Rec
            items={[
              { n: <ChapDays chapter={c} baked={days} />, unit: "日", label: "この島にいた" },
              { n: st.streams.toLocaleString(), unit: "本", label: "配信した" },
              { n: st.people.toLocaleString(), unit: "人", label: "来てくれた" },
              { n: <ChapCountries chapter={c} baked={countries.length} />, unit: "カ国", label: "歩いた" },
            ]}
          />
        </Zone>
      )}

      {countries.length > 0 && (
        <Zone>
          <H note={<ChapCountries chapter={c} baked={countries.length} tail="カ国" />}>この島で歩いた国</H>
          <ul className="isle-kuni">
            {countries.map((k) => {
              const cities = k.stays.flatMap((s) => s.cities);
              return (
                <li key={k.slug}>
                  <Link href={k.href} prefetch={false}>
                    <Flag slug={k.slug} size={30} />
                    <span className="isle-kuni-body">
                      <b>{k.name}</b>
                      <i>{stayText(k.stays, stayClosedOn(k.slug))}</i>
                      {/* 歩いている最中の国には街がまだ無い。**空の行を置かない** */}
                      {cities.length > 0 && <em>{cities.slice(0, 4).join("・")}</em>}
                    </span>
                    <Icon name="right" size={14} />
                  </Link>
                </li>
              );
            })}
          </ul>
        </Zone>
      )}

      {legends.length > 0 && (
        <Zone>
          <H note={`${legends.length}つ`}>この島でやった企画</H>
          <ul className="isle-legends">
            {legends.map((l) => (
              <li key={l.slug}>
                <Link href={`/legends/${l.slug}`} prefetch={false}>
                  <img src={`/sprites/${l.icon}.webp`} alt="" width={64} height={64} loading="lazy" />
                  <span className="isle-legend-body">
                    <b>{l.title}</b>
                    <span className="isle-legend-fig">
                      <em>{l.figure.n}</em>
                      {l.figure.unit && <i>{l.figure.unit}</i>}
                      <span>{l.figure.cap}</span>
                    </span>
                    <span className="isle-legend-lead">{l.lead}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </Zone>
      )}

      {more.length > 0 && (
        <Zone>
          <H>この島で作った料理と、その月</H>
          <Tags rows={more} />
        </Zone>
      )}

      {apps.length > 0 && (
        <Zone>
          <H note={`${apps.length}本`}>この島で作っていたアプリ</H>
          <div className="isle-apps">
            {apps.map(({ app, marks }) => (
              <article className="isle-app" key={app.slug}>
                <Link className="isle-app-head" href={`/apps/${app.slug}`} prefetch={false}>
                  {app.logo ? (
                    <img src={app.logo} alt="" width={48} height={48} loading="lazy" />
                  ) : (
                    <img src={`/sprites/${app.icon}.webp`} alt="" width={48} height={48} loading="lazy" />
                  )}
                  <span>
                    <b>{app.name}</b>
                    <i>{app.tagline}</i>
                  </span>
                  <Icon name="right" size={14} />
                </Link>
                {/* この島にいたあいだの節目だけ。**アプリの年表ぜんぶではない** */}
                <MarkList marks={marks} />
              </article>
            ))}
          </div>
        </Zone>
      )}

      {streams.length > 0 && (
        <Zone>
          <H note={`${streams.length.toLocaleString()}本`}>この島でやった配信</H>
          <div className="scards">
            {best.slice(0, 4).map(([date, id, title]) => (
              <StreamCard key={id} videoId={id} title={title} date={date} />
            ))}
          </div>
          <Link className="isle-more" href={`/island/${c.slug}/streams`} prefetch={false}>
            <span>
              <b>この島の配信を全部見る</b>
              <i>{streams.length.toLocaleString()}本。この章のぶんだけ</i>
            </span>
            <Icon name="right" size={15} />
          </Link>
        </Zone>
      )}

      {withShorts && shorts.length > 0 && (
        <Zone>
          <H note={`${shorts.length}本`}>この島のショート動画</H>
          <ShortGrid shorts={shorts} />
        </Zone>
      )}

      {st && st.residents.length > 0 && (
        <Zone>
          <H note={`${st.people.toLocaleString()}人`}>この島にいた人</H>
          {/* **「よく来てくれた人ほど、島にいる日が多い」を外した**（2026-10-14）。
              あれは**こちらが何順で並べているか**の説明で、読む人には要らない
              （`CLAUDE.md`「画面で、システムの仕様を説明しない」）。
              ただし下のマスには数字だけが出ていて、**何の数かは画面のどこにも
              無かった**——説明を消すだけだと読めなくなる。だから決めごとではなく
              **数字の名前**を置く（`components/live/FriendsWall.tsx` と同じ
              「いっしょにいた日数」）。 */}
          <p className="isle-note">
            島を歩いているのが、この人たち。数字は、いっしょにいた日数。
          </p>
          <ul className="isle-folks">
            {st.residents.map((r) => (
              <li key={r.icon}>
                <img
                  src={charImg(r.icon, 128)}
                  alt=""
                  width={48}
                  height={48}
                  loading="lazy"
                />
                <i>{r.days}日</i>
              </li>
            ))}
          </ul>
          <Link className="isle-more" href="/friends" prefetch={false}>
            <span>
              <b>愉快な仲間達</b>
              <i>キャラクターは自分で作れる</i>
            </span>
            <Icon name="right" size={15} />
          </Link>
        </Zone>
      )}
    </Sheet>
  );
}

/**
 * 「2024年10月〜11月、2025年3月」。同じ国に何度も寄っている章があるので、区間ごとに出す。
 *
 * **年も月も、同じなら二度書かない。** 全部書くと「2024年12月〜2024年12月」に
 * なって、1行に収まらず途中で切れる（実測で国の半分がそうなっていた）。
 *
 * **終わりの空いている滞在を、そのまま割らない。** `s.to` が空だと
 * `Number(undefined)` になって、本番に **「2026年5月〜年NaN月」** が出ていた。
 * 島を出た日が分かっていればそこで閉じ（`lib/stay.ts` の `stayClosedOn`）、
 * まだその島にいるなら「から」で開けたままにする。
 *
 * @param closedOn その国を出た日（YYYY-MM-DD）。まだいるなら null
 */
function stayText(stays: { from: string; to: string }[], closedOn: string | null) {
  return stays
    .map((s) => {
      const [fy, fm] = s.from.split("-");
      const to = s.to || closedOn;
      if (!to) return `${fy}年${Number(fm)}月から`;
      const [ty, tm] = to.split("-");
      if (fy === ty && fm === tm) return `${fy}年${Number(fm)}月`;
      if (fy === ty) return `${fy}年${Number(fm)}〜${Number(tm)}月`;
      return `${fy}年${Number(fm)}月〜${ty}年${Number(tm)}月`;
    })
    .join("、");
}
