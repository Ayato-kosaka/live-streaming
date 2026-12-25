/**
 * **遊びの定義の形。** 島ごとに違うもの（並び・絵・街の入口と遊びの場所の置き場・予定地・飾り）は
 * この形の1つにまとめ、遊びの仕組み（歩く・おつかい・かまど・市場・図鑑・時短）は全部の島で同じ
 * 描き手（`scene.ts`）と板を使う（`docs/island-game.md` G-10、決定の記録 0051 決定1）。
 *
 * 次の章の島を遊べるようにするときは、`balkans.ts` と同じ形のファイルを1つ足して
 * `index.ts` の表に1行足す。描き手は触らない。
 *
 * ## 数の単位
 *
 * ワールド単位（あやとの背が 60）。家の `h` は屋根のてっぺんまでの背。
 * 絵の鍵（`art`）は `art.ts` の `ART`、家の絵（`sprite`）は表紙の島のスプライト
 * （`site/public/sprites/`）の名前。
 */

import type { SpotId } from "@/components/island/layout";

export type Pt = { x: number; y: number };

/*
 * ## 0053 の作り直しの契約（interaction.md 6.1・7.0）
 *
 * 新しい欄は、作り直しの4つの包みが別々の枝で同じ形を読めるように、**形だけ先に**ここへ置いた。
 * 中の数（`balkans.ts`）は、いまの島と食い違わない仮の数で、包み A が `layout.json` の数に入れ替える。
 *
 * **旧欄（`@deprecated` の付いた欄）は、統合の最後まで消さない。** いまの描き手と表紙の1枚がまだ読んでいて、
 * 先に消すと別の枝が組めなくなるため。使う所が無くなってから、統合のときにまとめて消す。
 */

/** 新しい欄の点。`layout.json` と同じ [x, y] の形（いまの欄の `Pt` と名前を分ける） */
export type XY = [number, number];
/** 矩形 [左, 上, 右, 下]（ワールド単位か px。使う所が書く） */
export type Rect = [number, number, number, number];
/**
 * 道と広場の敷きかた（`balkan-art.md` の色の表）。はじめの4つはいまの島の石畳・雪道・板。あとの5つは Ver.4 の島の
 * 地区の地面（`docs/island-game-v4-screens.md` VU-50・VU-51。描き手は `ground.ts`。絵は使わない）:
 * - `asphalt` … 新市街の大通り。まん中が車道（アスファルト）、両がわが縁石と明るい敷石の歩道。交わる所に横断歩道
 * - `sidewalk` … 新市街の広場と歩道だけの道（明るい角の敷石）
 * - `cobble-rough` … 旧市街の路地と小さな広場（小さな不ぞろいの石畳・石灰岩の敷石）
 * - `steps` … 旧市街の階段（段の縁を横に刻む石段）
 * - `gravel` … 公園の小道と広場（砂利）
 */
export type Surface = "cobble-ochre" | "cobble-grey" | "packed-snow" | "boardwalk" | "asphalt" | "sidewalk" | "cobble-rough" | "steps" | "gravel";
/** 予定地・空き地の地形の種類（`layout.json` の plots / reservedSites / reservedRule にある種類すべて） */
export type TerrainKind =
  | "river"
  | "riverbank"
  | "sea-cape"
  | "harbor"
  | "beach"
  | "old-town-street"
  | "square-facing"
  | "garden-edge"
  | "hilltop"
  | "rock-hilltop"
  | "mountain-shoulder"
  | "lakeside"
  | "meadow"
  | "bazaar-lane"
  | "woodland-edge"
  | "slope"
  | "spring"
  | "waterfront-park";

