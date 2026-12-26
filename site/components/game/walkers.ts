/**
 * **いまログインしているほかの人が、近景で歩いて見える**（決定の記録 0064「ほかの人が歩いて見える」・
 * `docs/island-game.md` G-102〜G-104）。
 *
 * ## 何を、いつ書くか（書き手）
 *
 * - 書くのは**描いたキャラクターを持つ人だけ**（見えるのもその人たちだけなので、ほかの人は書いても無駄）
 * - 書くのは**近景で、タブが表で、島が画面に入っているあいだだけ**。全景・画面の外・裏のタブでは書かない
 * - 動いたときだけ、`WALK.writeMs` に1回まで。止まったら止まった印を1回書き、あとは `WALK.beatMs` に1回の
 *   「まだ居る」だけ。近景を離れた・タブが裏へ回った・ページを閉じたら「居なくなった」印（`gone`）を1回
 *
 * ## 何を、いつ読むか（読み手）
 *
 * - 読むのは**ログインしている人が、近景にいるあいだだけ**。全景では追わない（描かない・読まない）
 * - 読むのは「前に読んだ時刻より新しい印」だけ（**届く数は onSnapshot と同じ**、動いた人のぶんだけ）。
 *   誰か居れば `WALK.pollMs`、誰も居なければ `WALK.pollIdleMs` に1回
 * - 描くのは、近い順に `WALK.showMax` 人まで（重さのため）
 *
 * ## SDK を使わない
 *
 * 前の島の「いま島にいる人」（`lib/hereRest.ts`）と同じく、Firestore の REST で読み書きする
 * （`firebase/firestore` は縮めて 125KB。遊ぶ層の束に積まない）。
 *
 * ## 素性を出さない
 *
 * 書類 ID は uid（ルールが本人のぶんだけ書かせるため）。読んだ ID は**すぐ潰した鍵にして**（`hereKey`）、
 * uid を描き手・ログ・画面へ渡さない。名前は書かない（名前を出すかは、島の住人の決まりのまま画面が決める）。
 * 絵（`icon`）は、口が本人確認して置いた通行証（`gameWalkPass/{uid}`）とルールで突き合わせる（なりすまし）。
 */

import { FIREBASE } from "@/lib/firebase";
import { hereKey } from "@/lib/hereKey";
import { turnOf, type Held } from "@/lib/held";
import type { Wear } from "@/content/game";
import { RESIDENTS } from "@/content/residents";
import type { Pose, WalkerIn } from "./scene";

/** 数は決定の記録の見込み（7人・25人・60人の島）の前提。変えるなら記録の表も直す */
export const WALK = {
  /** 動いているあいだ、印を書く間（ミリ秒）。ルールの縛りは 1 秒 */
  writeMs: 1500,
  /** 止まっているあいだの「まだ居る」の間 */
  beatMs: 30_000,
  /** これより古い印の人は出さない（「居なくなった」が届かなかった人の受け皿） */
  staleMs: 75_000,
  /**
   * 歩いている印がこれより古い人も出さない。歩いていれば `writeMs` ごとに書くので、途切れたら居なくなったとみなす
   * （ページを閉じたときの「居なくなった」はルールの1秒しばりに断られうる。その人がその場で足踏みし続けない）
   */
  walkStaleMs: 10_000,
  /** 歩いているのに進めない（壁に向かって歩いている）あいだの「まだ居る」の間。上の `walkStaleMs` より短く */
  walkBeatMs: 4000,
  /** 誰か居るときに読む間 */
  pollMs: 2000,
  /** 近景に10人より多く居るときに読む間（読む数は「人数 × 人数」で増えるので、混んだら間をあける） */
  pollBusyMs: 3000,
  /** 誰も居ないときに読む間（ひとりで遊んでいる人に、来た人が見えるまでの長さ。読みの数は1人 12回/分） */
  pollIdleMs: 5000,
  /** これより動いたら書く（ワールド単位） */
  minMove: 6,
  /** 一度に描く人数（近い順） */
  showMax: 20,
  /** 1回に読む印の上限 */
  readMax: 60,
  /** 読む下限を、前に読んだいちばん新しい印からこれだけ戻す（書いた時刻と見えるまでのずれ） */
  margin: 1000,
} as const;

