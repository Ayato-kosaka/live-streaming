"use client";

import type { Auth, User, UserCredential } from "firebase/auth";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { firebaseAuth } from "@/lib/firebase";
import { API_BASE, loadMe, type Me } from "@/lib/api";

/**
 * YouTube のアカウントで島にログインする。
 *
 * ふだんは名前もログインも要らないが、ログインしておくと
 *   - 出した企画が自分のものだと分かる
 *   - 端末を変えても同じ人として扱われる
 * ようになる。
 *
 * ログインには YouTube のチャンネル情報を読む許可をもらう。
 * これは Google の「機密スコープ」で、審査は 2026-12-24 に通った（#147。対象は `youtube.readonly` だけ）。
 * **許可（スコープ）を足す・同意画面の設定（アプリ名・ドメイン・ロゴ）を変えると、審査の出し直しになり、
 * 「このアプリは確認されていません」の警告が戻る。** 変える前に審査を出す。
 *
 * ## firebase/auth は、ログインのボタンが画面に出てから読む
 *
 * この島は名前もログインも要らずに遊べる。ほとんどの人はログインを押さない。
 * それなのに firebase/auth（85KB・縮めて 23KB）が全ページに乗っていて、実測で
 * 20% しか走っていなかった。
 *
 * かわりに「この端末は一度ログインした」という印だけを localStorage に置く。
 *   - 印が無い人 … 何も取りにいかない。ログインしていない人として即座に始まる
 *   - 印がある人 … その場で読み込んで、前のログインを引き継ぐ
 *   - ボタンが画面に出た人 … そこで読み込む（`readySignIn`。押した瞬間に開くため）
 *   - リダイレクトで戻ってきた人 … その場で読み込んで、結果を受け取る
 *
 * 印だけ消えて Firebase 側のログインが残っている端末では、いったんログアウトに
 * 見える。押せば同じアカウントで戻るので、入れなくなることはない。
 *
 * ## 押してから、ポップアップを開くまでに通信を挟まない
 *
 * 前は押されてから SDK を取りに行き、届いてからポップアップを開いていた。
 * iPhone のブラウザは、押した瞬間から間の空いたポップアップを「人が開いた」と
 * 見なさずに塞ぐ（2026-11-14、あやとのスマホで「ブロックしたポップアップ」と
 * 「ログインできませんでした」。2回目は SDK が手元に在るので開いた）。
 * いまはボタンが出た時点で一式を取っておき、押されたらその場で開く。
 * それでも塞がれたら（押すのが一式より早かった・ポップアップを許さない入れ物）、
 * 面ごと Google へ移るログイン（リダイレクト）でやり直す。
 */

/**
 * 島でのその人。YouTube のチャンネルと結びついている。
 *
 * **Google アカウントの表示名とプロフィール写真は持たない**（決定の記録 0030）。
 * Firebase の `User` には入っているが、表示名は本名のことが多く、
 * 本人は「島の名前」のつもりでそこに書いていない。名前はサーバーが YouTube から
 * 結んだもの（ハンドル > チャンネル名）だけで、分かるまでは「名無しさん」。
 */
export type IslandUser = {
  uid: string;
  name: string;
  /** YouTube のチャンネルID。配信のコメントと同じ人かを見るのに使う */
  channelId?: string;
  /** 毎晩 islandChannels から入れ直る顔（YouTube のアイコン）。**看板に出すのはこれ。** */
  channelPhoto?: string;
};

/**
 * 読みに行った結果。**「読んでいる最中」と「読めなかった」を混ぜない。**
 *
 * 混ぜると、灰色の骨（＝もうすぐ出る）が、二度と出ないものの上に
 * 何分でも出たままになる（`docs/island-standards.md` 10）。
 */
export type Read = "wait" | "ok" | "down";

/**
 * いま入っているのがあやとか。
 *
 * **読めていないときは `"unknown"`。`"no"` に倒さない。**
 * 倒すと、電波が細いだけの日にあやとが「オーナーではない人」に落ちて、
 * 旅先で島を動かせなくなる。`"unknown"` は「あやとである」でも
 * 「あやとでない」でもないので、道具も出さないし、他人の顔にもしない。
 */
