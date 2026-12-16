/**
 * **島のくらし Ver.4 の歩く画面の崩れ（受入の撮影の審査 2026-12-16）が戻っていないか。**
 *
 *     node site/selftest/gamev4_walkview_selftest.mjs
 *     BREAK=p17 node site/selftest/gamev4_walkview_selftest.mjs   # 対照を1本だけ → 1
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（読むファイルが無い）。
 *
 * 足（確かめ）:
 *  1. body    話す相手の住人が主人公に重ならない。体1つ分（`layout.ts` の `BODY_GAP`。`scene.ts` の `KEEPER_SIDE` と同じ 44）の
 *             内に居る相手と、描いた絵の矩形が主人公の絵に交わる相手（`onMe`。真うしろ 31〜40 の住人が頭に乗った。`phone-new-npc-folk`）は、
 *             主人公の横（奥・手前の真ん中へは動かさない）へよけて、よけた先も絵が交わらず話す近さ（`TALK_REACH`）の内。描き手は
 *             話し始め（`talk`）・立ち止まり・行き先選び・歩いている途中の4か所でこれを使う（`phone-story-c1-folk`）
 *  2. road    住人は大通りの車道（歩道の帯を除いたアスファルト）を家にも行き先にも選ばない。歩道の帯の割合は地面の
 *             描き手（`ground.ts` の `p.w * 0.16`）と同じ
 *  3. gather  採集の置き物と、遊ぶ人が立って採る所が、手前の家・施設の絵に隠れない（足元の線が手前の絵の矩形が、置き物の
 *             矩形にも、立つ所の主人公の矩形にも掛からない）。手前の屋根のすぐ上にも置かない（前に地面を `ROOF_CLEAR` 見せる）。
 *             手前の物は一般住宅・施設・街の入口の家と、名所の区画（建った日に描く）。名所の後ろの既知の残り
 *             （`PLOT_HIDDEN_KNOWN`）は無し。立つ所は車道の上でない（`phone-story-c3-cook-band`・`-near`）
 *  4. xray    手前の物に隠れた主人公は、物の濃さを変えずに、主人公の写しを重ねて見せる（前は手前の家・屋根・木が何枚も
 *             半透明で重なって崩れた。`phone-existing-cross`）
 *  5. wrap    会話の板は、語の中で折らない（「見るとい／いよ」）。言葉を塊に分け、塊は中で折らず、塊のあいだだけで折る
 *  6. greet   住人は時刻のあいさつを言わない（案内鳥の「おはよう」の直後に住人が「こんばんはー」と言った）
 *  7. stand   撮影の道具は、住人の絵を配信者の絵ではなく、見分けのつく代わりの絵（無地の人形）で写し、一覧にそう書く
 *  9. arrow   画面の外の行き先を指す矢印（`scene.ts` の `routeArrow`）は、縦持ち 390×844 で HUD（帯・メニュー・島をながめる・
 *             スタミナ・見わたす・ジョイスティック・右下の操作のボタン）の裏に入らない。描き手は CSS の長さ `--route-safe-*`
 *             （`v4/isle4.css`）を読み、その枠のふちに置く（前は 34 に置いて、左上で帯と丸の裏に隠れた。`phone-story-c1-folk-stand`）
 * 10. memtall 思い出の場面で、縦の配信（YouTube の 4:3 の画の左右が黒い帯）は縦の枠（9:16）で、画をまん中で切って敷き、
 *             帯を見せない（`story/MemoryCard.tsx`・`memory4.css`・`memoryArt.ts` の `pillarboxed`。`phone-story-c1-memory`）
 * 11. skip    会話の板の「スキップ」は板の中の右上に置き、板の上のふちから島の上へはみ出さない（はみ出すと、板のすぐ上に立つ
 *             案内鳥を隠した。`phone-existing-field`）。本文はスキップの段の下から始める（`story/story4.css`）
 * 12. talkview 会話の板のあいだ、話す相手（案内鳥・シェフおじ・ネクストレベルニキ）の頭から足までが、縦持ち 390×664（撮影の
 *             phone）の会話の板（板・顔・名札）にかからない。第1話の最初の会話（降り立つ点のまわり）・第3話のシェフおじ・第5話の
 *             ネクストレベルニキ（話せる近さ `ARRIVE` の楕円のどこから話しても）。
 *             物語の層が会話の相手を島の画面へ渡し（`Layer4.tsx` の `facePartner`）、島の画面が描き手の会話のカメラ（主人公と
 *             相手のまん中・足元 `FOOT_TALK`）に渡す。島の画面は相手を覚え、描き手が近景に切り替わった時にもう一度渡す
 *             （降りた直後の最初の会話は、近景への切り替えより先に渡る。撮影 2026-12-16 の `phone-new-field`）。渡さなければ、カメラは主人公を足元 `FOOT` に置いたままとみて測る
 *             （前は案内鳥の下半分が最初の会話の板に隠れた。受入の審査 2026-12-16）。
 *             立ち位置の画面（話す前。HUD が出ている）でも、NPC の横（`KEEPER_SIDE`）に立つと、見える NPC は HUD の裏に入らず主人公と
 *             重ならない（宿の中庭でシェフおじとニキが南北に並び、片方の横で片方が HUD の裏に入った。`phone-new-npc-chef`・`-nextlevel`）
 * 13. scale   人と物の縮尺（決定の記録 0095・`docs/island-design.md` 2章 表2-1）。物差しは主人公の背（`AVATAR_H`）。施設の主は
 *             0.65〜0.8 倍・案内鳥は 0.55〜0.65 倍。市場の屋台は、幕の下の縁（絵の背に対する割合 `EAVE`。絵の上に 5% 刻みの線を
 *             引いて読んだ）が 1.1 倍以上で、背は 1.8〜2.0 倍。いまの島の屋台の鍵は前の縮尺のまま（Ver.4 は `-v4` の鍵）。
 *             屋台はレシピ屋の戸口（x の左右 `DOOR_HALF`）と市場の札にかからず、隣どうしの重なりは幕の端（`STALL_OVERLAP`）まで。
 *             市場の立つ所は屋台の前
 * 14. bazaar  焼き場の店構え（スコピエの2軒）は、軒の下の縁（`READ4` の `eave`）が 1.1P 以上・背 1.8〜2.0P の屋台。店の戸口
 *             （x の左右 `DOOR_HALF`）と、戸口に立つ主人公（`EAT_FRONTS` の左右 `FIGURE_W` の半分）と、市場の橋のたもと・市場の札・
 *             屋台にかからない（前は軒 0.94P で、2軒とも戸口に半分かかっていた）
 * 15. front   大通りの店先（環状の大通り・大通りのカフェ）は、戸口の無い絵（看板とテラス席。背 0.6〜0.9P）。後ろの建物の1階の
 *             戸口と窓（`OPENINGS`）の下の縁より上に出ず、飲食店の立つ所に立つ主人公にかからない（前は戸口のある店構えが
 *             後ろの建物の1階を隠した）
 * 16. terminal 乗り場の建物の絵（縮めた写しも）に、バスが描かれていない（前は建物の絵の中の小型バスが 1.1P）
 * 17. coach   乗り場の前に停めるバスが描かれ（絵の表 `ART` に鍵がある）、背 2.0〜2.5P で、そばに立つ主人公の頭が窓の段の
 *             下の縁に届く（0.2P の内）。車体の上の端は乗り場の足元より下（1階を隠さない）。車体に当たりがあり、当たりは車道の
 *             内（歩道は空ける）で、前の端の横に主人公が立てる。手前の並木が車体の幅の内に立たない（前は鍵が無く、描かれていなかった）
 *  8. npc     場所に立つ NPC（乗り場のたかし・案内鳥ほか、`PLACES4` の `npc`）は、大通りの車道（`onCarriage`）の上に立たず、
 *             手前の家・施設の絵に隠れない（足元の線が手前の絵の矩形が、NPC の体の矩形に掛からない）（`phone-story-npc-bird`）
 *
 * TS は本体をそのまま Node の型の取り除きで読む（`gamev4_signs_selftest.mjs` と同じ手）。対照の写しは、読み込みの口が URL の印
 * （`?ctl=名前`）の付いた組だけ字を置き換えて読む。描き手・画面の部品・CSS・撮影の道具は字がそのまま在るかを見る。
 * 絵から読んだ値（軒・戸口・窓の段）は、読んだ絵の印（sha256 の頭 12 字）と組で持ち、絵が変わったら読み直すまで落とす（`READ4`）。
 * どの足にも、守りを1本外すと狙った足だけが落ちる対照（`BREAK=`）がある（`docs/island-standards.md` §15）。
 * 住人の言葉は、落ちたときも中身を出さない（数と番号だけ）。
 */

import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { register } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

process.removeAllListeners("warning");
const HERE = dirname(fileURLToPath(import.meta.url));
const SITE = join(HERE, "..");
const GAME = join(SITE, "components", "game");
const TOOLS = join(SITE, "..", "tools", "sprites");

/** 字だけを見るもの */
const TEXT = {
  scene: join(GAME, "scene.ts"),
  ground: join(GAME, "ground.ts"),
  talkUi: join(GAME, "Talk.tsx"),
  css: join(GAME, "game.css"),
  tour: join(TOOLS, "game_tour.mjs"),
  route: join(TOOLS, "route.mjs"),
  isle4css: join(GAME, "v4", "isle4.css"),
  memCard: join(GAME, "v4", "story", "MemoryCard.tsx"),
  memCss: join(GAME, "v4", "story", "memory4.css"),
  storyCss: join(GAME, "v4", "story", "story4.css"),
  talkV4: join(GAME, "v4", "story", "Talk.tsx"),
  layer4: join(GAME, "v4", "story", "Layer4.tsx"),
  isle4: join(GAME, "v4", "Isle4.tsx"),
  script4: join(GAME, "v4", "story", "script.ts"),
  artJson: join(SITE, "public", "game", "art.json"),
};
/** 対照が字を置き換えて組み立てる TS（`components/game/` からの道） */
const TS = { "art.ts": join(GAME, "art.ts"), "layout.ts": join(GAME, "layout.ts"), "talk.ts": join(GAME, "talk.ts"), "v4/island4.ts": join(GAME, "v4", "island4.ts"), "v4/district.ts": join(GAME, "v4", "district.ts"), "v4/story/memoryArt.ts": join(GAME, "v4", "story", "memoryArt.ts") };
for (const [k, p] of Object.entries({ ...TEXT, ...TS })) {
  if (!existsSync(p)) {
    console.log(`見張れません: ${k}（${p}）が無い`);
    process.exit(2);
  }
}
const SRC = Object.fromEntries(Object.entries(TEXT).map(([k, p]) => [k, readFileSync(p, "utf8")]));
const TS_SRC = Object.fromEntries(Object.entries(TS).map(([k, p]) => [k, readFileSync(p, "utf8")]));

