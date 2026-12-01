# 0030 Google アカウントの表示名と写真を島に出す名前・顔の候補から外し、メール・表示名・写真は合言葉を開いたその場で捨てる

- 日付: 2026-11-29
- 状態: 採用
- 決めた人: あやと（仕様: Google のメールと表示名を絶対に漏らさない）／運営（設計: 名前の候補・合言葉の開きかた・残りの直しかた・見張り）
- 仕様の条: `docs/island-db.md` の `islandUsers`（`name`）と「Google アカウントの字」

## 状況

島は Google でログインする（Firebase Auth の Google の入口）。Firebase Auth の利用者の記録と、
ログインの合言葉（ID トークン）には、**Google アカウントのメール・表示名・プロフィール写真**が
ひとりでに入る。あやとの言葉（2026-11-29）:

> Google のメールアドレスと表示名。いままで持ってなかったと思うし、持つ必要もないと思うけど、
> Firebase Auth に必要なのですね。絶対に漏れないようにしてください

読む所を数えた（2026-11-29。コードと文書だけ。本番の書類と Auth の記録は読んでいない）。

| どこで読むか | 何を | どこへ行くか | 漏れるか |
| --- | --- | --- | --- |
| `functions/src/islandApi.ts` の `whoIs()` | ID トークンの `name`（表示名） | 付箋の書き手（`islandNotes.by`。**公開の掲示板**）・「あやとにだけ送る」の書き手・投げ銭の名前（Stripe・配信のアラート） | **漏れる** |
| `functions/src/islandApi.ts` の `POST /me` | ID トークンの `name` | `islandUsers/{uid}.name`（「島に出す名前」として保存）→ `whoIs()`・本人の画面 | **漏れる**（保存して、上の道へ流れる） |
| `site/lib/auth.tsx` | `User.displayName` / `User.photoURL` | 本人の画面に「（表示名） として島にいます」・名札の見本に Google の写真 | 本人の画面だけ。ただし島の名前・顔の顔で出る |
| `python/admin/functions_log.py` | Functions のログ（何でも） | **公開の Actions のログ**へそのまま写す | 道が開いていた（Functions が書いた字を伏せずに写す） |
| `python/admin/notes_theme.py` | 付箋の `by`（表示名だったことがある） | 公開の Actions のログへそのまま出す | **漏れる**（`apply` で回した回） |

`islandUsers.name` は「**ハンドル > チャンネル名 > Google の表示名**」の順で決まっていた。
チャンネルを結んでいない人には、3番目の表示名がそのまま入る。表示名は本名のことが多いのに、
本人は「島の名前」として出すつもりでそこに書いていない。

メールは、島のコードのどこも読んでいなかった（Firebase Auth の記録と ID トークンの中、
`tokeninfo` の返事の中にあるだけ）。ID トークンを開く所は4か所（`islandApi.ts` に3つ・`tip.ts` の試しの人の印に1つ）で、
表示名を読んでいたのは上の2つ。

## 決定

1. **島に出す名前は「ハンドル > チャンネル名」だけにする。** Google の表示名は候補から外す。
   どちらも無い人は名前を持たない（口は「名無しさん」と呼ぶ。名札には名前を出さない）
2. **島に出す顔は YouTube のアイコンだけ。** Google のプロフィール写真は、画面も口も読まない
3. **ID トークンを開くのは `functions/src/idToken.ts` の1か所（`verifiedClaims()` / `verifiedUid()`）だけにし、
   `const {uid, tipTest} = …` の形で uid と島の印だけを名指しして取り出し、ほかはその場で捨てる。**
   島の印は、島が Admin SDK で自分で付けた custom claim だけ（いまは応援所の試しの人の `tipTest`。決定の記録 0029）。
   呼ぶ側は Google が入れた欄を1つも持たない
