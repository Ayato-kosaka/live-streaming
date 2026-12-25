/**
 * あやと島カード(#173)。組み立ての元を企画へ移した(#202)。
 *
 * その日に投げ銭してくれた人が、その日の写真を1枚もらう。
 * 焼き込もうがしまいが、もらった扱いになる(あやとの言葉)。
 *
 * ## いままでとの違い — カードは「置いてある」
 *
 * 前は**引くたびに組み立てていた**。写真(`nordicPhotos`)とその日の名簿
 * (`nordicDays`)を掛け合わせて、その場で作っていた。名簿が翌朝に入る
 * ので「貼った瞬間に配る」が成り立たなかったから。
 *
 * 台帳(`islandTips`)に変えて、そこが変わった。**投げ銭は投げられた
 * その日に台帳へ入る。** だから貼った時点でもう相手がいる。
 *
 *   カード = その企画の画像(`role: "card"`) × その企画に当たる投げ銭
 *
 * 作るのは2か所から。**どちらが先でも同じ結果になる。**
 *
 * | いつ | 誰が |
 * | --- | --- |
 * | 画像を貼ったとき | `mintForImage`(`streamEvents.ts`) |
 * | 毎日 | `python/island_cards.py` |
 *
 * ## 平置きにしてある(#202)
 *
 * `islandChannels/{channelId}/cards/{cardId}` にはできない。
 * `/cards`(島じゅうのカードを新しい順)がコレクショングループ索引を
 * 要るようになるが、**うちは索引を作れない**(#168)。だから
 * `islandCards/{cardId}` に `channelId` を欄で持つ。
 *
 * - 島じゅうのカード → `orderBy("earnedAt","desc")`（単一フィールド）
 * - その人のカード → `where("channelId","==",…)`（同じく単一フィールド）
 *
 * ## 返す形は変えていない
 *
 * `photoId` は画像のID、`day` は日本時間で切った配信日、`at` は
 * 画像が貼られた時刻。**画面が読んでいる欄の名前も意味もそのまま。**
 * 移行で `nordicPhotos/{id}` を `islandStreamEventImage/{id}` へ
 * 同じ書類IDで移すので、カードのIDも変わらない。
 */

import {logger} from "firebase-functions";
import * as admin from "firebase-admin";
import {
  keysOf, wornOf, type Held, type Wear4Out,
} from "./islandCharacter";
import {capHit} from "./capWatch";
import {
  CARDS,
  IMAGES,
  MAX_NAME,
  clean,
  defaultPlace,
  imageRef,
  shapePlace,
  type ImageRef,
  type Place,
  type Tipper,
} from "./streamEvents";

if (admin.apps.length === 0) admin.initializeApp();
const db = admin.firestore();

/** 持ち主を突き合わせる先。`islandUsers/{uid}.channelId`。 */
const USERS = db.collection("islandUsers");

/**
 * **暴走を止める栓。枚数を絞るための値ではない。**
 *
 * 前はここが `600` で、`/cards` は新しい順に600枚で切っていた。
 * カードは「写真1枚 × その日投げてくれた人」なので、**写真96枚で617枚**に
 * なる。つまり600は写真の枚数ではなく、とっくに超えていた——
 * **いちばん古い17枚（9/06・9/11・9/12 と 9/13 の一部）が公開の口から
 * 取れていなかった**（`docs/island-card-data.md` 4.2 と 6-7）。あやとの言葉
 * （2026-10-01）:
 *
 * > カードは600が上限とかやめて欲しい。大昔のカードも取得できないとおかしい。
 *
 * **全部返す。** そのうえで、際限なく読むのも駄目なので栓だけ残す。
 * 2万枚にしたのは、**先に壊れるもの（応答の大きさ）より手前**だから。
 *
 * - 1枚 **491バイト**（`cards_bulk_selftest.mjs` の実測。1,000枚で
 *   生 479KB / gzip 44KB）。2万枚で **生 9.8MB / gzip 約 0.9MB**。
 *   `islandApi` は v2（`onRequest`・512MiB）なので応答の上限は 32MB、
 *   その内側に収まる——**栓のほうが先に鳴る**（鳴る前に落ちない）
 * - いま617枚。1日あたり写真8枚 × 8人 ≒ 64枚増える見当なので、**300日ぶん**
 *
 * **当たったら `logger.error` を出す**（下の `listCards`）。黙って切ると、
 * 切れていることがどこにも出ないまま画面は緑のままになる——いま直して
 * いるのがそれ（`docs/island-standards.md` 10・13）。
 *
 * **栓が鳴ったら、栓を上げるのではなく送り（ページング）を入れる。**
 * 2万枚を一度に返す面は、その前にスマホで開けなくなっている
 * （gzip 0.9MB）。栓は「落ちる前に気づくための鈴」であって、
 * 画面が耐えられる枚数ではない。
 */
const CARDS_HARD_CAP = 20000;

/**
 * `db.getAll` に一度に渡す数。**Firestore の上限があるので割って投げる。**
 *
 * リポジトリの他も300で割っている（`python/island_cards.py` の `get_all`）。
 * `streamEvents.ts` の `mintCards` は書きも混ざるので200。
 */
const GETALL_CHUNK = 300;

/** キャラクターの名簿(#284)。**絵と呼び名の対応はここにしか無い。** */
const CHARACTERS = db.collection("islandCharacter");

/** 名簿を一度に読む人数。`/characters` の口と同じ上限。いま98人。 */
const MAX_CHARACTERS = 500;

type Json = Record<string, unknown>;

/** ログインしている人。`islandApi.ts` の `whoIs` が返すもの。 */
type Who = {uid: string; name: string; channelId?: string} | null;

/** 島に名前を出してよいと言った人。`islandApi.ts` の `listResidents`。 */
type Resident = Json;