/** 対照: [名前, 落ちるはずの足, ファイル（TEXT の鍵か TS の鍵）, 外す字, 入れる字] */
const BREAKS = [
  /* よける点を返さない（体1つ分の内でも、そのまま重なって立つ） */
  ["touch", "body", "layout.ts", "  if (!onMe(fx, fy, mx, my, w, h)) return null;", "  return null;"],
  /* 話し始めに、よけない */
  ["talkstay", "body", "scene", "const aside = f.keeper ? null : asideOf(f.x, f.y, me.x, me.y, (x, y) => clearOf(x, y, 8) && !onCarriage(def, x, y), f.fw, f.fh * f.foot[1], true);", "const aside = null;"],
  /* 話し始めによける先に、車道を選ぶ */
  ["asideroad", "body", "scene", "const aside = f.keeper ? null : asideOf(f.x, f.y, me.x, me.y, (x, y) => clearOf(x, y, 8) && !onCarriage(def, x, y), f.fw, f.fh * f.foot[1], true);", "const aside = f.keeper ? null : asideOf(f.x, f.y, me.x, me.y, (x, y) => clearOf(x, y, 8), f.fw, f.fh * f.foot[1], true);"],
  /* 歩いている途中で、主人公の体1つ分の内へ入っていく */
  ["walkon", "body", "scene", "if (free && !f.keeper && !me.walking && onMe(f.tx, f.ty, me.x, me.y, f.fw, f.fh * f.foot[1])) {", "if (false) {"],
  /* 重なりを足元の楕円だけで見る（主人公の真うしろ 31〜40 に立つ相手を動かさず、頭に乗って見える。受入の審査 2026-12-16 `phone-new-npc-folk`） */
  ["bodyrect", "body", "layout.ts", "  return Math.abs(fx - mx) < (FIGURE_W + w) / 2 && fy - h < my && my - AVATAR_H < fy;", "  return false;"],
  /* 両横がふさがっているとき、話し始めに下がる奥を、前の北 34（頭に重なる）に戻す */
  ["asidenorth", "body", "layout.ts", "  return (fy <= my ? [back, front] : [front, back]).find((p) => ok(p.x, p.y) && !onMe(p.x, p.y, mx, my, w, h)) ?? null;", "  return ok(mx, my - d / 1.4) ? { x: mx, y: my - d / 1.4 } : null;"],
  /* 家を車道に取る */
  ["roadhome", "road", "scene", "if (!clearOf(x, y, 10) || onCarriage(def, x, y)) continue;", "if (!clearOf(x, y, 10)) continue;"],
  /* 行き先に車道を選ぶ */
  ["roadwalk", "road", "scene", "const room = !onMe(nx, ny, me.x, me.y, f.fw, f.fh * f.foot[1]) && !onCarriage(def, nx, ny);", "const room = !onMe(nx, ny, me.x, me.y, f.fw, f.fh * f.foot[1]);"],
  /* 歩道の帯の割合が、地面の描き手と食い違う */
  ["curb", "road", "layout.ts", "export const SIDEWALK_K = 0.16;", "export const SIDEWALK_K = 0.3;"],
  /* 広場の南西の角の菜園を、乗り場の屋根の後ろ（前の位置）に戻す */
  ["p17", "gather", "v4/island4.ts", 'g("pick", 17, "garden", "tomato", [3200, 1990]),', 'g("pick", 17, "garden", "tomato", [3200, 2075]),'],
  /* 路地の菜園を、街の入口の家（住んでる人の家）の後ろ（前の位置）に戻す */
  ["p2", "gather", "v4/island4.ts", 'g("pick", 2, "garden", "tomato", [2730, 1491]),', 'g("pick", 2, "garden", "tomato", onLane(LANE1, 2900, 30)),'],
  /* 畑を、名所の区画（像の橋）の後ろ（前の位置）に戻す（建った日に隠れる。既知の残りを増やす） */
  ["s5", "gather", "v4/island4.ts", 'g("shake", 5, "field", "carrot", [1160, 2340]),', 'g("shake", 5, "field", "carrot", [1222, 2499]),'],
  /* 同じ菜園を、乗り場の屋根のすぐ上（隠れはしないが、屋根に乗って見える。1回目の直しの位置）に戻す */
  ["p17roof", "gather", "v4/island4.ts", 'g("pick", 17, "garden", "tomato", [3200, 1990]),', 'g("pick", 17, "garden", "tomato", [3200, 2030]),'],
  /* 広場の粉ひき小屋を、旧市街の路地の上（前の干し棚の位置。南の家並みの屋根と名所の区画に隠れる）に戻す */
  ["p6", "gather", "v4/island4.ts", 'g("pick", 6, "mill", "flour", [3570, 1930]),', 'g("pick", 6, "mill", "flour", onLane(LANE2, 3450)),'],
  /* 広場の巣箱を、名所の区画（旧市街のテラス）の後ろ（前の干し棚の位置）に戻す（建った日に隠れる。既知の残りを増やす） */
  ["p7plot", "gather", "v4/island4.ts", 'g("pick", 7, "hive", "honey", [3120, 1905]),', 'g("pick", 7, "hive", "honey", [3420, 1031]),'],
  /* 写しを重ねない（隠れた主人公が見えない） */
  ["noxray", "xray", "scene", "      stepXray(dt);\n", "\n"],
  /* 手前の物を半透明にする前のやり方に戻す */
  ["fade", "xray", "scene", "  const XRAY_A = 0.55;\n", "  const XRAY_A = 0.55;\n  const SEE_A = 0.45;\n"],
  /* 塊の中でも折る */
  ["nowrap", "wrap", "css", ".gt-ph { white-space: nowrap; }", ".gt-ph { }"],
  /* ひらがなの語（助詞・送りがな・語尾）を前の塊に付けない */
  ["kana", "wrap", "talk.ts", "        (KANA_ONLY.test(w) && !LEAD.test(w) && !STOP_END.test(last)) ||\n", ""],
  /* 住人の言葉の頭のあいさつを外さない */
  ["hello", "greet", "talk.ts", ".map(timeless).filter(sayable);", ".filter(sayable);"],
  /* 夜の「おやすみなさい」を残す */
  ["night", "greet", "talk.ts", 'return t.replace(HELLO_AT, "").replace(NIGHT_END, "").trim();', 'return t.replace(HELLO_AT, "").trim();'],
  /* 撮影の道具が、住人を配信者の絵で写す */
  ["ayato", "stand", "tour", "await offline(ctx, { stand: true });", "await offline(ctx);"],
  /* たかしを、大通りの車道の上（東の歩道の帯の内がわ）に立てる。前の位置（中心線から 7）は案内鳥の横に立つ主人公とも重なり、talkview も落ちるので、車道の上だけを外す点にする */
  ["npcroad", "npc", "v4/district.ts", "const TAKASHI_AT: XY = [TERMINAL_AT[0] + 117, TERMINAL_AT[1] + 63];", "const TAKASHI_AT: XY = [TERMINAL_AT[0] + 90, TERMINAL_AT[1] + 40];"],
  /* 案内鳥を、大通りの車道の上（前の位置。中心線から 33）に戻す */
  ["npcbird", "npc", "v4/district.ts", "const GUIDE_AT: XY = [TERMINAL_AT[0] + 1, TERMINAL_AT[1] + 81];", "const GUIDE_AT: XY = [TERMINAL_AT[0] + 22, TERMINAL_AT[1] + 82];"],
  /* 案内鳥を、乗り場の建物の背の後ろ（西。車道ではないが、乗り場の絵に隠れる）に立てる */
  ["npchide", "npc", "v4/district.ts", "const GUIDE_AT: XY = [TERMINAL_AT[0] + 1, TERMINAL_AT[1] + 81];", "const GUIDE_AT: XY = [TERMINAL_AT[0] - 60, TERMINAL_AT[1] + 81];"],
  /* 矢印の枠の上を、前の 34 に戻す（左上の矢印が帯と「島をながめる」の裏に入る） */
  ["arrowcss", "arrow", "isle4css", "--route-safe-top: calc(var(--h4-st-top) + var(--h4-st-h) + 28px + env(safe-area-inset-top, 0px));", "--route-safe-top: 34px;"],
  /* 描き手が枠の余白を使わない（どのふちからも 34） */
  ["arrowscene", "arrow", "scene", "const fits = v.w * lastS - ins[1] - ins[3] > 80 && v.h * lastS - ins[0] - ins[2] > 80;", "const fits = false;"],
  /* 縦の配信の枠を横（16:9）に戻す（左右の黒い帯が見える） */
  ["memwide", "memtall", "memCss", ".st4-mem-frame[data-tall] {\n  justify-self: center;\n  width: auto;\n  height: min(46svh, 380px);\n  max-width: 100%;\n  aspect-ratio: 9 / 16;", ".st4-mem-frame[data-tall] {\n  justify-self: center;\n  width: auto;\n  height: min(46svh, 380px);\n  max-width: 100%;\n  aspect-ratio: 16 / 9;"],
  /* 縦の配信かを見ない（いつも横の枠） */
  ["memprobe", "memtall", "memCard", "if (pillarboxed(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height)) setTall(true);", ""],
  /* 真っ黒な画も縦と見なす（まん中の明るさを見ない） */
  ["memdark", "memtall", "v4/story/memoryArt.ts", "dark / side >= 0.98 && peak < 48 && lit / mid >= 0.1;", "dark / side >= 0.98 && peak < 48;"],
  /* 物語の層が、会話の相手を島の画面へ渡さない（カメラは主人公を足元 0.62 に置いたまま。案内鳥の下半分が板に隠れる） */
  ["talkface", "talkview", "layer4", "    hostRef.current.face?.(partner);\n", "\n"],
  /* 近景に切り替わった時に、会話の相手を渡し直さない（降りた直後の最初の会話で、描き手がまだ遠景にいて受け取らない） */
  ["talklate", "talkview", "isle4", '          if (m === "near" && talkTo.current) scene.current?.talk(talkTo.current);\n', ""],
  /* 会話の足元を、歩くときと同じ 0.62 にする（まん中へ寄せても、相手の足が板にかかる） */
  ["talkfoot", "talkview", "layout.ts", "export const FOOT_TALK = 0.5;", "export const FOOT_TALK = 0.62;"],
  /* シェフおじを中庭のまん中（前の位置。ニキと南北に 87 で並ぶ）に戻す（ニキの横でシェフおじの頭がスタミナの裏、シェフおじの横でニキが「自動で歩く」の裏） */
  ["chefmid", "talkview", "v4/district.ts", "const CHEF_AT: XY = [COURTYARD.x + 180, COURTYARD.y + 35];", "const CHEF_AT: XY = [COURTYARD.x, COURTYARD.y - 20];"],
  /* 屋台を 1.75 倍に止める（黄色の幕の下の縁が主人公の頭の高さ） */
  ["stallk", "scale", "art.ts", "export const K_STALL4 = 0.2;", "export const K_STALL4 = 0.175;"],
  /* Ver.4 の島の屋台1台を、いまの島の鍵（小物の縮尺）で置く */
  ["stallkey", "scale", "v4/island4.ts", 'prop("market", "market-stall-dairy-honey-v4", MARKET_X - 63,', 'prop("market", "market-stall-dairy-honey", MARKET_X - 63,'],
  /* パンの屋台を東へずらし、レシピ屋の戸口にかける */
  ["stalldoor", "scale", "v4/island4.ts", 'prop("market", "market-stall-bakery-v4", MARKET_X + 70,', 'prop("market", "market-stall-bakery-v4", MARKET_X + 150,'],
  /* 焼き場の西の店構えを、前の置き場（西の店の戸口の左 40。戸口にかかる）に戻す */
  ["bazaardoor", "bazaar", "v4/island4.ts", "SKOPJE_SHOPS[0][0] - 50, BAZAAR_DOOR + 20)", "SKOPJE_SHOPS[0][0] - 40, BAZAAR_DOOR + 20)"],
  /* 焼き場の西の店構えを、市場の橋のたもとに置く */
  ["bazaarbridge", "bazaar", "v4/island4.ts", "SKOPJE_SHOPS[0][0] - 50, BAZAAR_DOOR + 20)", "MARKET_BRIDGE_E, BAZAAR_DOOR + 20)"],
  /* 焼き場の店構えを低くする（軒が主人公の頭の高さ） */
  ["bazaarlow", "bazaar", "art.ts", '"eatery-bazaar": 118,', '"eatery-bazaar": 100,'],
  /* 焼き場の東の店構えを東へずらし、市場の札と野菜の屋台にかける */
  ["bazaarsign", "bazaar", "v4/island4.ts", "SKOPJE_SHOPS[1][0] + 50, BAZAAR_DOOR + 20, true", "SKOPJE_SHOPS[1][0] + 75, BAZAAR_DOOR + 20, true"],
  /* カフェのテラス席を、カフェの戸口の前に置く */
  ["frontdoor", "front", "v4/island4.ts", 'prop("eats-newtown", "eatery-oldtown", CAFE_X + 127, S_DOOR + 34),', 'prop("eats-newtown", "eatery-oldtown", CAFE_X, S_DOOR + 34),'],
  /* カフェのテラス席を建物に寄せる（東の窓の下の縁より上に出る） */
  ["frontnear", "front", "v4/island4.ts", 'prop("eats-newtown", "eatery-oldtown", CAFE_X + 127, S_DOOR + 34),', 'prop("eats-newtown", "eatery-oldtown", CAFE_X + 127, S_DOOR + 20),'],
  /* ティラナのテラス席を西へずらし、飲食店の立つ所に立つ主人公にかける */
  ["frontstand", "front", "v4/island4.ts", "TIRANA_X + 128, N_DOOR + 36", "TIRANA_X + 100, N_DOOR + 36"],
  /* ティラナのテラス席の絵を、読んでいない絵に差し替える */
  ["frontpic", "front", "artJson", '"src": "/game/prop/eatery-newtown.webp"', '"src": "/game/prop/eatery-oldtown.webp"'],
  /* 乗り場の建物の絵を、読んでいない絵に差し替える */
  ["termpic", "terminal", "artJson", '"src": "/game/facility/bus-terminal.webp"', '"src": "/game/md/facility/bus-terminal.webp"'],
  /* 遠景の写しを、バスの入った前の絵から焼いたものに戻す */
  ["termlo", "terminal", "artJson", '"of": "781f07b40891"\n  },\n  "md"', '"of": "5170bbe8e863"\n  },\n  "md"'],
  /* 乗り場の前のバスを、前の鍵（絵の表に無く、描かれない）に戻す */
  ["coachkey", "coach", "v4/island4.ts", 'prop("terminal", "errand-coach-v4", COACH[0], COACH[1])', 'prop("terminal", "errand-coach", COACH[0], COACH[1])'],
  /* バスを小さくする（主人公の頭が窓の段の上に出る） */
  ["coachsmall", "coach", "art.ts", '"errand-coach-v4": 130,', '"errand-coach-v4": 100,'],
  /* バスを大きくする（帯の内でも、主人公の頭が窓の段の下の縁に届かない） */
  ["coachwin", "coach", "art.ts", '"errand-coach-v4": 130,', '"errand-coach-v4": 145,'],
  /* バスの当たりを外す（主人公が車体を通り抜ける） */
  ["coachblock", "coach", "v4/island4.ts", "blocks: COACH_BLOCKS,", "blocks: [],"],
  /* バスの前の並木を空けない（並木が車体と窓の段を隠す） */
  ["coachtree", "coach", "v4/island4.ts", "&& clearOf(x, y0, 14) && !busFront(x, y0)) placed.push", "&& clearOf(x, y0, 14)) placed.push"],
  /* バスの当たりを太くする（北の歩道までふさぐ） */
  ["coachwalk", "coach", "v4/island4.ts", "y: COACH[1] - 22, r: 46 }", "y: COACH[1] - 22, r: 110 }"],
  /* スキップを、板の上のふちから上へはみ出す前の置き場に戻す */
  ["skipup", "skip", "storyCss", "  margin: 0 0 -16px auto;\n  min-width: 88px;\n  min-height: 40px;", "  margin: 0 0 22px auto;\n  min-width: 88px;\n  min-height: 48px;"],
  /* 本文をスキップの段の下から始めない（本文の1行目がスキップに重なる） */
  ["skiptext", "skip", "storyCss", ".st4-talk {\n  position: relative;\n  padding: 50px 18px 14px;\n}", ".st4-talk {\n  position: relative;\n  padding: 30px 18px 14px;\n}"],
];
const LEGS = ["body", "road", "gather", "xray", "wrap", "greet", "stand", "npc", "arrow", "memtall", "skip", "talkview", "scale", "bazaar", "front", "terminal", "coach"];

