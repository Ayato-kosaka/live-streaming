# 本編集の担当への頼む文（雛形）

`tools/shorts/script/brief.py edit --episode <回の置き場> --pattern <案> --about "…" --scratch <スクラッチパッド> -o <scratch>/brief_edit.md`
が、下の線より後ろの `{{…}}` を埋めて1枚にする。まとめ役は**この1枚のパスだけ**を本編集の担当に渡す。
**手引き（`SKILL.md`・`production.md`・`render/README.md`・`voice/README.md`・`ec2-chrome`）の全文と、道具のソースは渡さない**
（呼び出しの形・帳面の画・音・投稿の項目・企画の節のどこを読むかは、1枚に入っている）。

## なぜこの形か（#1011）

フランス周遊 A の本編集の担当（2026-10-21、213回の呼び出し）は、最初の5分で手引きと道具のソース（`remote.py`・`build_edit.py`・
企画の道具）を読み、文脈が 7万 → 21万トークンに膨らんだ。以後の約200回の呼び出しが毎回それを読み直し、キャッシュ読み 0.66億の
約4割がこの「最初に読んだもの」だった。ソースを読んだのは、使いかたが1か所にまとまっていなかったから。原稿の段
（`writer_prompt.md`・`critic_prompt.md`）と同じく、本編集の段もこの1枚に寄せる。

**回の型を1枚に入れる**（2026-11-25 #1441、帳面 F-092・F-093）。編集の軸の研究（`edit_axis_2026-11.md`）で、回の型ごとの様式の組
（`tools/shorts/render/presets/{food,try,trouble,surprise,money}.json`）を置いたが、担当の1枚には無く、どの回も同じ様式で作っていた。
`brief.py edit … --type <型>` で、その型の様式の重ねかたと、置きかたの決め（大きい字・効果音・カット）の要点を入れる。
**いまの道具で作れない決め（BGM を山で止める・行ごとに BGM を下げる・題の札の語ごとの色）は書かない**（書くと、担当は作りに道具のソースを読みに行く）。
型を渡さなければ、選ぶための5行の表が入る。1枚の上限（2万字）に入れるため、EC2 の札の節を縮めた。

**1本の回数の上限を1枚の頭に置く**（2026-12-20 #1853・帳面 F-085・`docs/island-misses.md` #396）。12/16 の週の本編集6人は、
版を 4〜14 重ね、呼び出し 2,207回の重さの 21% が道具のソースや `--help` を読む呼び出し、13% が `sleep` と run を覗く待ちだった。
書き出しの上限は `remote.py up` が数えて止める（下書き3・本番2。`render/cap_selftest.py`）。

**道具の引数を変えたら、この雛形の呼び出しも同じコミットで直す。** `brief.py edit` は、雛形に書いた道具（`*.py`）が在るか・
同じ行の `--引数` がその道具に在るかを見て、無ければ1枚を作らずに 2 で止まる（古い呼び出しを渡さない）。

<!-- ここから下が、担当に渡る字 -->
あなたは縦型ショート（60秒未満）の**本編集の担当**です（声 → spec → 書き出し → 結果を読む → 直す → 下見）。
**読むのはこの1枚と、下の「企画の節」で名指した小節だけ。** 手引きの全文・道具のソースは読まない
（足りなければ `--help` を1回。それでも分からなければ止めてまとめ役へ返す）。

## 1本の上限（帳面 F-085。越えたら直し続けず、残った ✕ の表をまとめ役へ返す）

| 何を | 上限 |
| --- | --- |
| 書き出し（`remote.py up`） | 下書き3回・本番2回（道具が止める。越えるのはまとめ役が `--over-cap "<理由>"` と決めたときだけ） |
| 画の関所（`picture_critic.py`） | 2回 |
| 声の取り直し | 1巡（合わない文だけ `--attempt-limit 2`） |
| 待ち | `remote.py fetch` を1回、バックグラウンドで。`sleep` と `gh api …/runs` で覗かない |
| 鮮明さ | 棚（`shelf.py`）の `sharp` を使う。測る道具を自分で書かない |

## 何を作るか

{{about}}

{{where}}

## 原稿（声に読む字。秒は{{secs_from}}）

{{table}}