/** 呼ぶ側から借りるもの。判定を2か所に増やさないため、関数で受け取る。 */
export type CardDeps = {
  /** 合言葉から「誰か」を出す */
  whoIs: (header?: string) => Promise<Who>;
  /** あやとなら uid、違えば null */
  ownerUid: (header?: string) => Promise<string | null>;
  /** 名前を出してよいと言った人だけの一覧 */
  listResidents: () => Promise<Resident[]>;
};

/** カードの口が受け取るもの。Express の req から要るものだけ。 */
export type CardsReq = {
  method: string;
  path: string;
  auth?: string;
  body: Json;
};

/** 返す側。Express の res のうち、ここで使うものだけ。 */
export type CardsRes = {
  set(k: string, v: string): unknown;
  status(n: number): CardsRes;
  json(b: unknown): unknown;
};

/**
 * 画面に出す1枚。**これは中の形で、そのまま外へは出さない。**
 *
 * `id` と `channelId` は人を指す。外へ出せるのは `/cards/mine`（本人が
 * 自分のものを見るだけ）まで。誰でも読める `/cards` には `forEveryone` を
 * 通してから返す。
 */
type Card = {
  id: string;
  day: string;
  /** 画像のID。旧 `nordicPhotos` の書類IDと同じものが入る */
  photoId: string;
  url: string;
  w: number;
  h: number;
  note: string;
  /** もらった人の YouTube チャンネル */
  channelId: string | null;
  /**
   * キャラクターの書類ID。画面はこれで絵を引く(`lib/charImg.ts`)。
   * **`channelId` で引く。名簿がそれを持っていない人だけ、投げたときの
   * 名乗り(`nameSnapshot`)に落ちる**（下の長い注）
   */
  icon: string | null;
  /**
   * 島に名前を出してよいと言った人だけ。**しかも、投げたときの名乗りで
   * 身元が分かったカードだけ**（別名で投げた1回には出さない）。
   *
   * **絵が `channelId` で当たっても、ここは開かない。** 名前を出す条件は
   * 名乗りのままにしてある（`pickIcon` の `known`）。
   */
  name: string | null;
  /** 画像の中のどこに立つか。0〜1 の割合。`y` は足元の高さ */
  x: number;
  y: number;
  rot: number;
  scale: number;
  /** 本人が動かしたか。既定のままなら false */
  moved: boolean;
  /** 画像が貼られた時刻。並べ替えに使う */
  at: number;
  /** どの企画のものか(#202 で足した。画面はまだ使わなくてよい) */
  streamEventId: string | null;
};

/* ---------------- 誰のカードかを、絵に結び付ける ----------------

   **カードの `channelId` → 名簿(`islandCharacter`)の `channelId` → 絵。**
   名簿がその欄を持っていない人だけ、**投げてくれたときに名乗っていた名前
   (`nameSnapshot`)→ `lookupKeys` → 絵**に落ちる。受け皿のほうは配信中の
   アラートボックスと同じ引き方(`islandCharacter.ts` の
   `findBy("lookupKeys", …)`・`app/alertbox/matching.utils.ts`)。

   ## なぜ `channelId` を先に見るか

   **カードの書類は最初から `channelId` を持っている。** 持っているのに
   名乗りを経由すると、**絵が「本人が打った字」で決まる。** 視聴者さんが
   YouTube の名前を変えた日も、Doneru の表示名にタイポがあった日も、
   カードから絵が消える（実際に消えた人がいる）。あやとの決めごと
   (`docs/island-db.md` 2章):

   > キャラクターの割り当てはあやとが決めたもので、**YouTube を更新しても
   > 変わらないのが正しい。本人にキャラクターを選ばせる口は無い**

   **「選ばせる口は無い」と書いてある、その口が名乗り側に開いていた。**
   本番の名簿は102人中78人が `channelId` を持っている(#429 の A)。
   持っている人はそれで引き、名乗りは**持っていない24人のための受け皿**に下げる。

   ## 名乗りで引いていた経緯は、消さずに残す

   さらに前は「どねID → `islandDonors`（あやとが手で紐付けたもの）→
   チャンネルID → `islandChannels.name`（**いま名乗っている名前**）→ 絵」
   だった。**Doneru に何と名乗って投げたかが1文字も使われていない**ので、
   別名で投げた人の絵が公開の `/cards` に出ていた。あやとの決め(2026-09-15):

   > 内部ロジックとして、かこさんが投げてくれた紐付けはしてもいいけど、
   > みんなが見える場所では匿名性を守りたい

   これを受けて、絵を名乗りだけで決めるようにしたのが前の版。

   **`channelId` を先に見ると、どねID が結ばれている人は別名で投げても
   絵が乗る。** 「名乗りを変えても絵が動かない」と「名乗りを変えれば絵を
   消せる」は同じ欄の裏表で、両方は立たない。#429 の A を採ったので
   **動かないほうを採った**——ただし**名前を出す条件は1ミリも動かして
   いない**（下の `name`。名乗りで身元が分かった人にしか出さない）。
   ここは「誰が何を見られるか」に触る線なので、戻すときもここを読む
   (`docs/island-incident-2026-09-14-cards.md` 7-(1))。

   ## `islandChannels` は、やはり1回も読まない

   引く先は名簿(`islandCharacter`)1つだけ。**いま名乗っている名前の辞書
   (2,272件)には戻らない。** 戻ると絵がまた「いまの表示名」で動き出す——
   直そうとしているものそのもの。

   ## 焼き込みなので、受け皿もあとから動かない

   名乗りのほうを引くのは「その名乗りが誰の呼び名か」だけ。**投げた時点の
   名乗りはカードの書類の中にある**ので、あとから名前を変えても受け皿側の
   絵は動かない。

   ## なりすましは見ない

   名乗りで当てる以上、他人の名前を打てば他人の絵が乗る。あやとの決め:

   > なりすましは、アラートボックスでも防げてないですよね。
   > なので、性善説で行きましょう

   だから `islandChannels` の辞書ぜんぶを読んで「2人が名乗っている名前」を
   落とす守り(`sharedNames`)は**丸ごと要らなくなった。** 2,272件の読みが
   毎回消える。**`islandChannels` は1回も読まない。**

   ## 「どちらか選べない」だけは残す

   **同じ鍵が2人のキャラクターに付いていたら、どちらも使わない。**
   これはなりすましの話ではなく「どちらか選べない」話で、当てずっぽうに
   1人選ぶと**別人の絵**が乗る。アラートボックスの `findBy` が
   `limit(2)` を取って `size !== 1` なら諦めるのと、同じ決め方。

   **`channelId` も同じ。** 同じ `channelId` が2人のキャラクターに付いて
   いたら、どちらにも当てない（`characters_link.py` が埋めるときに
   飛ばしているのと同じ形だが、**埋める側が飛ばしたことを引く側が当てに
   しない**。手で入れた1件で破れる）。名乗りのほうへ落ちもしない——
   どちらか選べないのは `channelId` の段で確定しているので、名前で
   当て直すと結局どちらかの絵が乗る。

   ## `lookupKeys` で引く（`channelKeys` ではない）

   アラートボックスが Doneru の名乗りに当てているのがこちら
   (`islandCharacter.ts` 冒頭の表)。`channelKeys` はチャンネル名しか
   入っていないので、**呼び名(aliases)で投げた人が当たらなくなる。**

   ## カードが何枚でも、往復は増えない

   本番の `/island-api/cards` は Hosting に `no-cache` へ書き換えられていて
   （Functions は `s-maxage=60` を付けているが、届くのは `no-cache`）、
   **開かれるたびに handler が丸ごと走る。** 引く先は名簿1つだけで、
   しかも5分の控えに載るので、温まっていれば**1往復も増えない。**

   **2つの対応を、その1回の読みから両方作る。** `channelId` の表を別に
   引きに行くと、名簿を2回読むことになる(`characterBook`)。 */

