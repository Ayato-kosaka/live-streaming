# 0042 共有リンクで来たショートの素材は、Actions で撮影の素材の ID に載せ、音は名指したものだけ残す

- 日付: 2026-12-02
- 状態: 採用
- 決めた人: あやと（仕様: 2026-12-02-nightlife-myturn は音を残す）／運営（設計: 載せる道・ID の作りかた・音の窓の形）
- 仕様の条: `docs/card-import.md` 3章の mode の表（`footage-take`）・7章「素材だけの回」

## 状況

- 共有リンクの素材（[0041](./0041-footage-only-share-links.md)）は `uploads/<回>/`（30日で消える）に在り、目録しか無い。
- 書き出しの道具は、撮影の素材を台帳 `shorts/footage/index.json` の ID でしか呼べない（私有の置き場 `footage/<sha256>`・音なしの作業用。#1441・帳面 F-094）。
- 台帳に載せる道は `footage.py pull`（Google フォトのアルバムを作業箱に落とす）だけだった。作業箱のディスクは小さく（2026-12-02 に空き約500MB）、重い処理は Actions で回す（`island-standards.md` §19）。

## 決定

- mode `footage-take`（`card_import.yml`）が、目録の素材を1本ずつ落として、`footage.py` の pull と同じ組の**音なしの作業用**と一覧の絵を作り、`footage/<sha256>` に置いて手元から消す。台帳の行（公開の欄だけ）は作業枝の `shorts/footage/<回>.take.json` に置き、作業箱の `footage.py take` が台帳に足す。作業箱には素材を落とさない。
- ID は `f` + sha256(`upload:` + 元の中身の sha256) の頭9桁。同じ中身は回をまたいでも1つの ID。
- 音を残すのは、あやとが名指した素材だけ（`--audio`）。音なしの ID とは別に、**音つきの窓**（h264 30コマ/秒・AAC。`index.json` つき mp4。地図の窓と同じ形）として渡す。

## 理由

- 書き出しの側（`remote.py` の `footage_row`・`copy_footage`）を変えずに、共有リンクの素材が同じ ID で呼べる。
- 撮影の素材の音を使わない決まり（F-094）を崩さない。音の要る1本は、配信の窓と同じ扱いの「窓」で渡す。

## 捨てた案

- 作業箱で `pull` と同じく落として `stash` で上げる: 作業箱のディスクに収まらない。
- 撮影の素材に音つきを許す: `footage_guard` の守りを外すことになり、ほかの素材の音が紛れ込む。

## 影響

- `card_import.yml` の mode に `footage-take`、入力に `audio` が増える（ワークフローを触るので手で配る）。
- `tools/shorts/footage/footage.py` に `take` が増える（ショートの枝）。