/* 読み込みの口: `@/…` と拡張子の無い import を site/ の .ts に向け、`?ctl=名前` の付いた組は、その対照が狙う TS の字を置き換えて読む */
register(
  "data:text/javascript," +
    encodeURIComponent(`
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
const SITE = ${JSON.stringify(pathToFileURL(SITE + "/").href)};
let PATCH = {};
export function initialize(d) { PATCH = d.patch; }
const json = (r, ctx) => (r.url.split("?")[0].endsWith(".json") ? { ...r, importAttributes: { ...(ctx.importAttributes || {}), type: "json" } } : r);
export async function resolve(spec, ctx, next) {
  const p = ctx.parentURL ?? "";
  const tag = p.includes("?ctl=") ? p.slice(p.indexOf("?ctl=")) : "";
  if (spec.startsWith("@/")) spec = SITE + spec.slice(2);
  let r;
  try { r = await next(spec, ctx); } catch (e) {
    for (const ext of [".ts", ".tsx", "/index.ts"]) { try { r = await next(spec + ext, ctx); break; } catch {} }
    if (!r) throw e;
  }
  if (tag && r.url.startsWith(SITE) && !r.url.includes("?")) r = { ...r, url: r.url + tag };
  return json(r, ctx);
}
export async function load(url, ctx, next) {
  const i = url.indexOf("?ctl=");
  if (i < 0 || !url.endsWith(".ts", i)) return next(url, ctx);
  const file = fileURLToPath(url.slice(0, i));
  let src = readFileSync(file, "utf8");
  for (const [f, a, b] of PATCH[url.slice(i + 5)] ?? []) if (file.endsWith(f)) src = src.replace(a, b);
  return { format: "module-typescript", source: src, shortCircuit: true };
}`),
  { data: { patch: Object.fromEntries(BREAKS.filter((c) => c[2] in TS).map((c) => [c[0], [["/components/game/" + c[2], c[3], c[4]]]])) } },
);

/** 注記を外した字（`/* *\/` と行の `//`。字の中の `https://` は残す） */
const bare = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");
/** 関数の頭から次の同じ深さの関数の頭までを切り出す（TS を正規表現で読まない） */
function body(src, head, next = "\n  function ") {
  const at = src.indexOf(head);
  if (at < 0) return "";
  const to = src.indexOf(next, at + head.length);
  return to < 0 ? src.slice(at) : src.slice(at, to);
}

/** 写しの字（`ctl` が狙うファイルだけ置き換える。1か所だけのはず） */
function variant(src, ctl, f) {
  if (!ctl || ctl[2] !== f) return src;
  const n = src.split(ctl[3]).length - 1;
  if (n !== 1) throw new Error(`対照 ${ctl[0]}: 書き換える字が ${f} に ${n} か所（1か所のはず）`);
  return src.replace(ctl[3], ctl[4]);
}

/** TS の組を読む（`ctl` が TS を狙うときだけ、その写し） */
async function build(ctl) {
  const tsCtl = ctl && ctl[2] in TS ? ctl : null;
  if (tsCtl) variant(TS_SRC[tsCtl[2]], tsCtl, tsCtl[2]);
  const tag = tsCtl ? `?ctl=${tsCtl[0]}` : "";
  const js = (f) => import(pathToFileURL(join(GAME, f)).href + tag);
  const [L, T, D, I4, A, T4, H4, MA, K, S4] = await Promise.all([js("layout.ts"), js("talk.ts"), js("v4/district.ts"), js("v4/island4.ts"), js("art.ts"), js("v4/town4.ts"), js("v4/hud4.ts"), js("v4/story/memoryArt.ts"), js("keepers.ts"), js("v4/story/script.ts")]);
  return { L, T, D, I4, A, T4, H4, MA, K, S4 };
}

/** 点から折れ線までの近さ（確かめる側の物差し。本体の関数は使わない） */
function lineDist(x, y, pts) {
  let best = Infinity;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const dx = pts[i][0] - ax;
    const dy = pts[i][1] - ay;
    const L = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / L));
    best = Math.min(best, Math.hypot(x - ax - t * dx, y - ay - t * dy));
  }
  return best;
}

/** 採集の置き物と立つ足元の前に見せる地面（単位。手前の家の絵の上の端まで）。これより近いと屋根の上に乗って見える */
const ROOF_CLEAR = 40;
/**
 * 名所の区画が建つと隠れる採集の場所のうち、残しているもの。**無し**（2026-12-16 に拾う 5〜7 を宿の前の広場へ移した。
 * 導入クエストの「料理を40回」の直しで、小麦粉とはちみつの場所を台所のそばに置いたとき）。増やさない
 */
const PLOT_HIDDEN_KNOWN = [];
/** 幕・軒の下の縁の、絵の背（足元まで）に対する割合。絵の上に背の 5% 刻みの線を引いて読んだ（決定の記録 0095） */
const EAVE = { "market-stall-veg": 0.62, "market-stall-dairy-honey": 0.58, "market-stall-bakery": 0.64 };
/** 戸口の半分の幅（単位。店とレシピ屋の戸口は家の x のまん中） */
const DOOR_HALF = 16;
/** 隣の屋台と重ねてよい幅（単位。幕の端の雪の飾りの分） */
const STALL_OVERLAP = 14;
/**
 * Ver.4 の島だけが置く絵と、その後ろの建物の絵から読んだもの（決定の記録 0095）。絵の上に背の 5% 刻みの線（戸口と窓は幅の 5% 刻みの
 * 線も）を引いて読み、読んだ絵を印（ファイルの sha256 の頭 12 字）で控える。絵を描き直したら、読み直してここを直す
 * - `eave`: 軒の下の縁（足元までの背に対する割合） / `door`: 戸口が描かれているか / `bus`: 建物の絵の中にバスが描かれているか
 * - `window`: 窓の段（ガラス）の下の縁と上の縁（背に対する割合）
 */
const READ4 = {
  "eatery-bazaar": { sha: "0b8d62636c0b", eave: 0.6 },
  "eatery-newtown": { sha: "aee1a7d7cb40", door: false },
  "eatery-oldtown": { sha: "3c6bfb4f5dd9", door: false },
  "bus-terminal": { sha: "9474c81df0e7", bus: false },
  "errand-coach-v4": { sha: "082276cb577f", window: [0.43, 0.72] },
  "tirana-block": { sha: "71d13f237565" },
  "cafe-block": { sha: "312f0f3e6a16" },
};
/** 大通りの店先の後ろに建つ建物の1階の戸口と窓: [名, 左の端, 右の端（絵の幅に対する割合）, 下の縁（足元までの背に対する割合）]。`READ4` の印の絵で読んだ */
const OPENINGS = {
  "tirana-block": [["戸口", 0.14, 0.31, 0.015], ["窓", 0.37, 0.79, 0.039]],
  "cafe-block": [["窓", 0.09, 0.31, 0.06], ["戸口", 0.39, 0.575, 0.02], ["窓", 0.625, 0.865, 0.06]],
};
/** 会話の板の、受入の審査で語の中で折れていた言葉（「見るとい／いよ」）と、その塊 */
const REVIEWED = "こんばんはー。初めてなら、「あやとのこと」から見るといいよ。";
const REVIEWED_PHRASES = ["初めてなら、", "「あやとのこと」から", "見るといいよ。"];
/** 塊の頭に来てはいけない字（閉じのかっこ・句読点・のばし） */
const TAIL_HEAD = /^[、。，．！？!?」』）)\]】ー〜～…・]/u;
const KANA_WORD = /^[\p{Script=Hiragana}ー]+$/u;
const LEAD_WORD = /^(?:お|ご|この|その|あの|どの|こんな|そんな|あんな)$/u;
const STOP_TAIL = /[、。，．！？!?]$/u;
const HELLO_HEAD = /^(?:おはよう|こんにちは|こんばんは)/u;
const NIGHT_TAIL = /(?:^|[。、！!？?\s　])おやすみ(?:なさい)?[ーぁ〜～]*[。！!]*$/u;

