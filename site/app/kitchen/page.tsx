import { placeById } from "@/components/island/layout";
import type { Metadata } from "next";
import { share } from "@/lib/share";
import { fitTitle, lead } from "@/lib/seoText";
import Link from "next/link";
import PageShell, { PageHead } from "@/components/ui/PageShell";
import { crumbsOf } from "@/lib/pages";
import { GUIDE } from "@/content/voice";
import Fold from "@/components/ui/Fold";
import Icon from "@/components/ui/Icon";
import Flag from "@/components/ui/Flag";
import { COOKING_STREAMS, KINDS, RECIPES, recipeDays } from "@/content/recipes";
import { AHEAD_COUNTRIES, COUNTRIES, countryNameBySlug } from "@/content/countries";
import KitchenCatalog from "@/components/streams/KitchenCatalog";
import { H, Sheet, Zone } from "@/components/streams/Sheet";
import KitchenNext from "@/components/live/KitchenNext";
import { ArtStamp } from "@/components/streams/Art";

/* 題と一文に、面の頭と同じ数（何品・何カ国・いちばん多い国）を足す（2026-12-08。題 25字・一文 80字の線） */
const KITCHEN_COUNTRIES = [...new Set(RECIPES.map((r) => r.country))];
const KITCHEN_TOP = KITCHEN_COUNTRIES.map((c) => ({ c, n: RECIPES.filter((r) => r.country === c).length })).sort((a, b) => b.n - a.n)[0];

export const metadata: Metadata = share({
  key: "kitchen",
  title: fitTitle(
    `クッキング・スタンプ帳 — ${KITCHEN_COUNTRIES.length}カ国の宿で作った${RECIPES.length}品`,
    `クッキング・スタンプ帳 — 旅先で作った${RECIPES.length}品`,
  ),
  description: lead(
    `旅先の借りたキッチンで作ってきた料理${RECIPES.length}品のスタンプ帳。`,
    "企画会議→買い出し→調理の3日がかりで、配信しながら作っています。",
    `${KITCHEN_COUNTRIES.length}カ国の宿のキッチンで作り、いちばん多いのは${countryNameBySlug(KITCHEN_TOP.c)?.name ?? KITCHEN_TOP.c}の${KITCHEN_TOP.n}品。`,
  ),
  path: "/kitchen",
});