export type Owner = "yes" | "no" | "unknown";

/**
 * YouTube のチャンネルを結べなかった理由。**サーバー（`functions/src/youtubeOwner.ts` の
 * `LinkWhy`）が決めた5つをそのまま持つ。** 画面がこれを見て、文とボタンを分ける。
 */
export type LinkWhy = "scope" | "quota" | "no-channel" | "bad-token" | "down";

const WHYS: readonly LinkWhy[] = ["scope", "quota", "no-channel", "bad-token", "down"];

/**
 * このタブで入ったときに、チャンネルを結べたか。**入った回の `POST /me` の答え。**
 * 入っていない・前のログインを引き継いだだけの回は `null`（訊いていないことを、
 * 結べたとも結べなかったとも言わない）。
 */
export type Link = { ok: true } | { ok: false; why: LinkWhy };

/**
 * Google の画面に何を出させるか。
 * `consent` … 同意をやり直す（YouTube のチェックを入れなおす）
 * `select_account` … アカウントを選び直す
 */
export type Prompt = "consent" | "select_account" | "select_account consent";

type AuthState = {
  /** 読み込み中は null ではなく undefined */
  user: IslandUser | null | undefined;
  /** 入る。`prompt` を付けると、Google の画面で同意やアカウントを選び直させる */
  signIn: (prompt?: Prompt) => Promise<void>;
  signOut: () => Promise<void>;
  /** 直前のログインで起きたこと。画面に出して伝える */
  error: string | null;
  busy: boolean;
  /** 島のAPIに送るための合言葉 */
  token: () => Promise<string | null>;
  /** 覚えてもらっている自分。**読めていないあいだは null**（0でも空でもない） */
  me: Me | null;
  /** その自分を読めたか */
  meRead: Read;
  /** あやとか */
  owner: Owner;
  /** もう一度読みにいく。**画面を開き直させないための道。** */
  reloadMe: () => void;
  /** このタブで入ったときに、チャンネルを結べたか。訊いていなければ null */
  link: Link | null;
  /** いま結んでいる最中か。**このあいだは「無い」と言わない** */
  linking: boolean;
  /**
   * 結ぶのをもう一度。入ったときの合言葉がまだ生きていれば `POST /me` だけ送り直す
   * （**入りなおさせない**）。古ければ入りなおす。押したその場で呼ぶ（ポップアップのため）。
   */
  retryLink: () => void;
  /** `retryLink` が Google の画面を開かずに済むか */
  linkFresh: () => boolean;
};

const Ctx = createContext<AuthState | null>(null);

/**
 * 返事を待つ上限。
 *
 * 細い電波では、断られるより**返事が来ないまま止まる**ほうが多い。
 * `fetch` は自分では諦めないので、待つ上限をこちらで決める。
 * これが無いと、灰色の骨が何分でも出たままになる。
 */
export const READ_MS = 12000;

/** 返事が来ないのも「読めなかった」。上の上限で切る。 */
export function withRead<T>(p: Promise<T>, ms: number = READ_MS): Promise<T> {
  let t: ReturnType<typeof setTimeout>;
  return Promise.race([
    p.finally(() => clearTimeout(t)),
    new Promise<never>((_, no) => {
      t = setTimeout(() => no(new Error("read-timeout")), ms);
    }),
  ]);
}

/** 前にログインした端末で、引き継ぎを待つ上限。過ぎたら、いったんログインの入口を出す（引き継ぎは続ける） */
const HOLD_MS = 10_000;

/** YouTube のチャンネルを1つだけ読む許可。名前とアイコンを取るために使う。 */
const YOUTUBE_SCOPE = "https://www.googleapis.com/auth/youtube.readonly";

/** この端末は一度ログインしたか。firebase/auth を読むかどうかの唯一の手がかり。 */
const SIGNED_IN = "ayato-island-signedin";

function everSignedIn(): boolean {
  try {
    return localStorage.getItem(SIGNED_IN) === "1";
  } catch {
    return false;
  }
}

