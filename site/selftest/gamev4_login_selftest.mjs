/**
 * **ログインしていない人が、島の上でログインの入口までたどれるか。ログインした人には出ないか。**
 * （`docs/island-game-v4-screens.md` VU-15・VU-42。決定の記録 0137）
 *
 *     node site/selftest/gamev4_login_selftest.mjs
 *     BREAK=noband node site/selftest/gamev4_login_selftest.mjs     # わざと壊して赤にする
 *
 * 前は、案内鳥のあいさつを閉じると島の上に案内が何も残らなかった（利用者の付箋 2026-12-24）。物語の層・HUD・メニューの札・
 * 手順の札の本物をブラウザで描き、あいさつを最後まで読んで閉じてから見る。
 *
 * | 足 | 何を見るか |
 * | --- | --- |
 * | band | あいさつを閉じると、帯の場所に案内が出る。字は切れない・押す所は 48px 以上の背・メニューのボタンと「島をながめる」に重ならない |
 * | press | 帯を押すとログインの1枚が開く。押しているあいだも帯が指の下から動かない（広い画面で右へ飛んで、押したことにならなかった） |
 * | close | 「閉じる」で消え、同じ訪問で開きなおしても出ない（急かさない） |
 * | here | メニューのボタンと、メニューの中のログインの札に、同じ赤い「ここ」。画面の外へはみ出さない。読み上げにも言う |
 * | who | ログインを確かめている途中・ログインした人には、帯も「ここ」も出ない |
 * | how | 手順の札は4枚。前へ・次へ・わかったで動き、最後に閉じる。どの枚もボタンが画面の中。Google の画面を写した絵を置かない |
 *
 * 終了コード: 0 = 通った／1 = 落ちた／2 = 見張れない。
 */
import { bundle4, chrome4 } from "./browser4.mjs";
import { report } from "./parts4.mjs";

const VIEWS = [[390, 844], [360, 640], [844, 390], [1280, 800]];
const V4 = "components/game/v4";
const ENTRY = `
import { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import StoryLayer4 from "@/components/game/v4/story/Layer4";
import Hud4 from "@/components/game/v4/screens/Hud4";
import { MenuSignIn4 } from "@/components/game/v4/Menu4";
import SignInHow from "@/components/live/SignInHow";
import { hudVars4 } from "@/components/game/v4/hud4";
const w = window as any;
const no = () => {};
w.OPENED = 0; w.HOWOFF = 0;
const LEAD: any = { title: "", sub: null, n: null, at: { kind: "board", board: "daily", tile: "daily" }, act: null, step: null, todo: { text: null, key: null, at: null } };
const host: any = { view: null, lead: LEAD, pos: { x: 0, y: 0, district: "square" }, mode: "near", focus: null, board: null, placeOf: () => null, near: () => false, open: no, close: no, send: async () => ({ ok: false, why: "down" }), route: no, say: no, claim: no, hideAction: no, signIn: () => void w.OPENED++ };
function App() {
  const [s, set] = useState<any>({ k: 0, on: false });
  w.show = (user: any, more = {}) => { w.USER = user; flushSync(() => set((o: any) => ({ k: o.k + 1, on: true, ...more }))); };
  const out = w.USER === null;
  return (
    <div className="gi-frame" data-view="near" data-full="1" data-v4="1" style={hudVars4() as any}>
      <div className="gi-play p4" data-ready="1">
        {s.on && !s.how ? <Hud4 view={null} hidden={false} near dot={false} menuOpen={false} onButton={no} onStamina={no} here={out} /> : null}
        {s.on && !s.how && !s.menu ? <StoryLayer4 key={s.k} {...host} /> : null}
        {s.menu ? <div className="u4-panel" style={{ position: "absolute", left: 0, right: 0, bottom: 0, padding: 16 }}><MenuSignIn4 here={out} /></div> : null}
        {s.how ? <SignInHow onClose={() => void w.HOWOFF++} /> : null}
      </div>
      <button className="gi-look" aria-hidden="true" />
    </div>
  );
}
flushSync(() => createRoot(document.getElementById("root")!).render(<App />));
`;
const stub = {
  "@/lib/auth": "exports.readySignIn=async()=>{};exports.useAuth=()=>({user:window.USER,me:null,token:async()=>null,signIn(){},busy:false,error:null,link:null,linking:false});",
  "../../scene": "exports.ARRIVE = 60;",
};

