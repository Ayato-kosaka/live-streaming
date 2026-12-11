"use client";

/**
 * **共同クエストの中身の行**（名所の共同クエスト G-117 と、施設の島クエスト G-120 で同じ形）。
 *
 * 1行に、中身（料理・冒険・作物。どれでもの中身は「どれでも」）の絵と名前・島のみんなの数／要る数・帯。
 * **届ける操作は無い**（作って受け取る・行く・収穫するだけで進む）ので、押せるものは置かない。
 * 数は口が建てるのと同じ数え（`questProgress`。始まってからの数）。
 *
 * `FacilityQuest` は趣味のメニューの「島クエスト」の札（G-139）: 施設が いくつ／最大・いま使っている数・
 * 次の1つの島クエストの中身と進み・その地区への「行き方」（案内だけ。ワープしない。G-128）
 */

import { facilitiesOf, nextFacility, openFacilities, questProgress, type FacilityKind, type IslandState, type Me, type QuestNeed } from "@/content/game";
import { cropArt, farmPlotArt, menuTileArt, stoveArt } from "./art";
import RideArt from "./Ride";
import { Bar, Go, Pic } from "./ui";
import { HEN_NAME, NAMES, TIER_MARK, dishImg, dishName, materialName, tierName } from "./words";

/** 島の答えが無いときの数え（進みは 0） */
export const EMPTY_ISLAND: IslandState = { island: "", cooks: {}, errands: {}, harvests: {}, open: {}, base: {}, people: {}, first: null, at: 0 };

/** どの料理でもよい中身の絵（料理図鑑のタイルの絵。届いていなければ、はじめのかまど） */
const ANY_DISH = menuTileArt("book") ?? stoveArt("stove-1", true).src;

/** 中身の名前と助数詞 */
export function needLabel(n: QuestNeed): { name: string; unit: string } {
  if (n.kind === "dish") return { name: n.slug ? dishName(n.slug) : "料理（どれでも）", unit: "皿" };
  if (n.kind === "errand") return { name: n.tier ? tierName(n.tier) : "冒険（どの長さでも）", unit: "回" };
  return { name: n.crop ? materialName(n.crop) : "作物（どれでも）", unit: "こ" };
}

/** そろった印（押せないので厚みを付けない） */
export function Done() {
  return (
    <span className="gp-done" aria-label="そろった">
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden>
        <path d="M5 12.5 10 17.5 19.5 7" fill="none" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
}

/** 中身の絵（料理・冒険の乗り物・作物） */
function NeedPic({ n }: { n: QuestNeed }) {
  if (n.kind === "errand")
    return (
      <span className="gp-need-pic">
        <RideArt tier={n.tier ?? "s"} w={44} />
        {n.tier && <i className="gp-tier">{TIER_MARK[n.tier]}</i>}
      </span>
    );
  if (n.kind === "crop") return <Pic src={n.crop ? cropArt(n.crop) : farmPlotArt("ripe")} size={40} />;
  return <Pic src={n.slug ? dishImg(n.slug) : ANY_DISH} size={40} />;
}

/** 中身1つの行 */
export function NeedRow({ n, now, goal }: { n: QuestNeed; now: number; goal: number }) {
  const done = now >= goal;
  const { name, unit } = needLabel(n);
  return (
    <li className={done ? "gp-need is-done" : "gp-need"}>
      <NeedPic n={n} />
      <div className="gp-need-main">
        <b className="gp-need-name">{name}</b>
        <span className="gp-need-count">
          <b>{Math.min(now, goal).toLocaleString("ja-JP")}</b>/{goal.toLocaleString("ja-JP")}
          {unit}
        </span>
        <Bar have={now} need={goal} />
      </div>
      {done && <Done />}
    </li>
  );
}

/**
 * 工事まえの建物の、共同クエストの中身（絵と名前だけ。G-154）。要る数は置かれたときの人数で決まるので、まだ出さない
 * （日付と同じく、変わる数を約束しない。§33.2）
 */
export function NeedKinds({ x }: { x: { needs: readonly QuestNeed[] | null } }) {
  return (
    <ul className="gp-needs is-ahead">
      {(x.needs ?? []).map((n, i) => (
        <li key={`${n.kind}-${i}`} className="gp-need">
          <NeedPic n={n} />
          <div className="gp-need-main">
            <b className="gp-need-name">{needLabel(n).name}</b>
          </div>
        </li>
      ))}
    </ul>
  );
}

/** 共同クエストの中身の並び（名所でも施設でも） */
export function NeedList({ x, island }: { x: { id: string; needs: readonly QuestNeed[] | null }; island: IslandState | null }) {
  const rows = questProgress(x, island ?? EMPTY_ISLAND);
  return (
    <ul className="gp-needs">
      {(x.needs ?? []).map((n, i) => (
        <NeedRow key={`${n.kind}-${i}`} n={n} now={rows[i]?.now ?? 0} goal={rows[i]?.goal ?? n.count} />
      ))}
    </ul>
  );
}

/** 施設の種類ごとの名前と数えかた（G-139 の島クエストの札） */
const KIND: Record<FacilityKind, { name: string; unit: string; busy: string; spot: string; all: string }> = {
  stove: { name: "かまど", unit: "基", busy: "いま使っている", spot: "kitchen", all: "かまどは、ぜんぶ使えるようになりました" },
  field: { name: "畑", unit: "区画", busy: "いま育てている", spot: "farm", all: "畑は、ぜんぶ使えるようになりました" },
  /* 行き方は鶏が出かける所（鶏小屋の前の停留所。おつかいの地区。G-136） */
  hen: { name: HEN_NAME, unit: "羽", busy: "いま出かけている", spot: "errand", all: "野鳥は、ぜんぶそろいました" },
};

/**
 * 趣味のメニューの「島クエスト」の札。施設の数は、ログインしている人は自分の口の答え（開いている施設だけが載る）、
 * ログインしていない人は島の答え（開いた時刻）から数える
 */
export function FacilityQuest({
  kind,
  me,
  island,
  guideTo,
}: {
  kind: FacilityKind;
  me: Me | null;
  island: IslandState | null;
  guideTo?: (spot: string) => void;
}) {
  const k = KIND[kind];
  const all = facilitiesOf(kind);
  const jobs = me ? (kind === "stove" ? me.stoves : kind === "field" ? (me.farm ?? {}) : me.hens) : null;
  const open = jobs ? Object.keys(jobs).length : openFacilities(kind, island?.open).length;
  const busy = jobs ? Object.values(jobs).filter((j) => !!j).length : null;
  const next = nextFacility(kind, island?.open ?? (jobs ? Object.fromEntries(Object.keys(jobs).map((id) => [id, 0])) : null));
  return (
    <div className="gh-quest">
      <div className="gh-count">
        <span className="gh-count-n">
          <b>{open}</b>
          <small>
            ／{all.length}
            {k.unit}
          </small>
        </span>
        <span className="gh-count-main">
          <b className="g-name">{k.name}</b>
          {busy !== null && (
            <span className="g-sub">
              {k.busy} {busy}
              {k.unit}
            </span>
          )}
        </span>
        {guideTo && (
          <Go tone="sub" small onClick={() => guideTo(k.spot)}>
            {NAMES.route}
          </Go>
        )}
      </div>
      {next ? (
        <>
          <h3 className="g-h3">
            つぎの{k.name}「{next.name}」
          </h3>
          <p className="g-note gh-quest-note">島のみんなで集めています</p>
          <NeedList x={next} island={island} />
        </>
      ) : (
        <p className="g-note">{k.all}</p>
      )}
    </div>
  );
}
