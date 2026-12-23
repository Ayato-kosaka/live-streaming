/**
 * 島が持つ、端末の「戻る」の段。
 *
 * 段は名前で重なる。下から「近景」（`near`。島に降りているあいだ）と「重ね」（`overlay`。メニューと板）、その上に、
 * 会話（`talk`）・物語の板（`story`）・板の中で開いた詳しい板（`inner:…`。`v4/ui/inner4.tsx`）。**戻るは、いま見えている
 * いちばん上のものだけを閉じる**（前は会話・思い出・品の詳しい板が段を持たず、戻ると島ごと表紙へ出ていた）。
 * 1つの段は履歴の1段にあたり、戻るでいちばん上の段だけを閉じる:
 *   - 近景で板を開いている → 戻るで板だけ閉じる → もう一度戻るで全景へ（ページの外へは出ない）
 *   - 全景には段が無い → 戻るはふつうにページを離れる
 *
 * 同じ名前の段がいちばん上にあれば、持ち手を足すだけで積み直さない（板どうしの切り替え・メニューの
 * タイルから板へ移るとき。持ち手が替わるだけ）。戻る以外で段の持ち手が全部離れたら、積んだ段を自分で
 * 戻す（次の戻るで1つ下の段、または前のページへ出られるように）。持ち手が離れてから戻すまでを1拍待つのは、
 * 同じ描画でメニューが閉じて板が開くとき、段を渡すため。
 *
 * 履歴の状態には、その段の深さ（下から1・2…）を書く。自分で戻した（`history.go`）ぶんの popstate は
 * 数えて読み捨て、その間に積まれた段は、戻りきってから積む（戻る途中で積むと、戻り先がずれる）。
 *
 * **扉からページへ出て戻る**（第5周レビュー bugs 3）: 歩く画面の扉（住んでる人へ・作った料理へ など）を押したら、
 * 出る直前に、いまの履歴の段（近景）へ扉の id を書く（`markDoor`）。端末の戻るでその段へ帰ってきたら、島の枠が
 * `doorBack` で読み、表紙を経ずに扉の前から歩く画面を起こす。段の数え方（上の2段の決まり）は変えない。
 * 履歴の状態が読めない端末のために、同じものを sessionStorage にも控える（同じ道・同じ深さのときだけ使う）。
 *
 * **ページの中の「島にもどる」で帰る**: 扉から出た人が、ページの看板の島の印や足もとの「島にもどる」で表紙の道を開いたときも、
 * 扉の前から歩かせる（`doorHome`）。こちらは新しい段なので、履歴でなく控えだけで見分ける。
 */
const KEY = "gameOverlay";
/** 扉の id を書く鍵（履歴の状態と sessionStorage で同じ） */
const DOOR = "gameDoor";
/** sessionStorage の控えを信じる長さ（ページで遊んで戻るまで） */
const DOOR_TTL = 2 * 60 * 60 * 1000;

/** このページを開いてから、扉を通って出たか（ページを読み直さずに移った人は、これで分かる） */
let went = false;

/** 閉じるのを断る（送っている途中で、閉じると続きが消える）なら `false` を返す。段はそのまま残る */
type OnPop = () => void | false;
type Holder = { onPop: OnPop };
type Layer = { name: string; holders: Set<Holder> };

const stack: Layer[] = [];
/** 自分で戻して、まだ popstate が届いていない数 */
let pending = 0;
let listening = false;
let giveUp: ReturnType<typeof setTimeout> | undefined;
/** 自分で戻した popstate を待つ長さ。来ないまま待つと、次に開いた板が段を持てず、戻るでページの外へ出る */
const POP_WAIT = 1500;

/** 履歴を自分で戻す（popstate は数えて読み捨てる） */
function goBack(n: number) {
  pending++;
  window.history.go(-n);
  clearTimeout(giveUp);
  giveUp = setTimeout(() => {
    if (pending === 0) return;
    pending = 0;
    /* 戻れなかった。いまの段の深さを、島の段の数に書き直して続ける（同じ戻しをくり返さない） */
    if (depth() > stack.length) window.history.replaceState({ ...(window.history.state ?? {}), [KEY]: stack.length }, "");
    sync();
  }, POP_WAIT);
}

