/**
 * **施設の画面の知らせが、見出しの行に収まり、潰れず、中身に重ならないか。**（VU-45）本物の `PlaceScreen4` と `useNotices4` で見る。
 *
 *     node site/selftest/gamev4_headnotice_fit_selftest.mjs
 *     BREAK=thin node site/selftest/gamev4_headnotice_fit_selftest.mjs   # 対照を1本だけ → 1
 *
 * 起きたこと（2026-12-23・記録 #440）: 知らせを決めるボタンの上から見出しの行へ移すと、コインの札のある画面（ペットの家・売店・市場）で、
 * 名所の進みと並んだ2枚目が、字の無い細い線に潰れてコインの札に掛かった。
 *
 *  1. row   どの知らせも、見出しの行の中で「＜」より右・画面の中に在る（下の中身に掛からない）
 *  2. thin  どの知らせも潰れない。数（「+1」「+25」）は切れず、1行で読める
 *  3. coin  1枚で入る知らせは、コインの札に掛からない
 *
 * 終了コード 0=通った / 1=落ちた / 2=見張れない（ブラウザか部品が無い）
 */

import { judge4, stage4 } from "./stage4.mjs";

const V = "components/game/v4";
function stop(why) {
  console.log(`✕ 見張れません: ${why}`);
  process.exit(2);
}
const VIEWS = [
  [390, 664],
  [360, 640],
  [844, 390],
  [1280, 800],
];
const LEGS = ["row", "thin", "coin"];
const CONTROLS = [
  ["row", "row", `${V}/ui/notice.tsx`, "el.style.setProperty(\"--u4-head-left\", `${left}px`);", 'el.style.setProperty("--u4-head-left", "0px");'],
  ["thin", "row・thin", `${V}/ui/notice.tsx`, "const right = need > near - left ? far : near;", "const right = near;"],
  ["coin", "coin", `${V}/ui/notice.tsx`, "const right = need > near - left ? far : near;", "const right = far;\n      el.style.justifyContent = \"flex-end\";"],
];

const STAGE = `
import { useState } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { PlaceScreen4 } from "@/${V}/screens/place/facility4";
import { useNotices4 } from "@/${V}/ui/notice";

const PIC = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64"><rect width="64" height="64" fill="#c96"/></svg>');
addEventListener("error", (e: any) => e.target?.tagName === "IMG" && !e.target.src.startsWith("data:") && (e.target.src = PIC), true);
const w = window as any;
w.PIC = PIC;
function App() {
  const [k, set] = useState(0);
  const [coins, setCoins] = useState<number | undefined>(2800);
  return <One key={k} coins={coins} next={(c) => flushSync(() => (setCoins(c), set((n) => n + 1)))} />;
}
function One({ coins, next }: { coins?: number; next: (c?: number) => void }) {
  const notices = useNotices4(() => {});
  w.next = next;
  w.push = (list: any[]) => flushSync(() => list.forEach((n) => notices.push(n)));
  return (
    <>
      <PlaceScreen4 place="petshop" title="ペットの家" help="pet" coins={coins} onBack={() => {}} main={<button type="button" className="u4-btn">あげる</button>}>
        <p>なかみ</p>
      </PlaceScreen4>
      {notices.node}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
`;
const { read, run } = stage4({ entry: "selftest/__headnotice__.tsx", source: STAGE, stop });

/* ブラウザの中で走る（字のまま渡す） */
async function drive(LEGS) {
  const bad = Object.fromEntries(LEGS.map((l) => [l, []]));
  let n = 0;
  const ok = (l, c, why) => void (n++, c || bad[l].push(why));
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const quest = (adds, hot) => ({ text: "", quest: ["queue-diner", "statue-bridge", "city-arch", "hill-fortress"].map((id, i) => ({ id, add: adds, hot: i < hot })) });
  const item = (name, add) => ({ text: `${name} +${add}`, art: window.PIC });
  const cases = [
    ["品", [item("トマト", 1)]],
    ["長い名前の品", [item("シーフードとトマトのペンネのレシピのかけら", 1)]],
    ["世話", [quest(1, 0), item("ペット", 15)]],
    ["効いた名所と品", [quest(5, 1), item("コイン", 25)]],
    ["効いた名所2軒と長い品", [quest(25, 2), item("ほうれん草のパイ（ビュレク）", 12)]],
    ["断り", [{ text: "電波が弱いようです。つながったら、届いたかを確かめます。" }]],
  ];
  await sleep(300);
  for (const coins of [2800, 1234567, undefined]) {
    for (const [name, list] of cases) {
      window.next(coins);
      await sleep(60);
      window.push(list);
      await sleep(400);
      const head = document.querySelector(".u4-full > header");
      const h = head.getBoundingClientRect();
      const back = head.querySelector(".u4-x").getBoundingClientRect();
      const purse = head.querySelector(".pl4-purse")?.getBoundingClientRect();
      const cards = [...document.querySelectorAll(".u4-notices.is-head > .u4-notice")];
      const who = `${name}（コイン ${coins ?? "なし"}）`;
      ok("row", cards.length === list.length, `${who}: ${list.length} 枚のうち ${cards.length} 枚しか出ない`);
      for (const c of cards) {
        const r = c.getBoundingClientRect();
        ok("row", r.top >= h.top - 1 && r.bottom <= h.bottom + 1 && r.left >= back.right && r.right <= innerWidth, `${who}: 見出しの行からはみ出す（${Math.round(r.left)}〜${Math.round(r.right)}・${Math.round(r.top)}〜${Math.round(r.bottom)}）`);
        ok("thin", r.width >= 64 && c.scrollWidth <= c.clientWidth + 1, `${who}: 幅 ${Math.round(r.width)}px に潰れて、中身 ${c.scrollWidth}px が入らない`);
        for (const num of c.querySelectorAll(".u4-sum > span:last-child, .u4-quest b")) {
          const b = num.getBoundingClientRect();
          if (b.width) ok("thin", b.right <= r.right && b.left >= r.left && num.getClientRects().length === 1 && b.height < 30, `${who}: 数「${num.textContent}」が札からはみ出すか折れる`);
        }
        if (coins === 2800 && name === "品") ok("coin", r.right <= purse.left, `${who}: 1枚で入るのに、コインの札に掛かる`);
      }
      for (let i = 0; i + 1 < cards.length; i++) ok("thin", cards[i].getBoundingClientRect().right <= cards[i + 1].getBoundingClientRect().left + 1, `${who}: 2枚が重なる`);
    }
  }
  return { bad, n };
}

await judge4({ title: "施設の画面の知らせが、見出しの行に収まって読める", LEGS, CONTROLS, VIEWS, drive, read, run, stop });
