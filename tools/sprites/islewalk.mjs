/**
 * **歩ける島の「基本原則」5つと、住人から話しかけてこないこと（F）を、遊ぶ島（`.gi-frame`。`site/components/game/`）で数で見張る。**
 *
 *   ORIGIN=http://127.0.0.1:4150 node tools/sprites/islewalk.mjs
 *   PAGES=/ W=1280 H=800 ORIGIN=... node tools/sprites/islewalk.mjs
 *   BREAK=1 PAGES=/ ORIGIN=... node tools/sprites/islewalk.mjs   # 対照: 守りを1つずつ外して、その判定だけが赤くなるか
 *   BREAK=C ORIGIN=... node tools/sprites/islewalk.mjs           # 1つだけ当てる（A B C D D2 E F）
 *   DEBUG=1 ...                                                  # 測った数を全部出す
 *
 * 終了コード: 0＝通った / 1＝破れがあった / 2＝測れなかった（島が出ない・対照が落ちた・本番を指している）
 *
 * ## これは何を見る道具か
 *
 * あやとの言葉（2026-10-14・本番のスマホ）:
 * 「あやと島の寄りの時の歩く操作性がとても悪い。…基本原則が守られてない印象」。
 * そこで決めた原則5つ（`docs/island-design.md` 3章「歩く島の4原則」と、その後の E）を、
 * **島を作り直した（#1650・`docs/adr/0053`）あとの遊ぶ島**で、同じ約束のまま測る。
 * 前の島（`.isle`・`g.ayato`）は表紙から外れたので、前の版は `/：島が出ていない` で
 * 何も測れなくなっていた（2026-12-09 から赤。後ろの step も1本も回らなかった）。
 *
 * | | 原則 | 前の島で測っていたもの | いまの島で測るもの | 約束を変えたところの出どころ |
 * | --- | --- | --- | --- | --- |
 * | A | 四方に歩ける | 地面を押して上下左右へ world 座標が動く | **ジョイスティックと矢印キー**で上下左右へ動く | 押して歩く口は外した: G-81・G-149・0070 |
 * | B | 主人公は画面の決まった場所に居る | `.isle` の中の足元の高さ・横位置 | `__gameCam.toScreen` で出した足元が、止まるたびに同じ画面位置 | 変えていない（G-82「寄りは主人公を追い、島の端で止まる」） |
 * | C | 建物を押しても面は変わらない | `.isle-hit` を押して行き先・板が変わらない | 近景で建物と地面を押して、行き先・板・足元・会話が変わらない。入るのは決めるボタンだけ | 押して歩く・話す口は外した: G-149・0070 |
 * | D | 字は画面の決まった場所に出る | 札と吹き出しの上辺が画面の上の1か所 | 会話の板（`.gt`）が下のまん中の1か所で、道具と重ならない。**島の上の札**（D2）は前の約束のまま | 会話の板が下のまん中: G-89・0053 決定5 |
 * | E | 札が上の道具を覆わない | 札が左上の「島をながめる」「島の地図」を隠さない | 引きは「島の地図」「島を歩く」、寄りは「島をながめる」とメニューのボタンを、ほかの要素が覆わない（重なり順で見る） | 変えていない |
 * | F | 住人から話しかけてこない | （前の島は降りて9秒で住人が声をかける作りで、測っていない） | 近景で住人のそばを矢印で歩き回り、止まって待っても、こちらが押さないかぎり会話の板（`.gt`）が1度も DOM に入らず、住人が手を振る（会話の）姿にならない。裏返しに、決めるボタンの「話す」を押せば板が開く | オーナー 2026-12-11「住人が話しかけてくる仕様がある？あれば消して欲しい」: G-89・0072 |
 *
 * ## 測りかたの決め
 *
 * - **視聴者さんが歩く島（Ver.4 の島。`v4/Isle4.tsx`）を、ログインしていない人の姿（`?v4mock=guest`）で開く。**
 *   2026-12-19 に全員の島が Ver.4 に替わったあとも、2026-12-22 まで `?gamemock=1`（前の版の島）を測っていて、
 *   もう誰も歩かない島の赤を出していた（`docs/island-misses.md` #410）。台の口は手元の配り（127.0.0.1・localhost）で
 *   だけ開く（`site/components/game/local.ts`）ので、本番を指しているときは測れず 2 で落ちる。
 *   歩く位置・カメラ・建物の画面の矩形は、そのときだけ出る確かめの口（`window.__game4`・`window.__gameCam`。
 *   `Isle4.tsx`・`scene.ts`）から読む。下の `HOOK` が、道具の中の名前（`__gameScene`）に合わせて渡す
 * - **押すのは実際の入力で。** ジョイスティックは台を押して離すまでを `mouse` で、矢印はキーで。
 *   確かめの口で位置を書き換えない（読むだけ。降りる所を決める `mode("near", 場所)` だけは使う）
 * - **覆われているかは、重なり順で見る。** 指を通す設定（`pointer-events: none`）の札は
 *   `elementFromPoint` に出てこないので、全要素の指を一時的に通して `elementsFromPoint` を読み、
 *   道具より上にある**絵の付いた**要素を数える
 * - **「何も起きない」だけを見る判定は、全部が死んでいても緑。** 建物を押して面が変わらないことと、
 *   決めるボタンで**入れる**ことを対で見る
 */
import { chromium } from "playwright-core";
import { greetDone } from "./greet4.mjs";
import { at, net, LOCAL } from "./islereachsite.mjs";
import { ORIGIN } from "./prod.mjs";
import { offline } from "./route.mjs";

const PAGES = (process.env.PAGES || "/,/island/balkans").split(",").filter(Boolean);
const W = Number(process.env.W || 0);
const H = Number(process.env.H || 0);
/** 画面の大きさ。既定はスマホ（390×844）の2面と、広い枠（1280×800）の表紙 */
const VIEWS = W
  ? PAGES.map((p) => ({ path: p, w: W, h: H || 844 }))
  : [...PAGES.map((p) => ({ path: p, w: 390, h: 844 })), ...(PAGES.includes("/") && process.env.WIDE !== "0" ? [{ path: "/", w: 1280, h: 800 }] : [])];
/** 1方向を押している時間（ミリ秒）。歩く速さは 110 単位/秒（`layout.ts` の WALK_SPEED）なので約 77 単位 */
const HOLD_MS = Number(process.env.HOLD_MS || 2500);
/** 押し終えてから、カメラが追いつくのを待つ（ease は 1 秒あたり 12 と 6。0.9 秒で 99%） */
const SETTLE_MS = Number(process.env.SETTLE_MS || 900);
/** その向きへ「歩けた」と言える最小の移動量（ワールド単位）。主人公の背（60）と同じ */
const MIN_STEP = Number(process.env.MIN_STEP || 30);
/** 1方向あたり、動けなかったときにもう一度試す回数 */
/* 対照（BREAK）の回は、判定が赤くなるかだけ見ればよいので、試す回数を減らして短くする */
const TRIES = Number(process.env.TRIES || (process.env.BREAK ? 2 : 3));
/** 定位置からのずれを、どこまで許すか（画面 px） */
const HOLD_TOL = Number(process.env.HOLD_TOL || 4);
/** 押して確かめる建物の軒数 */
const HOUSES = Number(process.env.HOUSES || (process.env.BREAK ? 1 : 3));
/** 会話の板が出る場所が動いてよい量（画面 px） */
const SAY_TOL = Number(process.env.SAY_TOL || 2);
/**
 * F: 住人のそばを歩き回る長さ（ミリ秒）。前の声かけは近景に降りて 9 秒・96 単位以内で開いたので、それより長く。
 * そのあと止まって待つ長さ（`F_STILL_MS`）
 */