/** いまの履歴の段の深さ（島の段の外なら 0） */
function depth(): number {
  const v = (window.history.state as Record<string, unknown> | null)?.[KEY];
  return typeof v === "number" ? v : v ? 1 : 0;
}

/** 履歴の段を、島の段の数にそろえる（足りなければ積み、余れば戻す） */
function sync() {
  if (pending > 0) return;
  let cur = depth();
  while (cur < stack.length) {
    cur++;
    window.history.pushState({ ...(window.history.state ?? {}), [KEY]: cur }, "");
  }
  if (cur > stack.length) goBack(cur - stack.length);
}

function onPopState() {
  if (pending > 0) {
    pending--;
    sync();
    return;
  }
  const d = depth();
  /* 進むで段の上に戻ってきた・同じ段のまま、なら何もしない */
  if (d >= stack.length) return;
  const gone = stack.splice(d).reverse();
  const kept: Layer[] = [];
  for (const l of gone) {
    const hs = [...l.holders];
    l.holders.clear();
    const stay = hs.filter((h) => h.onPop() === false);
    if (!stay.length) continue;
    stay.forEach((h) => l.holders.add(h));
    kept.unshift(l);
  }
  /* 閉じるのを断った段は、積み直す（次の戻るも、島の外へ出さずにその段が受ける） */
  if (kept.length) {
    stack.push(...kept);
    sync();
  }
  /* 下に、もう持ち手の居ない段が残っていれば、それも戻す（戻るが1回空振りしないように） */
  setTimeout(settle, 0);
}

/** 上から続く、持ち手の居ない段を下ろし、その分だけ履歴を戻す */
function settle() {
  let n = 0;
  while (n < stack.length && stack[stack.length - 1 - n].holders.size === 0) n++;
  if (!n) return;
  stack.splice(stack.length - n);
  sync();
}

function listen() {
  if (listening) return;
  window.addEventListener("popstate", onPopState);
  listening = true;
}

/**
 * **表紙から始めるのに、履歴だけが島の段の上に居る**（板や近景を開いたまま読み直した・よそのページから戻った）なら、
 * 履歴をいちばん下の段へ戻す。戻さないと、表紙で戻るを押しても、残った段の数だけ何も起きない。島の枠が、続きからでも扉の前
 * からでもないと決めたあとに1回呼ぶ（`GameLive.tsx`）
 */
export function rootBack(): void {
  if (stack.length || pending) return;
  const d = depth();
  if (d < 1) return;
  listen();
  goBack(d);
}

/**
 * 戻るの段を持つ。`name` が同じ段がいちばん上にあれば、そこに相乗りする。
 * 返す関数で手放す（戻るで閉じたあとに呼んでも何もしない）
 */
export function holdBack(onPop: OnPop, name = "overlay"): () => void {
  listen();
  const h: Holder = { onPop };
  const top = stack[stack.length - 1];
  let layer: Layer;
  if (top && (top.name === name || top.holders.size === 0)) {
    /* 同じ段に相乗り。手放されて下ろす前の空の段は、そのまま引き継ぐ（履歴を戻して積み直さない） */
    top.name = name;
    layer = top;
  } else {
    layer = { name, holders: new Set() };
    stack.push(layer);
  }
  layer.holders.add(h);
  sync();
  return () => {
    if (!layer.holders.delete(h)) return;
    setTimeout(settle, 0);
  };
}

/**
 * 履歴の段を増やさずに、いまの段の道を書き換える（紹介の面の「あやと島へ」の `?walk=1` を外す）。
 *
 * Next.js は履歴の口（`history.replaceState`）を包んでいて、印（`__NA`）の無い状態を渡されると、印と木を写したうえで
 * 自分の道も書き換える。だから印を外して渡す（外さないと、Next.js の道は `?walk=1` のまま残る）。
 *
 * ところが、`/?walk=1` を直に開いたときの1回目の描画では、Next.js はまだ口を包んでいない（包むのは Next.js の外側の
 * 部品の effect で、島の部品の effect より後に走る）。そこで印を外して渡すと、**印が履歴から落ちる。** その上に積んだ段
 * （近景・メニュー・板）もみな印を持たず、板を「×」で閉じて段を戻したとき、Next.js は印の無い段をよそのページと見て
 * ページを読み直す（島の上でなく表紙へ戻される。2026-12-14、撮影の道具が見つけた）。書き換えたあとに印が消えていたら、戻す。
 * @param url 書き換えたあとの道（同じページの中）
 */
