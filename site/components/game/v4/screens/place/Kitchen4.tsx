"use client";

/**
 * **宿の台所の画面（クッキング）。**（VU-60・VU-61・Q-6・V-C03。全画面）
 *
 * - 上に台所のイラスト、その下にコンロの並び、その下に作る料理の絵の格子。料理を選んで、空いているコンロ
 *   （か画面の下の1つのボタン）で火にかける
 * - 作る遊び（合図を押す）は、この画面の中で終わる: 合図が出たコンロが光って揺れ、コンロを押せば押せた（V-C03-3）。
 *   できあがったら、画面の下のボタンが「受け取る」に替わる（一番の操作は1つ。VU-7）
 * - **食べる・売る・レシピ屋・売店の操作を置かない**（食べるは持ち物、売るは売店と市場、レシピを買うのはレシピ屋。
 *   VU-32・VU-61・Q-6）。失敗の記録は図鑑
 * - 習熟度・経験値・星の上限・コンロの台数・合図の数と秒を字で出さない（VU-8・VU-61）。結果は島の画面の知らせ
 *
 * - 初めて作る1品（導入クエストの「初めて料理を作る」がまだ）のあいだ、合図が出たら一番の操作の上に1行
 *   「光っているところを押す」を出す（物語の仕様 VS-26 の1回だけの1行。済めば口の `intro.step` が次へ移り、二度と出ない。
 *   #384 ⑪）。仕組みは説明しない
 *
 * - レシピ屋で買って、まだ受け取っていないレシピは、作る料理の格子の下に「準備中」の行で出し、次にすることを1行添える
 *   （VU-61 の注。`story/bought.ts`。買ったのに台所に無く、消えたように見えた。利用者の付箋 2026-12-20）
 *
 * コンロの時計と口の叩き方は `useStoves4.ts`。
 */

import { useEffect, useRef, useState } from "react";
import { gameSize } from "../../../art";
import { now4 } from "../../clock4";
import { takeClaim4 } from "../../due4";
import { dishPic4, foodPic4 } from "../../pics";
import { VERB_JA, distFrom, dishShort, firstDish, gatherLead, dishLack4, leadLine, newestFirst, reachable, stepDish } from "../../story/now";
import { NPCS, type Who } from "../../story/script";
import { lackGoal4 } from "../../goal4";
import { askedFirst4, pickOf4 } from "../../quest4";
import { boughtOf } from "../../story/bought";
import { ItemCell4 } from "../../ui/ItemCell4";
import { Bought4, CellName4, PlaceScreen4, Soon4, soonMain4, whyPlace4, type PlaceProps4 } from "./facility4";
import { foodName4, dishName4 } from "./look4";
import StoveRow4 from "./StoveRow4";
import { cookOf4, useStoves4, type Cook4, type Cooked4 } from "./useStoves4";

/** 材料をくれるときの一言（3・6・9品目） */
const TREATS4: readonly { who: Who; text: string }[] = [
  { who: "chef", text: "いい手つきだ。材料を足しておいたぞ" },
  { who: "nextlevel", text: "いい匂いだね。材料を持ってきたよ" },
  { who: "chef", text: "もうすぐ、みんなに行きわたるな。これも使え" },
];
/** 初めての1品の合図のあいだだけ出す1行（VS-26） */
export const FIRST_TAP4 = "光っているところを押す";

export default function Kitchen4(props: PlaceProps4) {
  const c = cookOf4(props.view);
  const open = props.view.hobbies.some((h) => h.id === "cook" && h.open);
  if (!c || !open) {
    return (
      <PlaceScreen4 place="kitchen" title="宿の台所" help="cook" onBack={props.onBack} main={soonMain4(props.onBack)}>
        <Soon4 view={props.view} hobby="cook" />
      </PlaceScreen4>
    );
  }
  return <Kitchen c={c} {...props} />;
}