const F_MS = Number(process.env.F_MS || (process.env.BREAK ? 11000 : 14000));
/** 「話す」が1度も出ないときに、寄るのを続ける長さの上限（ミリ秒） */
const F_MAX_MS = 45000;
const F_STILL_MS = Number(process.env.F_STILL_MS || 3000);
/** 話せる近さ（`layout.ts` の TALK_REACH。縦は 1.4 倍に数える）。ここまで寄れたら「そばに居た」 */
const TALK_REACH = 56;
const BREAK = (process.env.BREAK || "").toUpperCase();
const DEBUG = process.env.DEBUG === "1";

/** 判定の札。A〜E は原則。D は 会話の板(D1)と島の上の札(D2) に分ける。F は住人から話しかけてこない（G-89・0072） */
const IDS = ["A", "B", "B2", "C", "D1", "D2", "E", "F"];
const NAME = {
  A: "四方に歩ける",
  B: "主人公は決まった場所",
  B2: "建物の前でも足元は動かない",
  C: "建物を押しても面は変わらない",
  D1: "会話の板は決まった場所",
  D2: "寄りの島の上に札を貼らない",
  E: "上の道具を覆わない",
  F: "住人から話しかけてこない",
};

const dbg = (...a) => DEBUG && console.log("   ·", ...a);

/* ---- 島の中を読む ------------------------------------------------------- */

/** 歩く位置・カメラ・足元の画面位置・出ている板を1回ぶん。口の見本が無ければ null */
const READ = `(() => {
  const sc = window.__gameScene, cam = window.__gameCam;
  if (!sc || !cam) return null;
  const w = sc.where(), c = cam.get();
  const hero = cam.toScreen(w.x, w.y);
  const world = document.querySelector(".gi-world").getBoundingClientRect();
  return {
    wx: w.x, wy: w.y, mode: w.mode, looking: !!w.looking,
    camx: w.cam.x, camy: w.cam.y,
    hx: hero.x, hy: hero.y, W: c.W, H: c.H, foot: c.foot, lift: c.lift, moving: !!c.moving,
    ox: world.left, oy: world.top,
    path: location.pathname,
    sheet: !!document.querySelector(".play-sheets, .u4-full, .u4-panel"),
    talk: !!document.querySelector(".gt"),
    act: !!document.querySelector(".play-act"),
  };
})()`;

/** 道具が、ほかの絵の付いた要素に覆われていないか。全要素の指を一時的に通して、重なり順で読む */
const COVER = `((sels) => {
  const st = document.createElement("style");
  st.textContent = "*{pointer-events:auto!important}";
  document.head.appendChild(st);
  const painted = (e) => {
    const c = getComputedStyle(e);
    if (c.visibility === "hidden" || Number(c.opacity) < 0.05 || c.display === "none") return false;
    if (/^(IMG|SVG|CANVAS|VIDEO)$/i.test(e.tagName)) return true;
    const bg = c.backgroundColor;
    if (bg && !/^(transparent|rgba\\(\\s*0,\\s*0,\\s*0,\\s*0\\s*\\))$/.test(bg)) return true;
    if (c.backgroundImage !== "none") return true;
    for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim()) return true;
    return false;
  };
  const name = (e) => (typeof e.className === "string" && e.className.trim().split(/\\s+/)[0]) || e.tagName.toLowerCase();
  const out = [];
  try {
    for (const sel of sels) {
      const t = document.querySelector(sel);
      if (!t) { out.push({ sel, state: "無い" }); continue; }
      const cs = getComputedStyle(t);
      if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) < 0.05) { out.push({ sel, state: "見えない" }); continue; }
      const r = t.getBoundingClientRect();
      if (r.width < 4 || r.height < 4) { out.push({ sel, state: "見えない" }); continue; }
      const by = {};
      for (const fx of [0.2, 0.5, 0.8]) for (const fy of [0.2, 0.5, 0.8]) {
        const x = r.left + r.width * fx, y = r.top + r.height * fy;
        if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) continue;
        const stack = document.elementsFromPoint(x, y);
        const i = stack.findIndex((e) => t.contains(e));
        for (const e of i < 0 ? stack : stack.slice(0, i)) {
          if (e.contains(t) || !painted(e)) continue;
          by[name(e)] = (by[name(e)] || 0) + 1;
        }
      }
      out.push({ sel, state: "見える", by });
    }
  } finally { st.remove(); }
  return out;
})`;

/**
 * 会話の板（`.gt`）が DOM に入った回数を、ページの中で数える（F）。読むたびに居るかを見るだけだと、
 * 読むあいだに開いて閉じた板を見逃すので、入ったことそのものを数える
 */
const WATCH_TALK = `(() => {
  if (window.__talkSeen) return true;
  const seen = { n: 0 };
  window.__talkSeen = seen;
  new MutationObserver((ms) => {
    for (const m of ms) for (const e of m.addedNodes)
      if (e.nodeType === 1 && (e.matches(".gt") || (e.querySelector && e.querySelector(".gt")))) seen.n++;
  }).observe(document.body, { childList: true, subtree: true });
  return true;
})()`;
const TALK_SEEN = `(window.__talkSeen ? window.__talkSeen.n : -1)`;

/** F: 主人公の足元・見えている住人（会話の姿か）・決めるボタンの字 */
const FOLK_NOW = `(() => {
  const sc = window.__gameScene, cam = window.__gameCam;
  if (!sc || !cam || !cam.folk) return null;
  const w = sc.where();
  const act = document.querySelector(".play-act");
  return {
    x: w.x, y: w.y,
    folk: cam.folk().map((f) => ({ icon: f.icon, x: f.x, y: f.y, talk: !!f.talk })),
    act: act ? act.textContent.trim() : "",
  };
})()`;

/** 会話の板の箱と、画面の道具が見えているか */
const TALKBOX = `(() => {
  const g = document.querySelector(".gt");
  if (!g) return null;
  const b = g.getBoundingClientRect();
  const fr = document.querySelector(".gi-frame").getBoundingClientRect();
  const vis = (s) => { const e = document.querySelector(s); if (!e) return false; const c = getComputedStyle(e);
    if (c.visibility === "hidden" || Number(c.opacity) < 0.05 || c.display === "none") return false;
    const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 &&
      Math.min(r.right, b.right) - Math.max(r.left, b.left) > 0 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 0; };
  return {
    top: Math.round(b.top - fr.top), bottom: Math.round(b.bottom - fr.top),
    mid: Math.round((b.left + b.right) / 2 - fr.left), w: Math.round(b.width),
    FW: Math.round(fr.width), FH: Math.round(fr.height),
    overlap: [".gi-look", ".h4-btn", ".gi-stick", ".gi-zoom", ".play-act"].filter(vis),
  };
})()`;

/** 寄りで、島の上に出ている札（絵の札。`scene.ts` の addSign）。枠の中に入っているものだけ */
const SIGNS = `(() => {
  const cam = window.__gameCam;
  if (!cam) return null;
  const c = cam.get();
  return cam.things().filter((t) => t.kind === "sign" && t.b[2] > 0 && t.b[0] < c.W && t.b[3] > 0 && t.b[1] < c.H).map((t) => t.label);
})()`;

