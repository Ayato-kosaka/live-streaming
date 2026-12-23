# 0108 歩く画面は、端末に合わせた4つの段で描く。どの段でも歩ける。地面は先に焼いた板を読み、描けなくなったらその場で作り直す

- 日付: 2026-12-22
- 状態: 採用
- 決めた人: あやと（ご依頼「端末のスペックが悪い場合は簡素化するとか、業界標準の仕組みがあると思うので、それに乗っ取ってほしい」「どんな端末を持ってる人でもゲームができるように」）／運営（段の中身と数）
- 仕様の条: `docs/island-game.md` G-156 の3・4を改め、G-158・G-159 を足す
- 関係: 記憶の予算と逃げ道は 0076、描く置き場を失ったときは 0085。0076 の「段3 は歩く画面を作らない」と、0085 の決定1の「読み直す」を、この記録で置き換える

## 状況

- 視聴者さんから「島に降りるを押すと真っ白になって動かない」「歩いていると読み直しになって最初に戻る」と届いている
- 端末の記録（2026-12-22 10:26〜10:30Z、iPhone の Safari）では、落ちた印の段が短いあいだに 1 → 2 → 3 と上がった。段3 は歩く画面を作らない段なので、**3回落ちた人は、1日、島を歩けなくなっていた**。同じ記録に `shaderSource must be an instance of WebGLShader` があり、描く置き場を失ったあとも描こうとして投げていた
- 段を上げるのは落ちたあとだけだった。はじめて遊ぶ人は、どの端末でもいちばん重い形で始まり、1度は落ちる
- 測ると（CPU 4倍絞り・画素比3・低い端末のふるまい）、押してから歩けるまでの半分は、道さがしの升を組む計算だった。地面を端末で描く仕事と、描いた板を絵の置き場へ送る仕事が続き、歩いているあいだも、板を1枚描くたびに画面が 0.5〜2秒止まった

## 業界でのやり方（2026-12-22 に読んだもの）