/** 山から海へ曲がって流れる川（折れ線）。当たりは折れ線からの距離 < w/2 */
export type RiverDef = {
  /** 源から河口へ（16点）。w はその点の川幅 */
  points: { x: number; y: number; w: number }[];
  /** 岸の雪の土手の幅（18） */
  bank: number;
  waterfall?: { top: XY; pool: { x: number; y: number; r: number } };
};
/** 橋1本。歩けるのは `dayOne` の橋と、`plot` が建った橋 */
export type BridgeDef = {
  id: string;
  x: number;
  y: number;
  /** 渡り口の両端 */
  ends: [XY, XY];
  artW: number;
  walkW: number;
  dayOne: boolean;
  /** この予定地が建つまで渡れない（石の橋） */
  plot?: string;
};
/** 丘。`blocks` の丘は poly の中を歩けない（城の丘は頂と2本の坂だけ歩ける。`layout.json` の walkable の逆） */
export type HillDef = {
  id: string;
  kind: string;
  height: number;
  poly: XY[];
  blocks: boolean;
  /**
   * `blocks` の丘のうち歩ける所。`top` は頂の平らな所（poly）、`paths` は上る道（`PathDef.id`。道の幅の内だけ）。
   * 城の丘は崖で囲まれていて、頂へは2本の坂道でだけ上がる（`layout.json` hills[].walkable）。崖のふちの帯は歩けない
   */
  open?: { top?: XY[]; paths?: string[] };
};
export type SlopeDef = { id: string; on: string; from: XY; to: XY; rise: number };
/** 中を自由に歩ける面（広場・橋のたもと・劇場の庭・ハンの中庭・水辺の公園） */
export type AreaDef = { id: string; x: number; y: number; rx: number; ry: number; surface: Surface | "snow-lawn" };
/**
 * 予定地1つ（`content/game.ts` の `PLOTS` の id と同じ。PLOTS 側は直さない——機械で Functions に写る正本のため）。
 * 絵の鍵は `"<id>:plan"` / `"<id>:built"`（assets.json の manifestKeys。`layout.json` の plots[].before / built は絵の説明の字なので写さない）
 */
export type PlotSite = {
  id: string;
  terrainKind: TerrainKind;
  x: number;
  y: number;
  w: number;
  d: number;
  h: number;
  stand: XY;
  before: string;
  built: string;
  /** 建つと開く橋（`BridgeDef.id`） */
  bridge?: string;
  /** 属する通り（`PathDef.id`。G-134: 戸口からいちばん近い道がこの通り） */
  street?: string;
  /**
   * 名前の札の足元（ワールド単位）。無ければ予定地の右下。右下が手前の家の屋根に掛かる予定地だけ持つ
   * （後ろの札が手前の屋根の上に浮いて見えていた。第3周・デザインの中）
   */
  sign?: XY;
};
/** 空き地（これからの予定地の場所）。割り当てるまで描かず、遊び場にもしない。`before` は "lot-r01"〜"lot-r15"（届くまでは "lot-a"〜"lot-c"） */
export type ReservedSite = {
  id: string;
  terrainKind: TerrainKind;
  x: number;
  y: number;
  w: number;
  d: number;
  hMax: number;
  stand: XY;
  before: string;
  /**
   * ここに建てると決めた建物の候補の id（街歩きの配信1回につき1つ。`PLOTS` に行が入るまでは描かない）。
   * `PLOTS` に同じ id の行が入った日から、ここが予定地になる（絵の鍵は `"<id>:plan"` / `"<id>:built"`）。
   * 置き場を先に決めておくのは、毎週の1行の足し算で島の並びが崩れないようにするため（decisions2 0章13・14）
   */
  plot?: string;
  /** 予定地ではなく、島の施設がこの空き地を使う（着せ替えの家。decisions2 1-7・ペット屋。決定の記録 0061） */
  facility?: "wardrobe" | "petshop";
  /** 建つと川を渡れる橋になる空き地（R02）。`plot` が建つと、この渡りが開く */
  bridge?: { id: string; ends: [XY, XY]; artW: number; walkW: number };
  /** 名前の札の足元（`PlotSite.sign` と同じ）。右下が水の上や手前の屋根に掛かる空き地だけ持つ（川に浮かぶ船） */
  sign?: XY;
  /** 属する通り（`PathDef.id`。G-134） */
  street?: string;
};
/** 住人の歩く楕円と、そこに割り当てる上限（interaction.md 4.1） */
export type WanderDef = { area: string; x: number; y: number; rx: number; ry: number; max: number };
/** 広場のまん中の大きな目印（バルカンはクリスマスツリー。`layout.json` の tree）。引きの街の帯に入り、押すと寄りで降り立つ点へ */
export type CenterpieceDef = { x: number; y: number; w: number; h: number; r: number; art: string };