/** 引く値 → キャラクターの書類ID。鍵にも `channelId` にも使う。 */
type Keys = Map<string, string>;

/**
 * 名簿1回ぶんの読みから作る、2つの対応。
 *
 * **`byChannel` が先、`byKey` は受け皿。** 分けて持つのは、引く順を
 * `pickIcon` の1か所だけで決めるため。
 */
type Book = {
  /** `islandCharacter.channelId` → 書類ID。**2人に付いた値は入っていない** */
  byChannel: Keys;
  /**
   * **2人に付いていた `channelId`。** 表から抜くだけでは足りない
   * （抜くと名乗りの受け皿へ落ちて、結局どちらか片方の絵が乗る）。
   * 「決められなかった」ことを覚えておいて、そこで止める。
   */
  dupChannel: Set<string>;
  /** `lookupKeys` の鍵 → 書類ID。**2人に付いた鍵は入っていない** */
  byKey: Keys;
  /**
   * 書類ID → 持たせている料理（着せ替えの枠 `dish`。決定の記録 0057）。
   * **同じ1回の読みから作る。** 島の `/state` が `held` として返す
   * （`heldByIcon`）。持っていない人は入っていない。
   */
  held: Map<string, Held>;
  /**
   * **書類ID → Ver.4 の着せ替え**（手に持つ品と、連れて歩く子）。`held` と同じ読みから作る。
   * 島の `/state` が `wear4` として返す（`wear4ByIcon`）。品も子も無い人は入っていない。
   */
  wear4: Map<string, Wear4Out>;
};

/** 温かいインスタンスに持つ名簿。 */
let cached: {at: number; book: Book} | null = null;

/**
 * 名簿を覚えておく長さ。
 *
 * `channelId` と `lookupKeys` が変わるのはあやとが画面からキャラクターを
 * 直したときだけで、年に数回。5分にしたのは、直した本人が画面を開き直した
 * ときに**待たされていると気づかない**長さだから。口が CDN に乗らない以上、
 * 102件の読み込みを毎回払う理由もない。
 */
const KEYS_TTL = 5 * 60 * 1000;

/**
 * 名簿から「`channelId` → 絵」と「鍵 → 絵」を作る。
 *
 * **名簿は1回しか読まない。** `channelId` の表を別に引きに行くと、
 * 同じ102件を2回読むことになる。**2人に当たるものは、どちらの表からも捨てる。**
 * @return {Promise<Book>} 2つの対応
 */
