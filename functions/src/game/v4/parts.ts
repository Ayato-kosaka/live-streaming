/**
 * **Ver.4 の操作の部品の並び。** 口（`http4.ts`）はここだけを見る。
 *
 * あとの段（3〜7段）の担当は、`parts/<名前>.ts` に `Part4` を1つ作り、下の並びに1行足す。
 * 操作の名前が重なると `registry` が投げる（読み込んだ時点で落ちる）。
 *
 * | 段 | 部品 | 操作 |
 * | --- | --- | --- |
 * | 2 | `level` | `choose`（選ぶ段で選ぶ） |
 * | 2 | `trial` | `trial.event`・`trial.xp`・`trial.reset`（切り替えの前の試しだけ） |
 * | 3 | `gather` | `gather`（基本採集。揺する・掘るはスタミナ K-12） |
 * | 3 | `rest` | `rest.start`・`rest.stop`（島の休む場所で休む・立つ。K-75。表8-1 T-08） |
 * | 4 | `travel` | `trip.go`・`trip.take`（旅歩き。スタミナを使わない） |
 * | 5 | `cook` | `cook.start`・`cook.show`・`cook.step`・`cook.end`・ |
 * | | | `recipe.buy`・`dish.eat`・`shop.sell`（クッキング・食べる・売店） |
 * | 6 | `gourmet` | `gourmet.enter`・`.answer`・`.finish`（美食家。入店はスタミナ K-12） |
 * | 7 | `photo` | `photo.start`・`.shoot`・`.finish` |
 * | | | （名所写真家。始めるで撮影の機会とスタミナ K-12 を使う） |
 * | 8 | `edit` | `edit.add`・`edit.back`・`edit.take` |
 * | | | （ショート編集所。列に入れる・戻す・受け取る。スタミナを使わない） |
 * | 11 | `shop` | `shop.buy`・`buff.use`（売店で食材とアプリのバフを買う・バフを使う。スタミナを使わない） |
 * | 12 | `market` | `market.list`・`.cancel`・`.buy`・`.claim`（市場。出品の書類を |
 * | | | 同じ取引で読み書きする。スタミナを使わない） |
 * | 9 | `pet` | `pet.adopt`・`pet.care`・`pet.feed`（ペットを迎える・世話・ご飯。スタミナを使わない） |
 * | 物語 | `story` | `story.step`（物語のいまの手順を1つ進める。行動を出さない）・ |
 * | | | `story.tip`（初めて起きたときの1行を出したと書く。1人1回。VS-26） |
 * | 10 | `book` | `wear.set`（図鑑と着せ替え。品1枠とペット1枠。スタミナを使わない） |
 * | 短縮 | `boost` | `boost.jewel`・`boost.ticket`・`boost.ad`・`trial.jewels` |
 * | | | （旅1つと編集の1本をジュエルか広告で縮める。ジュエルの台帳を |
 * | | | 同じ取引で読み書きする。スタミナを使わない。表8-6） |
 * | 13 | `coop` | なし（共同クエストは遊びの数えだけで進む。島の発展の板とアラートの札を返す） |
 * | 章 | `region` | `region.go`（前の章の島を訪ねる・いまの章の島へ戻る。スタミナを使わない。 |
 * | | | 行動を出さない。表8-10・#664） |
 * | 物語 | `shelf` | `shelf.trip`・`shelf.dish`・`landmark.unveil` |
 * | | | （レシピ屋の旅歩き・美食家の棚で買う・名所の布を外す。中身の物語を |
 * | | | 始める。行動を出さない。決定の記録 0092） |
 */

import {registry, type Part4} from "./engine";
import {bookPart} from "./parts/book";
import {boostPart} from "./parts/boost";
import {cookPart} from "./parts/cook";
import {coopPart} from "./parts/coop";
import {gatherPart} from "./parts/gather";
import {gourmetPart} from "./parts/gourmet";
import {levelPart} from "./parts/level";
import {marketPart} from "./parts/market";
import {photoPart} from "./parts/photo";
import {petPart} from "./parts/pet";
import {regionPart} from "./parts/region";
import {restPart} from "./parts/rest";
import {shelfPart} from "./parts/shelf";
import {shopPart} from "./parts/shop";
import {studioPart} from "./parts/studio";
import {storyPart} from "./parts/story";
import {trialPart} from "./parts/trial";
import {travelPart} from "./parts/travel";

/** 部品の並び（順は画面に足す欄の順） */
export const PARTS: readonly Part4[] = [levelPart, gatherPart, trialPart,
  travelPart, cookPart, gourmetPart, photoPart, restPart, shopPart, marketPart,
  petPart, studioPart, storyPart, bookPart, boostPart, coopPart, regionPart,
  shelfPart];

/** 口が使う並び */
export const REG4 = registry(PARTS);