export default function KitchenPage() {
  const byCountry = new Map<string, number>();
  RECIPES.forEach((r) => byCountry.set(r.country, (byCountry.get(r.country) ?? 0) + 1));
  const ranked = [...byCountry.entries()].sort((a, b) => b[1] - a[1]);
  const top = COUNTRIES.find((c) => c.slug === ranked[0][0]);
  const streams = COOKING_STREAMS;

  /** いちばん手間のかかった品。日数で比べる（本数ではない）。同じ日数なら新しいほう。 */
  const hardest = [...RECIPES].sort((a, b) =>
    recipeDays(a) !== recipeDays(b) ? recipeDays(b) - recipeDays(a) : a.date < b.date ? 1 : -1,
  )[0];

  /** 種類ごとの数。多い順に。 */
  const byKind = KINDS.map((k) => ({ ...k, n: RECIPES.filter((r) => r.kind === k.id).length }))
    .filter((k) => k.n > 0)
    .sort((a, b) => b.n - a.n);

  /**
   * 魚の品数。**下の1行に手で書いてあった**（「魚が3品しかないのは」）。
   * すぐ上の帯は `byKind` から数えているので、4品目を作った日に
   * **同じ畳みの中で帯が4・文が3**になる（`docs/island-standards.md` 8章の
   * 「手で書かない。数える」。`STATS_FALLBACK.recipes` が 32 と書いてあって
   * 棚が 37 を出していたのと同じ形）。
   */
  const fish = byKind.find((k) => k.id === "fish")?.n ?? 0;

  /** 何月に何品押したか。スタンプ帳なので、押されていない月も空けたまま並べる。 */
  const months: { key: string; n: number }[] = [];
  const dates = RECIPES.map((r) => r.date).sort();
  const [y0, m0] = dates[0].split("-").map(Number);
  const [y1, m1] = dates[dates.length - 1].split("-").map(Number);
  for (let y = y0, m = m0; y < y1 || (y === y1 && m <= m1); m === 12 ? ((y += 1), (m = 1)) : (m += 1)) {
    const key = `${y}-${String(m).padStart(2, "0")}`;
    months.push({ key, n: RECIPES.filter((r) => r.date.startsWith(key)).length });
  }
  const peak = Math.max(...months.map((x) => x.n));
  const busiest = months.find((x) => x.n === peak)!;

  /** 月ごとの品数。「今月のマスが空いている」を画面が出てから数えるのに渡す。 */
  const monthCounts = Object.fromEntries(months.map((mo) => [mo.key, mo.n]));
  /**
   * スタンプの少ない種類を4つ。**押されていない種類も入れる**（`byKind` は
   * 0 の種類を落としているので、あちらは使えない）。空いているところを
   * 見せるための並びなので、少ないほうが先。
   */
  const thin = KINDS.map((k) => ({ id: k.id, label: k.label, n: RECIPES.filter((r) => r.kind === k.id).length }))
    .sort((a, b) => a.n - b.n)
    .slice(0, 4);

  // 「作った料理」は島に建っていて、島から直接押して入る。「配信」の下に
  // ぶら下げると、パンくずと実際の行き方が食い違う（`docs/island-design.md` 6章）。
  return (
    <PageShell crumbs={crumbsOf("/kitchen")}>
      {/* h1 は場所の名前（`docs/island-ux.md` 4.3）。「クッキング・スタンプ帳」は
          この小屋に置いてある帳面の名前なので、1行下に降ろす。パンくずと h1 で
          名前が2つあると、どこに居るのかを画面が2通りに答えてしまう。 */}
      <PageHead
        icon="hut-kitchen"
        title={placeById("kitchen").label}
        lead={`${byCountry.size}カ国の宿のキッチンで、買い出しから作った料理のスタンプ帳。`}
        say={GUIDE.kitchen}
      />

      <Sheet>
        {/* 小屋に入って最初に出るのは、スタンプの面そのもの。
            記録の4つ（32品・5カ国…）は h1 の下の1行と同じことを言っていて、
            開いた瞬間に同じ数字を2回読ませていた。数えたものと国別・月別のグラフは
            どちらも「読み物」なので、カタログの下にまとめる（`docs/island-ux.md` 5.6）。 */}
        <KitchenCatalog recipes={RECIPES} countries={[...COUNTRIES, ...AHEAD_COUNTRIES].map((c) => ({ slug: c.slug, name: c.name }))} />

        {/* スタンプ帳のいちばん強いところは、押した数ではなく**空いているマス**
            （`docs/island-play.md` C・仕掛け11）。その空きマスに、書かずに
            答えられる問いを1つ置いた。この面にしか置けない問いなのは、
            「どの種類がうすいか」を持っているのが、この帳面だけだから。 */}
        <Zone tight>
          <H art={<ArtStamp size={32} />}>スタンプ帳の、空いているところ</H>
          <KitchenNext months={monthCounts} thin={thin} />
        </Zone>

        {/* 帳面の奥付。1行で足りる。
            前はここに記録の欄を4つ並べていたが（306px）、そのうち2つ
            「押したスタンプ32品」「借りたキッチン5カ国」は h1 の下の1行と
            同じことを言っていた。同じ数字を1つの面で2回読ませない。
            残るのは、上に出ていない2つ（配信の本数と、いちばん長かった1品）だけ。 */}
        <Zone tight>
          <p className="kt-colophon">
            <ArtStamp size={26} />
            <span>
              {dates[0].replace(/-/g, "/")} から、{streams}本の配信で押してきました。いちばん長かったのは
              <Link prefetch={false} href={`/kitchen/${hardest.slug}`}>{hardest.name}</Link>の{recipeDays(hardest)}日がかり。
            </span>
          </p>
        </Zone>

        <Zone tight>
          <div className="folds">
            <Fold
              title="どこの国のキッチンが多い"
              lead={top ? `いちばんはジョージアの${ranked[0][1]}品` : undefined}
              note={`${byCountry.size}カ国`}
            >
              <ul className="kt-by">
                {ranked.map(([slug, n]) => {
                  const c = COUNTRIES.find((x) => x.slug === slug);
                  return (
                    <li key={slug}>
                      <Flag slug={slug} size={20} />
                      <b>{c?.name ?? slug}</b>
                      <span>
                        <i style={{ width: `${(n / ranked[0][1]) * 100}%` }} />
                      </span>
                      <em>{n}品</em>
                    </li>
                  );
                })}
              </ul>
              <p>
                ジョージアに落ち着いてから、同じキッチンで作り続けている。イギリスとベルギーは、まだ宿を転々としていたころ。
              </p>
            </Fold>

            <Fold title="どんな料理が多い" lead={`いちばんは${byKind[0].label}の${byKind[0].n}品`} note={`${byKind.length}種`}>
              <ul className="kt-by">
                {byKind.map((k) => (
                  <li key={k.id}>
                    <b style={{ width: "6.5em" }}>{k.label}</b>
                    <span>
                      <i style={{ width: `${(k.n / byKind[0].n) * 100}%` }} />
                    </span>
                    <em>{k.n}品</em>
                  </li>
                ))}
              </ul>
              <p>
                現地の食材で日本の味を作ろうとすると、だいたい粉ものか麺になる。魚が{fish}品しかないのは、内陸のジョージアで生の魚を手に入れるのが難しいから。
              </p>
            </Fold>

            <Fold
              title="いつ、たくさん作っていた"
              lead={`${busiest.key.replace("-", "/")} の${peak}品がいちばん多い`}
              note={`${months.length}ヶ月`}
            >
              <div className="kt-months">
                {months.map((mo) => (
                  <span className="kt-mo" key={mo.key}>
                    <em>{mo.n || ""}</em>
                    <span
                      className={mo.n ? "" : "is-zero"}
                      style={{ height: mo.n ? `${14 + (mo.n / peak) * 54}px` : "6px" }}
                    />
                    <i>{Number(mo.key.slice(5)) === 1 ? mo.key.slice(2, 4) + "年" : Number(mo.key.slice(5))}</i>
                  </span>
                ))}
              </div>
              <p>
                週に1品のペースになったのは、ジョージアに落ち着いてから。山にこもっていた2026年8月も、宿のキッチンで作り続けている。
              </p>
            </Fold>

            {/* 「企画会議 → 買い出し → 作って食べる」の3段は、`/streams/cooking` が
                同じ字で持っている（`content/streamTypes.ts` の `beat`）。
                この面の下に「クッキング配信そのものを見る／どういう順で進む配信なのか」の
                札があるので、同じ3段をここでもう一度読ませない。 */}
          </div>
        </Zone>

      </Sheet>

      {/* 桃はクッキング配信の型の色。型の札の帯と紙の染まり以外に持ち出さない
          （`docs/island-world.md` 3.3）。行き先の板は小屋の屋根の木の色にする。 */}
      <Link prefetch={false} className="tile" href="/streams/cooking" style={{ ["--tile" as string]: "var(--roof-wood)" }}>
        <img className="tile-icon" src="/sprites/hut-kitchen.webp" alt="" />
        <span className="tile-text">
          <b>クッキング配信そのものを見る</b>
          <i>どういう順で進む配信なのか</i>
        </span>
        <Icon name="right" size={15} className="tile-go" />
      </Link>
    </PageShell>
  );
}
