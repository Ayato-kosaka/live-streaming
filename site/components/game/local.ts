/**
 * **確かめる道具だけが使う入口（`?gamemock=`）は、手元の配りでだけ開く。**
 *
 * 道具は書き出し（`tools/build.sh`）を `python3 -m http.server` で 127.0.0.1 に配ってから開く
 * （確かめの録画など）。本番の面で URL に足しても、ログインしていない人が見本の口で遊べたり
 * （0051 決定2・3 の外）しないように、開くかどうかをここ1つで決める。
 */

const LOCAL_HOSTS = new Set(["127.0.0.1", "localhost"]);

/** 手元の配り（127.0.0.1・localhost）で開いているか */
export function onLocal(): boolean {
  return typeof window !== "undefined" && LOCAL_HOSTS.has(window.location.hostname);
}

const param = (k: string) => (onLocal() ? new URLSearchParams(window.location.search).get(k) : null);

/** 見本の口の字（`?gamemock=` の値。`mock.ts`）。手元の配りでなければ、付いていても null */
export const mockFlagOf = (): string | null => param("gamemock");

/** 確かめの台が見ているか（どちらの版の見本でも）。音と合図の記録（`window.__snd`・`window.__act`）は、このときだけ残す */
export const watched = (): boolean => param("gamemock") !== null || param("v4mock") !== null;

/**
 * この端末に残す鍵。**見本の口で遊んだ分は、本物の島の「見た」と分けて残す**
 * （見本で案内を進めた・工事を見た端末が、本物の島で案内や工事を飛ばさないように）
 */
export const storeKey = (key: string): string => (mockFlagOf() !== null ? `${key}:mock` : key);
