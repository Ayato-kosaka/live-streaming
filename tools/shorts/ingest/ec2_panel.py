"""**EC2 の上で動く。** 配信の watch ページの「文字起こしを表示」の中身を、ログイン済みの Chrome
（列 `ytstudio`）で開いて読み、動画ごとに `<置き場>/<id>.panel.json` に置く（#1811）。

    python3 ec2_panel.py <置き場> <動画ID>…      # 札は呼ぶ側（ec2.py hold ytstudio）が持つ

手元からは `python/stream_panel.py grab` が置いて回して持ち帰る。ここを直接呼ばない。

**なぜこの道か。** 2026-12-10 の夜から、Actions の yt-dlp は Cookie（`YOUTUBE_COOKIES`）が
ログアウトして全部の口がボット確認で断られる。EC2 の IP も Cookie なしでは同じ（ログインしていない
Chrome でも watch ページが `LOGIN_REQUIRED`）。ログイン済みの Chrome なら再生できるが、
字幕（`/api/timedtext`）は、プレーヤー自身が取りに行った返事も中身が 0 バイトだった。
画面の「文字起こしを表示」の欄（`youtubei/v1/get_panel` の返事）だけが字を持っていた。

読むのは**その返事だけ**（Network.getResponseBody）。動画は止め、ほかの操作はしない。
返事の区切りは秒までの時刻（`timestamp`。ms は無い）と字。
"""
import sys, json, time, base64, os
# cdp.py のある場所で起こす（呼ぶ側の stream_panel.py grab が cd してから回す）
sys.path.insert(0, os.getcwd())
from cdp import up, tab

def secs(ts):
    n = [int(x) for x in ts.split(":")]
    s = 0
    for x in n: s = s * 60 + x
    return s

MS_KEYS = ("startMs", "startTimeMs", "timeMs")


def first_ms(o):
    """区切りの中に ms の時刻があれば最初の1つ（2026-12-16 の返事には無かった。秒の timestamp だけ）。"""
    if isinstance(o, dict):
        for k, v in o.items():
            if k in MS_KEYS and str(v).isdigit():
                return int(v)
            r = first_ms(v)
            if r is not None:
                return r
    elif isinstance(o, list):
        for v in o:
            r = first_ms(v)
            if r is not None:
                return r
    return None


def items(d):
    out = []
    def walk(o):
        if isinstance(o, dict):
            if "timelineItemViewModel" in o:
                v = o["timelineItemViewModel"]
                for c in v.get("contentItems") or []:
                    seg = c.get("transcriptSegmentViewModel")
                    if seg:
                        ms = first_ms(v)
                        out.append({"ts": seg.get("timestamp") or v.get("timestamp") or "0:00",
                                    "ms": ms, "text": seg.get("simpleText", "")})
                return
            for x in o.values(): walk(x)
        elif isinstance(o, list):
            for x in o: walk(x)
    walk(d)
    return out

out_dir, ids = sys.argv[1], sys.argv[2:]
up("ytstudio")
t = tab("ytstudio", new=True)
t.call("Network.enable", maxResourceBufferSize=80_000_000, maxTotalBufferSize=300_000_000)
for vid in ids:
    t.go(f"https://www.youtube.com/watch?v={vid}", wait=8)
    meta = t.js("""(() => { const p = document.getElementById('movie_player'); const r = (p && p.getPlayerResponse && p.getPlayerResponse()) || {};
      try { p.pauseVideo(); } catch(e) {}
      const tr = (((r.captions||{}).playerCaptionsTracklistRenderer||{}).captionTracks||[]).map(x => [x.languageCode, x.kind||'']);
      return {status: (r.playabilityStatus||{}).status, tracks: tr, title: (r.videoDetails||{}).title, len: +((r.videoDetails||{}).lengthSeconds||0)}; })()""") or {}
    if meta.get("status") != "OK":
        print(f"{vid} NG 再生できない（{meta.get('status')}）", flush=True); continue
    t.events.clear()
    t.js("""(async () => {
      const ex = document.querySelector('#description-inline-expander #expand, tp-yt-paper-button#expand'); if (ex) ex.click();
      await new Promise(r => setTimeout(r, 1500));
      const b = document.querySelector('ytd-video-description-transcript-section-renderer button'); if (b) b.click(); })()""", await_promise=True)
    rid, body, end = None, None, time.time() + 60
    while time.time() < end and body is None:
        time.sleep(1); t.js("1")
        for ev in t.events:
            m, p = ev.get("method"), ev.get("params", {})
            if m == "Network.responseReceived" and "get_panel" in p["response"]["url"]:
                rid = p["requestId"]
            if m == "Network.loadingFinished" and rid and p.get("requestId") == rid:
                r = t.call("Network.getResponseBody", requestId=rid)
                body = base64.b64decode(r["body"]).decode() if r.get("base64Encoded") else r["body"]
                break
    if not body:
        print(f"{vid} NG 文字起こしの欄が開かない", flush=True); continue
    segs = items(json.loads(body))
    last = secs(segs[-1]["ts"]) if segs else 0
    print(f"{vid} OK 区切り {len(segs)}・字 {sum(len(s['text']) for s in segs)}・最後 {segs[-1]['ts'] if segs else '-'}"
          f"（長さ {meta['len']}秒）・ms {'あり' if segs and segs[0]['ms'] is not None else 'なし'}・字幕 {meta['tracks']}・続き {body.count('continuationCommand')}", flush=True)
    json.dump({"video_id": vid, "title": meta.get("title"), "len": meta.get("len"), "tracks": meta.get("tracks"),
               "segments": segs}, open(f"{out_dir}/{vid}.panel.json", "w"), ensure_ascii=False)
t.go("about:blank", wait=1)
