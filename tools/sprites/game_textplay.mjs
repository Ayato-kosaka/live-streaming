/**
 * **画面の字だけで進む通しのプレイ**（記録 #398・#399。`docs/island-standards.md` §36.20）。
 *
 *   ORIGIN=http://127.0.0.1:4326 node tools/sprites/game_textplay.mjs                     # 既定の4つの道（PR のワークフローは side-* と chapter8・chapter9 も回す）
 *   ORIGIN=... TEXT=recipe node tools/sprites/game_textplay.mjs                           # 1つの道だけ
 *   ORIGIN=... MODE=long TEXT=tutorial node tools/sprites/game_textplay.mjs               # 第9話の終わりまで（日をまたぐ）
 *   ORIGIN=... MODE=long TEXT=tutorial-photo node tools/sprites/game_textplay.mjs         # 名所写真家を選んで第9話の終わりまで
 *   ORIGIN=... MODE=long TEXT=tutorial SAVE_FROM=save-tutorial-6.json node …              # 前の長い回の控えから、第6話の頭を始める（合格には数えない）
 *   ORIGIN=... BREAK=hint TEXT=tutorial node tools/sprites/game_textplay.mjs              # 対照: 補足から「クッキング」を外すと「図鑑を開く」で止まる
 *   ORIGIN=... BREAK=quest TEXT=trip node tools/sprites/game_textplay.mjs                 # 対照: 島クエストの板の数を1つずらすと落ちる
 *
 * 書き出し（`tools/build.sh <ポート>`）を `python3 -m http.server <別のポート> --bind 127.0.0.1` で配ってから回す。ふだんは Actions
 * （`.github/workflows/game_tour.yml` の `text-play`）で回し、表と止まりの静止画だけを読む。
 *
 * ## 何を見つけるためのものか
 *
 * 通しのプレイ（`game_play.mjs`）は、台本が手順の id と行き先の表を知って正しいボタンを押すので、「帯の字だけでは次に何をすれば
 * よいか分からない」（売店に寄る・とだけ出て、売店で何をするか書いていない）と「島クエストの板の数が合わない」を見つけられなかった。
 * ここは、帯の題・字・補足と、決めるボタン・板・行き方の字**だけ**で押すものを選ぶ（`game_tour.mjs` の `textPlay`）。
 * 帯の字に当たる押せるものが画面に無い回が続いたら（`TEXT_BLIND` 回）、その場面を撮って止まりにする。段ごとに島クエストの板（4種）の
 * いま・次・帯の数を口の数と比べる。
 *
 * | 道 | 始める人 | 着いたら合格 |
 * | --- | --- | --- |
 * | `tutorial` | 書類の無い新規（島に名所が1つ建っている。本番と同じ） | PR: 第4話の料理の手順（`k77:n:cook:40`）に入る。長い回: 美食家を選んで第9話を終える |
 * | `tutorial-photo` | 同上 | 長い回: 名所写真家を選んで第9話を終える（第5話で展望台で撮り、第6話でスフラキを受け取る） |
 * | `photo-wait` | 名所写真家の撮る手順まで来た人（島に名所が1つも建っていない） | 帯の補足に「名所を建てています。建つと撮れます」が出る（VS-14） |
 * | `recipe` | 一般公開の戻しのあとの人（コンロ1台・旅の枠1つ） | 第4話の「レシピを1つ買う」でほったらかしパンを買い、左上の帯から物語を切り替え、レシピを受け取る |
 * | `trip` | 同上 | 第3話に入ったらレシピ屋で行き先を買い、帯から切り替えて受け取り、その街へ旅に出て、荷物が届いたら受け取る |
 * | `dish` | 美食家を選んで第7話まで終えた、戻しのあとの人 | レシピ屋で美食家の料理を買い、帯の字で物語を進めて受け取り、料理通りでその料理の席に入って食べ終える |
 * | `side-eat`・`side-media`・`side-coins` | 物語の1つの手順の頭で、要る物（料理・素材・コイン）が無い人（記録 #409） | 帯の字だけで、その手順（第3話の食べる・第5話の編集所に入れる・第4話のレシピを買う）を越える |
 * | `side-cook2` | 第6話の「料理を作る」の頭で、先にパンを1つ焼いた人（記録 #451） | 選び口が帯の名指す料理（暗殺者のパスタ）を選んで開き、作って手順を越える |
 * | `side-pet` | 前からペットを1匹飼っている人（第7話の途中） | 第7話を終える |
 * | `chapter8` | 第7話を終えて、第8話が開く島民レベルを待っている人（あと1つのデイリー依頼で届く） | 待ちの帯を押すとデイリー依頼の画面が開き、1つ終えると第8話が始まり、第8話を終える。場面ごとに撮る（VS-3・VS-27） |
 * | `chapter9` | 第8話を終えて、第9話が開く島民レベルを待っている人（`after8`。あと1つのデイリー依頼で届く） | `chapter8` と同じ形で、第9話を終える（VS-27） |
 *
 * 状態は差し込まない。時計は画面が待ちを示しているあいだだけ進める（`PLAY_CLOCK=1`）。
 * 終了コード: 0＝全部合格／1＝止まり・補足が読めない・板の数が合わない・目標に届かない／2＝回せなかった
 */

const env = process.env;
const ROUTES = { tutorial: "isle1", "tutorial-photo": "isle1", "photo-wait": "nolm", recipe: "reset", trip: "reset", dish: "gourmet", "side-eat": "side-eat", "side-media": "side-media", "side-coins": "side-coins", "side-cook2": "side-cook2", "side-pet": "side-pet", chapter8: "after7", chapter9: "after8" };
const want = (env.TEXT || "tutorial,recipe,trip,dish").split(",").map((x) => x.trim()).filter((x) => ROUTES[x]);
env.VIDEOS = want.map((x) => `text-${x}`).join(",");
env.STATES = [...new Set(want.map((x) => ROUTES[x]))].join(",");
env.SCENES = "none";
env.DEVICES ||= "phone";
env.PLAY_CLOCK ||= "1";
env.ASSIST = "0";
env.STRICT = "1";
env.OUT ||= "out/game_textplay";
/* 長い回は第9話まで（第8話・第9話の前も、4つ目・5つ目の趣味は日をまたぐ。デイリー依頼で島民経験値を貯める）。第4話の終わりまでで約4000〜5800秒かかった（2026-12-22）ので、前の 8400 秒では足りない */
env.TUTORIAL_SEC ||= env.MODE === "long" ? "16200" : "2700";
/* 長い回は画面の倍率を1にする（`game_play.mjs` の長い回と同じ理由。描画が遅いと主人公が本来の数分の1でしか歩かない） */
if (env.MODE === "long") env.PHONE_DPR ||= "1";
env.STALL_SEC ||= "40";
env.WAIT_MAX_SEC ||= "900";

const { main } = await import("./game_tour.mjs");
await main();
