import type { Metadata } from "next";
import { share } from "@/lib/share";
import { fitTitle, lead, ymd } from "@/lib/seoText";
import HeroArt from "@/components/ui/HeroArt";
import { notFound } from "next/navigation";
import Link from "next/link";
import PageShell from "@/components/ui/PageShell";
import { RECIPES, kindLabel, recipeBySlug, recipeDays, recipeNo, type RecipeStream } from "@/content/recipes";
import { countryNameBySlug } from "@/content/countries";
import Flag from "@/components/ui/Flag";
import Icon from "@/components/ui/Icon";
import { Vid } from "@/components/streams/Vid";
import { Dish } from "@/components/streams/KitchenCatalog";
import { H, Rec, Sheet, Tape, Zone } from "@/components/streams/Sheet";
import { ArtBasket, ArtCam, ArtFlame, ArtMeeting, ArtPot, ArtShelf, ArtSignpost } from "@/components/streams/Art";
import { kitchenTalk } from "@/content/kitchenTalk";
import VoiceBubble from "@/components/ui/Voice";
import KitchenDay from "@/components/streams/KitchenDay";
import { isoDay } from "@/lib/isoDay";
import { crumbsOf } from "@/lib/pages";
import { tagsOfDish } from "@/lib/tags";
import Tags from "@/components/ui/Tags";
import { miniSprite } from "@/lib/miniSprite";

export function generateStaticParams() {
  return RECIPES.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const r = recipeBySlug(slug);
  if (!r) return {};
  /* 題と一文は「いつ・どの国の借りたキッチンで」を足す（面の頭の札と同じ事実）。#1199 の第2便。
     一文が80字に届かない品は、面の札（かかった日数と流れ・作った日のチャット・何品目で何の料理か）から足す（2026-12-08） */
  const c = countryNameBySlug(r.country)?.name ?? "";
  const flow = flowOf(r);
  const day = kitchenTalk(r.slug);
  return share({
    key: "kitchen",
    title: fitTitle(`${r.name} — ${c}で作った配信クッキング`, `${r.name} — ${c}で作った料理`, r.name),
    description: lead(
      `${ymd(r.date)}、${c}の借りたキッチンで作った${r.name}。`,
      r.note,
      flow.length > 1 ? `${flow.join("→")}の${flow.length}日がかり。` : "",
      day && day.people > 0 ? `作った日の配信には${day.people}人がいて、コメントは${day.msgs}件。` : "",
      `スタンプ帳の${recipeNo(r.slug)}品目（${kindLabel(r.kind)}）。`,
    ),
    path: `/kitchen/${slug}`,
  });
}

/** その日が何の日だったか。マスの絵と、ひとことの説明。 */
const STEP: Record<RecipeStream["label"], { art: React.ComponentType<{ size?: number }>; note: string }> = {
  企画会議: { art: ArtMeeting, note: "何を作るかを決めた日" },
  買い出し: { art: ArtBasket, note: "材料を探しに出た日" },
  調理: { art: ArtPot, note: "作って、食べた日" },
  リベンジ: { art: ArtFlame, note: "もう一度やり直した日" },
  配信: { art: ArtCam, note: "この日の配信" },
};

/** 1日に何本も回した日（発酵を見る回・焼く回…）は、その日いちばん先へ進んだ札で呼ぶ。 */
const RANK: RecipeStream["label"][] = ["配信", "企画会議", "買い出し", "調理", "リベンジ"];

/** 「かかった日数」の下の流れ。日数と同じく1日1つ（本数で並べると「2日」の下に札が4つ出る）。面の札と一文が同じものを読む */
function flowOf(r: { streams: RecipeStream[] }): RecipeStream["label"][] {
  const perDay = new Map<string, RecipeStream["label"]>();
  for (const s of [...r.streams].sort((a, b) => (a.date < b.date ? -1 : 1))) {
    const was = perDay.get(s.date);
    if (!was || RANK.indexOf(s.label) > RANK.indexOf(was)) perDay.set(s.date, s.label);
  }
  return [...perDay.values()];
}