/** その辺にありそうな家1軒（G-37）。札と小物1つで、どこへの入口かを見せる */
export type HouseDef = {
  /** 足元（家の正面のまん中の地面） */
  x: number;
  y: number;
  /** 屋根のてっぺんまでの背 */
  h: number;
  /** 絵の鍵（`art.ts`。`layout.json` houses[].art）。表紙の島のスプライト（`sprite`）は使わなくなる（decisions 6章） */
  art: string;
  /** 足元の広さ。引きの家の絵の矩形は [x − w/2, y − h, x + w/2, y] */
  footprint: { w: number; d: number };
  /** 入口の前の立つ所（遊び場の近さを測る点・引きから降ろす点） */
  stand: XY;
  /** 引きの札の既定の位置。roof = 屋根の上、below = 足元の下（住んでる人・やってほしいこと） */
  signAnchor: "roof" | "below";
  /** 寄りの札（Pixi）を下ろす軒の高さ（ワールドの y） */
  nearSignAnchorY: number;
  flip?: boolean;
  /** 属する通り（`PathDef.id`。G-134: 戸口 (x, y) からいちばん近い道がこの通り。前庭・建物の間・足元の高さはこの通りの中でそろえる） */
  street?: string;
  /** @deprecated 表紙の島のスプライトの名前。`art` に移ったあと、統合の最後に消す */
  sprite: string;
  /**
   * @deprecated 軒先の小物（いまの形）。新しい形は `PropDef`（interaction.md 6.1）で、統合の最後に入れ替える。
   * それまで、新しく書くところは読まない
   */
  prop?: { sprite: string; dx: number; dy: number; h: number; flip?: boolean };
};

/** 置き物1つ（飾り・平らな地面の絵）。`art` は `art.ts` の `ART` の鍵 */
export type PropDef = {
  art: string;
  x: number;
  y: number;
  /** 当たり（歩いて通り抜けない半径。0 なら通り抜ける） */
  r?: number;
  flip?: boolean;
  /** 遊び場の鍵（押したらそこへ歩く） */
  spot?: string;
  /** どの区（`layout.json` decorZones の zone）に置いたか。区ごとの数を検査で突き合わせるため */
  zone?: string;
};

/** 道。点の列を太い線で結ぶ（地面に描くだけ。歩くのはどこでもよい） */
export type PathDef = {
  pts: [number, number][];
  w: number;
  /** @deprecated `surface` に移したあと、統合の最後に消す */
  kind: "dirt" | "stone";
  /** 新しい欄（interaction.md 6.1）。包み A が入れる。読むのは `ground.ts` だけ */
  id?: string;
  surface?: Surface;
  /** 道の格（G-135）。大通りは幅 150〜180、路地は 70〜100。橋の板の幅もつながる道の格に合わせる */
  grade?: RoadGrade;
  /**
   * 並べ方の決まりの地区（Ver.4 の島。VU-53）。この通りに面する建物の前庭・間・足元の線は、島の定義の
   * `townRules` のこの地区の決まりで数える。無い通りは全島一律の決まり（G-134）
   */
  zone?: TownZone;
};

/** 道の格（G-135）。広場は道ではなく面（`AreaDef`）。`lane` は旧市街の細い路地と階段（幅 50〜70。VU-50） */
export type RoadGrade = "avenue" | "alley" | "lane";

/* ---------------------------------------------------------------- Ver.4 の島の街並み（VU-48〜VU-58） */

/** 並べ方と高さの決まりを分ける地区（VU-52・VU-53）。old = 旧市街、new = 新市街 */
export type TownZone = "old" | "new";
/**
 * 地区ごとの並べ方の決まり（VU-53）。`null` の欄は数えない（旧市街は足元の線を路地に沿って揺らしてよい）
 * - yard … 前庭の奥行き（戸口から通りのふち）の帯と、同じ通りの中の差の上限
 * - gap … 同じ通りの隣り合う建物の足元の隙間の帯と、差の上限（あいだを別の道・階段が抜ける組は数えない）
 * - align … 足元の道側のふちの差の上限
 */
export type TownRule = {
  yard: { min: number; max: number; spread: number | null };
  gap: { min: number; max: number; spread: number | null };
  align: number | null;
};
/** 建物の高さの帯の名前（VU-52）。old = 旧市街の家・new = 新市街の街区・tower = 塔・pavilion = あずまや・stand = 通りの小さな飲食店（1階だけ。主人公の1.5〜1.8倍）・facility = 施設（G-130 の家と施設） */
export type HeightBand = "old" | "new" | "tower" | "pavilion" | "stand" | "facility";
/**
 * 型で描く建物1軒（VU-55〜VU-57）。一般住宅（`role: "home"`）と、新しく描く施設の建物（`role: "facility"`。
 * バスターミナル・隊商宿・浴場・塔・あずまや・城壁の門・1階の店構えの建物・事務所）。
 * 絵は `kind`（`.claude/skills/chatgpt-image/game/town4.json` の鍵）。絵が目録に届くまでは描き手が型から仮に描く
 */