/** 書く印（1人1枚） */
export type WalkMark = {
  icon: string;
  x: number;
  y: number;
  dir: Pose["dir"];
  left: boolean;
  walking: boolean;
  /** 手に持つ品（料理は `dish`。Ver.4 の島だけ、料理のほかの品〈珍品・外食・名所の写真〉を `item` に載せる） */
  wear: WalkWear | null;
  /**
   * 連れているペットの種類（V-A03-1。Ver.4 の島だけが書く・読む・描く）。いまの版の島の印には無い。
   * ルール（`firestore.rules` の `gameWalk`）は英小文字・数字・ハイフンの30字までの字だけを受けるので、形の違う字は書かない
   */
  pet?: string | null;
};

/**
 * **手に持つ料理のほかの品**（Ver.4 の島の珍品・外食・名所の写真。#1909 の残り・仕様 §36.16）。絵は同じ置き場の道だけ
 * （`lib/held.ts` の `carryOf` が決めた道）。写真（`photo`）は描き手が白い縁の1枚にする。
 */
export type WalkItem = { src: string; photo: boolean };
/** 印に載せる着せ替え（料理か、料理のほかの品と、置き方） */
export type WalkWear = Wear & { item?: WalkItem | null };
/**
 * 品の絵の道の形。**ルール（`firestore.rules` の `gameWalk` の `item`）と同じ形**: 同じ置き場の画像だけ（`//` で始まる外の道・
 * `..`〈道のどこにも〉・問い合わせの字は通さない。`lib/held.ts` の `PHOTO_PATH` と同じ形）。写真でない品は珍品の絵（`/game/item/rare-….webp`）だけ
 */
export const WALK_ITEM = /^\/[A-Za-z0-9_-][A-Za-z0-9._/-]{0,199}\.(?:webp|png|jpe?g)$/;
const WALK_RARE = /^\/game\/item\/rare-[a-z0-9][a-z0-9-]{0,63}\.webp$/;
/** 印の品が描いてよい形か（ルールの形に合い、`..` を含まず、写真でなければ珍品の絵） */
export function walkItemOk(i: { src?: unknown; photo?: unknown } | null | undefined): i is WalkItem {
  if (!i || typeof i.src !== "string" || typeof i.photo !== "boolean") return false;
  if (!WALK_ITEM.test(i.src) || i.src.includes("..")) return false;
  return i.photo || WALK_RARE.test(i.src);
}

/** 連れているペットの種類の形（英小文字・数字・ハイフンで30字まで。ルールの `gameWalk` の `pet` と同じ） */
export const WALK_PET = /^[a-z0-9-]{1,30}$/;

/** 読んだ印。`key` は uid を潰した鍵、`at` はサーバーの時刻（ミリ秒） */
export type WalkRow = WalkMark & { key: string; at: number; gone: boolean };

/** 印の行き来（本物は REST、見本は同じ箱の別のタブ） */
export type WalkLink = {
  /** 自分の潰した鍵（自分の印を読んだときに外す） */
  self: () => Promise<string | null>;
  put: (m: WalkMark) => Promise<boolean>;
  /** 「居なくなった」印。ページを閉じるときも届くように送る */
  gone: () => void;
  /** `since`（サーバーの時刻）より新しい印。読めなかったら null（空と分ける） */
  read: (since: number) => Promise<WalkRow[] | null>;
};

/* ------------------------------------------------------------ 本物（Firestore の REST） */

const DOCS = `https://firestore.googleapis.com/v1/projects/${FIREBASE.projectId}/databases/(default)/documents`;
const KEY = `key=${FIREBASE.apiKey}`;
/** 島ごとの入れ物（`gameWalk/{島}/walkers/{uid}`）。ルールは `firestore.rules` の同じ名前 */
export const WALK_COL = "gameWalk";