/** ページの中で走る（字のまま渡る） */
async function drive() {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (s) => document.querySelector(s);
  const box = (e) => {
    const r = e?.getBoundingClientRect();
    return r ? { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height } : null;
  };
  const greet = async () => {
    await wait(3000);
    let n = 0;
    while (n < 9 && $(".st4-isle button")) {
      const bs = [...document.querySelectorAll(".st4-isle button")];
      (bs.find((b) => b.textContent.includes("閉じる")) ?? bs.at(-1)).click();
      n++;
      await wait(500);
    }
    await wait(500);
    return n;
  };
  const press = (e, t) => e.dispatchEvent(new PointerEvent(t, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0, pointerType: "touch" }));
  const out = { W: innerWidth, H: innerHeight };
  sessionStorage.clear();
  window.show(null);
  out.early = !!$('[data-login="1"]');
  out.greet = await greet();
  const band = $('[data-login="1"]');
  const p = band?.querySelector("p");
  out.band = band && { box: box(band), text: band.textContent, cut: p.scrollHeight > p.clientHeight + 1, go: box($(".st4-login-go")), x: box($(".st4-login-x")), xname: $(".st4-login-x").getAttribute("aria-label") };
  out.menu = box($('.h4-btn[data-hud="menu"]'));
  out.look = box($(".gi-look"));
  const here = $(".h4 .h4-here");
  out.here = here && { text: here.textContent, box: box(here), bg: getComputedStyle(here).backgroundColor, say: $("#h4-login")?.textContent ?? "" };
  if (band) {
    const go = $(".st4-login-go");
    press(go, "pointerdown");
    band.setAttribute("data-down", "1");
    await wait(30);
    out.moved = Math.abs(box(band).l - out.band.box.l);
    band.removeAttribute("data-down");
    press(go, "pointerup");
    go.click();
    await wait(60);
    out.opened = window.OPENED;
    $(".st4-login-x").click();
    await wait(60);
    out.closed = !$('[data-login="1"]');
    window.show(null);
    await greet();
    out.again = !!$('[data-login="1"]');
  }
  /* 物語の帯（ログインした人に出るほう）も、押しているあいだ横へ動かない */
  const plain = document.createElement("button");
  plain.className = "play-band st4-band";
  $(".gi-play").append(plain);
  await wait(30);
  const at0 = box(plain).l;
  plain.setAttribute("data-down", "1");
  out.plain = Math.abs(box(plain).l - at0);
  plain.remove();
  window.show(null, { menu: true });
  await wait(60);
  const mh = $(".m4-in .h4-here");
  out.inMenu = mh && { text: mh.textContent, box: box(mh), bg: getComputedStyle(mh).backgroundColor };
  sessionStorage.clear();
  out.others = {};
  for (const [k, u] of [["確かめている途中", undefined], ["ログインした人", { uid: "u" }]]) {
    window.show(u);
    await greet();
    out.others[k] = [$('[data-login="1"]') && "帯", $(".h4-here") && "ここ"].filter(Boolean);
  }
  window.show(null, { how: true });
  await wait(80);
  out.how = [];
  for (let i = 0; i < 8 && !window.HOWOFF; i++) {
    const row = [...document.querySelectorAll(".sh-row button")];
    out.how.push({ step: $(".sh-fig")?.dataset.step, imgs: [...document.querySelectorAll(".sh img")].map((e) => e.getAttribute("src")), says: $(".sh").textContent, row: row.map((b) => ({ ...box(b), name: b.textContent })) });
    if (i === 1) {
      row[0].click();
      await wait(40);
      out.prev = $(".sh-fig")?.dataset.step;
      [...document.querySelectorAll(".sh-row button")][1].click();
      await wait(40);
    }
    [...document.querySelectorAll(".sh-row button")][1].click();
    await wait(40);
  }
  out.howoff = window.HOWOFF;
  return out;
}