/* ---- 仕込み（対照）------------------------------------------------------
   **「なんでも緑と言う道具」になっていないことまで見る。**
   5つの原則それぞれに、その判定だけが落ちるはずの仕込みを当てる。
   ------------------------------------------------------------------------ */
const PLANT = {
  /* A: ジョイスティックの台と矢印キーが効かない（歩けない） */
  A: `(() => {
    document.addEventListener("pointerdown", (e) => { if (e.target.closest && e.target.closest(".gi-stick")) e.stopImmediatePropagation(); }, true);
    document.addEventListener("keydown", (e) => { if (/^(Arrow|Key[WASD])/.test(e.code)) e.stopImmediatePropagation(); }, true);
    return true;
  })()`,
  /* B: 歩いたぶんだけ、主人公が画面の上でずれていく（カメラが追わない日の姿）。
     本物のカメラは壊せないので、読む口（toScreen）を歪める。道具が「ずれ」を拾えるかだけを見る */
  B: `(() => {
    const cam = window.__gameCam, sc = window.__gameScene, o = cam.toScreen;
    let k0 = null;
    cam.toScreen = (x, y) => { const r = o(x, y); const w = sc.where(); k0 = k0 || { x: w.x, y: w.y };
      return { x: r.x + (w.x - k0.x) * 0.6, y: r.y + (w.y - k0.y) * 0.6 }; };
    return true;
  })()`,
  /* C: 島を押すと歩き出し、面（行き先）まで変わる。0070 より前の姿 */
  C: `(() => {
    document.addEventListener("click", (e) => {
      if (!e.target.closest || !e.target.closest(".gi-surface")) return;
      window.__gameScene.mode("near", "market");
      history.pushState({}, "", "/about");
    }, true);
    return true;
  })()`,
  /* D: 会話の板が上へ出る（下のまん中の約束を破る） */
  D: `(() => {
    const st = document.createElement("style");
    st.textContent = ".gt { top: 8px !important; bottom: auto !important }";
    document.head.appendChild(st);
    return true;
  })()`,
  /* D2: 近景の島の上に札が貼られる（読む口 things に札を1枚足す。読む口が札を拾えるかを見る） */
  D2: `(() => {
    const cam = window.__gameCam, o = cam.things;
    cam.things = () => [...o(), { label: "sign:対照", kind: "sign", z: 0, sort: 0, legacy: null, b: [10, 10, 60, 40] }];
    return true;
  })()`,
  /* E: 「見わたす」を「島をながめる」の真上へ動かして覆う（新しい道具を同じ所に置いた日の姿） */
  E: `(() => {
    const st = document.createElement("style");
    const box = document.querySelector(".gi-look").getBoundingClientRect();
    const fr = document.querySelector(".gi-frame").getBoundingClientRect();
    st.textContent = ".gi-zoom { left: " + (box.left - fr.left) + "px !important; top: " + (box.top - fr.top) + "px !important; right: auto !important; bottom: auto !important; z-index: 9 !important; display: block !important; visibility: visible !important; opacity: 1 !important }";
    document.head.appendChild(st);
    return true;
  })()`,
  /* F: 住人のほうから話しかけてくる（0072 より前の姿）。歩き回りの始めに仕掛ける（下の `CALL_PLANT`）。
     ほかの判定の測りに混ざらないよう、ここでは何もしない */
  F: `true`,
};
const PLANT_ID = { A: "A", B: "B", C: "C", D: "D1", D2: "D2", E: "E", F: "F" };
/** F の仕込み: 4 秒たったら、いちばん近い住人に「着いた」ことにして会話の板を開く（前の声かけと同じ口） */
const CALL_PLANT = `(() => {
  setTimeout(() => {
    const sc = window.__gameScene, cam = window.__gameCam;
    const w = sc.where();
    const words = new Set(sc.folkIcons());
    const f = cam.folk().filter((x) => words.has(x.icon)).sort((a, b) => Math.hypot(a.x - w.x, a.y - w.y) - Math.hypot(b.x - w.x, b.y - w.y))[0];
    if (f) sc.arrive("folk:" + f.icon);
  }, 4000);
  return true;
})()`;

/* ---- 入力 --------------------------------------------------------------- */

const VEC = { u: [0, -1], d: [0, 1], l: [-1, 0], r: [1, 0] };
const KEY = { u: "ArrowUp", d: "ArrowDown", l: "ArrowLeft", r: "ArrowRight" };
const DIR_NAME = { d: "下", u: "上", l: "左", r: "右" };

/**
 * 押している間の待ち。`done()` が true になるか、ms が過ぎるまで。
 * **時間ではなく動いた量で待つ**: 描き手は 1 フレームを 0.05 秒までしか進めない（`scene.ts` の dt）ので、
 * ソフトウェア描画の遅い箱では同じ 0.7 秒でも歩く量が 1/4 になり、「歩けない」に見える（4方向とも 22 単位で止まった）
 */
async function holdWait(p, ms, done) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    await p.waitForTimeout(150);
    if (done && (await done())) return;
  }
}

/** ジョイスティックの台を押して、向きへ倒したまま ms 待って離す */
async function stickHold(p, dir, ms, done) {
  const c = await p.evaluate(() => {
    const e = document.querySelector(".gi-stick");
    if (!e) return null;
    const r = e.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2, vw: innerWidth, vh: innerHeight };
  });
  if (!c) return false;
  const [vx, vy] = VEC[dir];
  /* 台が画面の下ふちに近いと、40px 倒した先が画面の外になって指が届かない。入る分だけ倒す */
  const room = vx > 0 ? c.vw - 2 - c.x : vx < 0 ? c.x - 2 : vy > 0 ? c.vh - 2 - c.y : c.y - 2;
  const R = Math.max(14, Math.min(40, room));
  await p.mouse.move(c.x, c.y);
  await p.mouse.down();
  await p.mouse.move(c.x + vx * R, c.y + vy * R, { steps: 3 });
  await holdWait(p, ms, done);
  await p.mouse.up();
  return true;
}
async function keyHold(p, dir, ms, done) {
  await p.evaluate(() => document.querySelector(".gi-surface")?.focus({ preventScroll: true }));
  await p.keyboard.down(KEY[dir]);
  await holdWait(p, ms, done);
  await p.keyboard.up(KEY[dir]);
}

/**
 * 決めるボタンのまん中を、指（マウス）で押す。`p.click` は「動かなくなるまで」をページの描く間合いで待つので、混んだ箱の
 * 広い画面では 30秒でも押せなかった。画面の上の点を押すだけなので、上に物が覆っていれば、人と同じにその物に当たる
 */
async function tapAct(p) {
  const c = await p.evaluate(() => {
    const r = document.querySelector(".play-act")?.getBoundingClientRect();
    return r ? [r.left + r.width / 2, r.top + r.height / 2] : null;
  });
  if (c) await p.mouse.click(c[0], c[1]);
}

/** 会話の板が開いていたら閉じる（開いているあいだは歩けず、台も板に隠れる）。住人のほうからは開かない（F が数える）ので、ふだんは何もしない */
async function shutTalk(p) {
  for (let i = 0; i < 3; i++) {
    if (!(await p.$(".gt"))) return;
    await p.click(".gt-close", { timeout: 1500 }).catch(() => {});
    await p.waitForTimeout(450);
  }
}

/** 別の遊び場の前へ降り直す。歩いている途中で板が開いて止められたとき、別の所で測り直す */
async function relocate(p, k) {
  const ids = await p.evaluate(() => window.__gameScene.spots().map((s) => s.id));
  if (!ids.length) return;
  await p.evaluate(() => window.__gameScene.mode("far"));
  await p.waitForTimeout(700);
  await p.evaluate((i) => window.__gameScene.mode("near", i), ids[(k * 4 + 1) % ids.length]);
  await p.waitForTimeout(1500);
  await shutTalk(p);
}

