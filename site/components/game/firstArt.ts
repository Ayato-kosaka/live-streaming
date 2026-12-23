/**
 * **描き手がはじめに必ず読む絵**（町の絵と飾り）。描き手（`scene.ts`）と先読み（`warm.ts`）が同じ並びを使う。
 * かまど・予定地・料理・姿は、使うときに読むので入れない。
 */
import { PLACES } from "@/components/island/layout";
import { ART, bridgeArt, farmArt, hasGameArt, spriteArt, town4Art, townArt, type Art } from "./art";
import type { HouseDef, IslandDef } from "./islands/types";
import { newFacilities } from "./layout";
import { GATHER_SIZE, PLOT_BED, PROP_SIZE4, gatherShape } from "./v4/town4";

/**
 * 名所の置かれていない予定地に立てる物（`ground.ts` の `lotProps`）の絵。読む並びに無い絵は、描き手が置かずに飛ばす
 * （当たりだけが残り、見えない壁になる）。`ground.ts` は大きく、先読み（`warm.ts`）に連れて来ないよう名前だけを持つ。
 * 増やし忘れは `site/selftest/gamev4_town_selftest.mjs` の lot が拾う
 */
const LOT_ARTS = ["lamp-gas-snow", "bench-snow", "tree-fir-snow", "flower-box", "tree-plum", "parked-van-a", "parked-van-b", "parked-van-c"];

/** はじめに読む絵（同じ絵は1回。目録に無い鍵は入れない） */
export function firstArts(def: IslandDef): Art[] {
  const out = new Map<string, Art>();
  const add = (a: Art | null | undefined) => {
    if (a?.src && !out.has(a.src)) out.set(a.src, a);
  };
  for (const k of [
    ...def.ground.map((g) => g.art),
    ...def.decor.map((d) => d.art),
    ...(def.townRules && def.plotSites.length ? LOT_ARTS : []),
    ...def.trees.kinds,
    ...def.trees.smallKinds,
    ...(def.centerpiece ? [def.centerpiece.art] : []),
    "rock-a",
    "rock-b",
    "errand-post",
    "errand-bird",
    "errand-bird-fly",
    "signpost-flags",
    "sit-a",
    "sit-b",
  ])
    add(ART[k]);
  const houses: HouseDef[] = [
    ...PLACES.filter((p) => def.town[p.id]).map((p) => def.town[p.id]),
    def.recipe,
    ...(def.wardrobe ? [def.wardrobe] : []),
    ...(def.petShop ? [def.petShop] : []),
    ...(def.store ? [def.store] : []),
    /* 第2版の新しい施設（種の小屋・動物病院・鶏小屋。G-136）は、絵が目録に届いた日から */
    ...newFacilities(def)
      .filter(([, h]) => hasGameArt(h.art))
      .map(([, h]) => h),
  ];
  for (const h of houses) {
    add(townArt(h));
    if (h.prop && !h.prop.sprite.startsWith("@")) add(spriteArt(h.prop.sprite, h.prop.h));
  }
  for (const b of def.bridges) add(bridgeArt(b.id, b.artW));
  /* Ver.4 の街並みのうち、目録に絵が届いた物（届くまでは型で描くので読まない） */
  for (const h of def.homes ?? []) add(town4Art(h.kind, h.h));
  for (const g of def.gatherSpots ?? []) {
    const fh = (GATHER_SIZE[gatherShape(g.ripe).shape] ?? [60, 50])[1];
    if (g.ripe.startsWith("crop-")) add(town4Art(PLOT_BED, fh));
    add(town4Art(g.ripe, fh));
    add(town4Art(g.idle, fh));
  }
  for (const d of def.decor) if (!ART[d.art] && PROP_SIZE4[d.art]) add(town4Art(d.art, PROP_SIZE4[d.art][1]));
  /* 畑の柵・門・かかしは島に据えた物なので、町の飾りと同じく先に読む（区画と作物は育ちで替わるので、使うときに読む） */
  if (def.farm) for (const k of ["farm-fence-wattle", "farm-gate-wattle", "farm-scarecrow-snow"]) add(farmArt(k));
  return [...out.values()];
}