/**
 * リダイレクトでログインに出ていった印。**戻ってきた面で結果を受け取る合図。**
 *
 * 印が無いと、一度もログインしていない端末（上の `SIGNED_IN` が無い）は
 * 戻ってきても SDK を読まないので、ログインが無かったことになる。
 * 同じタブの中でだけ要るので sessionStorage に置く（Firebase も同じところで待っている）。
 */
const AWAY = "ayato-island-signin-away";

function wentAway(on: boolean) {
  try {
    if (on) sessionStorage.setItem(AWAY, "1");
    else sessionStorage.removeItem(AWAY);
  } catch {
    /* 置けない端末では、Firebase のリダイレクトもそもそも戻ってこられない */
  }
}

function cameBack(): boolean {
  try {
    return sessionStorage.getItem(AWAY) === "1";
  } catch {
    return false;
  }
}

function rememberSignedIn(on: boolean) {
  try {
    if (on) localStorage.setItem(SIGNED_IN, "1");
    else localStorage.removeItem(SIGNED_IN);
  } catch {
    /* localStorage が使えない端末では、毎回押してもらうことになる */
  }
}

/** 前に口が返した「あやとか」の答え。uid ごとに1つ。 */
const OWNER = "ayato-island-owner";

/*
 * **前に読めた答えを、端末に覚えておく。**
 *
 * 旅のあいだ `POST /me` は落ちる。落ちたときに「読めなかった」を
 * 「あやとではない」に倒すと、山の中で机が開かなくなる——じぶんのことから
 * 入口ごと消えて、画面上に `/me/desk` へ行く道が1本も残らなかった。
 *
 * 覚えているのは **前に口が返した答え**であって、こちらで決めた答えではない。
 * uid ごとに持つので、別のアカウントで入り直せばその人の答えに変わるし、
 * ログアウトすれば消える。
 *
 * ここを手で書き換えても道具が使えるようになるわけではない。**実際に書けるか
 * どうかは、書く先の口（`functions/src/islandApi.ts` の `ownerUid`）が
 * もう一度見ている。** 画面がここで決めているのは「出すか出さないか」だけ。
 */
function rememberOwner(uid: string, admin: boolean) {
  try {
    localStorage.setItem(OWNER, JSON.stringify({ uid, admin }));
  } catch {
    /* 覚えられない端末では、電波が戻るまで待つことになる */
  }
}

function rememberedOwner(uid: string): boolean | null {
  try {
    const v = JSON.parse(localStorage.getItem(OWNER) || "null");
    return v && v.uid === uid ? !!v.admin : null;
  } catch {
    return null;
  }
}

/** この端末が、あやとのものか（前に口が返した答え）。ログインの道具が届く前に、その場で分かる。数に入れない印に使う（`lib/flow.ts`） */
export function rememberedAsOwner(): boolean {
  try {
    return JSON.parse(localStorage.getItem(OWNER) || "null")?.admin === true;
  } catch {
    return false;
  }
}

function forgetOwner() {
  try {
    localStorage.removeItem(OWNER);
  } catch {
    /* 消せなくても、次に入った人の uid とは合わないので使われない */
  }
}

/**
 * 入ったときの合言葉を、送り直しに使ってよい長さ。Google のアクセストークンは1時間で切れる。
 * 切れる手前で、送り直しをやめて入りなおすほうへ倒す。
 */
const YT_FRESH_MS = 55 * 60 * 1000;

/** `POST /me` の答えから、結んだ結果を読む。**読めない形は「訊いていない」ではなく落ちた扱い** */
function linkOf(v: unknown): Link | null | undefined {
  const l = (v as { link?: unknown } | null)?.link as { ok?: unknown; why?: unknown } | undefined;
  if (l === undefined) return undefined;
  if (!l || typeof l !== "object") return { ok: false, why: "down" };
  if (l.ok === true) return { ok: true };
  return { ok: false, why: WHYS.includes(l.why as LinkWhy) ? (l.why as LinkWhy) : "down" };
}

/** 押されたら、待たずにポップアップを開くための一式。 */
type Kit = { auth: Auth; fb: typeof import("firebase/auth") };