/** 動いた量（その向きへ） */
const moved = (dir, a, b) =>
  dir === "d" ? b.wy - a.wy : dir === "u" ? a.wy - b.wy : dir === "l" ? a.wx - b.wx : b.wx - a.wx;

/* ---- 島に入る ----------------------------------------------------------- */

const urlOf = (path) => {
  const u = at(path);
  return u + (u.includes("?") ? "&" : "?") + "v4mock=guest";
};
/**
 * ページの始めに置く。(1) この端末は前に Ver.4 の島を描いた（`v4/gate4.ts` の印。台の口には答えるサーバーが無いので、
 * 印が無いと前の版へ落ちる） (2) Ver.4 の島の確かめの口（`__game4`）を、道具の中の名前で読めるようにする
 */
const HOOK = () => {
  try {
    localStorage.setItem("island-game:layer", "v4");
  } catch {
    /* 空のページ（about:blank）では置けない */
  }
  let shim = null;
  let from = null;
  Object.defineProperty(window, "__gameScene", {
    configurable: true,
    get() {
      const g = window.__game4;
      if (!g) return undefined;
      if (from !== g) {
        from = g;
        shim = {
          where: () => g.where(),
          spots: () => g.spots(),
          /* `near` は、いったん引いてから降ろすところまでを1つでやる。引くだけの回は何もしない */
          mode: (m, at) => (m === "near" ? g.near(at) : undefined),
          arrive: (id) => g.arrive(id),
          folkIcons: () => g.folkIcons(),
        };
      }
      return shim;
    },
  });
};

/**
 * 面を開く。開き直すときは、いちど空のページを挟む（2026-12-11。run 48800473927）。
 * 決めるボタンで扉に入った直後は、まだ同じ道（`/`）に居ることがある。そこへ同じ道で開き直すと、ブラウザは読み直しとして
 * 履歴の状態（近景の段と入った扉の控え）を残し、島は「戻るで扉の前へ帰ってきた」（`backStack.ts` の `doorBack`）として
 * 自分で近景へ降り始める。そのあいだ「島を歩く」は組み立て中（`aria-disabled`）で押せず、遅い CI の 1280×800 では
 * 組み立てが 30 秒を超えて落ちていた。測りたいのは表紙からなので、履歴を持ち越さない
 */
async function open(p, path) {
  if (p.url() !== "about:blank") await p.goto("about:blank").catch(() => {});
  await p.goto(urlOf(path), { waitUntil: "load", timeout: 60000 }).catch(() => {});
  await p.waitForSelector(".gi-frame", { timeout: 30000 });
}
/**
 * 「島を歩く」が押せなかったときに、押せない理由を数で残す（2026-12-11。1280×800 だけが CI で時々 30 秒待って落ち、
 * Playwright の呼び出しの記録が 120 字で切れて理由が読めなかった）。ページの中の仕事が止まっていても待ち続けないよう、
 * 読むのは 5 秒まで。描くコマの間（2 秒ぶん）・ボタンの矩形と、その中心にいちばん上で出ている要素・枠の段を読む
 */
async function whyNoClick(p) {
  const read = p.evaluate(async () => {
    const gaps = [];
    let last = performance.now();
    const t0 = last;
    await new Promise((ok) => {
      const f = (t) => {
        gaps.push(Math.round(t - last));
        last = t;
        if (t - t0 > 2000) ok();
        else requestAnimationFrame(f);
      };
      requestAnimationFrame(f);
    });
    const b = document.querySelector(".gi-walk");
    const r = b?.getBoundingClientRect();
    const top = r ? document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) : null;
    const f = document.querySelector(".gi-frame");
    const cs = b ? getComputedStyle(b) : null;
    return {
      frames: gaps.length,
      gapMax: Math.max(0, ...gaps),
      rect: r ? [r.x, r.y, r.width, r.height].map(Math.round).join(",") : null,
      top: top ? `${top.tagName.toLowerCase()}.${String(top.className).split(" ")[0]}` : null,
      vis: cs ? `${cs.visibility}/${cs.opacity}/${cs.pointerEvents}` : null,
      view: f?.dataset.view ?? null,
      live: f?.dataset.live ?? null,
      scrollY: Math.round(scrollY),
      busy: b?.className ?? null,
    };
  });
  const cap = new Promise((ok) => setTimeout(() => ok({ stalled: "5 秒たってもページの中で答えが返らない（メインの仕事が止まっている）" }), 5000));
  return Promise.race([read, cap]).catch((e) => ({ readErr: String(e).slice(0, 160) }));
}

async function enterNear(p) {
  await p.waitForSelector(".gi-walk", { state: "visible", timeout: 30000 });
  try {
    await p.click(".gi-walk");
  } catch (e) {
    const log = String(e).split("\n").filter((l) => l.trim()).slice(0, 12).join(" / ");
    throw new Error(`島を歩くが押せない: ${log} / ページの中: ${JSON.stringify(await whyNoClick(p))}`);
  }
  await p.waitForFunction(
    () => {
      const f = document.querySelector(".gi-frame");
      return !!(f && f.dataset.view === "near" && f.dataset.live && window.__gameCam && window.__gameScene && !window.__gameCam.get().moving);
    },
    null,
    { timeout: 60000 },
  );
  /* 初めて来た人には案内鳥のあいさつが自動で始まり、そのあいだは歩けない（VU-42）。人と同じに閉じてから歩く */
  await greetDone(p);
  await p.waitForTimeout(1200);
}

/* ---- 1面ぶん ------------------------------------------------------------ */