export function replaceUrl(url: string): void {
  const was = (window.history.state as Record<string, unknown> | null) ?? {};
  const st: Record<string, unknown> = { ...was };
  delete st.__NA;
  window.history.replaceState(st, "", url);
  const now = (window.history.state as Record<string, unknown> | null) ?? {};
  if (was.__NA !== undefined && now.__NA === undefined) window.history.replaceState({ ...now, __NA: was.__NA }, "");
}

/** 確かめの道具のための口（いま積んでいる段の名前。下から） */
export function backLayers(): string[] {
  return stack.map((l) => l.name);
}

/**
 * 歩く画面の扉からページへ出る直前に呼ぶ。いまの履歴の段（近景）に扉の id を書く。
 * 近景の段の外（全景）では何もしない（全景の戻るは、ふつうにページを離れる）
 */
export function markDoor(spot: string): void {
  const d = depth();
  if (d < 1) return;
  went = true;
  window.history.replaceState({ ...(window.history.state ?? {}), [DOOR]: spot }, "");
  try {
    window.sessionStorage?.setItem(DOOR, JSON.stringify({ path: window.location.pathname, depth: d, spot, t: Date.now() }));
  } catch {
    /* 控えられない端末（容量・私的ブラウズ）は、履歴の状態だけで戻す */
  }
}

/**
 * 戻るで扉の段へ帰ってきたなら、その扉の id。そうでなければ null。
 * いまの履歴の段が近景（深さ 1 以上）で、そこに扉の id が書いてあるときだけ返す
 */
export function doorBack(): string | null {
  const d = depth();
  if (d < 1) return null;
  const v = (window.history.state as Record<string, unknown> | null)?.[DOOR];
  try {
    /* 控えは1回だけ使う（あとで同じ深さの段を開き直したときに、古い扉へ戻さない） */
    const raw = window.sessionStorage?.getItem(DOOR);
    if (raw) window.sessionStorage.removeItem(DOOR);
    if (typeof v === "string" && v) return v;
    if (!raw) return null;
    const m = JSON.parse(raw) as { path?: string; depth?: number; spot?: string; t?: number };
    if (m.path === window.location.pathname && m.depth === d && typeof m.spot === "string" && Date.now() - (m.t ?? 0) < DOOR_TTL) return m.spot;
  } catch {
    if (typeof v === "string" && v) return v;
    /* 読めなければ、扉の前には戻さない（表紙から） */
  }
  return null;
}

/**
 * 扉から出たあと、サイトの中のリンク（看板の島の印・「島にもどる」）で同じ道を新しく開いたなら、その扉の id。
 * 前は端末の「戻る」だけが扉の前へ帰れて、ページの「島にもどる」を押した人は表紙に着き、歩き直すと最初の広場からだった。
 * 道を打って開いた・読み直した・よそのサイトから来た人には返さない（いままでどおり表紙から）。控えは1回だけ使う
 */
export function doorHome(): string | null {
  if (depth() > 0) return null;
  const same = went || linkedHere();
  went = false;
  try {
    const raw = window.sessionStorage?.getItem(DOOR);
    if (!raw) return null;
    window.sessionStorage.removeItem(DOOR);
    const m = JSON.parse(raw) as { path?: string; spot?: string; t?: number };
    return same && m.path === window.location.pathname && typeof m.spot === "string" && Date.now() - (m.t ?? 0) < DOOR_TTL ? m.spot : null;
  } catch {
    return null;
  }
}

/** このページを、サイトの中のリンクから開いたか（読み直しと、戻る・進むは数えない） */
function linkedHere(): boolean {
  const nav = window.performance?.getEntriesByType?.("navigation")[0] as PerformanceNavigationTiming | undefined;
  if (nav?.type !== "navigate") return false;
  try {
    return new URL(window.document.referrer).origin === window.location.origin;
  } catch {
    return false;
  }
}