async function characterBook(): Promise<Book> {
  const now = Date.now();
  if (cached && now - cached.at < KEYS_TTL) return cached.book;
  const snap = await CHARACTERS.limit(MAX_CHARACTERS).get();
  /* **埋まると、カードの絵が黙って既定に落ちる。** 引けなかった人は
     「図鑑に居ない人」と同じ扱いになるので、落ちたことが絵に出ない。 */
  capHit("charactersByChannel / MAX_CHARACTERS", snap.size, MAX_CHARACTERS);
  const byChannel: Keys = new Map();
  const byKey: Keys = new Map();
  /* **同じ値が2人に付いていたら、どちらも使わない。** 当てずっぽうに1人
     選ぶと、別人の絵が配信の画面とカードに乗る
     (`islandCharacter.ts` の `findBy` が `limit(2)` を取るのと同じ決め方)。
     `channelId` と鍵で別々に数えるのは、片方がかぶっていても
     もう片方は使えるから。 */
  const twiceChannel = new Set<string>();
  const twiceKey = new Set<string>();
  const held = new Map<string, Held>();
  const wear4 = new Map<string, Wear4Out>();
  snap.forEach((d) => {
    const v = d.data() ?? {};
    const worn = wornOf(v.wearing);
    if (worn.held) held.set(d.id, worn.held);
    if (worn.wear4) wear4.set(d.id, worn.wear4);
    /* **`channelId` が先。** 変わらない値で引ければ、名前は見なくてよい。 */
    const cid = typeof v.channelId === "string" ? v.channelId.trim() : "";
    if (cid) {
      const had = byChannel.get(cid);
      if (had && had !== d.id) twiceChannel.add(cid);
      else byChannel.set(cid, d.id);
    }
    /* **`lookupKeys` で引く。** アラートボックスが Doneru の名乗りに
       当てているのと同じ欄。`channelKeys` にするとチャンネル名しか
       入っていないので、呼び名(aliases)で投げた人が当たらない。 */
    const list = Array.isArray(v.lookupKeys) ? v.lookupKeys : [];
    for (const k of list) {
      if (typeof k !== "string" || !k) continue;
      const had = byKey.get(k);
      if (had && had !== d.id) twiceKey.add(k);
      else byKey.set(k, d.id);
    }
  });
  twiceChannel.forEach((k) => byChannel.delete(k));
  twiceKey.forEach((k) => byKey.delete(k));
  const book = {byChannel, dupChannel: twiceChannel, byKey, held, wear4};
  cached = {at: now, book};
  return book;
}

/**
 * 1回の応答ぶんの引き当て表。**`iconsOf` が返し、`pickIcon` が引く。**
 */
export type Icons = {
  /** チャンネルID → 書類ID。名簿ぜんぶ（多くても `MAX_CHARACTERS` 件） */
  byChannel: Map<string, string>;
  /** **2人のキャラクターに付いていたチャンネルID。** ここで止める */
  dupChannel: Set<string>;
  /** 投げたときの名乗り（そのままの字）→ 書類ID。**渡されたぶんだけ** */
  byName: Map<string, string>;
};

/**
 * 名簿を引いて、絵の引き当て表を作る。
 *
 * **落ちても投げない。** 絵が引けないことでカードそのものが返らなくなるのは、
 * 直そうとしているものより悪い(#34 と同じ形)。**ただし「読めなかったから
 * 当てる」には倒さない。** 読めなければ、当てない。
 *
 * **「1人も当たらなかった」と「読めなかった」を、同じ顔で返さない。**
 * 読めなかったときは `null`。区別せずに空を返すと、読めなかった回の画面が
 * 「その日は誰も投げ銭していない」と言い切る(`docs/island-standards.md` 10)。
 * @param {string[]} names 投げたときの名乗り(`islandTips.displayNameSnapshot`)。
 *   **`channelId` で当たらなかった人のための受け皿**
 * @return {Promise<Icons | null>} 引き当て表。読めなかったときは `null`
 */
export async function iconsOf(names: string[]): Promise<Icons | null> {
  /* **ここは切らない。** 前は `MAX_CARDS`（カードの枚数の栓）を使い回して
     600で切っていたが、これは**名乗りの種類**の数で、カードの枚数とは
     別のもの。切ると「601種類目の名乗りの人だけ絵が消える」——それは
     カードが落ちるのと同じ見え方（候補0人＝誰も投げ銭していない）になる。

     名簿（`MAX_CHARACTERS`）側に寄せるのも採らなかった。引ける鍵は
     `lookupKeys` なので**1人が何本も持つ**（呼び名ぶん）。人数で切ると
     名簿に載っている人の絵まで落ちる。

     際限が要らないのは、渡ってくるのが呼ぶ側の読んだぶんだけだから。
     `listCards` は `CARDS_HARD_CAP` で、`listPhotoDays` は出す日数で
     もう止まっている。**ここで二重に止めても、黙って絵が減るだけ。**
     引く仕事も Map の参照だけで、1件も読みに行かない。 */
  const list = [...new Set(names.filter((x) => x))];
  const byName = new Map<string, string>();
  try {
    const book = await characterBook();
    for (const name of list) {
      /* `keysOf` が保存のときに「@ なし」も入れてあるので、引く側は
         そろえるだけでよい。両方見るのは、名簿の側が `@` を持っていて
         名乗りのほうが持っていない(またはその逆)ときのため。 */
      const icon = keysOf([name]).map((k) => book.byKey.get(k)).find((v) => v);
      if (icon) byName.set(name, icon);
    }
    /* **`byChannel` は名簿ぜんぶを渡す。** 絞る意味が無い（102件しかない）
       うえに、絞るには呼ぶ側がチャンネルIDを先に集めることになる。 */
    return {byChannel: book.byChannel, dupChannel: book.dupChannel, byName};
  } catch (e) {
    logger.warn("card icons failed", String(e));
    return null;
  }
}

/**
 * **チャンネルID → キャラクターの書類ID。** 名簿1回ぶんの読みをそのまま渡す。
 *
 * カードのほかに「一緒にいた日数」(`islandApi.ts` の `residentDays`)が使う。
 * **同じ表を使い回すのが肝。** 日数のために名簿をもう一度引くと、
 * 島を開くたびに 102件の読みが2回になる。`characterBook` は5分の控えを
 * 持っているので、温まっていれば**1件も読まない。**
 *
 * **2人に付いた `channelId` は入っていない**（`characterBook` が外す）。
 * どちらの絵の人の日数か決められないものを、当てずっぽうで片方に出さない。
 *
 * **読めなかったら `null`。** 空の表と同じ顔で返すと、読めなかった回の
 * 図鑑が「この人とは一緒にいなかった」と言い切る
 * (`docs/island-standards.md` 10)。
 * @return {Promise<Map<string, string> | null>} チャンネルID → 書類ID
 */
export async function charactersByChannel():
  Promise<Map<string, string> | null> {
  try {
    return (await characterBook()).byChannel;
  } catch (e) {
    logger.warn("character book failed", String(e));
    return null;
  }
}