export type HomeDef = {
  /** `home:<番号>` か施設の名前 */
  id: string;
  role: "home" | "facility";
  zone: TownZone;
  /** 型（絵の鍵）。一般住宅は `home-old-1`〜`home-old-8`・`home-new-1`〜`home-new-7` */
  kind: string;
  /** 足元（正面のまん中）・背・足元の広さ・立つ所（`HouseDef` と同じ） */
  x: number;
  y: number;
  h: number;
  footprint: { w: number; d: number };
  stand: XY;
  /** 属する通り（`PathDef.id`） */
  street: string;
  /** 高さの帯（VU-52） */
  band: HeightBand;
  flip?: boolean;
  /** 壁の色の替え（型ごとの色の表の番号。VU-55） */
  tint: number;
  /** 付け替える小物（煙突・鉢・洗濯ひも・自転車。VU-55） */
  extras?: ("chimney" | "pots" | "laundry" | "bike")[];
  /** 押したら歩いていく遊び場の鍵（施設の建物だけ。一般住宅は `home:<番号>` の的になる。VU-56） */
  spot?: string;
};
/**
 * 採集の場所1つの置き物（VU-58）。`at` は口の場所の点（`district.ts` の `GATHER4`）。描き手は、そこにポイントが
 * 出ているあいだ `ripe`（実っている姿）、出ていないあいだ `idle`（採ったあとの姿）を置く。品のアイコンは地面に置かない
 */
export type GatherSpotDef = {
  kind: "pick" | "shake";
  spot: number;
  at: XY;
  /** 置き物の足元 */
  x: number;
  y: number;
  /** まとまり（畑・中庭の菜園・干し棚・巣箱・市場の裏庭・粉ひき小屋・オリーブの林） */
  group: "field" | "garden" | "rack" | "hive" | "spice" | "mill" | "olive";
  /** 絵の鍵（`art.ts`） */
  ripe: string;
  idle: string;
  flip?: boolean;
};

/** 機能ごとの地区（G-136）。名前と範囲と入口（広場から歩く秒を測る点）と、入る遊び場の鍵 */
export type DistrictDef = {
  /** いまの島は機能ごとの5つ。Ver.4 の島は都市の形の3つ（旧市街・新市街・境目の広場。VU-48。ring は town と同じく入口の秒を数えない） */
  id: "town" | "cooking" | "garden" | "pet" | "errand" | "oldtown" | "newtown" | "ring";
  /** 範囲 [左, 上, 右, 下]（ワールド単位） */
  box: Rect;
  /** 入口（地区へ入る大通りの上の点）。広場の真ん中からここまでを G-133 の 6〜15 秒で見る */
  entrance: XY;
  /** 入る遊び場の鍵（`Spot.id`）。施設どうしの秒はこの立つ所で数える */
  spots: string[];
};

/** 最初の1枚（軽い絵）。描き手が届くまで、この絵が島の代わりに出る（G-83） */
export type PosterDef = {
  /** 絵の道 */
  src: string;
  /** 絵が写しているワールドの範囲 */
  x0: number;
  y0: number;
  w: number;
  h: number;
  /** 1ワールド単位あたりの画素 */
  res: number;
};

