import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { share } from "@/lib/share";
import PageShell, { PageHead } from "@/components/ui/PageShell";
import Icon, { type IconName } from "@/components/ui/Icon";
import Fold from "@/components/ui/Fold";
import { NORDIC_GUIDE as G, NORDIC_COUNTRIES, NORDIC_GUIDE_HREF, DAYS, cityCountry, cityName } from "@/content/nordic";
import { crumbsOf } from "@/lib/pages";
import Flag from "@/components/ui/Flag";
import GuideNow from "@/components/nordic/GuideNow";
import { GUIDE_CHAPTERS as CHAPTERS } from "./chapters";

export const metadata: Metadata = share({
  key: "nordic",
  /* 題に「どこのしおりか」、一文に面の節の数（何カ国・いくつの節）を足す（2026-12-08。題 25字・一文 80字の線） */
  title: "北欧とバルト三国の旅のしおり — 北欧ヒッチハイク",
  // 品数は手で書かない（おみやげは13品なのに「20品」と書いてあった）。しおりから数える
  description: `お金、通信、服装、サウナの入り方、食べもの${G.food.length}品、おみやげ${G.souvenir.length}品、困ったとき。北欧とバルト三国を旅する前に読むもの。${NORDIC_COUNTRIES.length}カ国ぶんを${CHAPTERS.length}の節に分けて、行く前に読むところと歩きながら引くところ。`,
  path: NORDIC_GUIDE_HREF,
});

/**
 * しおりを持つ章。**いまは北欧だけ。** 前は `/nordic/guide` に立っていた。
 * 章の島の下へ移した（#1201。前の道は 301）。
 */
const GUIDE_CHAPTER = "nordic";

export function generateStaticParams() {
  return [{ chapter: GUIDE_CHAPTER }];
}

/**
 * 旅のしおり。
 *
 * 行く人のためだけの実用ページにしない。行かない人が読んでも面白いように、
 * 「なぜそうなっているか」まで書いてある元の文章をそのまま活かす。
 * ただし全部そのまま並べると2万字を超えるので、コーナーも項目も畳んでおく。
 * 目次から開いて、読みたいところだけ読む。
 *
 * 見た目は**紙の型**（`docs/ac-reference.md` 7章）。
 * どうぶつの森のUIには「板の型」（島の上のHUD・ボタン）と
 * 「紙の型」（いきもの図鑑・カタログ・パスポート・しおり）の2つがあって、
 * しおりは後者。厚みのある板を積むのではなく、1枚の紙に刷ったように見せる。
 *   - 影を落とさない。区切りは細い罫線
 *   - 見出しには蛍光ペンの帯を敷く
 *   - 紙は無地にしない。わずかなムラを入れる
 *   - 押せないもの（札）は平ら。厚みを付けるのは押せるものだけ
 * 板の型と紙の型を1つの面で混ぜない。だから `Panel` は使っていない。
 */

/** 国の名前（「リトアニア」）から slug を引く。旗と、ことばの札の id に使う。 */
const countrySlug = (name: string) => NORDIC_COUNTRIES.find((c) => c.name === name)?.slug;
/** ことばの札の id。頭の近道（`GuideNow`）がここへ飛んでくる。 */
const phraseId = (country: string) => `ph-${countrySlug(country) ?? country}`;

/**
 * 日付 → その日の終わりにいる国。**ことばの載っている国のぶんだけ。**
 *
 * ポーランドのことばはしおりに無いので、渡すと近道が空振りする。
 * 一覧は手で書かない。旅程（`DAYS`）としおり（`G.phrases`）の重なりから作る
 * （`docs/island-standards.md` 8）。
 */
const PHRASE_DAYS = DAYS.flatMap((d) => {
  const city = cityName(d.stay ?? d.city ?? "");
  const c = city ? cityCountry(city) : undefined;
  if (!d.date || !c || !G.phrases.some((p) => p.country === c.name)) return [];
  return [{ date: d.date, slug: c.slug, name: c.name }];
});

/** 章の id から絵を引く。本文側で、目次と同じ絵を出すため。 */
const CHAPTER_ICON = Object.fromEntries(CHAPTERS.map((c) => [c.id, c.icon])) as Record<string, IconName>;

/** 見出しと本文が並ぶだけの節。ひとつずつ畳んでおく。 */
function Notes({ items }: { items: { title: string; body: string }[] }) {
  return (
    <div className="folds">
      {items.map((n) => (
        <Fold key={n.title} title={n.title} lead={n.body}>
          <p>{n.body}</p>
        </Fold>
      ))}
    </div>
  );
}

/** しおりのコーナー1つ。中身は開くまで出さない。 */
function Chapter({
  id,
  n,
  title,
  note,
  children,
}: {
  id: string;
  /** 何番目のコーナーか。紙の図鑑らしく、通し番号を振る。 */
  n: number;
  title: string;
  note: string;
  children: React.ReactNode;
}) {
  return (
    <section className="gchap" id={id}>
      <Fold
        title={
          <span className="gchap-h">
            <span className="gchap-n">{String(n).padStart(2, "0")}</span>
            {/* 目次に出したのと同じ絵。番号と題のあいだに挟むと、
                閉じているときの1行が「番号・絵・題」で読めるようになる */}
            <Icon name={CHAPTER_ICON[id]} size={22} />
            {title}
          </span>
        }
        lead={note}
      >
        {children}
      </Fold>
    </section>
  );
}