function check(src, M) {
  const out = {};
  const scene = bare(src.scene);
  const { L, T, D, I4, A, T4, H4, MA, K, S4 } = M;
  const def = D.ISLAND4;

  out.body = (() => {
    if (L.BODY_GAP !== 44 || !scene.includes("export const KEEPER_SIDE = 44;")) return `体1つ分 ${L.BODY_GAP} が NPC の横の幅（KEEPER_SIDE 44）と違う`;
    if (!(L.BODY_GAP < L.TALK_REACH)) return "体1つ分が話す近さより広い（よけると「話す」が消える）";
    const me = [3000, 2000];
    const yes = () => true;
    /* 主人公の上・すぐ右・すぐ下に居る相手は、よける。よけた先は体1つ分の外・話す近さの内 */
    for (const [fx, fy] of [me, [me[0] + 6, me[1]], [me[0] - 10, me[1] + 8], [me[0] + 2, me[1] - 20]]) {
      const a = L.asideOf(fx, fy, me[0], me[1], yes);
      if (!a) return `主人公の体1つ分の内（${fx - me[0]},${fy - me[1]}）に居る相手が、よけない`;
      const d = L.footDist(a.x, a.y, me[0], me[1]);
      if (d < L.BODY_GAP || d >= L.TALK_REACH) return `よけた先の近さ ${d.toFixed(1)}（${L.BODY_GAP} 以上 ${L.TALK_REACH} 未満のはず）`;
    }
    if (L.asideOf(me[0] + 60, me[1], me[0], me[1], yes) !== null) return "体1つ分の外に居る相手まで動かす";
    /* 居た側を先に。ふさがっていれば反対の横 */
    const r = L.asideOf(me[0] + 5, me[1], me[0], me[1], yes);
    if (!(r.x > me[0])) return "右に居た相手が左へよける（居た側を先に選ばない）";
    const l = L.asideOf(me[0] + 5, me[1], me[0], me[1], (x) => x < me[0]);
    if (!(l && l.x < me[0])) return "右がふさがっているのに、左へよけない";
    /* 両横がふさがっていれば動かさない（奥・手前の真ん中は、話す近さの内では主人公の絵に重なる。前は北 34 へ動かして頭に乗った） */
    if (L.asideOf(me[0] + 5, me[1], me[0], me[1], (x, y) => Math.abs(x - me[0]) < 20) !== null) return "両横がふさがっているのに、話し始める前から主人公の絵に重なる奥か手前へ動かす";
    /* 話し始めた後（far）で両横がふさがっていれば（車道と建物にはさまれた歩道。`phone-new-npc-folk` の撮り直し）、絵の交わらない奥へ下がる */
    const boxMe = [me[0] - L.FIGURE_W / 2, me[1] - L.AVATAR_H, me[0] + L.FIGURE_W / 2, me[1]];
    for (const fy of [me[1] - 36, me[1] + 20]) {
      const b = L.asideOf(me[0] + 5, fy, me[0], me[1], (x, y) => Math.abs(x - me[0]) < 20, 30, 45, true);
      if (!b) return `両横がふさがっていると、話し始めても（${fy - me[1]}）主人公に重なったまま`;
      const bb = [b.x - 15, b.y - 45, b.x + 15, b.y];
      if (bb[0] < boxMe[2] && boxMe[0] < bb[2] && bb[1] < boxMe[3] && boxMe[1] < bb[3]) return `両横がふさがっていると、話し始めに主人公の絵に重なる所（${Math.round(b.x - me[0])},${Math.round(b.y - me[1])}）へ下がる`;
    }
    /*
     * 絵の矩形（確かめる側の物差し。主人公は横 FIGURE_W・背 AVATAR_H、相手は住人の大きさ）が交わる相手は、足元が体1つ分の外でも
     * よけ、よけた先は絵が交わらず話す近さの内。前は足元の楕円（縦は 1.4 倍で 31）しか見ず、北 31〜40 に立つ住人が主人公の頭に
     * 乗って見えた（受入の審査 2026-12-16 `phone-new-npc-folk`）。この足は楕円の内しか試していなかった
     */
    const boxAt = (x, y, w, h) => [x - w / 2, y - h, x + w / 2, y];
    const cross = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    for (const [w, h] of [[L.FIGURE_W, L.AVATAR_H], [30, 45], [50, 52]]) {
      for (const [dx, dy] of [[0, -34], [4, -38], [-8, -36], [12, -24], [0, 30], [-20, 26]]) {
        const f = [me[0] + dx, me[1] + dy];
        const was = cross(boxAt(me[0], me[1], L.FIGURE_W, L.AVATAR_H), boxAt(f[0], f[1], w, h));
        if (L.footDist(f[0], f[1], me[0], me[1]) >= L.TALK_REACH) continue;
        const a = L.asideOf(f[0], f[1], me[0], me[1], yes, w, h);
        if (was && !a) return `絵が主人公に重なる相手（${dx},${dy}・横 ${Math.round(w)}）が、よけない`;
        if (!a) continue;
        if (cross(boxAt(me[0], me[1], L.FIGURE_W, L.AVATAR_H), boxAt(a.x, a.y, w, h))) return `よけた先（${Math.round(a.x - me[0])},${Math.round(a.y - me[1])}）でも、絵が主人公に重なる`;
        if (L.footDist(a.x, a.y, me[0], me[1]) >= L.TALK_REACH) return `よけた先が話す近さの外（${L.footDist(a.x, a.y, me[0], me[1]).toFixed(1)}）`;
      }
    }
    if (L.asideOf(me[0] + 5, me[1], me[0], me[1], () => false) !== null) return "どこもふさがっているのに、よける点を返す";
    /* 描き手の4か所 */
    if (!body(scene, "function talk(").includes("const aside = f.keeper ? null : asideOf(f.x, f.y, me.x, me.y, (x, y) => clearOf(x, y, 8) && !onCarriage(def, x, y), f.fw, f.fh * f.foot[1], true);")) return "話し始め（talk）に、絵の大きさで、よけない";
    const step = body(scene, "function stepFolk(");
    if (!step) return "stepFolk が見つからない";
    if (!step.includes("const step = Math.min(sd, FOLK_ASIDE_SPEED * dt);")) return "話している相手が、よける先へ歩かない";
    if (!step.includes("const a = asideOf(f.x, f.y, me.x, me.y, (x, y) => clearOf(x, y, 8) && !onCarriage(def, x, y), f.fw, f.fh * f.foot[1]);")) return "立ち止まっている的の住人が、主人公に重なって見えても、よけない";
    if (!step.includes("const room = !onMe(nx, ny, me.x, me.y, f.fw, f.fh * f.foot[1])")) return "的の住人が、主人公に重なって見える所を行き先に選ぶ";
    if (!step.includes("if (free && !f.keeper && !me.walking && onMe(f.tx, f.ty, me.x, me.y, f.fw, f.fh * f.foot[1])) {")) return "的の住人が、歩いて主人公に重なって見える所へ入る";
    return true;
  })();

  out.road = (() => {
    const g = src.ground.match(/const walkW = \(p: TownLane\) => Math\.round\(p\.w \* ([0-9.]+)\);/);
    if (!g) return "地面の描き手（ground.ts）の歩道の帯の幅が読めない";
    if (Number(g[1]) !== L.SIDEWALK_K) return `歩道の帯の割合 ${L.SIDEWALK_K} が、地面の描き手の ${g[1]} と違う`;
    const roads = def.paths.filter((p) => p.surface === "asphalt");
    if (!roads.length) return "島に大通りが無い（確かめられない）";
    for (const p of roads) {
      const walk = Math.round(p.w * 0.16);
      /* 道のまん中と、両がわの歩道の帯のまん中（ふちから帯の半分）。ほかの大通りから離れた所で測る */
      const others = def.paths.filter((q) => q !== p && q.surface === "asphalt");
      let probe = null;
      for (let i = 1; i < p.pts.length && !probe; i++) {
        const [a, b] = [p.pts[i - 1], p.pts[i]];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const nx = -(b[1] - a[1]) / len;
        const ny = (b[0] - a[0]) / len;
        for (const t of [0.5, 0.3, 0.7]) {
          const c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
          const k = p.w / 2 - walk / 2;
          const pts = [c, [c[0] + nx * k, c[1] + ny * k], [c[0] - nx * k, c[1] - ny * k]];
          if (pts.every(([x, y]) => others.every((q) => lineDist(x, y, q.pts) > q.w / 2 + 20) && Math.abs(lineDist(x, y, p.pts) - Math.hypot(x - c[0], y - c[1])) < 1)) {
            probe = pts;
            break;
          }
        }
      }
      if (!probe) return `大通り ${p.id} に、ほかの大通りから離れた測る所が無い（確かめる側の誤り）`;
      const [c, s1, s2] = probe;
      if (!L.onCarriage(def, ...c)) return `大通り ${p.id} のまん中が車道に数えられない`;
      if (L.onCarriage(def, ...s1) || L.onCarriage(def, ...s2)) return `大通り ${p.id} の歩道の帯が車道に数えられる`;
      if (L.onCarriage(def, c[0], c[1] - p.w * 2) && lineDist(c[0], c[1] - p.w * 2, p.pts) > p.w) return `大通り ${p.id} から離れた所が車道に数えられる`;
    }
    if (!scene.includes("if (!clearOf(x, y, 10) || onCarriage(def, x, y)) continue;")) return "住人の家を車道に取る";
    if (!body(scene, "function stepFolk(").includes("&& !onCarriage(def, nx, ny);")) return "住人が車道を行き先に選ぶ";
    return true;
  })();

  /* 島に立つ背の高い物の絵の矩形（描き手と同じ縮尺）。一般住宅・施設（`town4Art`）、街の入口の家（`townArt`）、名所の区画（`plotArt` の建った姿） */
  const tall = [];
  {
    const rect = (id, kind, x, y, W, H, e, flip) => {
      const ax = flip ? 1 - e.anchor[0] : e.anchor[0];
      tall.push({ id, kind, x0: x - ax * W, x1: x - ax * W + W, y0: y - e.anchor[1] * H, y1: y - e.anchor[1] * H + H, z: y });
    };
    const box = (id, kind, x, y, w, h) => tall.push({ id, kind, x0: x - w / 2, x1: x + w / 2, y0: y - h, y1: y, z: y });
    for (const h of def.homes ?? []) {
      const a = A.town4Art(h.kind, h.h, I4.LOT_W4[h.id]);
      const e = A.gameSize(h.kind);
      if (a && e) rect(h.id, "home", h.x, h.y, e.w * a.k, e.h * a.k, e, h.flip);
      else box(h.id, "home", h.x, h.y, h.footprint.w, h.h);
    }
    const houses = [...Object.entries(def.town), ["recipe", def.recipe], ["wardrobe", def.wardrobe], ["petshop", def.petShop], ["store", def.store], ...L.newFacilities(def)];
    for (const [id, h] of houses) {
      if (!h || typeof h.x !== "number") continue;
      const e = A.gameSize(h.art);
      const fit = def.townRules ? I4.LOT_W4[id] : undefined;
      const k = e ? Math.min(h.h / (e.h * e.anchor[1]), fit ? fit / e.w : Infinity) : 0;
      if (e) rect(`town:${id}`, "house", h.x, h.y, e.w * k, e.h * k, e, h.flip);
      else box(`town:${id}`, "house", h.x, h.y, h.footprint.w, h.h);
    }
    for (const p of def.plotSites ?? []) {
      const e = A.gameSize(p.built ?? `${p.id}:built`);
      const k = e ? p.h / (e.h * e.anchor[1]) : 0;
      if (e) rect(`plot:${p.id}`, "plot", p.x, p.y, e.w * k, e.h * k, e, false);
      else box(`plot:${p.id}`, "plot", p.x, p.y, p.w, p.h);
    }
  }
  const hit = (r, x0, x1, y0, y1) => r.x0 < x1 && r.x1 > x0 && r.y0 < y1 && r.y1 > y0;

  out.gather = (() => {
    if (tall.filter((r) => r.kind === "home").length < 30 || !tall.some((r) => r.kind === "house") || !tall.some((r) => r.kind === "plot")) return "島の家・街の入口の家・名所の区画を読めていない";
    const spots = def.gatherSpots ?? [];
    if (spots.length !== I4.GATHER_ROWS4.length || spots.length < 20) return `採集の場所が ${spots.length} か所（表は ${I4.GATHER_ROWS4.length}）`;
    const bad = [];
    const plotOnly = [];
    for (const g0 of spots) {
      const id = `${g0.kind}${g0.spot}`;
      const [fw, fh] = T4.GATHER_SIZE[T4.gatherShape(g0.ripe).shape] ?? [60, 50];
      const fix = [g0.x - fw / 2, g0.x + fw / 2, g0.y - fh, g0.y];
      const me = [g0.at[0] - 16, g0.at[0] + 16, g0.at[1] - 62, g0.at[1] - 6];
      /* 隠れる（足元の線が手前の絵の矩形に掛かる）か、手前の屋根のすぐ上（前に見える地面が ROOF_CLEAR より狭い） */
      const block = tall.filter(
        (r) =>
          (r.z > g0.y && (hit(r, ...fix) || (r.x0 < fix[1] && r.x1 > fix[0] && r.y0 < g0.y + ROOF_CLEAR))) ||
          (r.z > g0.at[1] + 2 && (hit(r, ...me) || (r.x0 < me[1] && r.x1 > me[0] && r.y0 < g0.at[1] + ROOF_CLEAR))),
      );
      if (block.some((r) => r.kind !== "plot")) bad.push(`${id}（手前の ${block.map((r) => r.id).join("・")}）`);
      else if (block.length) plotOnly.push(id);
      else if (L.onCarriage(def, g0.at[0], g0.at[1])) bad.push(`${id}（立つ所が車道）`);
    }
    if (bad.length) return `手前の建物の絵に隠れるか屋根の上に乗って見える採集の場所 ${bad.length} か所: ${bad.join("、")}`;
    /* 名所の区画（建った日に描く）の後ろにも置かない（既知の残りは無し。増やさない） */
    if (JSON.stringify(plotOnly) !== JSON.stringify(PLOT_HIDDEN_KNOWN)) return `名所が建つと隠れる採集の場所が ${plotOnly.join("・") || "無し"}（既知の残りは ${PLOT_HIDDEN_KNOWN.join("・") || "無し"}）`;
    return true;
  })();

  out.xray = (() => {
    if (/\bSEE_A\b|\bseeThrough\b|\bstepSeeThrough\b/.test(scene)) return "手前の物を半透明にする前のやり方が残っている";
    if (!scene.includes("function hiddenBehind(): boolean {") || !scene.includes("function stepXray(dt: number) {")) return "主人公の写し（stepXray）が無い";
    if (!/\n\s+stepXray\(dt\);/.test(scene)) return "毎こま主人公の写しを動かさない（stepXray を呼ばない）";
    if (!scene.includes("world.addChildAt(xray, world.getChildIndex(over));")) return "主人公の写しが、物より上・印より下に置かれない";
    const x = body(scene, "function stepXray(");
    if (!x.includes("xray.position.copyFrom(avatar.position);") || !x.includes("xbody.rotation = body.rotation;")) return "主人公の写しが本体と重ならない";
    return true;
  })();

  out.wrap = (() => {
    const got = T.talkPhrases(T.timeless(REVIEWED));
    if (JSON.stringify(got) !== JSON.stringify(REVIEWED_PHRASES)) return `審査の言葉の塊が ${got.length} 個で、語の中で切れる（${got.map((p) => p.length).join("・")} 字）`;
    if (!(T.PHRASE_MAX >= 11)) return `1つの塊の上限 ${T.PHRASE_MAX} 字（板の1行 11 字より短い）`;
    const seg = new Intl.Segmenter("ja", { granularity: "word" });
    const all = T.allSayings().map(T.timeless).filter((t) => t);
    let joinNg = 0;
    let headNg = 0;
    let cutNg = 0;
    let kanaCut = 0;
    for (const t of all) {
      const ps = T.talkPhrases(t);
      if (ps.join("") !== t) joinNg++;
      const words = new Map([...seg.segment(t)].map((s) => [s.index, s.segment]));
      const edges = new Set(words.keys());
      let at = 0;
      for (let i = 0; i < ps.length; i++) {
        if (i > 0) {
          if (!edges.has(at)) cutNg++;
          if (TAIL_HEAD.test(ps[i])) headNg++;
          /* ひらがなだけの語（助詞・送りがな・語尾）の前で切るのは、文の切れ目のあとか、前の塊が上限に届くときだけ */
          const w = words.get(at) ?? "";
          if (KANA_WORD.test(w) && !LEAD_WORD.test(w) && !STOP_TAIL.test(ps[i - 1]) && ps[i - 1].length + w.length <= T.PHRASE_MAX) kanaCut++;
        }
        at += ps[i].length;
      }
    }
    if (all.length < 300) return `住人の言葉が ${all.length} 本（読めていない）`;
    if (joinNg) return `塊をつなぐと元の言葉にならないものが ${joinNg} 本`;
    if (cutNg) return `語の切れ目でないところで分けた所が ${cutNg} か所`;
    if (headNg) return `塊の頭が句読点・閉じのかっこになる所が ${headNg} か所`;
    if (kanaCut) return `ひらがなの続きの中で切る所が ${kanaCut} か所（「見るとい／いよ」の形）`;
    const ui = bare(src.talkUi);
    if (!ui.includes('talkPhrases(t.lines[t.i] ?? "").map(') || !ui.includes("{k > 0 && <wbr />}") || !ui.includes('className={p.length <= PHRASE_MAX ? "gt-ph" : undefined}')) return "会話の板が、言葉を塊に分けて描かない";
    if (!bare(src.css).includes(".gt-ph { white-space: nowrap; }")) return "塊の中で折れる（.gt-ph に white-space: nowrap が無い）";
    return true;
  })();

  out.greet = (() => {
    if (T.timeless(REVIEWED) !== REVIEWED.slice("こんばんはー。".length)) return "審査の言葉の頭の「こんばんはー。」が残る";
    if (T.timeless("おはよう、きょうも歩く？") !== "きょうも歩く？") return "頭の「おはよう、」が残る";
    if (T.timeless("ごはんはここで食べられるよ。おやすみなさい") !== "ごはんはここで食べられるよ。") return "終わりの「おやすみなさい」が残る";
    if (T.timeless("毎晩22時からだよ。おやすみの日はほとんどない") !== "毎晩22時からだよ。おやすみの日はほとんどない") return "言葉の中の「おやすみの日」まで外す";
    const all = T.allSayings().map(T.timeless);
    const hello = all.filter((t) => HELLO_HEAD.test(t)).length;
    const night = all.filter((t) => NIGHT_TAIL.test(t)).length;
    if (hello || night) return `時刻のあいさつが残る言葉: 頭 ${hello} 本・終わり ${night} 本`;
    const ts = bare(src.talkTs);
    const base = body(ts, "function baseLines(", "\nexport function ");
    if (!base.includes("const g = timeless(greetOf(icon, kind));")) return "あいさつの言葉から、時刻のあいさつを外さない";
    if (!base.includes(".map(timeless).filter(sayable);")) return "住人の言葉から、時刻のあいさつを外さない";
    return true;
  })();

  out.stand = (() => {
    const tour = bare(src.tour);
    if (!tour.includes("await offline(ctx, { stand: true });")) return "撮影の道具が、住人を代わりの絵で写さない（配信者の絵で写る）";
    if (!src.tour.includes("住人は代わりの絵")) return "撮影の一覧（summary.md）に「住人は代わりの絵」の1行が無い";
    if (!src.route.includes("export function standInOf(")) return "道の差し替え（route.mjs）に代わりの絵の口が無い";
    const m = src.route.match(/export const STAND_INS = (\d+);/);
    const n = m ? Number(m[1]) : 0;
    if (n < 3) return `代わりの絵が ${n} 種（見分けがつかない）`;
    for (let i = 1; i <= n; i++) if (!existsSync(join(TOOLS, "stand-in", `stand-in-${i}.png`))) return `代わりの絵 stand-in-${i}.png が無い`;
    return true;
  })();

  out.npc = (() => {
    const npcs = Object.values(D.PLACES4).flatMap((p) => Object.entries(p.npc ?? {}).map(([who, at]) => [`${p.id}.${who}`, at]));
    if (!npcs.some(([w]) => w === "busstop.takashi") || !npcs.some(([w]) => w === "busstop.guide")) return "乗り場のたかし・案内鳥の立ち位置を読めていない";
    const bad = [];
    for (const [who, [x, y]] of npcs) {
      /* 体の矩形（遊ぶ人と同じ大きさで見る） */
      const me = [x - 16, x + 16, y - 62, y - 6];
      const block = tall.filter((r) => r.z > y + 2 && hit(r, ...me));
      if (L.onCarriage(def, x, y)) bad.push(`${who}（${x}, ${y}）が車道の上`);
      else if (block.length) bad.push(`${who}（${x}, ${y}）が手前の ${block.map((r) => r.id).join("・")} の絵に隠れる`);
    }
    return bad.length ? `NPC ${bad.length} 人: ${bad.join("、")}` : true;
  })();

  out.arrow = (() => {
    /* 描き手: 枠の余白を CSS から読み、その枠のふちに置く（狭すぎる画面だけ 34） */
    if (!scene.includes("const n = parseFloat(cs.getPropertyValue(`--route-safe-${k}`));")) return "描き手が矢印の枠の余白（--route-safe-*）を読まない";
    if (!scene.includes("const fits = v.w * lastS - ins[1] - ins[3] > 80 && v.h * lastS - ins[0] - ins[2] > 80;")) return "描き手が矢印の枠の余白を使わない";
    if (!scene.includes("const k = Math.min(Math.abs(hw / (dx || 1e-6)), Math.abs(hh / (dy || 1e-6)));")) return "描き手が矢印を枠のふちに置かない";
    /* CSS: 4つを長さに登録し、縦持ちの Ver.4 の枠で HUD の置き場から組む。変数を HUD の数で埋め、安全域は 0 で計算する */
    const css = bare(src.isle4css);
    for (const k of ["top", "right", "bottom", "left"]) {
      if (!new RegExp(`@property --route-safe-${k} \\{ syntax: "<length>"; inherits: true; initial-value: 34px; \\}`).test(css)) return `--route-safe-${k} が長さに登録されていない`;
    }
    const block = /@media \(max-width: 639\.98px\) \{\s*\.gi-frame\[data-v4\] \{([^}]*)\}/.exec(css);
    if (!block) return "縦持ちの Ver.4 の枠に矢印の余白が無い";
    const vars = { ...H4.hudVars4(), "--gi-low": "16px" };
    const val = (k) => {
      const m = new RegExp(`--route-safe-${k}: ([^;]+);`).exec(block[1]);
      if (!m) return NaN;
      const expr = m[1].replace(/env\([^)]*\)\)?/g, "0px").replace(/var\((--[a-z0-9-]+)\)/g, (_, v) => vars[v] ?? "NaN").replace(/^calc\(|\)$/g, "");
      if (!/^[\d.px +-]+$/.test(expr)) return NaN;
      return expr.split("+").reduce((a, t) => a + parseFloat(t), 0);
    };
    const [t, r, b, l] = ["top", "right", "bottom", "left"].map(val);
    if (![t, r, b, l].every(Number.isFinite)) return `矢印の余白を読めない（${[t, r, b, l]}）`;
    /* HUD の置き場（縦持ち 390×844。確かめる側の物差し: `hud4.ts` の HUD4 と、枠の CSS の決めた数） */
    const W = 390;
    const H = 844;
    const low = 16;
    const h = H4.HUD4;
    const keep = [
      ["帯", h.band.left, h.band.top, W - h.band.right, h.band.top + h.band.height],
      ["メニュー", W - h.buttons.right - h.buttons.size, h.buttons.top, W - h.buttons.right, h.buttons.top + h.buttons.step],
      ["島をながめる", 0, h.look.top, h.look.width, h.look.top + 92],
      ["スタミナ", H4.staminaLeft4(), H4.staminaTop4(), H4.staminaLeft4() + h.stamina.width, H4.staminaTop4() + h.stamina.height],
      ["見わたす", W - h.zoom.width, h.zoom.top, W, h.zoom.top + 92],
      ["ジョイスティック", 44, H - low - 104, 44 + 104, H - low],
      ["決めるボタン", W - 12 - 150, H - low - 64, W - 12, H - low],
      ["自動で歩く", W - 12 - 150, H - low - 76 - 52, W - 12, H - low - 76],
    ];
    const R = 19;
    const x0 = l;
    const x1 = W - r;
    const y0 = t;
    const y1 = H - b;
    if (x1 - x0 < 80 || y1 - y0 < 80) return `矢印の枠が狭すぎる（${x1 - x0}×${y1 - y0}）`;
    const ring = [];
    for (let x = x0; x <= x1; x += 4) ring.push([x, y0], [x, y1]);
    for (let y = y0; y <= y1; y += 4) ring.push([x0, y], [x1, y]);
    const under = [];
    for (const [px, py] of ring) {
      for (const [name, a, c, e, f] of keep) {
        const dx = Math.max(a - px, 0, px - e);
        const dy = Math.max(c - py, 0, py - f);
        if (Math.hypot(dx, dy) < R && !under.includes(name)) under.push(name);
      }
    }
    return under.length ? `矢印が ${under.join("・")} の裏に入る（枠 ${x0},${y0}〜${x1},${y1}）` : true;
  })();

  out.memtall = (() => {
    /* 見分け: 48×36 に縮めた画。縦の配信（まん中 29〜71% に画、左右は真っ黒）・横の配信（上下に黒い帯）・真っ黒な画 */
    const W = 48;
    const H = 36;
    const img = (f) => {
      const px = new Uint8ClampedArray(W * H * 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        const l = f(x, y);
        px.set([l, l, l, 255], (y * W + x) * 4);
      }
      return px;
    };
    const tallImg = img((x, y) => (x < W * 0.29 || x >= W * 0.71 ? (x + y) % 3 : 60 + ((x * 7 + y * 13) % 120)));
    const wideImg = img((x, y) => (y < H * 0.125 || y >= H * 0.875 ? 0 : 40 + ((x * 5 + y * 11) % 160)));
    const nightImg = img((x, y) => (x > W * 0.45 && x < W * 0.55 && y > H * 0.4 && y < H * 0.6 ? 90 : 6));
    if (MA.pillarboxed(tallImg, W, H) !== true) return "縦の配信の画（左右が黒い帯）を縦と見分けない";
    if (MA.pillarboxed(wideImg, W, H) !== false) return "横の配信の画（上下に黒い帯）を縦と見なす";
    if (MA.pillarboxed(img(() => 0), W, H) !== false) return "真っ黒な画を縦と見なす";
    if (MA.pillarboxed(nightImg, W, H) !== false) return "暗い横の画（まん中に小さな明かり）を縦と見なす";
    /* 画面: 開いたときに同じ画を CORS で読み、帯なら縦の枠の印を付ける */
    const card = bare(src.memCard);
    if (!card.includes('probe.crossOrigin = "anonymous";')) return "縦か見るための画を CORS で読まない（画素を読めない）";
    if (!card.includes("if (pillarboxed(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height)) setTall(true);")) return "縦の配信かを見ない";
    if (!card.includes('<div className="st4-mem-frame" data-tall={tallFrame ? "1" : undefined}>')) return "縦の配信の枠に印を付けない";
    /* CSS: 縦の枠は 9:16 で、YouTube の画を切って敷く。4:3 の画を 9:16 に切ると、残るのは横のまん中の (9/16)/(4/3) */
    const css = bare(src.memCss);
    const blk = /\.st4-mem-frame\[data-tall\] \{([^}]*)\}/.exec(css);
    const ar = blk && /aspect-ratio: (\d+) \/ (\d+);/.exec(blk[1]);
    if (!ar) return "縦の配信の枠の縦横が無い";
    const frame = Number(ar[1]) / Number(ar[2]);
    if (!(frame < 1)) return `縦の配信の枠が縦でない（${ar[1]}:${ar[2]}）`;
    if (!/\.st4-mem-frame\[data-tall\] \.st4-mem-photo\.is-thumb \{ object-fit: cover;/.test(css)) return "縦の配信の画を切って敷かない（帯が残る）";
    const keep = frame / (4 / 3);
    if (!(0.5 - keep / 2 >= 0.285 && 0.5 + keep / 2 <= 0.715)) return `縦の枠に残る画の横 ${(keep * 100).toFixed(1)}% が、縦の画の幅（29〜71%）を越えて帯が入る`;
    return true;
  })();

  out.skip = (() => {
    /* 板（.st4-talk）の上のふちを 0 とした縦の位置で見る。頭の段は top から顔の背まで、スキップは頭の段の下のふちから margin の下だけ上 */
    const css = bare(src.storyCss);
    const px = (sel, prop) => {
      const m = new RegExp(`(?:^|\\n)${sel.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} \\{([^}]*)\\}`).exec(css);
      const v = m && new RegExp(`(?:^|\\n)\\s*${prop}: ([^;]+);`).exec(m[1]);
      return v ? v[1].trim() : null;
    };
    const headTop = parseFloat(px(".st4-talk-head", "top"));
    const pad = px(".st4-talk", "padding");
    const margin = px(".st4-skip", "margin");
    const h = parseFloat(px(".st4-skip", "min-height"));
    if (!pad || !margin || !Number.isFinite(headTop) || !Number.isFinite(h)) return "会話の板・頭の段・スキップの置き場を読めない";
    if (!/<Face who=\{line\.who\} size=\{72\} \/>/.test(src.talkV4 ?? "")) return "顔の大きさ（72）を読めない";
    const headBottom = headTop + 72;
    const bottom = headBottom - parseFloat(margin.split(/\s+/)[2]);
    const top = bottom - h;
    if (top < 0) return `スキップが板の上のふちから ${-top}px 島の上へはみ出す`;
    if (h < 40) return `スキップの背 ${h}px が押せる大きさに足りない`;
    if (parseFloat(pad.split(/\s+/)[0]) < bottom + 4) return `本文（板の上から ${parseFloat(pad)}px）がスキップ（〜${bottom}px）に重なる`;
    return true;
  })();

  out.talkview = (() => {
    /*
     * 会話の板（`story4.css`）の形。縦持ち（幅 639 以下）の字の大きさと余白で、板の背 = 縁 3 + 上の余白 28 + 本文 3行（16.5px・行 1.7）
     * と本文の上下 4 + 下の余白 12 + 縁 3。顔（72）は板の上のふちから 42 上へ出て、名札（字 15・左右 14）はその右で板の上のふちに乗る。
     * 字が替わったら、この物差しも替える
     */
    const css = bare(src.storyCss);
    for (const need of ["  bottom: calc(16px + env(safe-area-inset-bottom));", "  border-width: 3px;", "    padding: 28px 14px 12px;", "    font-size: 16.5px;", "  min-height: calc(3 * 1.7em + 8px);", "  top: -42px;", "  margin: 0 0 30px;", "  padding: 4px 14px;"]) {
      if (!css.includes(need)) return `会話の板の物差し（${need.trim()}）が story4.css に無い（物差しを直す）`;
    }
    if (!/<Face who=\{line\.who\} size=\{72\} \/>/.test(src.talkV4 ?? "")) return "顔の大きさ（72）を読めない";
    const W = 390;
    const H = 664;
    const boardH = 3 + 28 + (3 * 1.7 * 16.5 + 8) + 12 + 3;
    /* 板の外の左右 12（縁の内 3）・顔は縁の内から 14・名札は顔の右 8 から */
    const covers = (name) => {
      const top = H - 16 - boardH;
      const nameW = 28 + 15 * [...name].length;
      return [
        [12, top, W - 12, H],
        [29, top - 42, 29 + 72, top + 30],
        [29 + 72 + 8, top - 29, 29 + 72 + 8 + nameW, top],
      ];
    };
    /* 描き手の会話のカメラ（`scene.ts` の会話の追い方と足元）と、物語の層・島の画面の受け渡しが在るか */
    const layer = bare(src.layer4);
    const isle = bare(src.isle4);
    const passes = layer.includes("hostRef.current.face?.(partner);") && /const partner = near \? facePartner\(shown\) : null;/.test(layer);
    /* 島の画面は受け取った相手を覚え、描き手が近景に切り替わった時にもう一度渡す（物語の層の効き目は、近景への切り替えより先に走る） */
    const wired =
      isle.includes("face: (npc) => {\n      talkTo.current = npc;\n      scene.current?.talk(npc);") &&
      isle.includes('if (m === "near" && talkTo.current) scene.current?.talk(talkTo.current);');
    const midCam = scene.includes("const gx = talkF ? (me.x + talkF.x) / 2 : me.x;") && scene.includes("const gy = talkF ? (me.y + talkF.y) / 2 : me.y;");
    const talkFoot = scene.includes("return talkF ? FOOT_TALK : FOOT;");
    const framed = passes && wired && midCam && talkFoot;
    const s = L.sNear(W, H);
    const viewH = H / s;
    const viewW = W / s;
    const def = D.ISLAND4;
    const sizeOf = (key) => {
      const art = A.ART[key];
      const g = A.gameSize(key);
      return art && g ? { h: art.k * g.h * g.anchor[1], w: art.k * g.w } : null;
    };
    /* 台本の住人の名前と絵の組（`v4/story/script.ts` の `NPCS`）。字で読まず、組そのものを読む（`tools/sprites/tsread_selftest.mjs`） */
    const names = Object.fromEntries(Object.values(S4.NPCS).map((n) => [n.art, n.name]));
    const cases = [];
    /* 第1話の最初の会話: 降り立つ点のまわり（`scene.ts` の `spawnPoint`。半径 14〜40・縦は半分） */
    const spawnRing = [];
    for (let i = 0; i < 24; i++) for (const r of [0, 14, 40]) spawnRing.push([def.spawn.x + Math.cos((i / 24) * Math.PI * 2) * r, def.spawn.y + Math.sin((i / 24) * Math.PI * 2) * r * 0.5]);
    cases.push({ id: "第1話の最初の会話", npc: "npc-guide", from: spawnRing });
    /* 第3話・第5話: 話せる近さ（`ARRIVE`。縦は 1.4 倍に縮めて測る）の楕円のどこからでも */
    const ring = (at) => Array.from({ length: 32 }, (_, i) => [at[0] + Math.cos((i / 32) * Math.PI * 2) * 63, at[1] + (Math.sin((i / 32) * Math.PI * 2) * 63) / 1.4]);
    const kitchen = D.placeOf("kitchen")?.at;
    cases.push({ id: "第3話のシェフおじ", npc: "npc-chef", from: [...ring(K.keeperStand(def, "npc-chef") ?? [0, 0]), ...(kitchen ? [kitchen] : [])] });
    cases.push({ id: "第5話のネクストレベルニキ", npc: "npc-nextlevel", from: ring(K.keeperStand(def, "npc-nextlevel") ?? [0, 0]) });
    const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    for (const c of cases) {
      const at = K.keeperStand(def, c.npc);
      const z = sizeOf(c.npc);
      const name = names[c.npc];
      if (!at || !z || !name) return `${c.id}: ${c.npc} の立ち位置・絵の大きさ・名前を引けない`;
      for (const [hx, hy] of c.from) {
        const foot = framed ? L.FOOT_TALK : L.FOOT;
        const cx = framed ? (hx + at[0]) / 2 : hx;
        const cy0 = framed ? (hy + at[1]) / 2 : hy;
        /* 世界の端で止める（`scene.ts` の `clampCam`） */
        const cy = Math.min(Math.max(cy0, viewH * foot), def.world.h - viewH * (1 - foot));
        const camX = Math.min(Math.max(cx, viewW / 2), def.world.w - viewW / 2);
        const sx = W / 2 + (at[0] - camX) * s;
        const sy = H * foot + (at[1] - cy) * s;
        const body = [sx - (z.w * s) / 2, sy - z.h * s, sx + (z.w * s) / 2, sy];
        if (body[1] < 0) return `${c.id}: 主人公が (${Math.round(hx)}, ${Math.round(hy)}) のとき、${name}の頭が画面の上から ${Math.round(-body[1])}px 出る`;
        const over = covers(name).find((r) => hit(body, r));
        if (over) return `${c.id}: 主人公が (${Math.round(hx)}, ${Math.round(hy)}) のとき、${name}の足元（画面の ${Math.round(sy)}px）が会話の板（上のふち ${Math.round(over[1])}px）にかかる`;
      }
    }
    /*
     * 立ち位置の画面（話す前。HUD が出ている）。島に立つ NPC（話す相手になる人）の横（`KEEPER_SIDE` の左右。ほかの NPC が立つ側は
     * 描き手と同じく除く）に主人公が立ったとき、歩くカメラ（主人公を足元 `FOOT` に置いて
     * 動かさない。`docs/island-design.md` 3章「歩く島の4原則」の1）で縦持ち 390×664 に見える NPC の頭から足までが、HUD（帯・メニュー・
     * 島をながめる・スタミナ・見わたす・ジョイスティック・決めるボタン・自動で歩く）の裏に入らず、主人公の絵とも交わらない。
     * 前の足は話しているあいだのカメラ（HUD は隠れる）と板しか測らず、隣の NPC の横に立った画面を測らなかった。宿の中庭で
     * シェフおじとニキが南北に 87 で並び、ニキの横ではシェフおじの頭がスタミナの裏、シェフおじの横ではニキが「自動で歩く」の裏に入った
     * （受入の審査 2026-12-16 `phone-new-npc-nextlevel`・`-chef`）
     */
    const h4 = H4.HUD4;
    const low = 16;
    const hud = [
      ["帯", h4.band.left, h4.band.top, W - h4.band.right, h4.band.top + h4.band.height],
      ["メニュー", W - h4.buttons.right - h4.buttons.size, h4.buttons.top, W - h4.buttons.right, h4.buttons.top + h4.buttons.step],
      ["島をながめる", 0, h4.look.top, h4.look.width, h4.look.top + 92],
      ["スタミナ", H4.staminaLeft4(), H4.staminaTop4(), H4.staminaLeft4() + h4.stamina.width, H4.staminaTop4() + h4.stamina.height],
      ["見わたす", W - h4.zoom.width, h4.zoom.top, W, h4.zoom.top + 92],
      ["ジョイスティック", 44, H - low - 104, 44 + 104, H - low],
      ["決めるボタン", W - 12 - 150, H - low - 64, W - 12, H - low],
      ["自動で歩く", W - 12 - 150, H - low - 76 - 52, W - 12, H - low - 76],
    ];
    const side = Number(/export const KEEPER_SIDE = (\d+);/.exec(scene)?.[1]);
    if (!side) return "NPC の横の幅（KEEPER_SIDE）を読めない";
    const keepers = K.keepersOn(def).map(({ keeper, at }) => ({ name: keeper.name, at, z: sizeOf(keeper.id) }));
    const lost = keepers.find((k) => !k.z);
    if (lost) return `${lost.name}の絵の大きさを引けない`;
    const stands = [];
    for (const k of keepers) {
      for (const sg of [-1, 1]) {
        const p = [k.at[0] + sg * side, k.at[1] + 2];
        if (keepers.some((o) => o !== k && Math.hypot(p[0] - o.at[0], (p[1] - o.at[1]) * 1.4) <= side)) continue;
        stands.push([`${k.name}の横`, p]);
      }
    }
    const sW = viewW;
    const sH = viewH;
    for (const [where, p] of stands) {
      const camX = Math.min(Math.max(p[0], sW / 2), def.world.w - sW / 2);
      const camY = Math.min(Math.max(p[1], sH * L.FOOT), def.world.h - sH * (1 - L.FOOT));
      const me = [p[0] - L.FIGURE_W / 2, p[1] - L.AVATAR_H, p[0] + L.FIGURE_W / 2, p[1]];
      for (const k of keepers) {
        const box = [k.at[0] - k.z.w / 2, k.at[1] - k.z.h, k.at[0] + k.z.w / 2, k.at[1]];
        if (hit(me, box)) return `${where}（${p.map(Math.round)}）に立つと、主人公と${k.name}の絵が重なる`;
        const b = box.map((v, i) => (i % 2 === 0 ? W / 2 + (v - camX) * s : H * L.FOOT + (v - camY) * s));
        if (b[2] <= 0 || b[0] >= W || b[3] <= 0 || b[1] >= H) continue;
        const under = hud.find((r) => hit(b, r.slice(1)));
        if (under) return `${where}（${p.map(Math.round)}）に立つと、${k.name}（画面の ${b.map(Math.round).join(",")}）が${under[0]}の裏に入る`;
      }
    }
    return true;
  })();

  /* 13. 人と物の縮尺（決定の記録 0095） */
  out.scale = (() => {
    const P = L.AVATAR_H;
    const def = D.ISLAND4;
    const size = (key) => {
      const art = A.ART[key];
      const g = A.gameSize(key) ?? A.gameSize(key.replace(/-v4$/, ""));
      return art && g ? { h: art.k * g.h * g.anchor[1], w: art.k * g.w, ax: g.anchor[0] } : null;
    };
    for (const id of ["npc-chef", "npc-nextlevel", "npc-takashi", "npc-fred"]) {
      const z = size(id);
      if (!z) return `${id} の大きさを引けない`;
      if (z.h < 0.65 * P || z.h > 0.8 * P) return `${id} の背 ${z.h.toFixed(1)} が主人公の背の 0.65〜0.8 倍の外`;
    }
    const bird = size("npc-guide");
    if (!bird || bird.h < 0.55 * P || bird.h > 0.65 * P) return `案内鳥の背 ${bird?.h.toFixed(1)} が主人公の背の 0.55〜0.65 倍の外`;
    for (const k of ["market-stall-veg", "market-stall-dairy-honey", "market-stall-bakery"]) {
      if (A.ART[k]?.k !== A.K_PROP) return `いまの島の屋台 ${k} の縮尺が ${A.ART[k]?.k}（小物の縮尺 ${A.K_PROP} のまま分けるはず）`;
    }
    const stalls = def.decor.filter((d) => /^market-stall-/.test(d.art));
    if (stalls.length !== 3) return `市場の屋台が ${stalls.length} 台（3台のはず）`;
    const span = [];
    for (const d of stalls) {
      const base = d.art.replace(/-v4$/, "");
      const z = size(d.art);
      if (!(base in EAVE) || !z) return `${d.art} の幕の高さの割合・大きさを引けない`;
      const eave = z.h * EAVE[base];
      if (eave < 1.1 * P) return `${d.art}（x ${d.x}）の幕の下の縁 ${eave.toFixed(1)} が主人公の背の 1.1 倍（${(1.1 * P).toFixed(0)}）より低い`;
      if (z.h < 1.8 * P || z.h > 2.0 * P) return `${d.art} の背 ${z.h.toFixed(1)} が主人公の背の 1.8〜2.0 倍の外`;
      const fx = d.flip ? 1 - z.ax : z.ax;
      span.push({ art: d.art, x0: d.x - z.w * fx, x1: d.x + z.w * (1 - fx) });
    }
    const door = def.recipe?.x;
    const [signX] = def.market.sign ?? [];
    if (typeof door !== "number" || typeof signX !== "number") return "レシピ屋の戸口・市場の札を引けない";
    for (const b of span) {
      if (b.x0 < door + DOOR_HALF && door - DOOR_HALF < b.x1) return `${b.art}（${Math.round(b.x0)}〜${Math.round(b.x1)}）がレシピ屋の戸口（x ${door}）にかかる`;
      if (b.x0 < signX + 8 && signX - 8 < b.x1) return `${b.art}（${Math.round(b.x0)}〜${Math.round(b.x1)}）が市場の札（x ${signX}）にかかる`;
    }
    const row = span.sort((a, b) => a.x0 - b.x0);
    for (let i = 1; i < row.length; i++) {
      if (row[i - 1].x1 - row[i].x0 > STALL_OVERLAP) return `屋台 ${row[i - 1].art} と ${row[i].art} が ${Math.round(row[i - 1].x1 - row[i].x0)} 重なる（${STALL_OVERLAP} まで）`;
    }
    const [sx] = def.market.stand;
    if (!row.some((b) => b.x0 <= sx && sx <= b.x1)) return `市場の立つ所（x ${sx}）が屋台の前でない`;
    return true;
  })();

  /* 14〜17 が使う物差し: Ver.4 の小物の背・幅・足元の割合、置いた所の左右の端、読んだ絵と同じ絵か */
  const P4 = L.AVATAR_H;
  const HERO_HALF = A.FIGURE_W / 2;
  const prop4 = (key) => {
    const art = A.ART[key];
    const g = A.gameSize(key);
    return art && g ? { h: art.k * g.h * g.anchor[1], w: art.k * g.w, ax: g.anchor[0] } : null;
  };
  const spanOf = (d, z) => {
    const fx = d.flip ? 1 - z.ax : z.ax;
    return [d.x - z.w * fx, d.x + z.w * (1 - fx)];
  };
  const man = JSON.parse(src.artJson);
  const digest = (algo, rel) => {
    const f = join(SITE, "public", rel);
    return existsSync(f) ? createHash(algo).update(readFileSync(f)).digest("hex").slice(0, 12) : "（ファイルが無い）";
  };
  const readOk = (key) => {
    const want = READ4[key]?.sha;
    const rel = man[key]?.src;
    if (!want || !rel) return `${key} の絵を読んだ記録（READ4）か絵の表（art.json）の行が無い`;
    const got = digest("sha256", rel);
    return got === want ? null : `${key} の絵（${rel}）が読んだ絵と違う（印 ${got}・読んだのは ${want}）。絵の上に線を引いて読み直し、READ4 を直す`;
  };
  const cross = (a0, a1, b0, b1) => a0 < b1 && b0 < a1;
  const r1 = (v) => Math.round(v);

  /* 14. 焼き場の店構え（スコピエの2軒） */
  out.bazaar = (() => {
    const booths = def.decor.filter((d) => d.art === "eatery-bazaar");
    if (booths.length !== 2) return `焼き場の店構えが ${booths.length} 軒（2軒のはず）`;
    const bad = readOk("eatery-bazaar");
    if (bad) return bad;
    const shops = (def.homes ?? []).filter((h) => h.spot === "eat:oldtown");
    const stands = I4.EAT_FRONTS?.oldtown ?? [];
    const bridge = (def.bridges ?? []).find((b) => b.id === "market-bridge");
    const [signX] = def.market?.sign ?? [];
    if (shops.length !== 2 || stands.length !== 2 || !bridge || typeof signX !== "number") return "焼き場の店・立つ所・市場の橋・市場の札を引けない";
    const bx = bridge.ends.map(([x]) => x);
    const stalls = def.decor.filter((d) => /^market-stall-/.test(d.art)).map((d) => [d.art, ...spanOf(d, prop4(d.art) ?? { w: 0, ax: 0.5 })]);
    for (const d of booths) {
      const z = prop4(d.art);
      if (!z) return `${d.art} の大きさを引けない`;
      const eave = z.h * READ4[d.art].eave;
      if (eave < 1.1 * P4) return `焼き場の店構え（x ${d.x}）の軒の下の縁 ${eave.toFixed(1)} が主人公の背の 1.1 倍（${(1.1 * P4).toFixed(0)}）より低い`;
      if (z.h < 1.8 * P4 || z.h > 2.0 * P4) return `焼き場の店構えの背 ${z.h.toFixed(1)} が主人公の背の 1.8〜2.0 倍の外`;
      const [x0, x1] = spanOf(d, z);
      const at = `焼き場の店構え（${r1(x0)}〜${r1(x1)}）`;
      for (const s of shops) if (cross(x0, x1, s.x - DOOR_HALF, s.x + DOOR_HALF)) return `${at}が ${s.id} の戸口（x ${s.x}）にかかる`;
      for (const [fx] of stands) if (cross(x0, x1, fx - HERO_HALF, fx + HERO_HALF)) return `${at}が戸口に立つ主人公（x ${fx} の左右 ${HERO_HALF.toFixed(0)}）にかかる`;
      if (cross(x0, x1, Math.min(...bx), Math.max(...bx))) return `${at}が市場の橋のたもと（${Math.min(...bx)}〜${Math.max(...bx)}）にかかる`;
      if (cross(x0, x1, signX - 8, signX + 8)) return `${at}が市場の札（x ${signX}）にかかる`;
      for (const [art, s0, s1] of stalls) if (cross(x0, x1, s0, s1)) return `${at}が市場の屋台 ${art}（${r1(s0)}〜${r1(s1)}）にかかる`;
    }
    return true;
  })();

  /* 15. 大通りの店先（環状の大通り・大通りのカフェ） */
  out.front = (() => {
    const zones = { "eats-ring": "ring", "eats-newtown": "newtown" };
    const fronts = def.decor.filter((d) => d.zone in zones);
    if (fronts.length !== 2) return `大通りの店先が ${fronts.length} か所（2か所のはず）`;
    for (const d of fronts) {
      if (READ4[d.art]?.door !== false) return `${d.art}（${d.zone}）を、戸口の無い絵と読んでいない`;
      const bad = readOk(d.art);
      if (bad) return bad;
      const z = prop4(d.art);
      if (!z) return `${d.art} の大きさを引けない`;
      if (z.h < 0.6 * P4 || z.h > 0.9 * P4) return `${d.art} の背 ${z.h.toFixed(1)} が主人公の背の 0.6〜0.9 倍の外`;
      const [x0, x1] = spanOf(d, z);
      const at = `${d.art}（${d.zone}。${r1(x0)}〜${r1(x1)}・背 ${z.h.toFixed(1)}）`;
      for (const [fx] of I4.EAT_FRONTS?.[zones[d.zone]] ?? []) if (cross(x0, x1, fx - HERO_HALF, fx + HERO_HALF)) return `${at}が飲食店の立つ所（x ${fx}）に立つ主人公にかかる`;
      const behind = (def.homes ?? []).filter((h) => h.y < d.y && d.y - h.y <= 80).map((h) => [h, tall.find((t) => t.id === h.id)]).filter(([, t]) => t && cross(x0, x1, t.x0, t.x1));
      if (!behind.length) return `${at}の後ろの建物を引けない`;
      for (const [h, t] of behind) {
        const ops = OPENINGS[h.kind];
        if (!ops) return `${at}の後ろの ${h.id}（${h.kind}）の1階の戸口と窓を読んでいない`;
        const bad2 = readOk(h.kind);
        if (bad2) return bad2;
        const W = t.x1 - t.x0;
        const footH = t.z - t.y0;
        for (const [name, f0, f1, fb] of ops) {
          const o0 = t.x0 + f0 * W;
          const o1 = t.x0 + f1 * W;
          if (cross(x0, x1, o0, o1) && d.y - z.h < t.z - fb * footH) return `${at}が ${h.id} の1階の${name}（${r1(o0)}〜${r1(o1)}）の下の縁より上に出て隠す`;
        }
      }
    }
    return true;
  })();

  /* 16. 乗り場の建物の絵に、バスが描かれていない */
  out.terminal = (() => {
    if (!(def.homes ?? []).some((h) => h.kind === "bus-terminal")) return "乗り場の建物を引けない";
    if (READ4["bus-terminal"]?.bus !== false) return "乗り場の建物の絵を、バスの無い絵と読んでいない";
    const bad = readOk("bus-terminal");
    if (bad) return bad;
    const main = digest("sha1", man["bus-terminal"].src);
    for (const tier of ["lo", "md"]) {
      const t = man["bus-terminal"][tier];
      if (!t || t.of !== main) return `乗り場の建物の縮めた写し（${tier}）が、読んだ絵から焼いたものでない（元の印 ${t?.of}・いまの絵 ${main}。tools/game/art_lo.py で焼き直す）`;
    }
    return true;
  })();

  /* 17. 乗り場の前に停めるバス */
  out.coach = (() => {
    const t = (def.homes ?? []).find((h) => h.kind === "bus-terminal");
    const tr = t && tall.find((r) => r.id === t.id);
    if (!t || !tr) return "乗り場の建物を引けない";
    const coaches = def.decor.filter((d) => /coach/.test(d.art));
    if (coaches.length !== 1) return `乗り場の前のバスが ${coaches.length} 台（1台のはず）`;
    const d = coaches[0];
    const z = prop4(d.art);
    if (!z) return `乗り場の前のバス（${d.art}）の大きさを引けない（絵の表 ART に鍵が無く、描かれない）`;
    const win = READ4[d.art]?.window;
    if (!win) return `${d.art} の窓の段を読んでいない`;
    const bad = readOk(d.art);
    if (bad) return bad;
    if (z.h < 2.0 * P4 || z.h > 2.5 * P4) return `バスの背 ${z.h.toFixed(1)} が主人公の背の 2.0〜2.5 倍の外`;
    const low = z.h * win[0];
    if (P4 < low || P4 - low > 0.2 * P4) return `主人公の頭（${P4}）が、バスの窓の段の下の縁（${low.toFixed(1)}）に届いていない（0.2P の内に届くはず）`;
    const [x0, x1] = spanOf(d, z);
    if (!cross(x0, x1, tr.x0, tr.x1) || d.y <= t.y) return `バス（${r1(x0)}〜${r1(x1)}）が乗り場の建物の前にない`;
    if (d.y - z.h < t.y) return `バスの上の端が乗り場の足元より上に出て、乗り場の1階を隠す`;
    const blocked = (x, y) => (def.blocks ?? []).some((b) => Math.hypot(x - b.x, (y - b.y) * 2) < b.r);
    for (let x = x0 + 12; x <= x1 - 12; x += 8) {
      for (const dy of [36, 20, 5]) if (!blocked(x, d.y - dy)) return `バスの車体（${r1(x)}, ${r1(d.y - dy)}）に当たりが無い（主人公が車体を通り抜ける）`;
      for (let y = d.y - 140; y <= d.y + 60; y += 2) if (blocked(x, y) && !L.onCarriage(def, x, y)) return `バスの当たりが車道の外（${r1(x)}, ${y}。歩道）にはみ出す`;
    }
    const side = [x1 + HERO_HALF + 2, d.y - 2];
    if (blocked(...side)) return `バスの前の端の横（${r1(side[0])}, ${side[1]}）に主人公が立てない`;
    /* バスの手前（足元が車体より手前で、描いた背が車体の窓の段まで届く物）が、車体の幅の内に立たない */
    const front = def.decor.find((o) => o !== d && o.y > d.y && cross(x0, x1, o.x - 4, o.x + 4) && (prop4(o.art)?.h ?? 0) > o.y - d.y + z.h * win[0]);
    if (front) return `バスの手前に ${front.art}（${front.x}, ${front.y}）が立ち、車体と窓の段を隠す`;
    return true;
  })();
  return out;
}

