"""いま配信中のチャットに、**チャンネル「あやと島案内鳥」として**渡された行を書く。

    script: guide_say
    args:   {"lines": ["1行目", "2行目"]}                 … 下見（書かない）
            {"lines": ["1行目", "2行目"], "apply": true}  … 書く

Functions の `sayOnLiveAsGuide`（`functions/src/liveChat.ts`）と同じ決まり:
**配信を探すのはあやとの鍵、書くのだけ案内鳥の鍵。** あちらは投げ銭のときにしか
呼ばれないので、あやとに「案内鳥でコメントして」と頼まれたときの入口がここ。

- 書く前に、鍵のチャンネルの名前が「あやと島案内鳥」の1つだけかを確かめる
- 配信していなければ1行も書かずに 1 で終わる
- 断られたら、そこで止める。**書き直さない**（同じ字が2回出るのを避ける）
- 鍵の値はログに出さない。入力の字は公開のログに残るので、視聴者さんの名前を入れない
"""

import json
import os
import time
import urllib.error
import urllib.request

from _fs import args, log, notice
from guide_token import CHANNELS_URL, GUIDE, TOKEN_URL, _get, _post

API = "https://www.googleapis.com/youtube/v3/"
#: YouTube のチャットの1行の上限（絵文字は2つと数える）
LIMIT = 200
MAX_LINES = 3


def width(s: str) -> int:
    """UTF-16 で数えた字数。"""
    return len(s.encode("utf-16-le")) // 2


def access(refresh_env: str) -> str:
    """refresh token から札を取る。"""
    at = _post(TOKEN_URL, {
        "refresh_token": os.getenv(refresh_env) or "",
        "client_id": os.getenv("YOUTUBE_CLIENT_ID") or "",
        "client_secret": os.getenv("YOUTUBE_CLIENT_SECRET") or "",
        "grant_type": "refresh_token",
    }).get("access_token")
    if not at:
        raise RuntimeError("札が空")
    return at


def insert(bearer: str, chat: str, text: str) -> None:
    """チャットに1行書く。"""
    body = {"snippet": {"liveChatId": chat, "type": "textMessageEvent",
                        "textMessageDetails": {"messageText": text}}}
    req = urllib.request.Request(
        API + "liveChat/messages?part=snippet", data=json.dumps(body).encode(),
        headers={"Authorization": "Bearer " + bearer, "Content-Type": "application/json"})
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            r.read()
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"HTTP {e.code}") from None


def main() -> int:
    a = args()
    lines = a.get("lines")
    if (not isinstance(lines, list) or not 1 <= len(lines) <= MAX_LINES
            or not all(isinstance(x, str) and x.strip() and width(x) <= LIMIT for x in lines)):
        log.error("lines は1〜%d行、1行 %d字までです", MAX_LINES, LIMIT)
        return 1
    said = 0
    try:
        guide = access("YOUTUBE_GUIDE_REFRESH_TOKEN")
        names = [((i or {}).get("snippet") or {}).get("title")
                 for i in _get(CHANNELS_URL, guide).get("items") or []]
        if names != [GUIDE]:
            log.error("鍵のチャンネルが「%s」の1つではありません。書きません", GUIDE)
            return 1
        live = _get(API + "liveBroadcasts?part=snippet&broadcastStatus=active",
                    access("YOUTUBE_REFRESH_TOKEN")).get("items") or []
        chat = live[0]["snippet"].get("liveChatId") if live else None
        if not chat:
            log.error("いま配信していません。書きません")
            return 1
        if a.get("apply") is not True:
            notice(f"下見: 配信中。{len(lines)}行を書けます")
            return 0
        for n, text in enumerate(lines):
            if n:
                time.sleep(4)
            insert(guide, chat, text)
            said += 1
    except (RuntimeError, OSError) as e:
        log.error("止まりました（%s）。書けたのは %d / %d 行", e, said, len(lines))
        return 1
    notice(f"{GUIDE} として {said}行 書きました")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