/**
 * **書類ID → 持たせている料理。** 島の `/state` の `held`（決定の記録 0057）。
 *
 * 名簿は `characterBook` の1回の読み（5分の控え）を使い回す。**料理のために
 * 名簿を引き直さない**（島を開くたびに 104件の読みが増える）。
 * 返すのは書類IDと料理と位置だけ。書類IDは図鑑（`GET /characters`）が
 * 誰にでも返している値で、名前もチャンネルも乗らない。
 *
 * **読めなかったら `null`。** 空の表は「誰も持っていない」なので、
 * 読めなかった回を同じ顔で返さない。
 * @return {Promise<Record<string, Held> | null>} 書類ID → 料理と位置
 */
export async function heldByIcon(): Promise<Record<string, Held> | null> {
  try {
    const out: Record<string, Held> = {};
    (await characterBook()).held.forEach((h, id) => {
      out[id] = h;
    });
    return out;
  } catch (e) {
    logger.warn("held dishes failed", String(e));
    return null;
  }
}

/**
 * **書類ID → Ver.4 の着せ替え**（手に持つ品と、連れて歩く子）。島の `/state` の `wear4`。
 *
 * 島に立つ住人（視聴者さんのキャラクター）は、これを見て品を持ち、子を連れる（V-A03-1）。
 * 名簿は `heldByIcon` と同じ1回の読みを使い回す。返すのは書類IDと、絵と位置に要るものだけ
 * （写した人・持ち物の鍵は返さない。`wear4Of`）。読めなかったら `null`。
 * @return {Promise<Record<string, Wear4Out> | null>} 書類ID → 品と子
 */
export async function wear4ByIcon(): Promise<Record<string, Wear4Out> | null> {
  try {
    return Object.fromEntries((await characterBook()).wear4);
  } catch (e) {
    logger.warn("wear4 failed", String(e));
    return null;
  }
}

/**
 * 何も当たらない引き当て表。**「読めなかった」とは別物。**
 * @return {Icons} 空の引き当て表
 */
export function noIcons(): Icons {
  return {byChannel: new Map(), dupChannel: new Set(), byName: new Map()};
}

/** 1人ぶんの引き当ての答え。 */
export type Pick = {
  /** カードに乗せる絵。`channelId` で当たればそれ、無ければ名乗り */
  icon: string | null;
  /**
   * **名前を出してよいか**（出してよいと言ったかは、呼ぶ側が別に見る）。
   *
   * 条件は前と同じ2つ——**絵が乗っていて、かつ投げたときの名乗りで身元が
   * 分かったこと。** `channelId` で絵が当たっただけでは立たないので、
   * **絵の乗る人は増えても、名前の出る人は1人も増えない。**
   */
  known: boolean;
};

/**
 * 1枚ぶんの絵を決める。**引く順を、ここ1か所だけで持つ。**
 *
 * `/cards` と `/nordic/photos` の2か所から呼ぶ。**散らすと、片方だけ
 * 順番が変わった日に「同じ人なのに面によって絵が違う」が起きる。**
 * @param {Icons} icons `iconsOf` が返した引き当て表
 * @param {string | null} channelId カードの `channelId`
 * @param {string} nameSnapshot 投げたときの名乗り
 * @return {Pick} 乗せる絵と、名乗りで身元が分かったか
 */
export function pickIcon(
  icons: Icons,
  channelId: string | null,
  nameSnapshot: string,
): Pick {
  /* **決められなかった `channelId` は、そこで止める。** 表から抜くだけで
     名乗りへ落とすと、2人のうち片方の絵が乗る——「どちらも使わない」に
     ならない。**絵が乗らないので、名前も出ない**（すぐ下の `known`）。 */
  if (channelId && icons.dupChannel.has(channelId)) {
    return {icon: null, known: false};
  }
  const byName = (nameSnapshot && icons.byName.get(nameSnapshot)) || null;
  const byChannel = (channelId && icons.byChannel.get(channelId)) || null;
  const icon = byChannel || byName;
  return {icon, known: !!icon && !!byName};
}

/** 絵を引けなかった。**0人と同じ顔で返さないため**、ここで止める。 */
export class IconsUnavailable extends Error {}

/**
 * 置き場に入っている置き方を読む。
 * @param {Json} v 書類の中身
 * @param {string} id カードのID
 * @return {Place} 置き方
 */
const placeOf = (v: Json, id: string): Place => shapePlace(v, defaultPlace(id));

/**
 * 画像を、`getAll` を割って引く。**何枚あっても1枚も落とさない。**
 *
 * 割りを**並べて投げる**（順に待たない）。カードは何百枚あっても画像は
 * 数百枚なので割りは数本にしかならず、順に待つとそのぶんそのまま遅くなる。
 * @param {string[]} ids 画像の書類ID。**重複を落としてから渡す**
 * @return {Promise<FirebaseFirestore.DocumentSnapshot[]>} 引けたもの
 */
async function imagesOf(
  ids: string[],
): Promise<FirebaseFirestore.DocumentSnapshot[]> {
  const parts: Promise<FirebaseFirestore.DocumentSnapshot[]>[] = [];
  for (let i = 0; i < ids.length; i += GETALL_CHUNK) {
    const part = ids.slice(i, i + GETALL_CHUNK);
    parts.push(db.getAll(...part.map((id) => IMAGES.doc(id))));
  }
  return (await Promise.all(parts)).flat();
}