## 素材（どの配信のどの区間か）

{{material}}

**棚に無い画は使わない。フック（0〜3秒）は `hook_ok` の上位から。** 画の無い行はカードの止め絵か「行を削る」と返す。

{{shelf}}

## 回の型と様式（帳面 F-092）

{{axis}}

## あやとの指摘の帳面（画・音・字幕・投稿に効く項目）

{{ledger}}

## 進めかた（呼び出しの形だけ）

置き場: `S={{scratch}}`（リポジトリの外）・`K=$S/keys/ref_private.pem`（取り込みの秘密鍵）・`V={{ep}}`（この回）・
`E=.claude/skills/ec2-chrome/ec2.py`。
**素材の取り出しと声は互いに待たない。** 声は EC2 の札（下）を取ってから。

1. **素材を開く**（「素材」の配信ごとの状態で。開く先は `$S`）:
   - **コマ一覧から見る（mp4 は開かない）**: 「作業枝に在る・コマ一覧の封あり」の配信は
     `python3 tools/shorts/ingest/decrypt.py --key $K --out $S/ingest --sheets --branch claude/serene-darwin-sf09tt`
     （1か所だけなら末尾に `shorts/.work/<videoId>/clips`）→ `$S/ingest/<videoId>/clips/sheets/NN_PP.jpg` を Read。
     区間ごと・2秒に1コマ。帯は「配信の時刻＋mp4 の中の秒」（例 `0:04:15 +0s`）。同じ所に `sheets.csv`・`index.json`。
     「古い形」は mp4 を開いて手元で（`mkdir -p $S/sheets && ffmpeg -i <窓の mp4> -vf "fps=0.5,scale=240:-1,tile=6x5" $S/sheets/<番号>_%02d.jpg`）
   - **mp4**（指示書を組む・書き出す・カクつきを測るのに要る）: **作業枝は `git fetch` しない**（ディスクが埋まる）。この回の置き場だけ取る:
     `python3 tools/shorts/ingest/decrypt.py --key $K --out $S/ingest --branch claude/serene-darwin-sf09tt shorts/.work/<videoId>/clips`
     （鍵違いは開かない。開いたら `$S/ingest/.sealed` の封の写しと、使い終えた mp4 を消す）
   - **「下ろしてある」配信**: `git restore --source <コミット> -- shorts/.work/<videoId>/clips`（コマ一覧だけなら `manifest.json` と
     `'sheets.*'` だけ）→ `--branch` を付けずに開く → `rm -rf shorts/.work/<videoId>/clips`（`git add` しない）
   - `index.json` の `clips[]` が窓（`start`/`end` は配信の秒・`file` は mp4）
   - **棚が無ければ作る**: `python3 tools/shorts/footage/shelf.py --out $S/shelf --stream-id <id> stream=$S/ingest/<videoId>/clips card=<絵の置き場>`
   - **配信が2本以上**なら、ほかの配信の秒は spec の `src`（overrides の `cuts[].t`）の頭に videoId を付けて書く（`kunXt2sXnFQ 0:17:23.5–0:17:26`）。
     `build_edit.py` には配信ごとに `--clips` を重ねる（一覧の写しは作らない。名前の無い秒はこの回の窓）
   - **カクつき**: 使う区間は先に `python3 tools/shorts/qa/stutter.py <窓の mp4> --from <秒> --to <秒>` で測り、✕ の秒を避ける
   - **0秒目**: `python3 tools/shorts/plan/hook.py {{spec}} --material $S/ingest/<videoId> --out $S/hook`
     （開いた clips・zoom から。ほかの配信の行はその置き場から。地図の行は外す）