async function run(ctx, view, plant) {
  const p = await ctx.newPage();
  const errs = [];
  p.on("pageerror", (e) => errs.push(String(e).slice(0, 90)));
  await open(p, view.path);
  const R = () => p.evaluate(READ);
  /** 記録。判定の札 → 言い分 */
  const say = Object.fromEntries(IDS.map((k) => [k, []]));
  const note = {};

  /* --- E（引き）: 島の地図と「島を歩く」が覆われていない ---------------- */
  const farCover = await p.evaluate(`${COVER}(${JSON.stringify([".gi-atlas", ".gi-walk"])})`);
  dbg("引き", JSON.stringify(farCover));

  await enterNear(p);
  await p.evaluate(WATCH_TALK);
  if (plant && PLANT[plant]) await p.evaluate(PLANT[plant]);
  const start = await R();
  /** 押していないのに会話の板が開いた回（F）。四方へ歩くあいだ */
  const seenA0 = await p.evaluate(TALK_SEEN);
  if (!start) {
    await p.close();
    return { skip: "確かめの口（__gameScene・__gameCam）が出ない" };
  }
  note.size = `${start.W}x${start.H}`;

  /* --- A と B: 四方へ歩く。止まるたびに主人公の画面位置を測る ------------- */
  const holds = [];
  /** カメラが追いつくまで待って読む（位置と足元の割合が動かなくなるまで。上限 SETTLE_MS×3） */
  const settleRead = async () => {
    let r = null;
    for (let i = 0; i < Math.ceil((SETTLE_MS * 5) / 150); i++) {
      await p.waitForTimeout(150);
      const n = await R();
      if (!n) return r;
      const calm = r && Math.abs(n.hx - r.hx) < 0.4 && Math.abs(n.hy - r.hy) < 0.4 && Math.abs(n.foot - r.foot) < 0.001 && i * 150 >= 300;
      r = n;
      if (calm) break;
    }
    return r;
  };
  const stopAt = async (label) => {
    const r = await settleRead();
    /* 会話中は足元の割合が別（板が下を覆う）。歩いている回ではない */
    if (!r || r.talk) return;
    const free = Math.abs(r.camx - r.wx) < 1 && Math.abs(r.camy - r.wy) < 1; // 端でカメラが止まっていない回
    holds.push({ label, free, hx: r.hx, hy: r.hy, W: r.W, H: r.H, foot: r.foot, lift: r.lift });
  };
  await stopAt("降り立ち");
  const reach = { stick: {}, key: {} };
  for (const via of ["stick", "key"]) {
    /* **順は 上 → 右 → 下 → 左。** 降り立つのは広場のまん中だが、先に北へ上がってから南を試す
       （世界の端に当たって 0 と出たのを「歩けない」と読まない。前の版の決めと同じ） */
    for (const dir of ["u", "r", "d", "l"]) {
      let best = 0;
      let interrupted = 0;
      for (let i = 0; i < TRIES; i++) {
        /* 毎回、いまの足元から測り直す（行き止まりで動けなかったら、反対へ少し戻してから試す） */
        const here = await R();
        await shutTalk(p);
        const done = async () => {
          const n = await R();
          return moved(dir, here, n) >= MIN_STEP * 2 || !!(await p.$(".gt"));
        };
        if (via === "stick") {
          if (!(await stickHold(p, dir, HOLD_MS, done))) break;
        } else await keyHold(p, dir, HOLD_MS, done);
        await stopAt(`${via === "stick" ? "台" : "キー"}${DIR_NAME[dir]}`);
        const now = await R();
        best = Math.max(best, Math.round(moved(dir, here, now)));
        if (best >= MIN_STEP) break;
        /* 歩いている途中で板が開いた回は、歩けないのではなく止められた（押していないのに開いたことは F が数える）。別の所へ降りて測り直す */
        if (await p.$(".gt")) {
          interrupted++;
          await shutTalk(p);
          await relocate(p, interrupted);
          continue;
        }
        const back = { u: "d", d: "u", l: "r", r: "l" }[dir];
        await shutTalk(p);
        if (via === "stick") await stickHold(p, back, 1200);
        else await keyHold(p, back, 1200);
      }
      reach[via][dir] = best;
    }
  }
  dbg("四方", JSON.stringify(reach));
  const weak = [];
  for (const via of ["stick", "key"])
    for (const [d, v] of Object.entries(reach[via])) if (v < MIN_STEP) weak.push(`${via === "stick" ? "台" : "キー"}で${DIR_NAME[d]}(${v})`);
  if (weak.length) say.A.push(`歩けない向き ${weak.join("・")}`);
  const seenA = (await p.evaluate(TALK_SEEN)) - seenA0;
  if (seenA > 0) say.F.push(`四方へ歩いているあいだに、押していないのに会話の板が ${seenA} 回開いた`);

  /* B: 端でカメラが止まっていない回だけで、画面の位置が動かない。
     足元の割合（foot）が降り立ちと違う回（建物の前で足元が下がる）は B2 で見る */
  const foot0 = holds.length ? holds[0].foot : 0;
  const free = holds.filter((h) => h.free && Math.abs(h.foot - foot0) <= 0.01);
  const pinned = holds.filter((h) => !h.free).length;
  note.hold = free.length ? { n: free.length, pinned } : { n: 0, pinned };
  /* 歩けなかった（A が赤い）ときは、止まる位置が増えないので B は測れない。A の赤に任せて B は赤にしない */
  if (free.length < 3) {
    if (!weak.length) say.B.push(`定位置を測れた回が少ない（${free.length}回。端で止めた回は${pinned}回）`);
  }
  else {
    const ys = free.map((h) => h.hy);
    const xs = free.map((h) => h.hx);
    const dy = Math.max(...ys) - Math.min(...ys);
    const dx = Math.max(...xs) - Math.min(...xs);
    const off = Math.max(...free.map((h) => Math.abs(h.hx - h.W / 2)));
    note.hold.y = `${Math.round(Math.min(...ys))}〜${Math.round(Math.max(...ys))}`;
    note.hold.x = `${Math.round(Math.min(...xs))}〜${Math.round(Math.max(...xs))}`;
    note.hold.foot = foot0.toFixed(2);
    if (dy > HOLD_TOL || dx > HOLD_TOL) say.B.push(`主人公が動く 縦${Math.round(dy)}px 横${Math.round(dx)}px（端で止めた回は除く）`);
    if (off > HOLD_TOL) say.B.push(`主人公が横のまん中に居ない（ずれ ${Math.round(off)}px）`);
  }
  dbg("定位置", JSON.stringify(holds.map((h) => [h.label, h.free ? "" : "端", Math.round(h.hx), Math.round(h.hy), h.foot.toFixed(2), h.lift])));

  /* --- C: 近景で押しても、歩かない・話さない・面が変わらない ---------------- */
  const keep = [];
  const path0 = new URL(urlOf(view.path)).pathname;
  const pressed = async (name, x, y) => {
    await shutTalk(p);
    const a = await R();
    await p.mouse.click(x, y);
    await p.waitForTimeout(700);
    const b = await R().catch(() => null);
    if (!b) return;
    const gone = Math.hypot(b.wx - a.wx, b.wy - a.wy);
    keep.push({ name, walked: gone > 3, path: b.path !== a.path, sheet: b.sheet && !a.sheet, talk: b.talk && !a.talk });
    if (b.path !== a.path) await p.evaluate((q) => history.replaceState({}, "", q), a.path).catch(() => {});
  };
  /** 画面の点のうち、島の面（`.gi-surface`）がいちばん上にあるもの */
  const surfacePoint = (cands) =>
    p.evaluate((cs) => {
      for (const [x, y] of cs) {
        if (x < 4 || y < 4 || x > innerWidth - 4 || y > innerHeight - 4) continue;
        const e = document.elementFromPoint(x, y);
        if (e && e.classList.contains("gi-surface")) return [Math.round(x), Math.round(y)];
      }
      return null;
    }, cands);
  {
    const r = await R();
    const gx = r.ox + r.hx;
    const gy = r.oy + r.hy;
    for (const [name, dx, dy] of [["地面（左）", -90, -40], ["地面（右）", 90, -40], ["地面（上）", 0, -170], ["地面（下）", 0, 90]]) {
      const pt = await surfacePoint([[gx + dx, gy + dy], [gx + dx * 1.4, gy + dy * 1.2], [gx + dx * 0.6, gy + dy * 0.8]]);
      if (pt) await pressed(name, pt[0], pt[1]);
    }
  }
  /* 建物: その前に降りて、建物の絵の真ん中を押す */
  const spots = await p.evaluate(() => window.__gameScene.spots().map((s) => s.id).filter((id) => id.startsWith("town:")));
  let houses = 0;
  for (const id of spots) {
    if (houses >= HOUSES) break;
    await p.evaluate(() => window.__gameScene.mode("far"));
    await p.waitForTimeout(700);
    await p.evaluate((i) => window.__gameScene.mode("near", i), id);
    await p.waitForTimeout(1500);
    const hb = await p.evaluate((label) => {
      const c = window.__gameCam;
      const k = c.things().filter((t) => t.label === label)[0];
      return k ? { b: k.b, ox: document.querySelector(".gi-world").getBoundingClientRect() } : null;
    }, `house:${id.slice(5)}`);
    if (!hb) continue;
    const o = await R();
    const [x0, y0, x1, y1] = hb.b;
    const cx = o.ox + (x0 + x1) / 2;
    const cy = o.oy + (y0 + y1) / 2;
    const pt = await surfacePoint([[cx, cy], [cx, cy + (y1 - y0) * 0.2], [cx, cy - (y1 - y0) * 0.2], [cx - (x1 - x0) * 0.25, cy], [cx + (x1 - x0) * 0.25, cy],
      /* 上のまん中の帯が建物の真ん中に掛かる広い枠でも押せる点を探せるよう、建物の下のほうも候補にする（点を探すだけ。判定は変えない） */
      [cx, y1 - (y1 - y0) * 0.12], [cx, y1 - (y1 - y0) * 0.3], [cx - (x1 - x0) * 0.25, y1 - (y1 - y0) * 0.2], [cx + (x1 - x0) * 0.25, y1 - (y1 - y0) * 0.2]]);
    if (!pt) continue;
    houses++;
    await pressed(`建物（${id.slice(5)}）`, pt[0], pt[1]);
  }
  note.keep = `${keep.length}か所（建物${houses}軒）`;
  for (const k of keep) {
    if (k.walked) say.C.push(`押したら歩いた ${k.name}`);
    if (k.path) say.C.push(`押したら面が変わった ${k.name}`);
    if (k.sheet) say.C.push(`押したら板が開いた ${k.name}`);
    if (k.talk) say.C.push(`押したら話し出した ${k.name}`);
  }
  if (!houses) say.C.push("押せる建物が1軒も見つからない（測れていない）");

  /* 裏返し: 決めるボタンで、ちゃんと入れること。**押しても何も起きないだけの緑は、全部が死んでいても緑** */
  let went = null;
  if (spots.length) {
    await p.evaluate(() => window.__gameScene.mode("far"));
    await p.waitForTimeout(700);
    await p.evaluate((i) => window.__gameScene.mode("near", i), spots[0]);
    await p.waitForTimeout(1500);
    /* 見えているかは、こちらから読みに行く。`waitForSelector` はページの描く間合いで見るので、1コマに1秒近く掛かる混んだ箱の
       広い画面では、ボタンが出ているのに 6秒で「出ない」と言った（2026-12-22。16回のうち5回） */
    let hasAct = false;
    for (const t0 = Date.now(); !hasAct && Date.now() - t0 < 20000; ) {
      hasAct = await p.evaluate(() => {
        const e = document.querySelector(".play-act");
        return !!e && getComputedStyle(e).visibility === "visible" && e.getBoundingClientRect().width > 4;
      });
      if (!hasAct) await p.waitForTimeout(300);
    }
    if (hasAct) {
      const before = await R();
      await tapAct(p);
      for (let i = 0; i < 10 && !went?.in; i++) {
        await p.waitForTimeout(1000);
        const after = await R().catch(() => null);
        went = { in: !after || after.path !== before.path || after.sheet };
      }
    } else {
      /* 出ないときは、何が居たかを残す（描き手の向き・足元・そばの住人・開いている板） */
      note.noAct = await p.evaluate((id) => {
        const sc = window.__gameScene;
        const w = sc.where();
        const st = sc.spots().find((s) => s.id === id);
        const near = window.__gameCam.folk().map((f) => [f.icon, Math.round(Math.hypot(f.x - w.x, f.y - w.y))]).sort((a, b) => a[1] - b[1]).slice(0, 2);
        const open = [...document.querySelectorAll(".st4-board, .st4-talk, .gt, .u4-full, .u4-panel, [role=dialog]")].map((e) => e.className).slice(0, 4);
        const act = document.querySelector(".play-act");
        return JSON.stringify({ id, focus: window.__game4?.focus() ?? null, view: document.querySelector(".gi-frame")?.dataset.view, where: [Math.round(w.x), Math.round(w.y)], stand: st && [Math.round(st.x), Math.round(st.y)], moving: window.__gameCam.get().moving, near, open, act: act && [act.textContent, getComputedStyle(act).visibility] });
      }, spots[0]);
    }
  }
  if (went === null) say.C.push(`決めるボタンが出ない（建物の戸口に降りても出ていない） ${note.noAct ?? ""}`);
  else if (!went.in) say.C.push("決めるボタンを押しても入れない");
  note.went = went === null ? "押せず" : went.in ? "入れた" : "入れず";
  /* 入ったあとは別の面・開いた板が残る。ここから先は開き直して、新しい状態で測る */
  await open(p, view.path);
  await enterNear(p);
  await p.evaluate(WATCH_TALK);
  if (plant && PLANT[plant]) await p.evaluate(PLANT[plant]);

  /* --- F: 住人のそばを歩き回っても、押さないかぎり会話の板が出ない ------------
     降りた所のそばに住人が2人いる（`scene.ts` の NEAR_HOME）。いちばん近い人へ矢印で寄り、話せる近さまで来たら
     その人のまわりを回る。前の声かけ（降りて9秒・96単位）より長く歩き、止まって待つ。押すのは矢印だけ */
  {
    const f0 = await p.evaluate(TALK_SEEN);
    if (plant === "F") await p.evaluate(CALL_PLANT);
    await p.evaluate(() => document.querySelector(".gi-surface")?.focus({ preventScroll: true }));
    const talkers = new Set(await p.evaluate(() => window.__gameScene.folkIcons?.() ?? []));
    let minQ = Infinity;
    let talkBtn = false;
    let waving = 0;
    let looks = 0;
    let turn = 0;
    const look = async () => {
      const s = await p.evaluate(FOLK_NOW);
      if (!s) return null;
      looks++;
      if (s.folk.some((f) => f.talk)) waving++;
      if (s.act.includes("話す")) talkBtn = true;
      let best = null;
      /* 寄るのは、自分の言葉を持つ住人だけ。物語の先生（タカシおじさんなど）のそばでは「話す」は出ない（`Isle4.tsx` の `hasWords`） */
      for (const f of s.folk) {
        if (!talkers.has(f.icon)) continue;
        const q = Math.hypot(f.x - s.x, (f.y - s.y) * 1.4) / TALK_REACH;
        if (!best || q < best.q) best = { ...f, q };
      }
      if (best) minQ = Math.min(minQ, best.q);
      return { s, best };
    };
    /* 話せる住人が遠ければ、その人にいちばん近い遊び場へ降り直す（歩いて寄るだけでは時間が足りない） */
    const r0 = await look();
    if (r0?.best && r0.best.q > 3) {
      const at = await p.evaluate(
        ({ x, y }) => window.__gameScene.spots().sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0]?.id ?? null,
        { x: r0.best.x, y: r0.best.y },
      );
      if (at) {
        await p.evaluate(() => window.__gameScene.mode("far"));
        await p.waitForTimeout(700);
        await p.evaluate((i) => window.__gameScene.mode("near", i), at);
        await p.waitForTimeout(1500);
        await p.evaluate(() => document.querySelector(".gi-surface")?.focus({ preventScroll: true }));
      }
      minQ = Infinity;
    }
    const t0 = Date.now();
    /* 混んだ箱では同じ秒数でも進む量が小さい（`holdWait` の注）。「話す」が出るまでは、長めに歩いて寄る */
    while (Date.now() - t0 < F_MS || (!talkBtn && Date.now() - t0 < F_MAX_MS)) {
      const r = await look();
      if (!r || !r.best) {
        await p.waitForTimeout(300);
        continue;
      }
      const dx = r.best.x - r.s.x;
      const dy = r.best.y - r.s.y;
      let dir;
      if (r.best.q > 0.6) dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "r" : "l") : dy > 0 ? "d" : "u";
      else dir = ["u", "r", "d", "l"][turn++ % 4];
      await p.keyboard.down(KEY[dir]);
      await p.waitForTimeout(r.best.q > 1.5 ? 700 : 260);
      await p.keyboard.up(KEY[dir]);
    }
    const t1 = Date.now();
    while (Date.now() - t1 < F_STILL_MS) {
      await look();
      await p.waitForTimeout(250);
    }
    const seenF = (await p.evaluate(TALK_SEEN)) - f0;
    note.callout = `歩き回り${Math.round(F_MS / 1000)}秒+待ち${Math.round(F_STILL_MS / 1000)}秒・住人への近さの最小 ${Number.isFinite(minQ) ? minQ.toFixed(2) : "-"}・板 ${seenF}回・会話の姿 ${waving}/${looks}`;
    if (seenF > 0) say.F.push(`住人のそばを歩いて待っただけで、押していないのに会話の板が ${seenF} 回開いた`);
    else if (waving > 0) say.F.push(`押していないのに、住人が会話の姿になった（${waving}/${looks} 回読んだうち）`);
    if (!looks) say.F.push("住人を読めない（__gameCam.folk が無い。測れていない）");
    /* 歩けない（A が赤い）ときは、住人のそばへ寄れないので F は測れない。A の赤に任せて F は赤にしない（B と同じ） */
    else if (!talkBtn && !weak.length) say.F.push(`住人の話せる近さまで寄れていない（近さの最小 ${Number.isFinite(minQ) ? minQ.toFixed(2) : "-"}。測れていない）`);
    /* 裏返し: 押していないのに開かないだけの緑は、会話が全部死んでいても緑。決めるボタンの「話す」を押せば開くことを見る */
    await shutTalk(p);
    if (talkBtn && !seenF) {
      let opened = null;
      for (let i = 0; i < 6 && opened === null; i++) {
        const label = await p.evaluate(() => document.querySelector(".play-act")?.textContent?.trim() ?? "");
        if (label.includes("話す")) {
          const before = await p.evaluate(TALK_SEEN);
          await tapAct(p);
          for (let k = 0; k < 8 && !opened; k++) {
            await p.waitForTimeout(700);
            opened = (await p.evaluate(TALK_SEEN)) > before && !!(await p.$(".gt"));
          }
          break;
        }
        /* 住人が歩いて離れた。いちばん近い人へ1歩寄る */
        const r = await look();
        if (!r || !r.best) break;
        const dx = r.best.x - r.s.x;
        const dy = r.best.y - r.s.y;
        const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "r" : "l") : dy > 0 ? "d" : "u";
        await p.keyboard.down(KEY[dir]);
        await p.waitForTimeout(260);
        await p.keyboard.up(KEY[dir]);
      }
      note.callout += `・「話す」を押したら ${opened === null ? "押せず" : opened ? "開いた" : "開かない"}`;
      if (opened === false) say.F.push("決めるボタンの「話す」を押しても会話の板が開かない");
      await shutTalk(p);
    }
  }

  /* --- D1: 会話の板は、下のまん中の1か所 ------------------------------ */
  const icons = await p.evaluate(() => window.__gameScene.folkIcons?.() ?? []);
  const talks = [];
  for (const icon of icons.slice(0, 6)) {
    if (talks.length >= (BREAK ? 4 : 6)) break;
    await p.evaluate((i) => window.__gameScene.arrive(`folk:${i}`), icon);
    await p.waitForTimeout(500);
    /* 板の出る動き（gt-in。0.14 秒・8px）が終わってから測る。混んでいると始まりが遅れ、途中の 8px を拾う */
    await p
      .waitForFunction(() => { const g = document.querySelector(".gt"); return !!g && g.getAnimations().length === 0; }, null, { timeout: 4000 })
      .catch(() => {});
    await p.waitForTimeout(200);
    const a = await p.evaluate(TALKBOX);
    if (!a) continue;
    await p.waitForTimeout(500);
    const b = await p.evaluate(TALKBOX);
    talks.push(a, b || a);
    await p.click(".gt-close", { timeout: 1500 }).catch(() => {});
    await p.waitForTimeout(500);
    if (await p.$(".gt")) await p.evaluate(() => document.querySelector(".gt-close")?.click());
    await p.waitForTimeout(300);
  }
  dbg("会話の板", JSON.stringify(talks.map((t) => [t.top, t.bottom, t.mid, t.w])));
  note.talks = talks.length / 2;
  if (!talks.length) say.D1.push("会話の板が1枚も出ない（測れていない）");
  else {
    const tops = talks.map((t) => t.top);
    const bots = talks.map((t) => t.bottom);
    const lo = Math.min(...tops);
    const hi = Math.max(...tops);
    const blo = Math.min(...bots);
    const bhi = Math.max(...bots);
    const FH = talks[0].FH;
    const FW = talks[0].FW;
    note.talkBox = `上辺${lo}〜${hi}px 下辺${Math.min(...bots)}〜${Math.max(...bots)}px（枠 ${FW}x${FH}）`;
    /* 板は下に据えて、字の行数で上へ伸びる。**動かないのは下辺**（上辺は行数で変わる） */
    if (bhi - blo > SAY_TOL) say.D1.push(`会話の板の出る場所が動く 下辺${blo}〜${bhi}px`);
    if (lo < FH * 0.5) say.D1.push(`会話の板が下に無い（上辺 ${lo}px / 枠 ${FH}px）`);
    const off = Math.max(...talks.map((t) => Math.abs(t.mid - t.FW / 2)));
    if (off > 12) say.D1.push(`会話の板が横のまん中に無い（ずれ ${off}px）`);
    const ov = [...new Set(talks.flatMap((t) => t.overlap))];
    if (ov.length) say.D1.push(`会話の板が道具と重なっている ${ov.join("・")}`);
  }

  /* --- D2: 寄りの島の上に札を貼らない ---------------------------------- */
  let signs = await p.evaluate(SIGNS);
  /* 建物の戸口でも見る（札は建物の名前。広場だけでは出ないことがある） */
  if (spots.length) {
    await p.evaluate(() => window.__gameScene.mode("far"));
    await p.waitForTimeout(700);
    await p.evaluate((i) => window.__gameScene.mode("near", i), spots[0]);
    await p.waitForTimeout(1500);
    const s2 = await p.evaluate(SIGNS);
    if (s2 && (!signs || s2.length > signs.length)) signs = s2;
  }
  note.signs = signs ? signs.length : -1;
  if (signs && signs.length) say.D2.push(`寄りなのに島の上に札が ${signs.length}枚（${signs.slice(0, 3).map((s) => s.replace(/^sign:/, "")).join("・")}${signs.length > 3 ? "…" : ""}）`);

  /* --- E（寄り）: 「島をながめる」とメニューのボタンが、覆われていない ---- */
  const nearTools = [".gi-look", ".h4-btn"];
  const covers = [["引き", farCover]];
  covers.push(["寄り", await p.evaluate(`${COVER}(${JSON.stringify(nearTools)})`)]);
  /* +N の札が出ているとき */
  await p.evaluate(() => window.__gameMock?.coins?.(25));
  await p.evaluate(() => window.__gameScene.reload?.());
  await p.waitForTimeout(500);
  covers.push(["+N が出ているとき", await p.evaluate(`${COVER}(${JSON.stringify(nearTools)})`)]);
  /* 決めるボタンが出ているとき（建物の戸口） */
  if (spots.length) {
    await p.evaluate(() => window.__gameScene.mode("far"));
    await p.waitForTimeout(700);
    await p.evaluate((i) => window.__gameScene.mode("near", i), spots[0]);
    await p.waitForSelector(".play-act", { state: "visible", timeout: 6000 }).catch(() => {});
    const door = await settleRead();
    /* B2: 建物の前（決めるボタンが出る所）でも、足元が降り立ちの高さのまま */
    const dyDoor = door ? Math.round(Math.abs(door.foot - foot0) * door.H) : 0;
    note.doorFoot = door ? `${door.foot.toFixed(2)}（広場 ${foot0.toFixed(2)}）` : "-";
    if (door && dyDoor > HOLD_TOL) say.B2.push(`建物の戸口で主人公の足元が画面の縦 ${dyDoor}px ずれる（足元 ${door.foot.toFixed(2)} / 広場 ${foot0.toFixed(2)}。屋根を入れる持ち上げ）`);
    if (!door) say.B2.push("戸口で足元を測れていない");
    covers.push(["決めるボタンが出ているとき", await p.evaluate(`${COVER}(${JSON.stringify(nearTools)})`)]);
  }
  let seen = 0;
  for (const [when, list] of covers)
    for (const t of list) {
      dbg("覆い", when, JSON.stringify(t));
      if (t.state === "見える") seen++;
      const by = Object.entries(t.by || {});
      if (by.length) say.E.push(`${when}: ${t.sel} が覆われている（${by.map(([k, n]) => `${k} ${n}/9点`).join("・")}）`);
    }
  note.coverSeen = seen;
  if (!seen) say.E.push("道具が1つも見えていない（測れていない）");

  const errsKept = errs.filter(Boolean);
  await p.close();
  return { say, note, errs: errsKept, reach };
}

