"""列（lane）の順番待ち。前の列が映像の住所をもらい終わるまで待つ（`thumbs_batch.yml` だけが呼ぶ）。

同じ YouTube のログインを2か所から同時に使うと、片方が無効になることがある（`docs/clip-download.md`）。
撮影は何台並べてもよいが、Cookie を使う段だけは1台ずつにする。前の列は、起こした側が印（after）で渡す。

    AFTER=<前の列の印> python3 tools/thumbs/turn.py
"""
import json, os, subprocess, sys, time

STEP = "住所をもらう"  # この名前の段が済めば、次の列の番
COOKIE = {"clip_fetch.yml", "stream_transcripts.yml", "yt_comments_pull.yml", "shorts_ingest.yml", "rebake.yml", "schedule_fetch_chat.yml", "tips_after_doneru.yml"}
R = "repos/" + os.environ["GITHUB_REPOSITORY"]


def gh(p):
    try: return json.loads(subprocess.run(["gh", "api", f"{R}/{p}"], capture_output=True, text=True, check=True, timeout=60).stdout)
    except (subprocess.SubprocessError, ValueError): return {}


def over(jobs):
    """前の列の段の並びから、Cookie の段が済んだか"""
    return any(j.get("status") == "completed" or any(s["name"].startswith(STEP) and s["status"] == "completed" for s in j.get("steps", [])) for j in jobs)


def main(after, limit=45 * 60):
    t0 = time.time(); rid = None
    while time.time() - t0 < limit:
        if after and not rid: rid = next((r["id"] for r in gh("actions/workflows/thumbs_batch.yml/runs?per_page=60").get("workflow_runs", []) if after in r["display_title"]), None)
        if not after or rid and over(gh(f"actions/runs/{rid}/jobs").get("jobs", [])):
            busy = gh("actions/runs?status=in_progress&per_page=100").get("workflow_runs")
            if busy is not None and not any(r["path"].split("/")[-1].split("@")[0] in COOKIE for r in busy): print(f"自分の番（{time.time() - t0:.0f}秒待った）"); return
        time.sleep(20)
    sys.exit("順番が来ないので、Cookie を使わずに終わる")


if __name__ == "__main__": main(os.environ.get("AFTER", ""))
