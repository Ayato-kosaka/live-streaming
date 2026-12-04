/**
 * `fontweigh.mjs` の**JS が走る前の字を記録に入れる手**を、ブラウザも書き出しも無しで確かめる。
 *
 *     node tools/sprites/fontweigh_selftest.mjs
 *
 * 終了コード 0=ぜんぶ通った / 1=落ちた。
 *
 * 2026-12-04 に `/island/nordic` の記録から、焼いた HTML にだけ出る4字（降長滞在。
 * `components/nordic/GoalRow.tsx` の日付が締まる前の行）が抜けていた。測る道具が JS のあとの
 * 画面だけを数えていたので、測り直しても記録は変わらず、`fontbudget_selftest.mjs` の
 * 「記録の古さ」で master が赤いままだった。ここでは、その形が二度と記録から落ちないかを見る:
 *
 * 1. `preJsHtml` が `<script>` の中身だけを抜き、焼いた HTML の地の字を残すこと
 *    （中身を残すと、RSC の荷物の字まで記録に入って束が太る）
 * 2. 記録（`unionChars`）に、JS の前にだけある字が入ること。JS のあとの字も落ちないこと
 *
 * ブラウザで `COLLECT` を回すところは、ここでは見ない（書き出しとブラウザが要る）。
 * そこは `heavy_watch.yml` の fontbake と、毎晩の `rebake.yml` が本物の面で通す。
 */
import { preJsHtml, unionChars } from "./fontweigh.mjs";

let bad = 0;
const ok = (cond, msg) => {
  console.log(`${cond ? "○" : "✕"} ${msg}`);
  if (!cond) bad++;
};

/* 2026-12-04 の形をそのまま小さくした面: 地の字は日付が締まる前の行、
   `<script>` には JS のあとに出る「着いた」側の字（RSC の荷物）が入っている */
const html =
  '<!DOCTYPE html><html><head><script src="/_next/static/chunks/main.js" async=""></script></head><body>' +
  '<span class="ndayr-say">船で渡って降りる街。ここに、会いたい人がいます。この旅でいちばん長い滞在。</span>' +
  '<script>self.__next_f.push([1,"ポーランドから、ぜんぶ人の車と船で来ました"])</script>' +
  "<SCRIPT type=\"application/ld+json\">{\"name\":\"撮影\"}</SCRIPT >" +
  "</body></html>";

// 1. 抜きかた
const pre = preJsHtml(html);
ok(pre.includes("船で渡って降りる街。") && pre.includes("いちばん長い滞在。"), "焼いた HTML の地の字は残る");
ok(!/<script/i.test(pre), "<script> は大文字・属性つき・閉じ括弧の前の空白も含めて全部抜ける");
ok(!pre.includes("ポーランド") && !pre.includes("撮影"), "<script> の中身（RSC の荷物・構造化データ）は残らない");
ok(pre.includes('<span class="ndayr-say">'), "地の字を包む要素はそのまま（太さは CSS から読むので、要素を消さない）");

// 2. 記録に入るか。after は JS のあと（「着いた」側）、before は JS の前（上の pre を COLLECT した答えの形）
const after = { 400: "", 700: "着", 900: "ここに、会いたい人がいます。" };
const before = { 400: "", 700: "", 900: "船で渡って降りる街。ここに、会いたい人がいます。この旅でいちばん長い滞在。" };
const rec = unionChars(after, before);
ok([..."降長滞在"].every((c) => rec["900"].includes(c)), "JS の前にだけある字（降長滞在）が記録の 900 に入る");
ok(rec["700"].includes("着"), "JS のあとにだけある字も落ちない");
ok(rec["900"] === [...new Set(rec["900"])].sort().join(""), "記録の字は重ねず、並べて書く（表の差分を揺らさない）");
ok(JSON.stringify(unionChars(after, null)) === JSON.stringify(unionChars(after, {})), "JS の前の答えが無くても、JS のあとの記録は残る");

// 対照: 抜かずに合わせると RSC の字が入る（＝1 の見張りが本当に効いていること）
const leaky = (h) => h.replace(/<script\b[^>]*src=[^>]*><\/script>/gi, "");
ok(leaky(html).includes("ポーランド"), "対照: script の中身を残す抜きかたなら、荷物の字が残ってしまう（上の見張りはそれを止めている）");

console.log(bad ? `落ちた ${bad}` : "ぜんぶ通った");
process.exit(bad ? 1 : 0);
