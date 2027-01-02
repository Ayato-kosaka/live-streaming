#!/usr/bin/env python3
"""映像の口の診断（Actions の中だけ）。動画ごと・口ごとに、どの形式が読めるかを1行で出す。URL と Cookie は出さない。

    python3 tools/thumbs/probe.py <動画ID…>
"""
import json, subprocess, sys, urllib.error, urllib.parse, urllib.request
import frames


def hit(url, head, rng):
    try: return urllib.request.urlopen(urllib.request.Request(url, headers={**head, **({"Range": rng} if rng else {})}), timeout=20).status
    except urllib.error.HTTPError as e: return e.code
    except OSError as e: return type(e).__name__


def one(C, vid, client):
    p = subprocess.run([a for a in C.base_args(client) if a != "--no-warnings"] + ["--skip-download", "-J", C.source_url(vid)], capture_output=True, text=True, timeout=150)
    warn = [l[:150] for l in p.stderr.splitlines() if "http" not in l][:4]
    if p.returncode: return f"{vid} {client}: 出ない {warn or p.stderr[-150:]}"
    d = json.loads(p.stdout); out = []
    for f in d["formats"]:
        if f.get("vcodec") in (None, "none") or (f.get("height") or 0) not in (360, 720, 1080): continue
        u = f["url"]; q = dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(u).query)); h = f.get("http_headers") or {}
        out.append(f"{f['format_id']}/{f['protocol']}{'/pot' if 'pot' in q or '/pot/' in u else ''}{'/c=' + q['c'] if 'c' in q else ''}={hit(u, h, 'bytes=0-1023')},{hit(u, h, None) if 'm3u8' in f['protocol'] else hit(u, h, 'bytes=0-')}")
    return f"{vid} {client}: {d.get('live_status')} {d.get('availability')} | " + " ".join(out[:14]) + (f" | 注意 {warn}" if warn else "")


if __name__ == "__main__":
    C = frames.clip()
    for v in sys.argv[1:]:
        for c in C.CLIENTS:
            try: print(one(C, v, c), flush=True)
            except Exception as e: print(v, c, type(e).__name__, flush=True)