4. **チャンネルの無い書類の `name` は読まない。** チャンネルの無い人に YouTube の名前は入らないので、
   在ればそれは Google の表示名の残り。消すのは運営が数を見てから（`python/admin/users_google_name.py`）
5. **メール・表示名・写真は、Firestore にも、公開の面にも、Functions と Actions のログにも書かない。**
   よその仕組みが書いた字を Actions のログへ中継するところは、`logsafe.scrub()` で伏せてから出す
6. **読む所は台帳に載った所だけにする**（`python/google_account_selftest.py`）。台帳に無い読みが増えたら赤

## 理由

- **候補から外す**: 「出すと選んだ人だけ出す」（`showName`）の外で、ログインしたまま付箋を貼っただけの人の
  表示名が公開の掲示板に出ていた。同意（名前を出す）は「島の名前」に対するもので、Google アカウントの名前に
  対するものではない（`docs/island-standards.md` 29.5「同意の範囲を、こちらで広げない」）
- **開いたその場で捨てる**: 「開いた人が uid だけ読むよう気をつける」に預けると、開く所が増えた日に
  気をつけ忘れた1か所から漏れる。開く1か所が uid しか返さなければ、呼ぶ側が何を書いても表示名に届かない（29.1）
- **チャンネルの無い書類の `name` を読まない**: 本番の書類を直す前から、口が表示名の残りを1字も外へ出さない。
  書類を書き換えるのは数を見てから
- **中継を伏せる**: Functions のログを写す道具は「Functions が個人を書いていない限り安全」としていたが、
  その「限り」を守っていたのは Functions の書き手で、写す側ではなかった（29.1）

## 捨てた案

- **表示名を「本人が選べば出す」にする**: 選ぶ画面と同意が1つ増える。島の名前は YouTube の名前で足りている
  （島は YouTube の配信の島で、チャットに出ている名前と同じ名前で立つのが筋）
- **`whoIs()` の中で「表示名と同じなら捨てる」と突き合わせる**: 突き合わせるには表示名を読む。読む所を減らす直しで、
  読む所を残すことになる
- **残りを `POST /me` が来たついでに消す**: 本番の書類を、運営が数を見ないまま書き換えることになる。
  読まない形にしてあるので急ぐ理由が無い
- **Firebase Auth に Google のメールを持たせない作り**（Google の ID トークンを口で確かめて custom token で入れる）:
  今回は作らない。見積もりはこの決定を入れた PR の本文に置いた。uid を変えずに移せるが、ログインの作りを替える大きさになる

## 影響

- 足したもの: `functions/src/idToken.ts`（`verifiedClaims` / `verifiedUid`。`tip.ts` の試しの人の印もここを通す）・`functions/src/youtubeOwner.ts` の `islandName` / `nameWrite`・
  `python/logsafe.py` の `scrub`・`python/admin/users_google_name.py`（残りを抜く道具）・見張り3本
  （`python/google_account_selftest.py`・`functions/selftest/google_account_selftest.mjs`・`python/admin/users_google_name_selftest.py`）と、
  `python/logsafe_selftest.py` の1口
- 変えたもの: `whoIs()`・`POST /me`・`listResidents()` の名前・`site/lib/auth.tsx`（表示名と写真を読まない）・名札の見本の顔・
  `functions_log.py`（伏せてから写す）・`notes_theme.py`（書き手の名前を出さない）・`/privacy`（日英）
- **残りの直し**: `islandUsers` のうちチャンネルが無いのに `name` がある人（2026-09-11 の実測で `islandUsers` は2件。
  その後は応援所でログインする人が増えていて、数は道具が出す）。運営が `users_google_name` を空回しで数え、
  数を見てから `{"apply": true}` で回す。同じ人がログインしたまま貼った付箋の書き手も、同じ回でいまの島の名前に直る
- 毎晩の退避（`python/backup/`）には、直す前の `name` が最長90日残る（`KEEP_DAYS`）。退避は非公開の置き場で、期限で落ちる