type Val = {
  stringValue?: string;
  integerValue?: string;
  doubleValue?: number;
  booleanValue?: boolean;
  timestampValue?: string;
  nullValue?: null;
};
const num = (v?: Val) => (v?.integerValue !== undefined ? Number(v.integerValue) : Number(v?.doubleValue));
/** 書いてよい傾きか（0度は書かない。幅はルールの `wr` と同じ） */
const tiltOk = (r: unknown): r is number => typeof r === "number" && r !== 0 && r >= -180 && r <= 180;
const DIRS = new Set(["side", "front", "back"]);

/** 送る数は丸める（ルールは数であることだけを見る。小数の長さで字数を食わない） */
const r1 = (n: number) => Math.round(n * 10) / 10;
const r3 = (n: number) => Math.round(n * 1000) / 1000;

function fieldsOf(m: WalkMark, gone: boolean): Record<string, Val> {
  const f: Record<string, Val> = {
    icon: { stringValue: m.icon },
    x: { doubleValue: r1(m.x) },
    y: { doubleValue: r1(m.y) },
    dir: { stringValue: m.dir },
    left: { booleanValue: m.left },
    walking: { booleanValue: m.walking },
    gone: { booleanValue: gone },
  };
  /* 連れているペット（Ver.4 の島だけ。形の違う字を書くと、ルールが書類ごと断って歩く姿が止まる） */
  if (m.pet && WALK_PET.test(m.pet)) f.pet = { stringValue: m.pet };
  /* 料理か、料理のほかの品（Ver.4 の島だけ）。どちらも置き方（wx・wy・ws）を添える。形の違う道は書かない（ルールが書類ごと断る） */
  const item = !m.wear?.dish && walkItemOk(m.wear?.item) ? m.wear!.item! : null;
  if (m.wear?.dish) f.dish = { stringValue: m.wear.dish };
  else if (item) {
    f.item = { stringValue: item.src };
    f.photo = { booleanValue: item.photo };
  }
  if (m.wear && (m.wear.dish || item)) {
    f.wx = { doubleValue: r3(m.wear.x) };
    f.wy = { doubleValue: r3(m.wear.y) };
    f.ws = { doubleValue: r3(m.wear.s) };
    /* 向き（#1979）。傾けず返さない品には書かない */
    if (tiltOk(m.wear.r)) f.wr = { doubleValue: m.wear.r };
    if (m.wear.f) f.wf = { booleanValue: true };
  }
  return f;
}

/**
 * 本物の行き来。`token` はログインの鍵（読むのも書くのもログインした人だけ。ルール）
 * @param island 島の鍵（`GAME_ISLAND`）
 */