async function run(ctl) {
  const src = Object.fromEntries(Object.entries(SRC).map(([k, s]) => [k, variant(s, ctl, k)]));
  /* 組み立てる TS のうち、字も見るもの（対照の写しと同じ字） */
  src.talkTs = variant(TS_SRC["talk.ts"], ctl, "talk.ts");
  const M = await build(ctl);
  const r = check(src, M);
  return LEGS.filter((l) => r[l] !== true).map((l) => [l, r[l]]);
}

const only = process.env.BREAK;
if (only) {
  const b = BREAKS.find((x) => x[0] === only);
  if (!b) {
    console.log(`知らない対照: ${only}（${BREAKS.map((x) => x[0]).join("・")}）`);
    process.exit(2);
  }
  const bad = await run(b);
  for (const [l, why] of bad) console.log(`✕  ${l}: ${why}`);
  process.exit(bad.length ? 1 : 0);
}

const failed = await run(null);
for (const l of LEGS) {
  const f = failed.find(([x]) => x === l);
  console.log(f ? `✕  ${l}: ${f[1]}` : `ok  ${l}`);
}
let ctlBad = 0;
for (const b of BREAKS) {
  const [name, leg] = b;
  let bad;
  try {
    bad = (await run(b)).map(([l]) => l);
  } catch (e) {
    console.log(`[対照] BREAK=${name} → ✕ ${e.message}`);
    ctlBad++;
    continue;
  }
  const hit = bad.length === 1 && bad[0] === leg;
  if (!hit) ctlBad++;
  console.log(`[対照] BREAK=${name} → ${hit ? `○ ${leg} だけが落ちる` : `✕ 落ちた足: ${bad.join("・") || "なし"}（狙いは ${leg}）`}`);
}
if (failed.length || ctlBad) {
  console.log("落ちた");
  process.exit(1);
}
console.log(
  `足 ${LEGS.length} 本・対照 ${BREAKS.length} 本。話す相手は主人公の横へよけ、住人は車道に立たず、採集の場所は手前の建物に隠れず、隠れた主人公は写しで見せ、会話は語の中で折らず、住人は時刻のあいさつを言わず、撮影は代わりの絵で写し、NPC は車道に立たず絵に隠れず、画面の外を指す矢印は HUD の裏に入らず、縦の配信は縦の枠で帯なしに見せ、スキップは板の中に置き、会話の相手は全身を板の上に見せ、NPC の横に立った画面で NPC が HUD の裏に入らず、屋台の幕は主人公の頭より上、焼き場の店構えの軒も頭より上で戸口を空け、大通りの店先は戸口の無いテラス席で後ろの1階を隠さず、乗り場の建物の絵にバスは無く、乗り場の前のバスは主人公の頭が窓の段の下に届く背で当たりがある`,
);