/**
 * 配られたカードを、新しい順に返す。
 *
 * **`where` と `orderBy` を混ぜない。** 混ぜると複合索引が要る(#168)。
 * だから引くのはどちらか片方だけで、並べ替えは最後の `sortCards` が手元でやる。
 * 画像は `getAll` を300件ずつに割って、並べて引く（`imagesOf`）。
 * カードの枚数ぶん引きにいかない。
 * @param {CardDeps} deps 呼ぶ側から借りるもの
 * @param {string} [channelId] 渡すと、そのチャンネルのぶんだけ引く
 * @return {Promise<Card[]>} 新しい順のカード
 */
async function listCards(deps: CardDeps, channelId?: string): Promise<Card[]> {
  /* **`earnedAt` で並べる。** 単一フィールドの並べ替えなので索引は要らない。
     欄の無い書類はここに載らないが、素性の欠けたカードは日次ジョブと
     `mintCards` が足していく(`streamEvents.ts`)。

     その人のぶんだけ引くときは `where` 1本にする。**`orderBy` を足さない**
     （複合索引が要る）。並び順は下の `sortCards` が同じ規則で付け直すので、
     返るものの順番は公開の口と変わらない。 */
  const base = channelId ?
    CARDS.where("channelId", "==", channelId) :
    CARDS.orderBy("earnedAt", "desc");
  /* **栓より1枚だけ多く引く。** ちょうど栓の数で返ってきたとき、
     「ぴったりだった」のか「切れた」のかが区別できない。1枚余分に
     引けば、切れたことが確実に分かる（その1枚は下で捨てる）。 */
  const snap = await base.limit(CARDS_HARD_CAP + 1).get();
  if (snap.empty) return [];
  if (snap.size > CARDS_HARD_CAP) {
    /* **黙って切らない。** 切れていることがどこにも出ないと、画面は
       「それで全部」の顔で古い日を落とす——600で切っていたときに
       実際に起きていたこと。`warn` ではなく `error` にしてあるのは、
       ここに来た時点で**送りを入れる直しが要る**から。
       **視聴者さんの素性は1文字も出さない**（チャンネルIDも名前も）。 */
    logger.error(
      "cards hard cap hit",
      JSON.stringify({cap: CARDS_HARD_CAP, scoped: !!channelId}),
    );
  }

  const rows = snap.docs.slice(0, CARDS_HARD_CAP)
    .map((d) => ({id: d.id, v: d.data() ?? {}}));
  /* **ここも切らない。** 前は `MAX_IMAGES`（600）で切っていたが、
     引き当てから漏れた画像のカードは下の `if (!im || !im.url) continue`
     で**黙って落ちる**。古い写真のカードだけが画面から消えるのが、
     まさにそれだった。切る代わりに、`getAll` を割って投げる。 */
  const imageIds = [
    ...new Set(
      rows
        .map((r) => clean(r.v.streamEventImageId, 64))
        .filter((x): x is string => !!x),
    ),
  ];

  /* **絵の引き当ては、画像と名簿と一緒に投げる。** 順に待つと、
     カードが何枚でも往復は2本しか増えないのに、返るのが1本ぶん遅くなる。

     **渡すのは名乗りだけ。** 絵の本筋は `channelId` だが、そちらの表は
     名簿ぜんぶが返ってくる（`iconsOf` の `byChannel`）ので、ここで
     チャンネルIDを集めて渡す必要はない。名乗りは書類に焼き込んで
     ある(`streamEvents.ts` の `mintCards`)ので、辞書は引き直さない。 */
  const [images, residents, icons] = await Promise.all([
    imagesOf(imageIds),
    deps.listResidents(),
    iconsOf(rows.map((r) => clean(r.v.nameSnapshot, MAX_NAME))),
  ]);
  /* **読めなかったら、そこで止める。** 絵の無いカードを並べて返すと、
     公開の面では候補が1人も出ない——それは「誰も投げ銭していない」と
     同じ絵になる。呼んだ側(`handleCards`)が 502 を返し、画面は
     「読めなかった。もう一度よみこむ」を出す。 */
  if (!icons) throw new IconsUnavailable("card icons unavailable");

  const imageOf = new Map<string, ImageRef>();
  images.forEach((d) => {
    if (d.exists) imageOf.set(d.id, imageRef(d.id, d.data() ?? {}));
  });

  /* **名前は、出してよいと言った人のぶんだけ。**
     BigQuery から来る author_name は、本人が島に名前を出すと決めたか
     どうかと関係なく取れてしまう(`listPhotoDays` と同じ判断)。 */
  const named = new Map<string, string>();
  residents.forEach((r) => {
    const id = r.channelId as string;
    if (id && r.name) named.set(id, r.name as string);
  });

  const out: Card[] = [];
  for (const r of rows) {
    const imageId = clean(r.v.streamEventImageId, 64);
    const im = imageOf.get(imageId);
    // 画像が消えたカードは出さない。実体の無い URL を返し続けない
    if (!im || !im.url) continue;
    const channelId = clean(r.v.channelId, 64) || null;
    /* **絵は `channelId` が先、名乗りは受け皿**（`pickIcon`）。
       名前を出してよいかは `known`（＝絵が乗っていて、かつ名乗りでも
       当たった）だけで決める。**判定はここでは書かない。** */
    const got = pickIcon(icons, channelId, clean(r.v.nameSnapshot, MAX_NAME));
    out.push({
      id: r.id,
      day: clean(r.v.day, 10),
      photoId: im.id,
      url: im.url,
      w: im.w,
      h: im.h,
      note: im.note,
      channelId,
      /* **絵は、名前を出してよいと言っていない人にも出す。** 島の絵は
         `/friends` で102人ぶんもう公開されている。出さないのは名前だけ
         (すぐ下)。この線は動かさない。 */
      icon: got.icon,
      /* **名前は、名乗りで身元が分かったときだけ。** 名前を出してよいと
         言った人でも、その1回を別名で投げたなら、そのカードには出さない。
         **`channelId` で絵が当たるようになっても、ここは `got.known` の
         まま。** 絵の乗る人は増えるが、名前の出る人は1人も増えない。 */
      name: (got.known && channelId && named.get(channelId)) || null,
      ...placeOf(r.v, r.id),
      moved: !!r.v.movedAt,
      at: im.at,
      streamEventId: im.streamEventId || null,
    });
  }
  return sortCards(out);
}