/* ---- 回す --------------------------------------------------------------- */

if (!LOCAL) {
  console.log(`！ ${ORIGIN} は手元の配りではない。撮影の台（?v4mock=guest）は 127.0.0.1・localhost でしか開かないので、測れない（site/components/game/local.ts）`);
  console.log("  ORIGIN=http://127.0.0.1:<ポート> を渡す（書き出しを `python3 -m http.server` で配る）");
  process.exit(2);
}

const b = await chromium.launch({
  executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
  args: ["--no-sandbox", "--use-gl=swiftshader", "--enable-unsafe-swiftshader"],
});

async function once(view, plant) {
  const ctx = await b.newContext({ viewport: { width: view.w, height: view.h }, deviceScaleFactor: 2 });
  await net(ctx);
  await offline(ctx);
  await ctx.addInitScript(HOOK);
  /* 理由が読める長さで残す（押せないときの記録と、ページの中の数。`whyNoClick`） */
  const r = await run(ctx, view, plant).catch((e) => ({ skip: String(e).slice(0, 1400) }));
  await ctx.close();
  return r;
}
const redOf = (r) => IDS.filter((k) => r.say[k].length);
const show = (view, r) => {
  const n = r.note;
  console.log(
    `  ${view.path.padEnd(16)} ${view.w}x${view.h}  四方 台[${["u", "r", "d", "l"].map((d) => `${DIR_NAME[d]}${r.reach.stick[d]}`).join(" ")}] キー[${["u", "r", "d", "l"].map((d) => `${DIR_NAME[d]}${r.reach.key[d]}`).join(" ")}]` +
      `  定位置 ${n.hold.n ? `縦${n.hold.y} 横${n.hold.x} 足元${n.hold.foot}` : "-"}（端${n.hold.pinned}回）戸口の足元 ${n.doorFoot}` +
      `  押した ${n.keep}  入れた:${n.went}` +
      `  会話の板 ${n.talks}枚 ${n.talkBox ?? "-"}  島の上の札 ${n.signs}枚  覆い見た ${n.coverSeen}` +
      `  住人のそば ${n.callout ?? "-"}`,
  );
  for (const k of IDS) for (const s of r.say[k]) console.log(`    ！ (${k} ${NAME[k]}) ${s}`);
  if (r.errs.length) console.log(`    ！ JSエラー${r.errs.length}: ${r.errs[0]}`);
};