export function restWalk(island: string, uid: string, token: () => Promise<string | null>): WalkLink {
  const name = `projects/${FIREBASE.projectId}/databases/(default)/documents/${WALK_COL}/${island}/walkers/${uid}`;
  let lastMark: WalkMark | null = null;
  /** ページを閉じるときは鍵を取りに行けないので、最後に使った鍵を持っておく */
  let lastToken: string | null = null;
  /** 最後に送った時刻。ルールは1秒より速い書き込みを断るので、「居なくなった」はその外まで待って送る */
  let lastAt = 0;
  let later: ReturnType<typeof setTimeout> | null = null;
  const commit = async (fields: Record<string, Val>, keepalive = false, t?: string | null) => {
    const tok = t ?? (await token());
    if (!tok) return false;
    lastToken = tok;
    lastAt = Date.now();
    try {
      const res = await fetch(`${DOCS}:commit?${KEY}`, {
        method: "POST",
        keepalive,
        headers: { "content-type": "application/json", authorization: `Bearer ${tok}` },
        body: JSON.stringify({
          writes: [{ update: { name, fields }, updateTransforms: [{ fieldPath: "seenAt", setToServerValue: "REQUEST_TIME" }] }],
        }),
      });
      return res.ok;
    } catch {
      return false;
    }
  };
  return {
    self: () => hereKey(uid),
    async put(m) {
      /* 戻ってきたら、待たせていた「居なくなった」は送らない（送ると、居るのに消える） */
      if (later) clearTimeout(later);
      later = null;
      lastMark = m;
      return commit(fieldsOf(m, false));
    },
    gone() {
      if (!lastMark) return;
      const m = lastMark;
      lastMark = null;
      const send = () => {
        later = null;
        void commit(fieldsOf({ ...m, walking: false }, true), true, lastToken);
      };
      /* 歩いている人は 1.5 秒ごとに書くので、近景を離れた時はたいてい前の書き込みから1秒の内。待たないとルールに断られる。
         ページを閉じる時は待てない（断られたら、読む側が `walkStaleMs` で消す） */
      const wait = lastAt + 1200 - Date.now();
      if (wait > 0) later = setTimeout(send, wait);
      else send();
    },
    async read(since) {
      const tok = await token();
      if (!tok) return null;
      try {
        const res = await fetch(`${DOCS}/${WALK_COL}/${island}:runQuery?${KEY}`, {
          method: "POST",
          headers: { "content-type": "application/json", authorization: `Bearer ${tok}` },
          body: JSON.stringify({
            structuredQuery: {
              from: [{ collectionId: "walkers" }],
              where: {
                fieldFilter: {
                  field: { fieldPath: "seenAt" },
                  op: "GREATER_THAN",
                  value: { timestampValue: new Date(since).toISOString() },
                },
              },
              /* 古い順。上限で切れたら、次の回は続きから読む */
              orderBy: [{ field: { fieldPath: "seenAt" }, direction: "ASCENDING" }],
              limit: WALK.readMax,
            },
          }),
        });
        if (!res.ok) return null;
        const body = (await res.json()) as { document?: { name: string; fields?: Record<string, Val> } }[];
        if (!Array.isArray(body)) return null;
        const out: WalkRow[] = [];
        for (const r of body) {
          const d = r.document;
          if (!d) continue;
          const f = d.fields ?? {};
          /* 書類 ID（uid）は、ここから先へ渡さない */
          const key = await hereKey(d.name.split("/").pop() ?? "");
          if (!key) continue;
          const row = rowOf(key, {
            icon: f.icon?.stringValue,
            x: num(f.x),
            y: num(f.y),
            dir: f.dir?.stringValue,
            left: f.left?.booleanValue,
            walking: f.walking?.booleanValue,
            gone: f.gone?.booleanValue,
            dish: f.dish?.stringValue ?? null,
            item: f.item?.stringValue ?? null,
            photo: f.photo?.booleanValue ?? null,
            wx: num(f.wx),
            wy: num(f.wy),
            ws: num(f.ws),
            wr: num(f.wr),
            wf: f.wf?.booleanValue,
            pet: f.pet?.stringValue ?? null,
            at: Date.parse(f.seenAt?.timestampValue ?? ""),
          });
          if (row) out.push(row);
        }
        return out;
      } catch {
        return null;
      }
    },
  };
}