function Kitchen({ c, view, api, notice, onBack, onRoute }: PlaceProps4 & { c: Cook4 }) {
  /*
   * 絵の引けない料理は格子に入れない（VU-10）。並びは教わった新しい順（持ち物の「新しく手に入れた順」と同じ。VU-31）。
   * 最初の選びは、いまの手順の料理（第3話は教わったばかりの暗殺者のパスタ）。手順に料理の指定が無ければ、作れる料理の
   * うち最後に教わったもの（VU-43。前は表の順の「作れる最初の1品」で、レーズンくるみパンが選ばれ、決めるボタンを
   * 押すだけで3台ともパンになった。オーナーの指摘 2026-12-15）
   */
  const recipes = newestFirst(c.recipes.filter((r) => !!dishPic4(r.id)));
  /* 採集で出る食材か（作れる料理が無いとき、最初の選びと足りない材料の案内は、採集だけでそろう料理にする。`now.ts`） */
  const gatherable = (food: string) => Object.hasOwn(view.gather?.have ?? {}, food);
  const have = (food: string) => view.bag?.items.find((x) => x.key === `m:${food}`)?.n ?? 0;
  const reach = reachable(view.gather);
  const opt = { gatherable, have, batch: c.stoves, out: (f: string) => reach.some((p) => p.food === f), asked: askedFirst4(view, "cook", recipes, (r) => `d:${r.id}`)?.id };
  const [sel, setSel] = useState<string>(() => firstDish(view.story ?? null, recipes, opt));
  const cooked = (got: Cooked4) => {
    if (got.failed) notice({ text: `${dishName4(got.dish)}は、こげてしまった`, art: dishPic4(got.dish) });
    /* 覚えているあいだ、何品か作るごとに宿の人が材料をくれる（K-84）。何がいくつ増えたかは、持ち物の前後を比べる1か所
       （`reply4.ts`）が言う。ここでも言うと、同じ知らせが足し合わさって2倍の数になった（R2） */
    if (got.treat) {
      const say = TREATS4[Math.max(0, Math.round(got.treat.n / 3) - 1) % TREATS4.length];
      notice({ text: say.text, art: gameSize(NPCS[say.who].art)?.src, ms: 4500 });
    }
  };
  const st = useStoves4(c, api.act, (why) => notice({ text: whyPlace4(why, "cook.step") }), cooked);

  const cur = recipes.find((r) => r.id === sel) ?? null;
  /* レシピ屋で買って、まだ受け取っていないレシピ（準備中の行。持っているレシピは入れない） */
  const bought = boughtOf(view.story, "recipe", now4())
    .filter((b) => !c.recipes.some((r) => r.id === b.id))
    .map((b) => ({ ...b, art: dishPic4(b.id), name: dishName4(b.id) }));
  const names = view.travel?.names?.foods;
  const empty = st.faces.find((f) => f.kind === "empty");
  const done = st.faces.find((f) => f.kind === "ready") ?? st.faces.find((f) => f.kind === "burnt");
  const canStart = !!cur && cur.can > 0;
  /*
   * 選んだ料理の材料が足りない: 一番の操作は「（食材）を拾いに行く」（板を閉じて、その採集の場所へ道を引く）。押せない
   * 「材料が足りません」で止めない。いまの手順の料理（第3話のパスタ・第4話の40回）は、並べて作る分までを足りないと数える。
   * 物語の手順で売店の品を買わせない（`now.ts` の `dishShort`・`gatherLead`）
   */
  const told = dishShort(view.story ?? null, c.recipes, have, st.faces.flatMap((f) => (f.kind === "cook" || f.kind === "ready" ? [f.dish] : [])), opt);
  const inPot = st.faces.some((f) => (f.kind === "cook" || f.kind === "ready") && f.dish === cur?.id);
  const lack = cur && cur.can < 1 && !inPot ? lackGoal4(view, dishLack4(cur.uses, have)) : null;
  const short = told && told.dish === cur?.id ? told : cur && lack?.goal.place === "gather" ? { dish: cur.id, short: dishLack4(cur.uses, have).filter(([f]) => gatherable(f)) } : null;
  /* 足りない食材のポイントがどれも出ていなければ、台所からいちばん近いポイント（島に戻ったときの帯と同じ1つ。待たせない） */
  const lead = gatherLead(short, reach, distFrom("kitchen"));
  /* 火にかけている品（この画面でもうすることが無いときの案内に使う） */
  const pots = st.faces.flatMap((f) => (f.kind === "cook" ? [f] : []));

  const fire = (no: number) => {
    if (!cur) return;
    if (cur.can < 1) {
      notice({ text: whyPlace4("no-material") });
      return;
    }
    fired.current = cur.id;
    void st.start(no, cur.id);
  };
  /*
   * 火にかけた料理の材料が尽きて、空いたコンロがまだあるなら、選びを次に作れる料理（教わった新しい順の最初）に移す。
   * 押し続けるだけで、いまある材料のまま並べて作れる（K-68〜K-71。開いているコンロが2台より多ければ並べて作る。第4話の40回は、どの料理でも数える）。
   * 自分で選んだ品は、火にかけるまで動かさない。手順が料理を名指すあいだ（第3話のパスタ）は動かさない（次にやることは
   * パスタの1つ。VU-43）
   */
  const fired = useRef<string | null>(null);
  const named = stepDish(view.story ?? null);
  const nextDish =
    !named && cur && cur.can < 1 && fired.current === cur.id && empty ? recipes.find((r) => r.can > 0 && r.id !== cur.id)?.id ?? null : null;
  useEffect(() => {
    if (!nextDish) return;
    fired.current = null;
    setSel(nextDish);
  }, [nextDish]);

  /* 島の「料理を受け取る」で入ったら、同じボタンをもう一度押させず、そのまま受け取る */
  const takeNow = useRef(() => {});
  takeNow.current = () => {
    if (done?.kind === "ready" && !st.busy) void st.collect(done.no);
  };
  useEffect(() => {
    if (takeClaim4("dish")) takeNow.current();
  }, []);

  /* 初めての1品の合図のあいだだけの1行（VS-26。`intro.step` は口が人ごとに覚える） */
  const firstCook = view.intro?.step?.ev === "cook";
  const firstTap = firstCook && st.faces.some((f) => f.kind === "cook" && f.live);
  const tapLine = firstTap ? <p className="pl4-foot-line kc4-first">{FIRST_TAP4}</p> : null;

  /* 一番の操作（1つ）: できた料理を受け取る → 空いたコンロで火にかける */
  const main =
    done && (done.kind === "ready" || done.kind === "burnt") ? (
      <button type="button" className="u4-btn" disabled={st.busy} onClick={() => void st.collect(done.no)}>
        {done.kind === "ready" ? `${dishName4(done.dish)}を受け取る` : "こげた鍋を片づける"}
      </button>
    ) : empty && short && lead && (short === told || !pots.length) ? (
      <>
        <p className="pl4-foot-line">{leadLine(lead, (f) => foodName4(f, names))}</p>
        <button type="button" className="u4-btn" data-route="gather" onClick={() => (lead.verb && onRoute ? onRoute(lackGoal4(view, short.short)?.goal ?? { place: "gather", foods: [lead.food] }) : onBack())}>
          {lead.verb ? `${foodName4(lead.food, names)}を${(VERB_JA[lead.verb] ?? "拾う").replace(/う$/, "い").replace(/る$/, "り")}に行く` : "島にもどる"}
        </button>
      </>
    ) : empty && lack && !pots.length ? (
      <>
        <p className="pl4-foot-line">{foodName4(lack.food, names)}は、旅先で手に入るよ</p>
        <button type="button" className="u4-btn" data-route={lack.goal.place} onClick={() => (onRoute ? onRoute(lack.goal) : onBack())}>
          乗り場へ行く
        </button>
      </>
    ) : pots.length && (!empty || !canStart) ? (
      /*
       * 火にかけているあいだ（空いたコンロか材料が無く、ここでできることが無い）。押せない「火にかける」を置いたままにせず、
       * 合図が残っていれば鍋を見ていること、残っていなければ島に戻ってよいことを言う（できたら島で知らせる。`Isle4.tsx`）。
       * 合図が残っていても、光る前なら島に戻れる（離れているあいだ、鍋は光る手前で待つ。K-80）。光っているあいだは出さない
       */
      pots.some((f) => f.live) ? (
        (tapLine ?? <p className="pl4-foot-line kc4-first">{FIRST_TAP4}</p>)
      ) : pots.some((f) => f.calls) ? (
        <>
          <p className="pl4-foot-line">{firstCook ? "もうすぐ光るよ。光ったら押してね" : "光ったら、そこを押してね"}</p>
          {firstCook ? null : (
            <>
              <p className="pl4-foot-line is-soft">島に戻っても、光る前で待っているよ</p>
              <button type="button" className="u4-btn is-sub" onClick={onBack}>
                島に戻る
              </button>
            </>
          )}
        </>
      ) : (
        <>
          <p className="pl4-foot-line">できたら知らせるよ。島で待っていてね</p>
          <button type="button" className="u4-btn" onClick={onBack}>
            島に戻る
          </button>
        </>
      )
    ) : empty ? (
      <>
        {tapLine}
        <button type="button" className="u4-btn" data-spend4="" disabled={st.busy || !canStart} onClick={() => fire(empty.no)}>
          {/* 名前が長い品は「〜を／火にかける」で折る（「かけ／る」と語の途中で折らない。ボタンは flex なので外の1つの span に包む） */}
          {cur ? (canStart ? <span><span className="kc4-nowrap">{dishName4(cur.id)}を</span><span className="kc4-nowrap">火にかける</span></span> : "材料が足りません") : "作る料理を選んでね"}
        </button>
      </>
    ) : (
      <>
        {tapLine ?? <p className="pl4-foot-line">コンロがあいたら、次の料理を作れます</p>}
        <button type="button" className="u4-btn" disabled>
          火にかける
        </button>
      </>
    );

  return (
    <PlaceScreen4 place="kitchen" title="宿の台所" help="cook" onBack={onBack} main={main}>
      <StoveRow4 faces={st.faces} rootRef={st.rootRef} hold={c.row.some((x) => x.play) || st.faces.some((f) => f.kind !== "empty" && f.kind !== "locked")} busy={st.busy} canStart={canStart} onStart={fire} onTap={st.tap} onCollect={(no) => void st.collect(no)} />

      <h3 className="pl4-h">
        <span>作る料理</span>
        {cur ? <span className="pl4-note">{dishName4(cur.id)}</span> : null}
      </h3>
      {cur ? (
        <ul className="kc4-need" aria-label={`${dishName4(cur.id)}の材料`}>
          {Object.entries(cur.uses).map(([f, n]) => {
            const art = foodPic4(f);
            /* いま火にかけているぶんで使った材料は、足りないと言わない（入れた直後に「あと2こ」と赤く出て、失敗に見えた） */
            const lack = pots.some((x) => x.dish === cur.id) ? 0 : Math.max(0, n - have(f));
            const name = foodName4(f, names);
            return (
              <li key={f} className={lack ? "is-short" : undefined}>
                {art ? <img src={art} alt="" width={30} height={30} /> : null}
                <span>
                  {name}
                  {lack ? <b>あと{lack}こ</b> : <> ×{n}</>}
                </span>
              </li>
            );
          })}
        </ul>
      ) : null}
      {recipes.length ? (
        <ul className="u4-grid" style={{ marginTop: 10 }} aria-label="作る料理">
          {recipes.map((r) => (
            <li key={r.id} className="pl4-cell">
              <ItemCell4 art={dishPic4(r.id)!} name={dishName4(r.id)} dim={r.can < 1} selected={r.id === sel} pick={pickOf4(view, "cook", `d:${r.id}`)} onClick={() => setSel(r.id)} />
              <CellName4 name={dishName4(r.id)} />
            </li>
          ))}
        </ul>
      ) : bought.length ? null : (
        <p className="pl4-empty">レシピ屋で、レシピを買ってみよう</p>
      )}
      <Bought4 rows={bought} label="作る料理（準備中）" />
    </PlaceScreen4>
  );
}