const RED = "rgb(200, 50, 58)";
/** 島の絵の置き場（ここに無い絵は、手順の札に置かない） */
const OURS = [/^\/tip\//, /^\/play\/fig\/start\.webp$/];
const over = (a, b) => a && b && a.l < b.r - 1 && b.l < a.r - 1 && a.t < b.b - 1 && b.t < a.b - 1;

await report({
  title: "ログインしていない人の案内（帯・赤い「ここ」・手順の札）",
  legs: ["band", "press", "close", "here", "who", "how"],
  run: async (swap) => {
    const bad = { band: [], press: [], close: [], here: [], who: [], how: [] };
    const rows = await chrome4(bundle4(ENTRY, { swap, stub }), VIEWS, drive);
    rows.forEach((g, i) => {
      const at = VIEWS[i].join("×");
      const { W, H } = g;
      if (g.early) bad.band.push(`${at}: あいさつの前から帯が出ている`);
      if (!g.greet) bad.band.push(`${at}: 案内鳥のあいさつが出ない`);
      if (!g.band) bad.band.push(`${at}: あいさつのあとに帯が出ない`);
      else {
        const b = g.band;
        if (!b.text.includes("ログインすると") || !b.text.includes("ログインする ›")) bad.band.push(`${at}: 帯の字が「${b.text}」`);
        if (b.cut) bad.band.push(`${at}: 帯の字が切れている`);
        if (b.go.h < 48 || b.x.w < 44 || b.x.h < 44) bad.band.push(`${at}: 押す所が小さい（${Math.round(b.go.h)}・${Math.round(b.x.w)}×${Math.round(b.x.h)}）`);
        if (b.box.l < 0 || b.box.r > W) bad.band.push(`${at}: 帯が画面の外`);
        if (over(b.box, g.menu)) bad.band.push(`${at}: 帯がメニューのボタンに重なる`);
        if (over(b.box, g.look)) bad.band.push(`${at}: 帯が「島をながめる」に重なる`);
        if (g.moved > 1) bad.press.push(`${at}: 押すと帯が ${Math.round(g.moved)}px 動く`);
        if (g.plain > 1) bad.press.push(`${at}: 物語の帯を押すと ${Math.round(g.plain)}px 横へ動く`);
        if (!g.opened) bad.press.push(`${at}: 押してもログインの1枚が開かない`);
        if (!b.xname) bad.close.push(`${at}: 閉じるボタンに名前が無い`);
        if (!g.closed) bad.close.push(`${at}: 「閉じる」で消えない`);
        if (g.again) bad.close.push(`${at}: 閉じたのに、開きなおすとまた出る`);
      }
      for (const [k, h] of [["メニューのボタン", g.here], ["メニューの中の札", g.inMenu]]) {
        if (!h) bad.here.push(`${at}: ${k}に「ここ」が無い`);
        else if (h.text !== "ここ" || h.bg !== RED || h.box.l < 0 || h.box.t < 0 || h.box.r > W || h.box.b > H) bad.here.push(`${at}: ${k}の「${h.text}」が ${h.bg}・${JSON.stringify(h.box)}`);
      }
      if (g.here && !g.here.say.includes("ログイン")) bad.here.push(`${at}: 読み上げが「${g.here.say}」`);
      for (const [k, v] of Object.entries(g.others)) if (v.length) bad.who.push(`${at}: ${k}に ${v.join("・")} が出る`);
      if (g.how.map((x) => x.step).join() !== "1,2,3,4" || g.prev !== "1") bad.how.push(`${at}: 手順の順が ${g.how.map((x) => x.step).join("→")}（前へで ${g.prev}）`);
      if (g.howoff !== 1) bad.how.push(`${at}: 最後の「わかった」で閉じない`);
      for (const x of g.how) {
        for (const s of x.imgs) if (!OURS.some((r) => r.test(s))) bad.how.push(`${at}: ${x.step}枚目に島の絵でないもの（${s}）`);
        for (const r of x.row) if (r.h < 44 || r.t < 0 || r.b > H + 1 || r.l < 0 || r.r > W + 1) bad.how.push(`${at}: ${x.step}枚目の「${r.name}」が画面の外か小さい（${JSON.stringify(r)}）`);
      }
    });
    return { ...bad, n: rows.length * 14 };
  },
  least: 50,
  controls: [
    ["long", "band", `${V4}/story/script.ts`, 'login: "ログインすると、旅や料理ができるよ"', 'login: "ログインすると、旅に出たり、料理を作ったり、名所の写真を撮ったり、ペットと歩いたり、宿の台所でみんなにごはんをふるまったりできるよ"'],
    ["jump", "press", `${V4}/story/story4.css`, ".play-band.st4-band.is-login:is(:active, [data-down]) { translate: none; }", ".play-band.st4-band.is-login:is(:active, [data-down]) { transform: translateY(2px) translateX(9px); }"],
    ["leap", "press", `${V4}/story/story4.css`, "  translate: 0 2px;\n}", "  transform: translateY(2px);\n}"],
    ["nag", "close", `${V4}/story/Layer4.tsx`, 'sessionStorage.setItem(LOGIN_OFF, "1");', "void LOGIN_OFF;"],
    ["nohere", "here", `${V4}/screens/Hud4.tsx`, '{here ? <i className="h4-here" aria-hidden="true">ここ</i> : dot', '{here ? null : dot'],
    ["allin", "who", `${V4}/story/Layer4.tsx`, "const signedOut = auth.user === null && !view;", "const signedOut = !auth.user && !view;"],
    ["shot", "how", "components/live/SignInHow.tsx", 'src="/tip/pipo-sit.webp"', 'src="/shot/google-account.webp"'],
  ],
});