export default async function NordicGuidePage({ params }: { params: Promise<{ chapter: string }> }) {
  if ((await params).chapter !== GUIDE_CHAPTER) notFound();
  return (
    <PageShell crumbs={crumbsOf(NORDIC_GUIDE_HREF)}>
      <PageHead
        mark={<Icon name="book" size={44} />}
        title="旅のしおり"
        lead="北欧とバルト三国。行く前に読むところと、歩きながら引くところ。"
      />

      <div className="gbook">
        {/* 旅の最中に開いた人のための、近道。**1本だけ。**
            ことばの章は10章目で、その中でさらに5言語が縦に並ぶ。
            すぐ下に目次があるので、2本目は置かない。 */}
        <GuideNow days={PHRASE_DAYS} />

        {/* 目次。紙の図鑑と同じで、まず全体で何章あるかが見えるようにする。 */}
        <nav className="gtoc" aria-label="もくじ">
          {CHAPTERS.map((c, i) => (
            <a key={c.id} href={`#${c.id}`}>
              <span className="gtoc-n">{String(i + 1).padStart(2, "0")}</span>
              <Icon name={c.icon} size={22} />
              <b>{c.title}</b>
              <i>{c.note}</i>
            </a>
          ))}
        </nav>

        <Chapter id="basic" n={1} title="まず知っておくこと" note={`ビザ、入国、物価。${G.basic.length}項目`}>
          <Notes items={G.basic} />
        </Chapter>

        <Chapter id="money" n={2} title="お金" note={`通貨4種類、カードと現金。${G.money.length}項目`}>
          <Notes items={G.money} />
        </Chapter>

        <Chapter id="connect" n={3} title="通信" note={`eSIM、フリーWi-Fi。${G.connect.length}項目`}>
          <Notes items={G.connect} />
        </Chapter>

        <Chapter id="clothes" n={4} title="服装" note="季節ごとの重ね方と、持ち物リスト">
          <Notes items={G.clothes.seasons} />
          <h2 className="gsub">持ち物リスト</h2>
          <ul className="glist">
            {G.clothes.checklist.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        </Chapter>

        <Chapter id="move" n={5} title="国から国への移動" note={`${G.move.length}区間。時間とお金`}>
          <div className="gtable">
            {G.move.map((m) => (
              <div key={m.from} className="grow">
                <b>{m.from}</b>
                <span>{m.how}</span>
                <i>{m.time}</i>
                <em>{m.cost}</em>
              </div>
            ))}
          </div>
        </Chapter>

        <Chapter id="sauna" n={6} title="サウナの入り方" note="手順、やってはいけないこと、ことば">
          <Notes items={G.sauna.steps} />
          <h2 className="gsub">やってはいけないこと</h2>
          <ul className="glist is-dont">
            {G.sauna.donts.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
          <h2 className="gsub">サウナのことば</h2>
          <div className="gcards">
            {G.sauna.words.map((w) => (
              <div key={w.word} className="gcard">
                <b>{w.word}</b>
                <p>{w.mean}</p>
              </div>
            ))}
          </div>
        </Chapter>

        <Chapter id="food" n={7} title="食べもの" note={`${G.food.length}品。何で、どこで食べるか`}>
          <div className="gcards">
            {G.food.map((f) => (
              <div key={f.local} className="gcard">
                <b>{f.jp}</b>
                <i>{f.local}</i>
                <p>{f.what}</p>
                <span>{f.where}</span>
              </div>
            ))}
          </div>
        </Chapter>

        <Chapter id="souvenir" n={8} title="おみやげ" note={`${G.souvenir.length}品。値段とどこで買うか`}>
          <div className="gcards">
            {G.souvenir.map((f) => (
              <div key={f.name} className="gcard">
                <b>{f.name}</b>
                <i>
                  {f.country} / {f.price}
                </i>
                <p>{f.tip}</p>
                <span>{f.where}</span>
              </div>
            ))}
          </div>
        </Chapter>

        <Chapter id="light" n={9} title="白夜と極夜とオーロラ" note="場所ごとの、明るい時期と暗い時期">
          <div className="gtable">
            {G.light.map((l) => (
              <div key={l.place} className="grow">
                <b>{l.place}</b>
                <span>白夜 {l.white}</span>
                <i>極夜 {l.polar}</i>
                <em>オーロラ {l.aurora}</em>
              </div>
            ))}
          </div>
        </Chapter>

        <Chapter id="phrases" n={10} title="現地のことば" note={`${G.phrases.length}言語。挨拶と、通じる一言`}>
          {G.phrases.map((p) => (
            <div key={p.lang} className="gphrase">
              <h2 className="gsub" id={phraseId(p.country)}>
                {/* 国の名前は出さない。**5言語とも「◯◯語」なので、
                    札に国名を足すと「フィンランド語 フィンランド」になる**
                    （本番で実測）。旗は字ではないので重ならず、
                    走っている車の中でも探す手がかりになる。 */}
                {countrySlug(p.country) && <Flag slug={countrySlug(p.country)!} size={22} />}
                {p.lang}
              </h2>
              <p className="gpnote">{p.note}</p>
              <div className="gwords">
                {p.items.map((w) => (
                  <div key={w.jp + w.local}>
                    <b>{w.local}</b>
                    <i>{w.yomi}</i>
                    <span>{w.jp}</span>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </Chapter>

        <Chapter id="trouble" n={11} title="困ったとき" note={`緊急番号、盗難、病気。${G.trouble.length}項目`}>
          <Notes items={G.trouble} />
        </Chapter>
      </div>
    </PageShell>
  );
}