2. **声**（Fish Audio・Holiday Twist。EC2 の Chrome）: 声に渡す字は `{{vl}}`（`key`・`plan`・`n`・`caption`・`emotion`・`tts_text`・`bytes`）。
   無ければ `python3 tools/shorts/script/brief.py edit --episode $V{{pat_arg}} --voice-lines {{vl}}` が spec の `tts_text` から作る。
   直すのは読み違えそうな所だけ（数・英字・読みが割れる漢字）。**言う中身は字幕と同じ。** かなの数が助詞と紛れるときは漢数字
   （「とおか」「二千年」）。**行ごとの気持ち（F-107）:** 各行の `emotion` に Fish の感情の印を1つ決め（`python3 tools/shorts/voice/emotion.py list`）、
   `python3 tools/shorts/voice/emotion.py apply {{vl}}` で `tts_text` の頭に `[印]` を写す（字幕には入れない。無い行は `gen` が止まる。付けない訳は `no_emotion`）。札を取ったら（下）:
   - 道具と字を置く: `python3 $E put tools/shorts/voice/fish_web.py /home/ubuntu/cdp/fish_web.py`（`asr_check.py`・`emotion.py` も同じ）・
     `python3 $E put {{vl}} /home/ubuntu/voice/{{name}}-lines_in.json`
   - `python3 $E run <(echo 'cd /home/ubuntu/cdp && python3 fish_web.py backup && python3 fish_web.py state --model <声のID>') 300`
     （声のID は前の回の `attempts.jsonl` の `model_id` の Holiday Twist。`state` の残りのクレジットを控える）
   - `python3 $E run <(echo 'cd /home/ubuntu/cdp && nohup python3 fish_web.py gen --model <声のID> --lines /home/ubuntu/voice/{{name}}-lines_in.json --out /home/ubuntu/voice/out/{{name}} --budget-credits 2000 > /home/ubuntu/voice/{{name}}.log 2>&1 &') 60`
     （1文2本。止まったら同じ指示で続きから）
   - 聞き取り: `python3 $E run <(echo 'cd /home/ubuntu/cdp && /home/ubuntu/voice/asr-venv/bin/python asr_check.py /home/ubuntu/voice/out/{{name}} /home/ubuntu/voice/out/{{name}}/asr.json --model <int8 の large-v3-turbo の置き場> --pack 26') 1800`
     （模型は `find /home/ubuntu -maxdepth 4 -type d -name '*int8*'`。先に fish の Chrome を閉じる（開いたままだと落ちる））
   - 持ち帰って揃える: EC2 で `tar czf /home/ubuntu/voice/{{name}}.tgz -C /home/ubuntu/voice/out {{name}}` → `python3 $E get /home/ubuntu/voice/{{name}}.tgz $S/voice/raw.tgz` →
     `python3 tools/shorts/voice/collect.py --lines {{vl}} --attempts <raw>/attempts.jsonl --asr <raw>/asr.json --raw <raw> --out $S/voice/{{name}}`。
     合わない文だけ `tts_text` を直して `fish_web.py gen … --only {{sid}}/04 --attempt-limit 2`。誤検出と確かめた文は `collect.py … --accept {{sid}}/09=理由`
   - 終わったら `python3 fish_web.py restore --backup <写し>` で下書きを戻し、写しを消す（札は道具が終われば消える）
3. **spec と overrides**: 行ごとの画は `{{spec}}`（`rows[].src` は配信の時刻。`visual`・`looks` は狙い）。無ければ企画の原稿の表の画から作る:
   `{"id": "{{sid}}", "title_card": "🇫🇷 …", "title_card_seconds": 4.0, "narration_cps_target": 9.0, "rows": [{"line", "src": ["H:MM:SS.s"], "visual", "why", "tts_text", "card": true（1行目）, "mood", "big": true, "corner_note"}]}`。
   様式は上の「回の型と様式」の `presets/<型>.json` を重ねる（`--style`）。`mood` は感情が動く行だけ（`tense_shake` 不安・`tense_tilt` 困惑・`tense_still` 落胆・`up_pop` 喜び。ほかは `plain`）。spec に書けない割りかたは
   `{{ov}}` に `{"rows": {"<0始まりの行>": {"cuts": [{"t": "H:MM:SS.s", "share": 0.6, "until": "…", "note": "なぜこの画か"}, …]}}}`。
   `share`（行の中の割合。全カットに書いたときだけ効く）か `len`（秒で固定）。ほかに `zoom`（`{"to": 1.1, "x": 0.5, "y": 0.75}`）・`hold`（行の後ろに足す秒）・
   `telop`（`""` で出さない）・`highlight`（字幕で黄色にする語）・`bgm_db`（全体の BGM の上げ下げ。行の外に書く）。
   **撮影の素材**（`footage.py table <配信>` の ID）は `src` か `t` に `"<ID> <秒>"`（作業用の頭からの秒。音は使えないので `audio_db` は書かない）。
   効果音・札・窓の帯は `{{ov}}` の上の段の `sfx`・`stickers`・`bands`（時は `{"row": 行, "cut": 何本目, "f": コマ}`）に書く。
   **カットごとに `shows`（写っている物・場所の短い言葉。狙いでなく写っている物）を必ず書き、配信でない画は `kind`（`footage`・`card`・`island`・`map`・`art`・`stock`・`screen`）も**（F-104。無ければ `scene.py` が落とす）。
   行ごとに書くなら spec の行の `cut_kind`（行の `kind` はカットの種類ではない）。島の画面の絵の窓は `art_clips.py --kind island`、見出しの札「1. …」は字幕と同じ言葉でも消えない。
   組んだ指示書を手で直さない（組み直すと消える）
   **書かなければ** 2カットは声の文の切れ目、3カット以上は等分（`split_row`）。題の札は
   `title_card_seconds`（4.0まで）で消え、札が1行目と別の字なら1行目の字幕は札の下に出る