/** 届いた一式。**押した処理はここだけを見る**（届いていなければ待つ道へ）。 */
let kit: Kit | null = null;
let kitting: Promise<Kit> | null = null;

/**
 * ログインの一式を先に取っておく。**ログインのボタンが画面に出たときに呼ぶ**（`SignIn.tsx`）。
 *
 * ボタンの出ない面では誰も呼ばないので、ログインを使わない人には今までどおり何も乗らない。
 * 携帯と Safari では、Firebase がこの初期化のついでにポップアップの受け口（iframe）も
 * 先に開く。押されるまでにそこまで済んでいれば、押してから開くまでに通信が挟まらない。
 *
 * 2回目からは同じ約束を返す。取りに行けなかったら捨てて、次に呼ばれたらもう一度。
 */
export function readySignIn(): Promise<Kit> {
  if (!kitting) {
    const p = Promise.all([firebaseAuth(), import("firebase/auth")]).then(
      ([auth, fb]) => (kit = { auth, fb }),
    );
    p.catch(() => {
      if (kitting === p) kitting = null;
    });
    kitting = p;
  }
  return kitting;
}

const codeOf = (e: unknown) => String((e as { code?: string })?.code ?? e);

/**
 * ポップアップが開けなかった。**面ごと移るログイン（リダイレクト）でやり直す。**
 *
 * `popup-blocked` は、ブラウザが `window.open` を断った。
 * `operation-not-supported-in-this-environment` は、ポップアップを持たない入れ物
 * （アプリの中のブラウザなど）。どちらも、リダイレクトなら通る。
 */
function popupRefused(e: unknown): boolean {
  const code = codeOf(e);
  return code.includes("popup-blocked") || code.includes("operation-not-supported-in-this-environment");
}

/** 失敗を、画面に出す一言にする。`null` は何も言わない（自分で閉じた・やめた）。 */
function sayFailed(e: unknown): string | null {
  const code = codeOf(e);
  if (code.includes("popup-closed") || code.includes("cancel")) return null;
  if (code.includes("operation-not-allowed") || code.includes("configuration-not-found")) {
    return "いまログインを準備している最中です。しばらくしてからまた試してみてください。";
  }
  return "ログインできませんでした。もう一度ためしてみてください。";
}

/**
 * いま入っている人の uid。**フックの外から引くための控え。**
 *
 * `/state` が uid を返さなくなった（#133）ので、「この行は自分か」を
 * 突き合わせるのは手元の uid だけになった。突き合わせる場所
 * （`lib/liveStats.tsx` の `loadState`）はフックではないので、
 * ここに置いて読ませる。**書くのはこのファイルだけ。**
 *
 * `null` は「入っていない」。まだ引き継ぎの途中も `null` で、
 * そのあいだは自分の行が他人と同じ顔になる（絵は出る。名前が出ないだけ）。
 */
let currentUid: string | null = null;