export default async function RecipePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const r = recipeBySlug(slug);
  if (!r) notFound();
  /* 名前しか要らないので、いま歩いている国も引けるほうを使う
     （いま歩いている国は `COUNTRIES` にまだ居ない。歩き終わってから入る） */
  const c = countryNameBySlug(r.country);
  const sorted = [...RECIPES].sort((a, b) => (a.date < b.date ? 1 : -1));
  const i = sorted.findIndex((x) => x.slug === r.slug);
  const prev = sorted[i - 1];
  const next = sorted[i + 1];
  const steps = [...r.streams].sort((a, b) => (a.date < b.date ? -1 : 1));
  const flow = flowOf(r);
  const no = recipeNo(r.slug);

  /** 同じ国のキッチンで作ったもの。旅の記憶はだいたい国でつながっている。 */
  const sameCountry = sorted.filter((x) => x.country === r.country && x.slug !== r.slug).slice(0, 6);
  /** 同じ種類の品。「粉ものばかり作っていた時期」がここから見える。 */
  const sameKind = sorted.filter((x) => x.kind === r.kind && x.slug !== r.slug).slice(0, 6);

  /** その日から今日まで何日か、ではなく「何品目だったか」を出す。日数は毎日ずれる。 */
  const total = RECIPES.length;

  /** その晩の台所（チャットから焼いたもの）。取れていない品では undefined。 */
  const day = kitchenTalk(r.slug);
  /** 引用が「どの日の言葉か」。買い出しの日の助言と、作った日の助言は別のもの。 */
  const stepOf = new Map(r.streams.map((s) => [s.videoId, s.label]));
  const tags = tagsOfDish(r.slug);

  return (
    <PageShell
      crumbs={crumbsOf(`/kitchen/${r.slug}`)}
    >
      <Sheet>
        {/* 図鑑の1ページ。本物（`/tmp/acref/ref_NH_Critterpedia_Coelacanth.jpg`）と
            並べると、題名の札は絵の上にある。番号 → 名前 → 絵、の順にすると
            h1 が絵より先に来るので、読み上げの順番も画面の順番と合う。
            そのうえで、この面で見るものは絵だと言い切るために `is-dex` で大きく取る。 */}
        <Zone>
          <div className="zk-hero is-dex is-dish">
            <span className="zk-hero-no">
              No.{String(no).padStart(2, "0")} / {total}
            </span>
            <h1 className="zk-tape-h">
              <Tape>{r.name}</Tape>
            </h1>
            <div className="zk-hero-art">
              {/* この面の主役。焼き直したほう（`sprites/hero/`）を直に指す。
                  `srcset` を 1x/2x で書くと、等倍の画面は 340px に伸ばしても
                  小さいほうを選んでここだけぼける。`w` で書く手もあるが、
                  スプライトは中身の形に切り出してあって1枚ずつ幅が違うので
                  （食パンは 393px、ピザは 527px）、幅の数を書くと嘘になる。
                  この面で出す絵は1枚だけなので、大きいほうを常に配る。 */}
              <HeroArt icon={r.icon} alt={`イラスト：${r.name}のスタンプ`} />
            </div>
            <p className="zk-hero-note">{r.note}</p>
          </div>
        </Zone>

        <Zone tight>
          <Rec
            items={[
              {
                n: `${r.date.slice(5, 7).replace(/^0/, "")}/${r.date.slice(8, 10).replace(/^0/, "")}`,
                label: "作って食べた日",
                note: `${r.date.slice(0, 4)}年`,
              },
              { n: <Flag slug={r.country} size={30} />, label: "借りたキッチン", note: c?.name },
              { n: recipeDays(r), unit: "日", label: "かかった日数", note: flow.join(" → ") },
              { n: kindLabel(r.kind), label: "どんな料理" },
            ]}
          />
        </Zone>

        {day && day.people > 0 && (
          <Zone>
            <H art={<ArtPot size={32} />}>
              この1品は、ひとりで作っていない
            </H>
            <KitchenDay t={day} />
          </Zone>
        )}

        {day && day.talk.length > 0 && (
          <Zone>
            <H art={<ArtMeeting size={32} />} note={`${day.talk.length}件`}>
              チャットから飛んできた、作りかた
            </H>
            {/* 書かれたまま出す。誤字も全角カンマも直さない（島で絵文字を出して
                いいのは、配信のタイトルとこの中の文章だけ）。 */}
            <ul className="avoices kd-talk">
              {day.talk.map((q, k) => (
                <VoiceBubble
                  key={`${q.v}-${k}`}
                  icon={q.icon}
                  name={q.name}
                  meta={stepOf.get(q.v) ?? "配信"}
                  text={q.text}
                  flip={k % 2 === 1}
                />
              ))}
            </ul>
          </Zone>
        )}

        <Zone>
          <H art={<ArtSignpost size={32} />} note={`${steps.length}日ぶん`}>
            この1品は、こう進んだ
          </H>
          <ol className="rt">
            {steps.map((s, k) => {
              const st = STEP[s.label] ?? STEP["配信"];
              const A = st.art;
              return (
                <li key={s.videoId}>
                  <span className="rt-stop">
                    <span className="rt-n">{k + 1}</span>
                    <A size={40} />
                  </span>
                  <span className="rt-body">
                    <span className="rt-head">
                      <b>{s.label}</b>
                      <time dateTime={isoDay(s.date)}>{s.date.replace(/-/g, "/")}</time>
                      <span className="sub">{st.note}</span>
                    </span>
                    <span className="vids is-one">
                      <Vid videoId={s.videoId} title={s.title} />
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
        </Zone>

        {sameCountry.length > 0 && c && (
          <>
            <Zone tight>
              <H art={<ArtShelf size={32} />} note={`${c.name}で ${sameCountry.length}品`}>
                同じキッチンで作ったもの
              </H>
            </Zone>
            <Zone flush>
              <div className="kt-near">
                {sameCountry.map((x) => (
                  <Dish key={x.slug} r={x} />
                ))}
              </div>
            </Zone>
          </>
        )}

        {sameKind.length > 0 && (
          <>
            <Zone tight>
              <H note={`${sameKind.length}品`}>おなじ「{kindLabel(r.kind)}」の棚</H>
            </Zone>
            <Zone flush>
              <div className="kt-near">
                {sameKind.map((x) => (
                  <Dish key={x.slug} r={x} />
                ))}
              </div>
            </Zone>
          </>
        )}
        {/* 作った国と街・その旅。札は `lib/tags.ts` から（0件の段は来ない） */}
        {tags.length > 0 && (
          <Zone>
            <H art={<ArtShelf size={32} />}>この1品が生まれたところ</H>
            <Tags rows={tags} />
          </Zone>
        )}
      </Sheet>

      {/* 前へ／次へも、指が乗ってから読む。画面に入っただけで両隣を先読みしない */}
      <nav className="pager">
        {prev ? (
          <Link href={`/kitchen/${prev.slug}`} prefetch={false}>
            <Icon name="right" size={13} className="is-flip" />
            <img className="mini-icon" src={miniSprite(prev.icon)} alt="" />
            {prev.name}
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/kitchen/${next.slug}`} prefetch={false}>
            <img className="mini-icon" src={miniSprite(next.icon)} alt="" />
            {next.name}
            <Icon name="right" size={13} />
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </PageShell>
  );
}