type Raw = {
  icon?: string;
  x: number;
  y: number;
  dir?: string;
  left?: boolean;
  walking?: boolean;
  gone?: boolean;
  dish: string | null;
  /** 料理のほかの品の絵の道と、写真か（Ver.4 の島だけ。無ければ null） */
  item?: string | null;
  photo?: boolean | null;
  wx: number;
  wy: number;
  ws: number;
  /** 品の向き（無い・幅の外なら傾けない） */
  wr?: number;
  wf?: boolean;
  /** 連れているペット（無い・形の違う字なら持たない） */
  pet?: string | null;
  at: number;
};
/** 読んだ1枚を確かめて形にする（壊れた印は捨てる。形の違うペットの字は捨てて、人は残す） */
export function rowOf(key: string, r: Raw): WalkRow | null {
  if (!r.icon || !Number.isFinite(r.x) || !Number.isFinite(r.y) || !Number.isFinite(r.at)) return null;
  const placed = Number.isFinite(r.wx) && Number.isFinite(r.wy) && Number.isFinite(r.ws);
  const item = { src: r.item, photo: r.photo };
  const turn = { ...(tiltOk(r.wr) ? { r: r.wr } : {}), ...(r.wf ? { f: true } : {}) };
  /* 料理が先。料理のほかの品は、形の合うものだけ（形の違う道は捨てて、人は残す） */
  const wear: WalkWear | null =
    r.dish && placed
      ? { dish: r.dish, x: r.wx, y: r.wy, s: r.ws, ...turn }
      : walkItemOk(item) && placed
        ? { dish: null, item: { src: item.src, photo: item.photo }, x: r.wx, y: r.wy, s: r.ws, ...turn }
        : null;
  return {
    key,
    icon: r.icon,
    x: r.x,
    y: r.y,
    dir: (DIRS.has(r.dir ?? "") ? r.dir : "front") as Pose["dir"],
    left: !!r.left,
    walking: !!r.walking,
    gone: !!r.gone,
    wear,
    ...(r.pet && WALK_PET.test(r.pet) ? { pet: r.pet } : {}),
    at: r.at,
  };
}

/* ------------------------------------------------------------ 動かすところ */

export type WalkOpts = {
  link: WalkLink;
  /** 自分の姿の今（描き手の `pose`）。描き手がまだ無ければ null */
  pose: () => Pose | null;
  /** 書いてよい人なら、その絵と手に持つもの・連れているペット（Ver.4 の島だけ）。書かない人（キャラクターの無い人）は null */
  mark: () => { icon: string; wear: WalkWear | null; pet?: string | null } | null;
  /** 描き手へ渡す（近い順・上限まで） */
  show: (list: WalkerIn[]) => void;
  /** サーバーの時計（ミリ秒） */
  now: () => number;
  /** 島の枠（画面に入っているかを見る） */
  host: HTMLElement;
};