/**
 * 新しい順に並べる。同じ画像の中は id で固定して、開くたびに入れ替わらせない。
 * @param {Card[]} list 組み立てたカード
 * @return {Card[]} 並べ替えたもの
 */
function sortCards(list: Card[]): Card[] {
  return list.sort((a, b) => {
    if (a.day !== b.day) return a.day < b.day ? 1 : -1;
    if (a.at !== b.at) return b.at - a.at;
    return a.id < b.id ? -1 : 1;
  });
}

/* ---------------- 誰でも読める応答から、人を指す値を落とす ----------------

   カードは投げ銭の台帳(`islandTips`)からしか作られない。だから1枚ごとに
   `channelId` と `day` を返すのは、**「どのチャンネルが、どの日に投げ銭
   したか」の一覧を、鍵なしで配っている**のと同じことだった。
   `channelId` は `youtube.com/channel/UC…` を開けば本人の顔と名前に直結する。

   **「金額を出していないから投げ銭の情報は出していない」とは言わない。**
   これは内部の欄の話を、受け取る人にとっての意味の代わりに使う言い換えで、
   9月14日の障害の根っこと同じもの
   (`docs/island-incident-2026-09-14-cards.md` 8-2)。

   ## `id` も落とす

   カードの書類IDは `<画像のID>__<チャンネルID>` なので、**欄を消しても
   ID から読める。** ここで作り直す。

   代わりに置くのは `<画像のID>__<絵>__<通し番号>`。

   - **絵(`icon`)は、同じ応答の `icon` 欄でもう公開している**(図鑑 `/friends`
     でも98人ぶん公開されている)。**新しい情報を足さない**
   - 通し番号は、同じ写真に同じ絵が2枚あるとき(Doneru から手で入った人と
     YouTube の人が同じ絵に当たる)に分けるためだけのもの
   - **チャンネルIDのハッシュにしない。** 「同じ人だと分かる印」を新しく
     作ってしまう。落としたものを別の形で配り直すことになる

   ## これで足りる理由

   公開の `id` を使っているのは **React の key だけ**
   (`site/components/cards/CardSheet.tsx` の `picks`)。
   **立ち位置を動かす画面は、この `id` を使わない。**
   `POST /cards/<id>` に渡せるのは本当のカードIDだけで、それが入るのは
   `GET /cards/mine`。画面はそちらを引いて「写真 × 絵」で引き当てている
   (`site/components/cards/cards.ts` の `useMyCardIds`)。
   **引き当てられない＝自分のカードではない**ので、手元で動くだけになる。

   だから公開の `id` に要るのは
   「その応答の中で一意」「同じ中身なら毎回同じ」「人を指さない」の3つだけ。 */

/** 誰でも読める応答の1枚。**`channelId` を持たない。** */
export type PublicCard = Omit<Card, "channelId">;

/**
 * 公開の応答に直す。**残す欄を1つずつ書き出す。**
 *
 * `...c` と書いて `channelId` だけ削らないのは、ここが持ち出しの境目だから。
 * 書き出しておけば、`Card` に欄が増えた日に**黙って外へ出ることがない**
 * （型が合わなくなるので、出すかどうかをそのとき決めることになる）。
 * @param {Card[]} list 中の形のカード。並べ替え済み
 * @return {PublicCard[]} 人を指す値の入っていない1枚ずつ
 */
export function forEveryone(list: Card[]): PublicCard[] {
  /** `<画像のID>__<絵>` ごとの通し番号。同じ写真に同じ絵が2枚あるとき用 */
  const seq = new Map<string, number>();
  return list.map((c) => {
    const base = `${c.photoId}__${c.icon || "x"}`;
    const n = (seq.get(base) ?? 0) + 1;
    seq.set(base, n);
    return {
      id: `${base}__${n}`,
      day: c.day,
      photoId: c.photoId,
      url: c.url,
      w: c.w,
      h: c.h,
      note: c.note,
      icon: c.icon,
      name: c.name,
      x: c.x,
      y: c.y,
      rot: c.rot,
      scale: c.scale,
      moved: c.moved,
      at: c.at,
      streamEventId: c.streamEventId,
    };
  });
}

/** 写真の日ごとに出す1人。**こちらも `channelId` を持たない。** */
export type PublicPerson = {icon: string | null; name: string | null};

/**
 * 「その日いた人」を、公開の応答の形にする(`islandApi.ts` の `listPhotoDays`)。
 *
 * **カードと同じ台帳から出てくるので、同じ線を引く。** あちらだけ塞いで
 * こちらを開けておくと、`GET /nordic/photos` のほうから同じ名簿が読める。
 * 見分けるための値は返さない——出すのは絵と、名前を出してよいと言った人の
 * 名前だけ。**上の `forEveryone` と2か所に散らさないため、ここに置く。**
 *
 * **絵は `channelId` が先、名乗りは受け皿**（`pickIcon`）。カードと同じ
 * 引き方でないと、こちらだけ「名前を変えた人の絵が消える」面が残る。
 * **名前は名乗りで身元が分かった人にしか出さない**（カードと同じ）。
 * @param {Tipper[]} people その日投げてくれた人。**外へは出ない**
 * @param {Icons} icons `iconsOf` が返した引き当て表
 * @param {Map<string, string>} named チャンネルID → 出してよいと言った名前
 * @return {PublicPerson[]} 渡された順のまま、絵と名前だけ
 */