/** いま入っている人の uid。入っていなければ `null`。 */
export const uidNow = (): string | null => currentUid;

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [fbUser, setFbUser] = useState<User | null | undefined>(undefined);
  const [profile, setProfile] = useState<IslandUser | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** ログインの状態を聞いている口。**1本だけ**（引き継ぎ・押した・戻ってきた、のどれから始まっても） */
  const off = useRef<(() => void) | null>(null);
  const giveUp = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  /** 入ったときにサーバーが返した名前とチャンネル。読み直しが通るまで、これを出す */
  const seen = useRef<{ uid: string; channelId?: string; name: string } | null>(null);
  /** 「もう一度」を押されたら増える。読み直しはこれを見て走る（下の `POST /me`） */
  const [again, setAgain] = useState(0);
  const reloadMe = useCallback(() => setAgain((n) => n + 1), []);

  /* ---------------- 覚えてもらっている自分（`POST /me`） ----------------
   *
   * **島じゅうで1回だけ引く。** 前は、じぶんのこと・机・日誌・板が
   * それぞれ `loadMe` / `amIOwner` を叩いていた。細い電波では、その何本かが
   * 落ちる。落ちた面だけが「あやとではない人」の顔になっていた。
   *
   * 名前もここで重ねる。**YouTube のハンドルはサーバーが結んだときにしか分からない。**
   * Firebase の `User` が持っている Google アカウントの表示名は、島の名前に使わない。
   */
  const [me, setMe] = useState<Me | null>(null);
  const [meRead, setMeRead] = useState<Read>("wait");
  /** 前に口が返した答え。読み直しが通るまでは、これで出し分ける */
  const [knownOwner, setKnownOwner] = useState<boolean | null>(null);

  /* ---------------- チャンネルを結ぶ（#1469） ----------------
   *
   * 結べたかは**サーバーの答え（`link`）だけで決める。** 前は画面が自分でも
   * YouTube を引いて名前を出し、サーバーの答えは `.catch(() => null)` で捨てていた。
   * 名前は出るのに「チャンネルが見つからなかった」、が同じ画面に並んだのはそのため。 */
  const [link, setLink] = useState<Link | null>(null);
  const [linking, setLinking] = useState(false);
  /** 入ったときの合言葉（YouTube を読む許可）。**送り直しのためだけに、手元のメモリにだけ持つ** */
  const held = useRef<{ uid: string; yt: string; at: number } | null>(null);
  /**
   * 結んだ答えで自分を置き換えた回数。**それより前に出た読みの答えは捨てる。**
   * 結ぶ前に出ていった空の `POST /me` が結んだあとに着くと、結ぶ前の自分で塗り戻す。
   */
  const linked = useRef(0);

  /** 読めた自分を、画面の全部に配る。**読みと結びの2か所から呼ぶので、1つにしてある** */
  const takeMe = useCallback((u: User, now: Me) => {
    setMe(now);
    setKnownOwner(now.admin);
    rememberOwner(u.uid, now.admin);
    setMeRead("ok");
    if (now.name || now.channelId) {
      seen.current = { uid: u.uid, channelId: now.channelId, name: now.name };
    }
    setProfile((p) =>
      p && p.uid === u.uid
        ? {
            ...p,
            name: now.name || p.name,
            channelId: now.channelId ?? p.channelId,
            channelPhoto: now.channelPhoto ?? p.channelPhoto,
          }
        : p,
    );
  }, []);

  /**
   * 合言葉を送って、結んでもらう。**答えを捨てない。**
   * `/me` に届かなかった・読めない答えだったら `down`（「無い」ではない）。
   */
  const sendLink = useCallback(
    async (u: User, yt: string) => {
      setLinking(true);
      setLink(null);
      let got: Link | null = { ok: false, why: "down" };
      let now: Me | null = null;
      try {
        const idToken = await withRead(u.getIdToken());
        const r = await withRead(
          fetch(`${API_BASE}/me`, {
            method: "POST",
            headers: { "content-type": "application/json", authorization: `Bearer ${idToken}` },
            body: JSON.stringify({ ytToken: yt }),
          }),
        );
        if (r.ok) {
          const j = (await withRead(r.json())) as Me & { link?: unknown };
          now = j;
          const l = linkOf(j);
          /* `link` を返さない口（配り替えの途中の古い口）なら、結べているかだけ見る。
             結べていなければ理由は分からないので、訊いていない扱い（`null`） */
          got = l !== undefined ? l : j.channelId ? { ok: true } : null;
        }
      } catch {
        /* 届かなかった。`down` のまま */
      }
      if (now) {
        linked.current += 1;
        takeMe(u, now);
      }
      setLink(got);
      setLinking(false);
    },
    [takeMe],
  );

  const watch = useCallback((k: Kit) => {
    if (off.current) return;
    off.current = k.fb.onAuthStateChanged(k.auth, (u) => {
      clearTimeout(giveUp.current);
      currentUid = u?.uid ?? null;
      setFbUser(u);
    });
  }, []);

  /* ---------------- 押して入った・戻ってきて入った、のあと ----------------
   *
   * ポップアップでもリダイレクトでも、ここから先は同じ。**2か所に書き写さない**
   * （片方だけ直すと、もう片方のログインだけ「入ったのに名前が出ない」になる）。 */
  const welcome = useCallback(
    async (res: UserCredential, k: Kit) => {
      // ここまで来たら次からは黙って引き継ぐ
      rememberSignedIn(true);
      const cred = k.fb.GoogleAuthProvider.credentialFromResult(res);
      const uid = res.user.uid;
      /* サーバー側にも「この人が来た」と伝えて、チャンネルを結んでもらう。
         **送るのは合言葉（`ytToken`）で、チャンネルIDではない。**
         長いあいだ、画面が取った `channelId` をそのまま送って、
         サーバーはそれを確かめずに `islandUsers` へ書いていた。
         チャンネルIDは公開の値なので、島にログインできる人なら
         誰でも他人のIDを名乗れて、名乗った先では他人のカードが読め、
         他人のスタンプのことばが上書きできた。
         いまは `channels?mine=true` を**サーバーが引く**
         （`functions/src/youtubeOwner.ts`）。`channelId` を body に入れると 400。

         **チャンネルが結べなくても、ログインは済んでいる。失敗に倒さない。**
         結べなかった理由は `link` に入り、面がそれを見て次の一手を出す。 */
      const yt = cred?.accessToken ?? "";
      held.current = yt ? { uid, yt, at: Date.now() } : null;
      if (yt) {
        await sendLink(res.user, yt);
      } else {
        /* 合言葉が付いてこなかった。結びようがないので、入りなおしてもらう */
        setLink({ ok: false, why: "bad-token" });
        setLinking(false);
      }
      /* **入ったことを画面に知らせる。** 前はここで聞いている口が1本も無く
         （一度も入っていない端末では、引き継ぎの口を開かない）、押して入っても
         面を開き直すまでログインの前の顔のままだった。 */
      currentUid = uid;
      setFbUser(res.user);
      watch(k);
    },
    [watch, sendLink],
  );

  useEffect(() => {
    const back = cameBack();
    // 一度も押していない端末では、ここで何も取りにいかない。
    if (!everSignedIn() && !back) {
      setFbUser(null);
      return;
    }
    /* リダイレクトから戻ってきた面は、結び終わるまで「無い」と言わない
       （引き継ぎのほうが先に済んで、結ぶ前の自分が先に読めることがある） */
    if (back) setLinking(true);
    let gone = false;
    // 状態が一度も返ってこないことがある。待ち続けると画面にログインの入口が出ないので、待つ上限を切る。
    // ここに来るのは前にログインした端末だけなので、短く切らない（2.5秒で切っていて、遅い回線では
    // ログインしている人が「ログインすると遊べます」と言われていた）。切ったあとに届いても、下で引き継ぐ。
    giveUp.current = setTimeout(() => setFbUser((v) => (v === undefined ? null : v)), HOLD_MS);
    (async () => {
      let k: Kit | null = null;
      /* 一式が届かなかった（電波の谷）。1回であきらめて「ログインしていない」にせず、間を空けて取り直す */
      for (let n = 0; !k; n++) {
        try {
          k = await readySignIn();
        } catch {
          if (gone) return;
          setLinking(false);
          await new Promise((ok) => setTimeout(ok, Math.min(2000 * 2 ** n, 30000)));
        }
        if (gone) return;
      }
      watch(k);
      if (!back) return;
      /* リダイレクトで出ていって、戻ってきた。結果を受け取って、押したときと同じ道へ */
      wentAway(false);
      setBusy(true);
      try {
        /* 返事が来ないまま「つないでいます…」で押せなくならないよう、待つ上限を切る */
        const res = await withRead(k.fb.getRedirectResult(k.auth), READ_MS * 2);
        if (res && !gone) await welcome(res, k);
      } catch (e) {
        if (!gone) setError(sayFailed(e));
      } finally {
        if (!gone) {
          setBusy(false);
          setLinking(false);
        }
      }
    })();
    return () => {
      gone = true;
      clearTimeout(giveUp.current);
      off.current?.();
      off.current = null;
    };
  }, [watch, welcome]);

  useEffect(() => {
    if (!fbUser) {
      currentUid = null;
      setProfile(null);
      return;
    }
    const mine = seen.current?.uid === fbUser.uid ? seen.current : null;
    /* **`fbUser.displayName` と `fbUser.photoURL` を読まない。** 前は名前が分かるまでの
       つなぎに Google の表示名を出していて、「（本名） として島にいます」が
       本人の画面に島の名前の顔で出ていた。つなぎは「名無しさん」 */
    setProfile({
      uid: fbUser.uid,
      name: mine?.name || "名無しさん",
      channelId: mine?.channelId,
    });
  }, [fbUser]);

  /* 端末が覚えている答えは、画面が出てから読む。
     書き出しに焼いた HTML と食い違わせないため（`output: "export"`）。 */
  useEffect(() => {
    setKnownOwner(fbUser ? rememberedOwner(fbUser.uid) : null);
  }, [fbUser]);

  useEffect(() => {
    // 引き継ぎの途中。まだ誰かも分からないので、何も言わない
    if (fbUser === undefined) return;
    if (!fbUser) {
      setMe(null);
      // 入っていないことは、ちゃんと読めている
      setMeRead("ok");
      return;
    }
    let gone = false;
    let ok = false;
    let wait: ReturnType<typeof setTimeout> | undefined;
    let miss = 0;

    const read = async () => {
      const at = linked.current;
      try {
        const idToken = await withRead(fbUser.getIdToken());
        const now = await withRead(loadMe(idToken));
        if (gone) return;
        ok = true;
        miss = 0;
        /* 出ていくあいだに結び終わった。**結んだ答えのほうが新しい**ので、こちらは捨てる */
        if (linked.current !== at) return;
        takeMe(fbUser, now);
      } catch {
        if (gone) return;
        setMeRead("down");
        /* **押されるまで待たない。** 車が谷を抜ければ次は通る。
           間隔を倍にしながら、30秒おきまで落として黙って読み直す。
           `setMeRead("wait")` に戻さないのは、灰色の骨と
           「読めなかった」の顔が2秒おきに入れ替わるのを避けるため。 */
        miss += 1;
        wait = setTimeout(read, Math.min(2000 * 2 ** (miss - 1), 30000));
      }
    };

    setMeRead("wait");
    read();

    /* 電波が戻った合図。**画面を開き直させないため**に、ここでも読み直す。
       読めているうちは何もしない（面を開き直すたびに1本増やさない）。 */
    const wake = () => {
      if (ok || gone) return;
      clearTimeout(wait);
      miss = 0;
      read();
    };
    const onShow = () => {
      if (document.visibilityState === "visible") wake();
    };
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", onShow);
    return () => {
      gone = true;
      clearTimeout(wait);
      window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [fbUser, again, takeMe]);

  /* **読めていないことを、「あやとではない」と同じ顔にしない。**
     前に口が返した答えがあればそれを使い、無ければ `"unknown"` のまま。 */
  const owner: Owner =
    fbUser === undefined ? "unknown"
    : !fbUser ? "no"
    : me ? (me.admin ? "yes" : "no")
    : knownOwner === null ? "unknown"
    : knownOwner ? "yes"
    : "no";

  const token = useCallback(async () => {
    // 押していない端末のために、ここで firebase/auth を読み込みはしない。
    if (!everSignedIn()) return null;
    try {
      return (await (await firebaseAuth()).currentUser?.getIdToken()) ?? null;
    } catch {
      return null;
    }
  }, []);

  /**
   * 押されたとき。**`async` にしない。ポップアップを開くまでに `await` を置かない。**
   *
   * 一式（`readySignIn`）が届いていれば、この呼び出しの中で `signInWithPopup` まで進む。
   * あいだに通信が1本でも挟まると、iPhone のブラウザは押したことと結びつけずに塞ぐ。
   * 届く前に押されたときだけ待つ——そのときは塞がれやすいので、下でリダイレクトへ移る。
   *
   * `prompt` は、結べなかった理由に合わせて Google の画面を選び直させるため（#1469）。
   * 付けないと、Google は前の選択のまま黙って通すことがあり、同じ失敗をくり返す。
   */
  const signIn = useCallback((prompt?: Prompt): Promise<void> => {
    setBusy(true);
    setError(null);
    const popup = (k: Kit) => {
      const provider = new k.fb.GoogleAuthProvider();
      provider.addScope(YOUTUBE_SCOPE);
      if (prompt) provider.setCustomParameters({ prompt });
      return k.fb.signInWithPopup(k.auth, provider).then(
        (res) => welcome(res, k),
        (e) => {
          if (!popupRefused(e)) throw e;
          /* 塞がれた。面ごと Google へ移って、戻ってきた面で受け取る（上の `cameBack`）。
             移っていくあいだは「つないでいます…」のまま（ここには戻ってこない） */
          wentAway(true);
          return k.fb.signInWithRedirect(k.auth, provider);
        },
      );
    };
    return (kit ? popup(kit) : readySignIn().then(popup)).then(
      () => setBusy(false),
      (e) => {
        wentAway(false);
        setError(sayFailed(e));
        setBusy(false);
      },
    );
  }, [welcome]);

  /** 手元の合言葉が、送り直しに使えるか（同じ人で、切れる前か） */
  const linkFresh = useCallback(() => {
    const h = held.current;
    return !!h && !!fbUser && h.uid === fbUser.uid && Date.now() - h.at < YT_FRESH_MS;
  }, [fbUser]);

  /* 混んでいた・届かなかったときの「もう一度」。**入りなおさせない。**
     手元の合言葉が生きていれば `/me` だけ送り直す。切れていたら入りなおすしかないので、
     押したその場で `signIn` を呼ぶ（`await` を挟むとポップアップが塞がれる） */
  const retryLink = useCallback(() => {
    const h = held.current;
    if (fbUser && h && linkFresh()) {
      void sendLink(fbUser, h.yt);
      return;
    }
    void signIn();
  }, [fbUser, linkFresh, sendLink, signIn]);

  const signOut = useCallback(async () => {
    rememberSignedIn(false);
    /* 覚えている答えも一緒に捨てる。次に入る人の答えではない */
    forgetOwner();
    held.current = null;
    seen.current = null;
    setLink(null);
    setLinking(false);
    setMe(null);
    setKnownOwner(null);
    setMeRead("ok");
    try {
      const k = await readySignIn();
      await k.fb.signOut(k.auth);
    } catch {
      /* 元からログインしていなければ何もしない */
    }
    setProfile(null);
    setFbUser(null);
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      user: fbUser === undefined ? undefined : profile,
      signIn,
      signOut,
      error,
      busy,
      token,
      me,
      meRead,
      owner,
      reloadMe,
      link,
      linking,
      retryLink,
      linkFresh,
    }),
    [fbUser, profile, signIn, signOut, error, busy, token, me, meRead, owner, reloadMe, link, linking, retryLink, linkFresh],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth(): AuthState {
  const v = useContext(Ctx);
  if (!v) {
    // Provider の外で呼ばれたときも、ログインなしとして動く
    return {
      user: null,
      signIn: async () => {},
      signOut: async () => {},
      error: null,
      busy: false,
      token: async () => null,
      me: null,
      meRead: "ok",
      owner: "no",
      reloadMe: () => {},
      link: null,
      linking: false,
      retryLink: () => {},
      linkFresh: () => false,
    };
  }
  return v;
}

/**
 * いま入っているのがあやとか。
 *
 * 出るのは**道具を出すかどうか**だけ。実際に書けるかは書く先の口が
 * もう一度見ているので、ここを騙しても何も書けない
 * （`functions/src/islandApi.ts` の `ownerUid`）。
 *
 * 読めなかったときは `"unknown"` で返ってきて、ここは `false`（＝道具を
 * 出さない）に落ちる。**「読めなかったから出す」にはしない。** 出したら、
 * 読めなかっただけの視聴者さんにあやとの道具が見える。前に読めた答えは
 * 端末が覚えているので、あやとの端末では消えない。
 *
 * もとは `components/nordic/log.ts` にいた。あちらは旅の日誌を Firestore から
 * 読むための束で、**日誌を焼き込みに移した日**に要らなくなった。
 * 島じゅうの4か所（板・付箋・企画・カード）から呼ばれるので、
 * 答えを持っているここに置く。
 */
export function useOwner(): boolean {
  return useAuth().owner === "yes";
}