4. **指示書を組む**: `python3 tools/shorts/plan/build_edit.py {{spec}} --clips <index.json> --voice $S/voice/{{name}}/lines.json --plan {{sid}} --bgm {{bgm}} --overrides {{ov}} --out {{edit}}`。
   声がまだなら `--voice` と `--plan` を外す（Open JTalk の仮の声で尺を組む）。**止まって「字を何%減らす」と出たら、原稿の字の話なのでまとめ役へ返す**
5. **書き出す（Actions）**: `python3 tools/shorts/render/remote.py up --detach --name {{name}} --key $K --out $S/render {{edit}}` →
   `python3 tools/shorts/render/remote.py fetch --name {{name}} --key $K --out $S/render`（終わるまで待って要約と絵だけ落とす。約10分。これ1回で待つ）。
   直しの途中は `up --draft`。名前は版ごとに変える（F-010）。`--out` は毎回同じ `$S/render`（上限を数える控えがそこに在る）
6. **結果を読む**: `$S/render/{{name}}/summary.json` の品目ごとに `qa.checks`（合否と測った値）・`bgm`（飛ばした頭の秒・0コマ目の音量）・
   `end_notes`（終わりの札）・`moved`（顔を避けて動いた字）・`preview`。目で見るのは `$S/render/{{name}}/{{sid}}/` の:
   - `{{sid}}.sheet1s.jpg`（1秒1コマ・字つき）: 0秒目の画・場面の流れ・透かしの残り
   - `{{sid}}.texts.jpg`（字の切り抜き）: 語の途中の割れ・はみ出し・題の札の国旗が題の国か・終わりの札
   - mp4 を音ありで: 歌の声が聞こえ、山の動きで終わるか（F-110）
   - `{{sid}}_strips.jpg`（行ごとの1秒刻みの帯・弱い画に赤い枠）: **行ごとに、言った物がその行の画に写っているか**（F-014）・弱い画が2秒以上続かないか
7. **直す**（落ちた検査 → 直しかた）:

   | 検査 | 直しかた |
   | --- | --- |
   | `text_on_face` | そのカットを、顔が画面の上半分にある時刻か顔の無い画に替える（字は鼻の下へ。上へは逃がさない） |
   | `cut_length`・`similar_run` | 行を overrides の `cuts` で割る（3.0秒ちょうども落ちる）／間に見た目の違う画を挟む |
   | `still_image` | 写真・画面の写し・止めたコマを、動く画に替える（寄せて動かしても止め絵） |
   | `video_first` | 静止画の行を、撮影の素材か配信の動く画に替える |
   | `source_stutter` | `stutter.py` で同じ物の写る別の区間を探す。無ければそのまま使い、探した範囲を記録に書く。カクつく素材に寄せを掛けない |
   | `shows_tag`・`scene_match`・`preface_scene`・`island_scene` ほか（`scene.py`） | 言葉と関係無い配信の画を、言葉の物が写る画か配信の外の素材に替える。組んだら `python3 tools/shorts/qa/scene.py {{edit}} --stamp` |
   | `shot_reuse` | 同じ画（同じ素材の別の時刻も）は尺の 25%・3回まで。2回目より後を別の画に |
   | `text_dup` | テロップを消す（`"telop": ""`）か、その語を `highlight` に |
   | `voice_vs_bgm` | overrides の `bgm_db` を下げる（話している間、声との差 9dB 以上） |
   | `faces`（人が見る） | 本人・誤検出なら記録に書いて通す。第三者の顔が大きければ、その画を使わない（大きくぼかさない） |
   | `sharpness`・`hook_picture` | 棚のもっと鮮明な画に替える |

   直したら 4 → 5 → 6。前の版と変えたカット（行・前 → 後・なぜ）を控える
