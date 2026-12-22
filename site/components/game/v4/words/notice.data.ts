/**
 * **さっき・きのう・このあいだの自分に、住人が気づく言葉**（画面が読むのは `pool4.ts`）。
 *
 * 札は端末の控え（`said4.ts` の `ev`）だけから作る。1つの札に触れるのは、当日2人・翌日2人・14日後1人まで（`PHASES4`）。
 * 「{街}」「{料理}」「{名所}」は、札の品の名前に置き換わる（名前が長くて 28 字を超えるときは、名前の無い言い方が出る）。
 * **こがした話はここに置かない**（シェフおじだけが、当日だけ言う。`npc.data.ts`）
 */

import type { Ev4Kind } from "./pick4";
import type { Tone4 } from "./tones.data";

export type Notice4 = { event: Ev4Kind; phase: "0" | "1" | "14"; tone: Tone4; text: readonly string[] };

export const NOTICE4: readonly Notice4[] = [
  { event: "trip", phase: "0", tone: "kansai", text: ["{街}の旅、おかえり。ええ顔しとるで", "旅から帰ったとこやろ。荷物おろしや"] },
  { event: "trip", phase: "0", tone: "desu", text: ["{街}の旅、おかえりなさい", "旅のおかえりですね。少し休んでください"] },
  { event: "trip", phase: "0", tone: "plain", text: ["おかえり。{街}はどうだった？", "旅の荷物、いい匂いがするね"] },
  { event: "trip", phase: "1", tone: "kansai", text: ["きのうの{街}の旅、ええもんあった？", "きのうの旅の荷物、もう片づけたん？"] },
  { event: "trip", phase: "1", tone: "desu", text: ["きのうは{街}の旅でしたね", "きのうの旅の材料、何に使いますか"] },
  { event: "trip", phase: "1", tone: "plain", text: ["きのうの{街}の旅、いいもの見つけた？", "きのうの旅の荷物、もう開けた？"] },
  { event: "trip", phase: "14", tone: "kansai", text: ["前に{街}の旅、行っとったなあ", "前の旅の荷物、棚に残っとらへん？"] },
  { event: "trip", phase: "14", tone: "desu", text: ["前に、{街}の旅がありましたね", "少し前の旅、また行きたくなりますね"] },
  { event: "trip", phase: "14", tone: "plain", text: ["この前の{街}の旅、また行くのかな", "この前の旅の荷物、もう全部使った？"] },
  { event: "dish", phase: "0", tone: "kansai", text: ["{料理}、はじめて作ったん？ええ匂いやったで", "はじめての料理、図鑑に載ったやろ"] },
  { event: "dish", phase: "0", tone: "desu", text: ["{料理}、はじめて作ったんですね", "台所から、はじめての匂いがしました"] },
  { event: "dish", phase: "0", tone: "plain", text: ["{料理}、はじめて作ったんだね", "台所のほうから、知らない匂いがしたよ"] },
  { event: "dish", phase: "1", tone: "kansai", text: ["きのうの{料理}、うまそうやったなあ", "きのう、台所がにぎやかやったな"] },
  { event: "dish", phase: "1", tone: "desu", text: ["きのうの{料理}、いい匂いでしたね", "きのうの台所、いい匂いでしたよ"] },
  { event: "dish", phase: "1", tone: "plain", text: ["きのうの{料理}、もう一回作る？", "きのう、台所のほうからいい匂いがしてたよ"] },
  { event: "dish", phase: "14", tone: "kansai", text: ["前に作った{料理}、また作らへん？", "前にはじめて作った料理、もう慣れたやろ"] },
  { event: "dish", phase: "14", tone: "desu", text: ["前の{料理}、また作ってみませんか", "あの料理、そろそろ手が覚えたころですね"] },
  { event: "dish", phase: "14", tone: "plain", text: ["この前の{料理}、また食べたくなるね", "前に作った料理、図鑑で見返すと楽しいよ"] },
  { event: "built", phase: "0", tone: "kansai", text: ["{名所}、できたなあ。見に行った？", "名所が建った日や。にぎやかやで"] },
  { event: "built", phase: "0", tone: "desu", text: ["{名所}が完成しましたね", "きょうは名所が建った日ですね"] },
  { event: "built", phase: "0", tone: "plain", text: ["{名所}ができたよ。もう見た？", "名所が建ったね。みんなで建てたんだよ"] },
  { event: "built", phase: "1", tone: "kansai", text: ["きのうできた{名所}、もう撮った？", "きのう建った名所、人だかりやったで"] },
  { event: "built", phase: "1", tone: "desu", text: ["きのう、{名所}が完成しましたね", "きのう建った名所、写真に残しましたか"] },
  { event: "built", phase: "1", tone: "plain", text: ["きのうできた{名所}、写真に撮った？", "きのう建った名所、まだぴかぴかだよ"] },
  { event: "built", phase: "14", tone: "kansai", text: ["{名所}が建った日、にぎやかやったなあ", "あの名所、もう島の景色になっとるな"] },
  { event: "built", phase: "14", tone: "desu", text: ["{名所}が建った日を、思い出しますね", "あの名所も、すっかり島の景色ですね"] },
  { event: "built", phase: "14", tone: "plain", text: ["{名所}が建った日、にぎやかだったね", "あの名所、もうずっと前からあるみたいだね"] },
  { event: "away", phase: "0", tone: "kansai", text: ["久しぶりやん。元気しとった？", "おっ、久しぶり。待っとったで"] },
  { event: "away", phase: "0", tone: "desu", text: ["お久しぶりです。お変わりないですか", "お久しぶりですね。ゆっくりしていってください"] },
  { event: "away", phase: "0", tone: "plain", text: ["久しぶりだね。元気だった？", "久しぶり。島はいつもどおりだよ"] },
];