/** 近い順に上限まで選ぶ（純関数。自己テストが読む） */
export function pickNear(rows: Iterable<WalkRow>, at: { x: number; y: number }, max: number = WALK.showMax): WalkerIn[] {
  return [...rows]
    .map((r) => ({ r, d: Math.hypot(r.x - at.x, r.y - at.y) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, max)
    .map(({ r }) => ({
      key: r.key,
      icon: r.icon,
      x: r.x,
      y: r.y,
      left: r.left,
      walking: r.walking,
      held: r.wear?.dish ? ({ dish: r.wear.dish, x: r.wear.x, y: r.wear.y, s: r.wear.s, ...turnOf(r.wear) } as Held) : null,
      /* 料理のほかの品（Ver.4 の島だけ。印にあるときだけ渡す） */
      ...(!r.wear?.dish && r.wear?.item ? { item: { ...r.wear.item, x: r.wear.x, y: r.wear.y, s: r.wear.s, ...turnOf(r.wear) } } : {}),
      /* 連れているペットは、印にあるときだけ渡す（いまの版の島の印には無いので、渡すものは前と同じ） */
      ...(r.pet ? { pet: r.pet } : {}),
    }));
}

/**
 * 書き手と読み手を回す。返すのは止める手続き（「居なくなった」を1回送ってから止まる）
 */
export function startWalk(o: WalkOpts): () => void {
  let onScreen = true;
  const io =
    typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver((es) => {
          for (const e of es) onScreen = e.isIntersecting;
        })
      : null;
  io?.observe(o.host);

  let self: string | null = null;
  void o.link.self().then((k) => (self = k));

  /* 書き手 */
  let last: { x: number; y: number; walking: boolean; dish: string | null; pet: string | null; at: number } | null = null;
  /* 持ち替えの見分けは、料理は slug、料理のほかの品は絵の道（`/` で始まるので slug と重ならない） */
  let writing = false;
  let wrote = false;

  /* 読み手 */
  const rows = new Map<string, WalkRow>();
  let cursor: number | null = null;
  let reading = false;
  let readAt = 0;
  let shown = 0;

  const live = () => document.visibilityState === "visible" && onScreen && o.pose()?.mode === "near";

  const leave = () => {
    if (wrote) o.link.gone();
    wrote = false;
    last = null;
  };

  const tick = () => {
    const p = o.pose();
    const on = live();
    const t = Date.now();
    /* ---- 書く ---- */
    const m = on && p ? o.mark() : null;
    if (m && p) {
      const dish = m.wear?.dish ?? m.wear?.item?.src ?? null;
      const pet = m.pet ?? null;
      const moved =
        !last ||
        Math.hypot(p.x - last.x, p.y - last.y) >= WALK.minMove ||
        p.walking !== last.walking ||
        dish !== last.dish ||
        pet !== last.pet;
      const since = last ? t - last.at : Infinity;
      const beat = p.walking ? WALK.walkBeatMs : WALK.beatMs;
      if (!writing && ((moved && since >= WALK.writeMs) || since >= beat)) {
        writing = true;
        const mark: WalkMark = { icon: m.icon, x: p.x, y: p.y, dir: p.dir, left: p.left, walking: p.walking, wear: m.wear, pet };
        last = { x: p.x, y: p.y, walking: p.walking, dish, pet, at: t };
        void o.link
          .put(mark)
          .then((ok) => {
            if (ok) wrote = true;
          })
          .finally(() => (writing = false));
      }
    } else if (wrote) leave();

    /* ---- 読む ---- */
    if (!on) {
      if (rows.size || shown) {
        rows.clear();
        shown = 0;
        o.show([]);
      }
      cursor = null;
      return;
    }
    const gap = rows.size > 10 ? WALK.pollBusyMs : rows.size ? WALK.pollMs : WALK.pollIdleMs;
    if (reading || t - readAt < gap) return;
    reading = true;
    readAt = t;
    const now = o.now();
    const since = cursor ?? now - WALK.staleMs;
    void o.link
      .read(since)
      .then((got) => {
        /* 読めなかった（電波が切れた）ときも、古い印を片づける所までは進む。前はここで帰っていて、切れているあいだ、
           ほかの人がその場で足踏みし続け、居なくなった人も消えなかった */
        for (const r of got ?? []) {
          if (r.key === self) continue;
          const had = rows.get(r.key);
          if (had && had.at > r.at) continue;
          if (r.gone) rows.delete(r.key);
          else rows.set(r.key, r);
          cursor = Math.max(cursor ?? 0, r.at - WALK.margin);
        }
        if (got && cursor === null) cursor = since;
        /* 上限で切れていなければ、次は今から（同じ印を読み直さない）。切れていたら続きから */
        if (got && got.length < WALK.readMax) cursor = Math.max(cursor ?? 0, now - WALK.margin);
        const tn = o.now();
        for (const [k, r] of rows) {
          if (r.at < tn - WALK.staleMs) rows.delete(k);
          else if (r.walking && r.at < tn - WALK.walkStaleMs) {
            /* 読めているのに歩いている印が途切れた人は、もう居ない。読めていないだけなら、まず立ち止まらせる */
            if (got) rows.delete(k);
            else rows.set(k, { ...r, walking: false });
          }
        }
        const at = o.pose();
        const list = at && live() ? pickNear(rows.values(), at) : [];
        shown = list.length;
        o.show(list);
      })
      .finally(() => (reading = false));
  };

  const id = window.setInterval(tick, 250);
  const onHide = () => {
    if (document.visibilityState !== "visible") leave();
  };
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("pagehide", leave);
  return () => {
    window.clearInterval(id);
    document.removeEventListener("visibilitychange", onHide);
    window.removeEventListener("pagehide", leave);
    io?.disconnect();
    leave();
    o.show([]);
  };
}

/* ------------------------------------------------------------ 見本（手元の配りで、同じ箱の別のタブ） */

const MOCK_KEY = "island-game:walk:mock";
/**
 * 見本の歩く人の絵（キャラクターの絵の id）。**本番のほかの人と同じく、視聴者さんのキャラクターの絵で描く**（描き手は
 * 本番と同じ `charImg` の口で読む。手元の配りには口が無いので、撮影の道具が本番の口から中継する。
 * `tools/sprites/route.mjs` の `relayChars`。中継できない絵は届かず、その人は出ない）。
 * 前は前の島の箱型の人形（`art:villager-*`）で描いていて、本番に出ない姿で受入の撮影が採点された（2026-12-16）。
 *
 * 選び方は数だけで決める: 名簿（`RESIDENTS`）のうち絵の在る人を、島に出る日（`on`）の少ない順・出席の少ない順に `n` 人。
 * 日替わりの住人（`rosterOf`）と同じ人が並びにくいように。並んだ日は、描き手が住人のほうを隠す
 * （`scene.ts` の `isTwin`。本番で本人が歩いているときと同じ）。名前は持たない（id だけ）
 * @param n 人数
 * @return 絵の id（`n` 人まで。名簿が足りなければ少ない）
 */
function mockBotIcons(n: number): string[] {
  const out: string[] = [];
  const outs = (on = "") => [...on].filter((c) => c !== "0").length;
  const order = RESIDENTS.map((r, i) => ({ icon: r.icon ?? "", out: outs(r.on), days: r.days, i })).sort((a, b) => a.out - b.out || a.days - b.days || a.i - b.i);
  for (const r of order) if (r.icon && !out.includes(r.icon) && out.length < n) out.push(r.icon);
  return out;
}

/**
 * 見本の行き来。同じ箱（同じ origin）のタブどうしで、localStorage を印の入れ物にする。
 * サーバーの時刻の代わりに手元の時計。`who` が鍵（`?walkas=` の絵）
 *
 * `bots` を渡すと、タブが1つでも、名簿の視聴者さんのキャラクターの絵（`mockBotIcons`）で `bots` 人が自分のそばを輪になって歩く
 * （オーナー 2026-12-09「ほかの人がモックで動いて見える」）。見本の画面だけ。`walkers_selftest.mjs` は渡さない（印の行き来だけを測る）。
 * `pets` を渡すと、見本の人の i 人目が `pets[i]` のペットを連れる（Ver.4 の島の撮影の台だけが渡す。V-A03-1。撮った月の子は
 * `mockWalk.petsOf`）
 */
export function mockWalk(
  who: string,
  opt: { bots?: number; at?: () => { x: number; y: number } | null; pets?: readonly string[] } = {},
): WalkLink {
  const all = (): Record<string, WalkRow> => {
    try {
      return JSON.parse(localStorage.getItem(MOCK_KEY) ?? "{}") as Record<string, WalkRow>;
    } catch {
      return {};
    }
  };
  const save = (row: WalkRow) => {
    const a = all();
    a[row.key] = row;
    localStorage.setItem(MOCK_KEY, JSON.stringify(a));
  };
  let lastMark: WalkMark | null = null;
  /* 歩く見本の人。絵は名簿の視聴者さんのキャラクターの絵（`mockBotIcons`）。輪の中心は書いた点で止め、自分が遠く（別の遊び場）へ
     移ったときだけ置き直す（そばを歩くあいだは追いかけない。近景の画面の外で回って「0人」に見えない） */
  let botIcons: string[] | null = null;
  let botAt: { x: number; y: number } | null = null;
  const botRows = async (): Promise<WalkRow[]> => {
    const n = opt.bots ?? 0;
    /* 自分の印（キャラクターの姿で歩くとき）か、いまの足元（あやとの姿のときは印を書かない） */
    const m = lastMark ?? opt.at?.() ?? null;
    if (!n || !m) return [];
    botIcons ??= mockBotIcons(n);
    if (!botAt || Math.hypot(m.x - botAt.x, m.y - botAt.y) > 320) botAt = { x: m.x, y: m.y };
    const at0 = botAt;
    const t = Date.now();
    const k = botIcons.length;
    return botIcons.map((icon, i) => {
      const a = t / 6000 + (i * 2 * Math.PI) / k;
      const r = 70 + i * 24;
      return {
        icon,
        x: Math.round(at0.x + Math.cos(a) * r),
        y: Math.round(at0.y + Math.sin(a) * r * 0.5),
        dir: "side",
        left: Math.sin(a) > 0,
        walking: true,
        wear: null,
        ...(opt.pets?.[i] ? { pet: opt.pets[i] } : {}),
        key: `mock:bot:${i}`,
        at: t,
        gone: false,
      } satisfies WalkRow;
    });
  };
  return {
    self: async () => who,
    async put(m) {
      lastMark = m;
      save({ ...m, key: who, at: Date.now(), gone: false });
      return true;
    },
    gone() {
      if (lastMark) save({ ...lastMark, walking: false, key: who, at: Date.now(), gone: true });
      lastMark = null;
    },
    async read(since) {
      return [...Object.values(all()).filter((r) => r.at > since), ...(await botRows())];
    },
  };
}

/**
 * 撮影の台の見本の歩く人に連れさせるペット（撮った日の月の子から `n` 匹）。ペットは投げ銭のアラートの季節の猫で、生まれた月が
 * `from` の頭に在る（「12月のクリスマス」。`content/game.ts` の `PETS`・決定の記録 0061 の決定2）。撮った月（日本時間）に
 * いちばん近い月の子から並べ、同じ近さなら先の月の子を先にする（11月は城主のピポの次にサンタのピポ。ハロウィンの子は後）。
 * 前は月を見ずにハロウィンの2匹を連れていて、12月の受入の撮影に季節外れの子が必ず写った（2026-12-16）。
 * Ver.4 の島の撮影の台（`Isle4.tsx` の `MOCK_PETS4`）が呼ぶ。`mockWalk` に付けてあるのは、見本の行き来と同じ口から読むため
 * @param pets ペットの表（`PETS`。並びは近さが同じときの順）
 * @param when 撮った時刻
 * @param n 何匹
 * @return ペットの id（近い順に `n` 匹まで。月の読めない子は最後）
 */
mockWalk.petsOf = (pets: readonly { id: string; from: string }[], when: Date, n = 2): string[] => {
  const now = new Date(when.getTime() + 9 * 3600000).getUTCMonth() + 1;
  /* 近さ（先の月は 2 倍、前の月は 2 倍＋1。同じ近さなら先の月が先に並ぶ） */
  const gap = (from: string) => {
    const m = /^(\d{1,2})月/.exec(from);
    if (!m) return Infinity;
    const month = Number(m[1]);
    return Math.min(((month - now + 12) % 12) * 2, ((now - month + 12) % 12) * 2 + 1);
  };
  return pets
    .map((p, i) => ({ id: p.id, g: gap(p.from), i }))
    .sort((a, b) => a.g - b.g || a.i - b.i)
    .slice(0, n)
    .map((p) => p.id);
};

/** いま出している人を、どれだけ近く数えるか（境で出たり消えたりさせない） */
const WALKER_KEEP = 0.8;
/**
 * 描く人を、段の人数の上限まで近い順に選ぶ。前は出している人をいつも先に数えていて、人の多い日に、離れていった人が枠を
 * 持ち続け、すぐ隣に来た人が描かれなかった（2026-12-23）
 * @param list 届いた人
 * @param max 段の上限
 * @param at 主人公の足元
 * @param shown いま出しているか
 * @return 描く人
 */
export function nearWalkers<W extends { key: string; x: number; y: number }>(list: W[], max: number, at: { x: number; y: number }, shown: (key: string) => boolean): W[] {
  if (list.length <= max) return list;
  const far2 = (w: W) => (shown(w.key) ? WALKER_KEEP ** 2 : 1) * ((w.x - at.x) ** 2 + (w.y - at.y) ** 2);
  return [...list].sort((a, b) => far2(a) - far2(b)).slice(0, max);
}