| だれが | やり方 | この島での形 |
| --- | --- | --- |
| Unreal Engine（[Device Profiles](https://dev.epicgames.com/documentation/en-us/unreal-engine/customizing-device-profiles-and-scalability-in-unreal-engine-projects-for-android)） | 端末を Low・Mid・High の組に分け、合う組が無ければ標準の組にする。組ごとに細かさ・影・効果の数を1か所に持つ | `tier.ts` の `TIERS` の1表 |
| detect-gpu（[pmndrs](https://github.com/pmndrs/detect-gpu)） | 始める前に 0〜3 に分ける。0 は WebGL が使えない・15fps に届かない端末で、代わりの見せ方を必ず用意する | 始める前の `deviceTier`。段3 はふつうのキャンバス |
| Unity Adaptive Performance（[手引き](https://docs.unity3d.com/Packages/com.unity.adaptiveperformance@5.0/manual/user-guide.html)・[Scaler](https://docs.unity.com/en-us/engine/6000.5/manual/analysis/runtime-performance-scaling/adaptive-performance/performance-metrics/scalers/introduction)） | 遊びながら重さを見て、見た目への響きが小さいものから順に下げる。下げたあとは少し待つ | 遊びながらの `makeGovernor`（下げたあと3秒は見ない） |
| react-three-fiber（[PerformanceMonitor](https://drei.docs.pmnd.rs/performances/performance-monitor)・[手引き](https://r3f.docs.pmnd.rs/advanced/scaling-performance)） | 平均の fps が幅を外れたら上げ下げし、行き来が続いたら固定する | 戻してすぐ重くなったら、その回は戻さない |
| MDN（[WebGL best practices](https://developer.mozilla.org/en-US/docs/Web/API/WebGL_API/WebGL_best_practices)） | 描く画布を小さくするのがいちばん効く。使える記憶の量は聞けないので、見積もって予算にする | 画素比の上限・板の量の上限・`gamemem_budget.json` |
| Khronos（[HandlingContextLost](https://wikis.khronos.org/webgl/HandlingContextLost)） | 描く置き場は失われうる。描くのを止め、戻ったら作り直す | 失っているあいだは描かず、戻らなければその場で作り直す |
| iOS の画布の上限（[WebKit 195325](https://bugs.webkit.org/show_bug.cgi?id=195325)・[230855](https://bugs.webkit.org/show_bug.cgi?id=230855)・[PQINA](https://pqina.nl/blog/total-canvas-memory-use-exceeds-the-maximum-limit/)） | 画布は1枚の大きさと合計の量に上限があり、寸法を 0 にすると返る | 地面を画布に描かない。使い終えた画布は 0 にする |
| PixiJS v8（[Performance tips](https://pixijs.com/8.x/guides/concepts/performance-tips)・[Garbage collection](https://pixijs.com/8.x/guides/concepts/garbage-collection)） | 動かない物は1つの組にまとめ、使わない絵は自分で手放す | 島を1つの組にし、板は量の上限で手放す |

端末の手がかりのうち、記憶の量は Chrome 系だけが出す（[MDN](https://developer.mozilla.org/en-US/docs/Web/API/Device_Memory_API)）。iPhone は出さないので、画面の大きさから世代を読む。同じ大きさの型は見分けられないので、軽いほうに寄せる。

## 決定

1. **段は4つ（0〜3）で、中身は1つの表に置く。** 決めるのは、始める前（端末の手がかり）・遊びながら（フレームの間）・落ちたとき、の3つの時（G-158）
2. **どの段でも歩ける。** 段3 は WebGL を使わず、ふつうのキャンバスに描く。「歩く画面を作らない」段は無くす
3. **Ver.4 の島の地面は、先に焼いた絵の板を読む。** 端末では描かない。カメラの周りだけを持ち、段の量を越えたら古い順に手放す
4. **近景で差し替える細かい建物は、枚数だけでなく大きさの合計でも止める。** 地面の板と細かい建物は、GPU へ送ったらその場で画素を閉じる
5. **道さがしの升は、地形を1回だけ焼き、建物・人の足元は局所だけ塗る。** 引き直しは、次に道をさがすときまで待つ
6. **描けなくなったら、ページを読み直さず、軽い段の描き手をその場で作り直す。** ページごと落ちたときは、次に開いたときに同じ所から続ける（G-159）
7. **記憶の予算（0076）は緩めない。** 段ごとの上限を足す

## 測った数（直す前と後）

同じ道具（`tools/sprites/gamemem.mjs`。390×844・画素比3・CPU 4倍絞り・低い端末のふるまい・WebGL はソフトの描画）で、直す前と後を交互に3回ずつ回した中央。2026-12-22、共用の箱（ほかの仕事が動いている中）で測ったので、秒は互いの比で読む。実機の数ではない。

| | 直す前 | 段0 | 段1 | 段2 | 段3 |
| --- | ---: | ---: | ---: | ---: | ---: |
| 押してから近景で歩けるまで（秒） | 30.4 | 11.9 | 10.3 | 11.4 | 7.1 |
| 押してからの、いちばん長い止まり（秒） | 10.8 | 0.86 | 1.05 | 0.93 | 0.83 |
| 歩いているときの、いちばん長い止まり（秒） | 1.33 | 0.27 | 0.17 | 0.19 | 0.18 |
| 歩いているときの画面の書き換えの間（ミリ秒） | 117 | 100 | 67 | 50 | 33 |
| 絵の置き場（GPU・MB） | 199 | 203 | 185 | 89 | 0 |
| キャンバス（MB） | 77 | 14 | 10 | 17 | 17 |
| ヒープ・キャンバス・絵の置き場の合計の山（MB） | 297 | 233 | 211 | 124 | 33 |

- いちばん重かったのは道さがしの升（押してから近景までの約半分）、次が地面を描く仕事だった
- 段0 の書き換えの間は、直す前とほぼ同じ。ソフトの描画では画素を塗る仕事が残り、軽くなるのは段を下げたときだけ
- 段0 で1方向に 12秒ずつ歩き続けても、絵の置き場は 204MB で止まる（予算 210MB の内）

## 理由

- 1・2: 上の表のどのやり方も、始める前の組分けと、遊びながらの調整の両方を持ち、いちばん下にも代わりの見せ方を用意している。落ちてから軽くするだけでは、はじめての人が必ず1度落ちる
- 3・5: いちばん重い2つを、軽くするのではなく**無くす**。焼いた板は、細かい組で 2.5MB・軽い組で 1.2MB（全部。1度に読むのは周りの数枚）
- 6: 読み直しは、遊ぶ人から見ると「最初に戻った」と同じ。島の絵だけを作り直せば、開いている板も立っている所も残る

## 捨てた案

- **絵を GPU 用に圧縮した形（KTX2・Basis）にする**（[比べた記事](https://www.donmccurdy.com/2024/02/11/web-texture-formats/)）: 絵の置き場は 1/4〜1/8 になるが、透けた縁のある手描きの絵は荒れが目に付き、変換器（数百KB）を最初に読ませることになり、数百枚の焼き直しと2組の持ち方が要る。予算の内に収まっているうちは入れない
- **GPU の名前の表で組分けする**（detect-gpu をそのまま入れる）: 表の読み込みが要り、iPhone の Safari は GPU の名前を世代ごとに出さない。遊びながらの調整で足りる
- **遊ぶ人に「画質」を選ばせる**: 設定の説明を読ませる（`docs/island-standards.md` §6）。落ちる端末の人は、選ぶ前に落ちる
- **段を上げ下げするたびに描き手を作り直す**: 画面が途切れる。遊びながら替えるのは、作り直しの要らないもの（細かさ・回数・飾りの数）だけにした

## 影響

- 新しい部品: `site/components/game/tier.ts`（段の表・はじめの段・遊びながらの係）、`begin.ts`（起こす・作り直す・続きから）、`grid.ts`（升）、`firstArt.ts`（はじめに要る絵の並び）
- 地面の板は `site/public/game/ground/v4/`、焼く道具は `tools/sprites/groundbake.mjs`。**島の定義か `ground.ts` を変えたら焼き直す。** 忘れると `site/selftest/game_ground_selftest.mjs` が止める
- 見張り: `site/selftest/game_tier_selftest.mjs`（段と作り直しと続きから）、`game_lost_selftest.mjs`、`walk_grid_selftest.mjs`（升が、前の作りの総当たりと同じ）
- `tools/sprites/gamemem.mjs` の `CRASHED=3` は、表紙のままかではなく、段3 で歩けるかを見る