console.log(`${ORIGIN}${BREAK ? `  ★対照（${BREAK === "1" ? "守りを1つずつ外す" : "仕込み " + BREAK}。赤くなるのが正しい）` : ""}`);

if (BREAK) {
  /* 対照: 元の姿を測ってから、守りを1つずつ外して、**その判定だけが増えて赤くなる**ことを見る */
  const view = VIEWS[0];
  const base = await once(view, "");
  if (base.skip) {
    console.log(`！ 元の姿を測れない: ${base.skip}`);
    await b.close();
    process.exit(2);
  }
  show(view, base);
  const baseRed = new Set(redOf(base));
  console.log(`  元の姿で赤い判定: ${baseRed.size ? [...baseRed].join(" ") : "なし"}`);
  const todo = BREAK === "1" ? Object.keys(PLANT) : BREAK.split("").filter((k) => PLANT[k]);
  let bad = 0;
  for (const k of todo) {
    const r = await once(view, k);
    if (r.skip) {
      console.log(`  ${k} ${NAME[PLANT_ID[k]]}: 測れなかった（${r.skip}）`);
      bad++;
      continue;
    }
    const want = PLANT_ID[k];
    const red = new Set(redOf(r));
    const added = [...red].filter((x) => !baseRed.has(x));
    const ok = baseRed.has(want) ? false : added.length === 1 && added[0] === want;
    console.log(`  仕込み ${k}（${NAME[want]}）→ 増えて赤くなった判定: ${added.length ? added.join(" ") : "なし"}  ${ok ? "OK（その判定だけ）" : baseRed.has(want) ? "NG（元から赤くて、対照にならない）" : "NG"}`);
    if (DEBUG || !ok) for (const x of added) for (const s of r.say[x]) console.log(`       ${x}: ${s}`);
    if (!ok) bad++;
  }
  await b.close();
  if (bad) {
    console.log("！ 対照が外れた。道具のほうが壊れている（docs/island-standards.md §15）");
    process.exit(2);
  }
  console.log(`対照：守りを1つずつ外したら、その判定だけが赤くなった（${todo.map((k) => PLANT_ID[k]).join(" ")}）`);
  process.exit(0);
}

let 破れ = 0;
let 測れた面 = 0;
const 飛ばした = [];
for (const view of VIEWS) {
  const r = await once(view, "");
  if (r.skip) {
    飛ばした.push(`${view.path} ${view.w}x${view.h}：${r.skip}`);
    continue;
  }
  測れた面++;
  show(view, r);
  破れ += IDS.reduce((n, k) => n + r.say[k].length, 0) + r.errs.length;
}
await b.close();

if (飛ばした.length) {
  console.log(`  測れなかった面 ${飛ばした.length}:`);
  for (const s of 飛ばした) console.log(`    - ${s}`);
}
console.log(`  ${測れた面}面を測って、破れ ${破れ}件`);
if (!測れた面) {
  console.log("！ 1面も測れていない。「破れ0」ではない（docs/island-standards.md §15）");
  process.exit(2);
}
/* 1面でも測れなかったら、緑にしない（測れていない面を「通った」と読まない） */
if (飛ばした.length && !破れ) process.exit(2);
process.exit(破れ ? 1 : 0);