export type IslandDef = {
  /** 章の slug。口の島の鍵（`GAME_ISLAND`）と同じ */
  key: string;
  /** 世界の広さ（海を含む） */
  world: { w: number; h: number };
  /** 島（砂浜のいちばん外）。中心と16方位の半径（北から時計回り）。縦はつぶす */
  shore: { cx: number; cy: number; squash: number; radii: readonly number[] };
  /** 砂浜の幅 */
  sand: number;
  /**
   * 山から海へ曲がって流れる川（折れ線。無い島は null）。
   * 地形の外（描き手・板）からは読まない——川は `makeGeo` の `riverDist`・`inRiver`・`onBridge` で聞く。
   */
  river: RiverDef | null;
  /** 橋（初日から在る橋と、予定地が建つと開く橋） */
  bridges: BridgeDef[];
  hills: HillDef[];
  slopes: SlopeDef[];
  /** 中を自由に歩ける面 */
  areas: AreaDef[];
  pond: { x: number; y: number; rx: number; ry: number } | null;
  /** 湯。tap = 湯の蛇口 spring-tap の足元 */
  hotSpring: { x: number; y: number; r: number; tap: XY } | null;
  /** 広場のまん中の大きな目印（無い島は null） */
  centerpiece: CenterpieceDef | null;
  /** 町の広場 */
  square: { x: number; y: number; rx: number; ry: number };
  /** 降り立つところ（最初の1枚もここを写す） */
  spawn: Pt;
  /** 街の9つの入口（G-84）。名前・行き先は `PLACES` が持ち、ここは置き場と絵だけ */
  town: Record<SpotId, HouseDef>;
  /** レシピ屋（その辺にありそうな家。G-37） */
  recipe: HouseDef;
  /** 市場の通り（`layout.json` play.market） */
  /** `sign` は札「市場」の足元（無ければ西の端の屋台の脇）。屋台の並びを変えて、脇が道の上に来るときだけ持つ */
  market: { x: number; y: number; len: number; w: number; stand: XY; stalls: XY[]; sign?: XY };
  /**
   * かまどの広場（輪に並べる）。gate は北の門（いまの y − 158 の式の代わり）、
   * east = `layout.json` の eastOpening、west = westExit
   */
  kitchen: {
    x: number;
    y: number;
    rx: number;
    ry: number;
    gate: XY;
    east: XY;
    west: XY;
    stand: XY;
    /** 北の回廊（アーチの列）の足元 [左, 上, 右, 下] と背。足元は歩けない。門はこの2つのあいだ */
    colonnade?: { id: string; foot: Rect; h: number }[];
  };
  /** 冒険の入口（おつかいの小鳥。`layout.json` play.errand） */
  errand: { x: number; y: number; stand: XY; posts: [XY, XY]; pier: { from: XY; to: XY; w: number } };
  /** 予定地（いま在る `PLOTS` のぶん）。名所が本当に在りそうな地形に置く（G-84） */
  plotSites: PlotSite[];
  /** 空き地（章の残りと余りのぶん。割り当てるまで描かない） */
  reservedSites: ReservedSite[];
  /** その地形の空き地が尽きたときに次に探す地形 */
  reservedFallback: Partial<Record<TerrainKind, TerrainKind[]>>;
  /**
   * 空き地も尽きたときに置ける所（`layout.json` は area: [x0,y0,x1,y1] の四角。写すときに4点にする）。
   * `lot` はそこから切り出した区画（形は空き地と同じ）。切り出したら決定の記録に1行書く（reservedRule）
   */
  overflowZones: { id: string; poly: XY[]; kinds?: TerrainKind[]; lot?: ReservedSite }[];
  /**
   * 着せ替えの家（料理を手に持つ姿を選ぶ所。decisions2 1-7）。街の外れの空き地に建てる（`site` がその空き地の id）。
   * 無い島は null
   */
  wardrobe: (HouseDef & { site: string }) | null;
  /**
   * ペット屋（猫を買う所。決定の記録 0061）。広場から歩いて近い、街の外れ。無い島は欄を持たない
   */
  petShop?: (HouseDef & { site: string }) | null;
  /**
   * 売店（市場の買い取り台を置く建物。絵の鍵 `discount-store`。`keepers.ts`）。市場の近くに建てる。
   * 主（ネクストレベルニキ）が前に立つ。無い島は欄ごと無い
   */
  store?: HouseDef | null;
  /**
   * 島の畑（決定の記録 0066・G-105）。柵の外形 `box`・区画の置き場 `beds`（足元のまん中の x と前のふちの y。
   * どの区画がどこかは地形の組み立てが門の前に近い順に決める `fieldAt`）・区画の大きさ `bed`（幅と奥行き）・
   * 門 `gate`・門の前の立つ所 `stand`・かかし `scarecrow`。無い島は欄を持たないか null
   */
  farm?: { box: Rect; beds: XY[]; bed: { w: number; d: number }; gate: XY; stand: XY; scarecrow: XY } | null;
  /** 住人の歩く楕円（上から順に `FOLK_MAX` 人まで割り当てる） */
  residentsWander: WanderDef[];
  /** 引きのための島の外形（box）と、スマホで西へ寄せる上限（単位）。数の定数は `layout.ts` */
  far: { box: Rect; westLean: number; below?: readonly string[] };
  /** 平らな地面の絵（石だたみ・敷石・水路）。人や物より必ず下 */
  ground: PropDef[];
  /** 平らな絵のうち、歩いて入れない所 */
  blocks: { x: number; y: number; r: number }[];
  /**
   * 立っている飾り（木・岩・茂みも）。`layout.json` decorZones の区ごとの数どおりに、区ごとに座標を置いたもの
   * （`zone` に区の名前）。道の歩ける幅・家と予定地と空き地の足元・橋・川を避けてある（`tools/sprites/gamedef.mjs`）
   */
  decor: PropDef[];
  /** ぶどう棚・電球の綱は柱だけが当たる。足元から柱までの横の距離 */
  posts: Record<string, number[]>;
  paths: PathDef[];
  /**
   * 地面に塗るだけの石畳の口（店の戸口から通りへ出る短い敷石）。道（`paths`）とちがい、歩く道の網・飾りの決まり・
   * `layout.json` との突き合わせには入らない（雪の上も歩けるので、塗るだけで足りる）。売店の正面の口（第4周・配信の中）
   */
  aprons?: PathDef[];
  /** 地面に描く前庭（雪かきした地の楕円。家の戸口の前） */
  yards: { x: number; y: number; rx: number; ry: number }[];
  /**
   * 木と茂みを種つきで散らす数（いまの描き手の決まり）。0053 の島は木も `decor` に座標で置くので、数は 0
   * （散らすと区ごとの数が崩れる）。描き手が散らさなくなったら、統合の最後に消す
   */
  trees: {
    seed: number;
    /** 木の本数・茂みと花の数・浜の岩の数 */
    count: number;
    small: number;
    rocks: number;
    kinds: string[];
    smallKinds: string[];
    /** 木を植えない楕円（町・遊び場のまわり） */
    clear: { x: number; y: number; rx: number; ry: number }[];
  };
  /**
   * 機能ごとの地区（G-136）。街・料理・園芸・ペット・おつかい。名所の予定地は地区を持たない（G-84）。
   * 無い島は欄を持たない
   */
  districts?: DistrictDef[];
  /**
   * 森（木の群）の範囲 [左, 上, 右, 下]。G-137 の「空き地を残さない」で、建物・道・広場・畑・予定地・水辺のどれでもない所を
   * 埋める。中の木は `decor`（区 `wood`）に道具（`gamedef.mjs --decor`）が置く
   */
  woods?: Rect[];
  /**
   * 第2版の新しい施設（G-136。種の小屋・動物病院・鶏小屋）。置き場と通りだけ先に決め、絵（`art`）が目録に届いた日から描き、
   * 足元の当たりも持つ（絵の無いうちは描かず、歩くのも止めない）
   */
  seedShed?: HouseDef | null;
  vet?: HouseDef | null;
  coop?: HouseDef | null;
  /**
   * 宿（Ver.4 の物語の建物。NPC の居場所と台所を兼ねる。物語の仕様 VS-11）。いまの島は持たず、Ver.4 の島の定義
   * （`components/game/v4/island4.ts`）だけが持つ
   */
  inn?: HouseDef | null;
  /** 最初の1枚（引き）。スマホ（幅 430 まで）と、それより広い画面（interaction.md 1.11） */
  poster: { phone: PosterDef; wide: PosterDef };
  /** 型で描く建物（一般住宅と、新しく描く施設の建物。Ver.4 の島だけ。VU-55〜VU-57） */
  homes?: HomeDef[];
  /** 地区ごとの並べ方の決まり（Ver.4 の島だけ。VU-53）。通りの `zone` で引く */
  townRules?: Record<TownZone, TownRule>;
  /** 町の外形（多角形の並び。Ver.4 の島だけ）。中は家・中庭・広場で埋め、森は外だけ（VU-54） */
  townArea?: XY[][];
  /** 採集の場所の置き物（Ver.4 の島だけ。VU-58） */
  gatherSpots?: GatherSpotDef[];
  /** 冒険の入口（`errand`）を描かない島（Ver.4 の島。VU-59）。桟橋も歩けない（`errand.pier.w` は 0） */
  noErrand?: boolean;
};