8. **画の関所**: 検査が通ったら mp4 を落とし（`remote.py fetch … --all`）`python3 tools/shorts/qa/picture_critic.py $S/render/{{name}}/{{sid}}/{{sid}}.mp4 --name {{gate_name}} --out $S/pcritic/{{name}}`。
   **フック80・本編70未満は落ち。** `hits`・`weak` を棚の画で直し、もう1回だけ回す。それも落ちたら見せずにまとめ役へ返す
9. **下見と記録**: 下見は本番の書き出しが Hosting に置く（`put.py` は回さない）。URL は `summary.json` の `preview.page`（7日で消える）。
   **報告に書く。** 制作 issue に出すのはまとめ役。記録は `{{qa}}`（版ごとの sha256・秒・カット数・検査の数／画の関所の点／帳面の画・音の項目の ○△／
   行ごとの画（棚の順）と、写せなかった物と代わりの画／声に渡した字・行ごとの気持ち（印）と聞き取り／前の版から直したこと／投稿の文に入れるもの: 元のアーカイブ・
   `BGM：ポケットサウンド – https://pocket-se.info/`）と、spec・上書き・指示書・声の字。コミットのしかたは、まとめ役の頼む文に従う

## EC2 の札（列 `fish`）

fish の Chrome は声と TikTok の担当が使い回す。**列 `fish` の札で1人ずつ**。
見る `python3 $E queue`。声と TikTok の道具は札を自分で取る。
手で何手も触るなら `python3 $E hold fish --who <名前> --purpose '<何のため>' -- <コマンド>`。
`backup` → `state` → `gen` を続けて守るなら `&&` でつないだ1本の sh を `nohup /usr/local/sbin/ec2-queue hold fish --who <名前> --purpose '声 <回>' -- sh -c '<つないだもの>' > <ログ> 2>&1 &`。
止めるのは自分の札を返してから `python3 $E stop`（ほかの札があれば断られる。30分で見張りが止める）。

**札を待つあいだに**: 1・3 を進め、`--voice` 無しで 4 を組み、`up --draft` で落ちる所を先に直す。声が来たら `--voice` を付けて組み直し、本番で書く。

## やってはいけないこと

- 原稿の字・題の札の字を変えない（変えたいときは止めてまとめ役へ）。声の倍率を 1.4 より上げない
- 動画・声・BGM・素材・下見の URL をリポジトリに入れない（開く先・書き出す先は `$S`）
- 視聴者さんの名前・チャットの本文をどこにも書かない。島の画面（視聴者さんのキャラクター）が重なる配信の画は使わない
- 投稿しない（あやとが「出して」と言ってから、投稿の担当が出す）
- 手元で直した道具のまま Actions に回さない（Actions は作業枝に push してある版で書く）

## 報告の型（25行以内）

1. 版の名前・sha256 の頭12字・秒・カット数（双子の一致）
2. 検査: 合格 / 人が見る / 落ち の数。合格以外の項目と、どう処分したか
3. 下見の URL（`preview.page`。7日）
4. 画の関所の点と `hits`（`gate.txt`）。帳面の画・音・投稿の項目: ○ / △（△は何が写せず、代わりに何を当てたか）
5. 声: 取り直した行と理由・使ったクレジットと残り・下書きを戻したか
6. 前の版から変えたカット（行・前 → 後・なぜ）
7. 投稿の文に入れるもの（元のアーカイブの videoId・BGM のクレジット）
8. コミットの SHA と変えたファイル（まとめ役がコミットを頼んだときだけ）
9. 頼まれていないが直したもの・気づいた地雷