export function peopleForEveryone(
  people: Tipper[],
  icons: Icons,
  named: Map<string, string>,
): PublicPerson[] {
  return people.map((p) => {
    const got = pickIcon(icons, p.channelId, p.nameSnapshot);
    return {
      icon: got.icon,
      name: (got.known && named.get(p.channelId)) || null,
    };
  });
}

/**
 * あやと島カードの口。**扱った URL なら true を返す。**
 *
 * 呼ぶ側(`islandApi.ts`)は true が返ったらそこで終わる。
 * @param {CardsReq} q 受け取ったもの
 * @param {CardsRes} res 返す先
 * @param {CardDeps} deps 呼ぶ側から借りるもの
 * @return {Promise<boolean>} ここで扱ったかどうか
 */
export async function handleCards(
  q: CardsReq,
  res: CardsRes,
  deps: CardDeps,
): Promise<boolean> {
  /* ---- 配られたカードぜんぶ。**ログインは要らない。** ----
     誰のカードかを絞るのは画面の側。`/cards` は誰でも見られる面なので、
     そもそも全部返すのが正しい。 */
  if (q.method === "GET" && q.path === "/cards") {
    try {
      res.set(
        "Cache-Control",
        "public, max-age=30, s-maxage=60, stale-while-revalidate=300",
      );
      /* **人を指す値を落としてから返す**（すぐ上の長い注）。
         `/cards/mine` は落とさない。自分のものを自分が見るだけなので。 */
      res.json({cards: forEveryone(await listCards(deps))});
    } catch (e) {
      logger.warn("cards list failed", String(e));
      res.status(502).json({error: "unavailable"});
    }
    return true;
  }

  /* ---- 自分のカードだけ。**ログインが要る。** ----

     公開の `/cards` は1枚ごとに `channelId` と `day` を返す。カードは
     投げ銭の台帳からしか作られないので、**それは「どのチャンネルが、どの日に
     投げ銭したか」の一覧**と同じもの。自分の1枚を出すためだけに、それを
     全ブラウザへ配っていた（`/me` が手元で絞っていた）。
     絞るのはここ。画面には自分のぶんしか降ろさない。

     **返す形は公開の口と1欄も変えない。** 画面（`MyStuff`・`CardSheet`）を
     作り替えずに寄せ先だけ差し替えられるようにするため。 */
  if (q.method === "GET" && q.path === "/cards/mine") {
    /* **CDN にも中間にも置かせない。** 人によって中身が違うものを
       `s-maxage` に載せると、他人のカードが誰かの手元に届く。
       返す前ではなく先に付けるのは、下のどの道を通っても付けるため。 */
    res.set("Cache-Control", "no-store");
    const me = await deps.whoIs(q.auth);
    if (!me) {
      res.status(401).json({error: "sign in"});
      return true;
    }
    try {
      /* **チャンネルは `islandUsers` から取り直す。** 送られてきた値も、
         合言葉に載っていた値も信じない。`POST /cards/<id>` が持ち主を
         決めるのと同じ引き方にそろえる（判定が2つに散らない）。 */
      const saved = await USERS.doc(me.uid).get();
      const myChannel = clean(saved.data()?.channelId, 64);
      /* **チャンネルが結ばれていない人は、空で返す。** カードは
         チャンネルに配られるので、無い人は0枚が正しい答え。
         ここで 500 を返すと、画面が「読めなかった」の顔になる
         （`island-standards.md` 10。0枚と読めなかったは別のもの）。 */
      if (!myChannel) {
        res.json({cards: []});
        return true;
      }
      res.json({cards: await listCards(deps, myChannel)});
    } catch (e) {
      /* **視聴者さんの素性をログに出さない。** チャンネルID・名前・本文は
         1文字も書かない。ここは公開のリポジトリで、ログも誰でも読める。 */
      logger.warn("my cards failed", String(e));
      res.status(502).json({error: "unavailable"});
    }
    return true;
  }

  /* ---- 置き方を動かす。**本人だけ。** ----
     あやとは全部動かせる(写真を貼る人が、写真の見え方を直せないのは変)。 */
  const move = /^\/cards\/([A-Za-z0-9_-]{6,64}__[A-Za-z0-9_-]{6,120})$/
    .exec(q.path);
  if (q.method === "POST" && move) {
    const id = move[1];
    const me = await deps.whoIs(q.auth);
    if (!me) {
      res.status(401).json({error: "sign in"});
      return true;
    }
    let had: FirebaseFirestore.DocumentSnapshot;
    try {
      had = await CARDS.doc(id).get();
    } catch (e) {
      logger.warn("card lookup failed", String(e));
      res.status(502).json({error: "unavailable"});
      return true;
    }
    /* **置き場を見る。** カードは配ってあるので、無ければ本当に無い。
       前は「写真 × 名簿」に聞いていたが、いまは書類そのものが答え。 */
    if (!had.exists) {
      res.status(404).json({error: "no card"});
      return true;
    }
    const mine = clean(had.get("channelId"), 64) || null;
    /* **チャンネルは `islandUsers` から取り直す。** 送られてきた値も、
       ログインのときに持っていた値も信じない。ここが「自分のカードか」を
       決める唯一の場所なので、置き場に入っているものだけを見る。 */
    const saved = await USERS.doc(me.uid).get();
    const myChannel = clean(saved.data()?.channelId, 64);
    const owner = await deps.ownerUid(q.auth);
    if (!owner && (!mine || mine !== myChannel)) {
      res.status(403).json({error: "not yours"});
      return true;
    }
    const place = shapePlace(q.body, placeOf(had.data() ?? {}, id));
    await CARDS.doc(id).set(
      {...place, movedBy: me.uid, movedAt: Date.now(), updatedAt: Date.now()},
      {merge: true},
    );
    res.set("Cache-Control", "no-store");
    res.json({id, ...place, moved: true});
    return true;
  }

  return false;
}
