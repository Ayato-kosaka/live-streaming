"use client";

/**
 * **市場。** ほかの人が売りに出した材料や料理を、コインで買えるお店。自分のものを売りに出すこともできる
 * （decisions2 0-5。「つながる」とは書かない）。見出しの右に「？」（`HELP.market`）。
 * タブ（買う・売る・注文・売りに出したもの）ごとに、そこで何ができるかを1文で出す。
 * 料理は「注文の板」（島の住人の注文）にとどけると、お礼のコインが入る
 * （毎日入れ替わる。お礼は料理のめやすから決まる。`ORDERS`・`orderPrice`。決定の記録 0054・5-2）。
 *
 * 選べるのは**決まった個数（`MARKET.lots`）と、値段の段（`MARKET.steps`）だけ。**
 * 名前も字も出さない・打たせない（自由な数や字は、言葉の代わりに使えてしまう）。
 * 買うときは「いくらまでなら買う？」を選び、安いほうから口が集めてくる。
 */

import { useEffect, useState } from "react";
import { GAME_RECIPES, MARKET, MATERIALS, dishKey, marketFee, materialKey, orderKey, priceSteps, type ItemKey, type Listing, type MaterialId } from "@/content/game";
import { charImg } from "@/lib/charImg";
import { Panel } from "./Help";
import { cropArt } from "./art";
import { Coin, Go, Pic, type Play } from "./ui";
import { HELP, NAMES, listingWord, itemOf, countWord, haveWord } from "./words";

type Tab = "buy" | "sell" | "back" | "mine";

const ORDER: ItemKey[] = [...MATERIALS.map((m) => materialKey(m.id)), ...GAME_RECIPES.map((r) => dishKey(r.slug))];
const rank = (k: ItemKey) => {
  const i = ORDER.indexOf(k);
  return i < 0 ? ORDER.length : i;
};
/** 値段の段の呼びかた（`MARKET.steps` と同じ並び） */
const STEP_WORD = ["安め", "少し安め", "ふつう", "少し高め", "高め"];

/** タブごとの1文（そこで何ができるか） */
const TAB_LEAD: Record<Tab, string> = {
  buy: "ほかの人が売りに出した材料や料理を、コインで買えます。自分のものは「売る」から売りに出せます。",
  sell: "自分の材料や料理を、売りに出せます。",
  /* 依頼主は「島の住人」1つ。1日1つの決まりも、この1文で言う（2行で同じことを言わない。レビュー r5 words） */
  back: "島の住人からの、きょうの注文です。1日に1つ、料理か作物をとどけるとお礼がもらえます。",
  mine: "売れたコインと売れ残りは、ここで受け取ります。",
};

/** まだ売り台にあるか（期限の前の、出しているもの） */
const onSale = (l: Listing, now: number) => l.status === "open" && l.expiresAt > now;
/**
 * 受け取ると持ち物に戻る数。**口の受け取り（`functions/src/game/store.ts` の claim）と同じ見方**:
 * 売り台から下りたもの（ほかの人の買いで片づいた・期限が過ぎた）の残り
 */
const backOf = (l: Listing, now: number) => (onSale(l, now) ? 0 : l.left);

/** `tab` … はじめに開くタブ（案内の最後から来たときは「注文」。売店は別の板 `StoreSheet`） */
export default function MarketSheet({ p, tab: first }: { p: Play; tab?: Tab }) {
  const [tab, setTab] = useState<Tab>(first ?? "buy");
  const [key, setKey] = useState<ItemKey | null>(null);
  const { loadBoard, seen } = p;
  useEffect(() => loadBoard(), [loadBoard]);
  /* 案内の「次の目当て」（市場の注文）は、市場を開いたら終わり */
  useEffect(() => seen("market"), [seen]);

  if (key && tab === "buy") return <BuyOne p={p} k={key} back={() => setKey(null)} />;
  if (key && tab === "sell") return <SellOne p={p} k={key} back={() => setKey(null)} />;

  const t = p.now();
  /* 数えかたは口と同じ（期限の過ぎたものは、売り台に無い） */
  const open = p.me.listings.filter((l) => onSale(l, t)).length;
  const proceeds = p.me.listings.reduce((n, l) => n + l.proceeds, 0);
  /* 受け取れるもの（売り上げか、戻ってくる売れ残り）が1つでもあれば、受け取りを出す */
  const claim = p.me.listings.some((l) => l.proceeds > 0 || backOf(l, t) > 0);
  return (
    <Panel title={NAMES.market} help={HELP.market} onClose={p.close} holdHeight>
      <div className="g-tabs gp-tabs" role="tablist">
        {(
          [
            ["buy", "買う"],
            ["sell", "売る"],
            ["back", "注文"],
            ["mine", "売り上げ"],
          ] as const
        ).map(([id, label]) => (
          <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "g-tab is-on" : "g-tab"} onClick={() => setTab(id)}>
            {label}
            {id === "mine" && claim && <i className="g-dot" aria-hidden />}
          </button>
        ))}
      </div>
      <p className="gp-lead gp-tab-lead">{TAB_LEAD[tab]}</p>
      {tab === "buy" && <BuyList p={p} pick={setKey} />}
      {tab === "sell" && <SellList p={p} pick={setKey} open={open} />}
      {tab === "back" && <OrderBoard p={p} />}
      {tab === "mine" && <Mine p={p} proceeds={proceeds} claim={claim} now={t} />}
    </Panel>
  );
}

/**
 * **注文の板。** 島の住人の、きょうの注文（料理の絵・皿数・お礼）。持っている数を並べ、そろっていれば「とどける」。
 * 板は毎朝入れ替わる。倍率や式・上限の仕組みは出さない（G-46）。足りない料理は、かまどで作るか市場で材料を買う
 */
function OrderBoard({ p }: { p: Play }) {
  const board = p.me.orders;
  const left = board?.left ?? 0;
  const list = board?.list ?? [];
  /* 納められるのは1日 perDay 枚。「どれか1つを選ぶ」が字と絵で分かるように、納めたら残りの札を薄くし、
     納めた札に「きょうはこれ」の印を付ける（決定 6-6） */
  const one = (board?.perDay ?? 1) === 1;
  /* 同じ料理・同じ皿数・同じお礼の札は1枚にまとめ、絵の角に「×3」（決定 6-6 の見せ方。同じ札が3枚並ぶと、
     選べる注文が1つしか無いのに3つあるように見える）。納めた札は別の1枚にして「きょうはこれ」を付ける。
     「納める」は、まとめた札のうち、まだの1枚目（口の `i`）に送る */
  const stacks: { o: (typeof list)[number]; i: number; count: number }[] = [];
  list.forEach((o, i) => {
    const same = stacks.find((x) => x.o.slug === o.slug && x.o.n === o.n && x.o.coins === o.coins && x.o.done === o.done);
    if (same) same.count += 1;
    else stacks.push({ o, i, count: 1 });
  });
  /* 札ごとの顔。板の日付で並びをずらし、同じ日のうちは同じ顔（開き直しても替わらない） */
  const folk = p.folk ?? [];
  const shift = [...(board?.day ?? "")].reduce((a, c) => a + c.charCodeAt(0), 0);
  const faces = stacks.map((_, n) => (folk.length ? folk[(shift + n) % folk.length] : null));
  /* とどけた直後の札だけ、はがれる動きを1回（開き直したときには動かさない） */
  const [peel, setPeel] = useState<number | null>(null);
  return (
    <>
      {/* 「注文が届いています」はタブの頭の1文（`TAB_LEAD.back`）が言う。ここは決まりだけ（同じ意味を2段に並べない。r4） */}
      {/* 札が1枚のときに「どれか1つを選んでね」は出さない（選ぶものが無い。レビュー r5 words） */}
      {(left <= 0 || (one && stacks.length > 1)) && (
        <p className="g-note">{left > 0 ? "どれか1つを選んでね" : "きょうの注文は、おしまい。あしたの朝、新しい注文が届きます"}</p>
      )}
      {!list.length && <p className="g-note">注文は、あしたの朝に届きます</p>}
      {/* 木の掲示板に、紙の注文の札をピンで並べる（Hay Day の注文の板。白い横長のカード1枚で下の 2/3 が空いていた。レビュー r6 design）。
          札ごとに住人の顔・料理の大きな絵・皿数・お礼。納めた札ははがれる */}
      <ul className="gp-orders">
        {stacks.map(({ o, i, count }, n) => {
          /* 料理の注文は料理の絵と皿数、作物の注文（6-20）は作物の絵と個数（畑で育てて納める） */
          const k = orderKey(o);
          const it = itemOf(k);
          const img = o.crop ? cropArt(o.slug as MaterialId) : it.img;
          /* 助数詞は料理が「皿」、作物（材料）が「こ」。持っている数も同じ数え方で（haveWord。第8周で作物が「皿」と出ていた） */
          const need = o.crop ? countWord(o.n) : `${o.n}皿`;
          const have = p.me.bag[k] ?? 0;
          const ready = have >= o.n;
          const off = !o.done && left <= 0;
          return (
            <li key={`${i}-${o.slug}`}>
              <div className={["g-order", "gp-note", o.done ? "is-done" : "", off ? "is-off" : "", peel === i ? "is-peel" : ""].filter(Boolean).join(" ")}>
                <i className="gp-pin" aria-hidden />
                {o.done && <span className="g-order-pick">きょうはこれ</span>}
                {/* 選べなくなった札の印（1日1枚。決定 6-6） */}
                {off && <span className="gp-note-off">あしたまた</span>}
                {/* 注文した住人の顔（きょう島を歩いている人から、札ごとに別の人。名前は出さない。レビュー r3 stream・design） */}
                {faces[n] && <Face icon={faces[n]} />}
                <span className="g-order-pic">
                  <Pic src={img} size={64} />
                  {count > 1 && (
                    <span className="g-order-count" aria-label={`同じ注文が${count}枚`}>
                      ×{count}
                    </span>
                  )}
                </span>
                <span className="g-row-main">
                  <b className="g-name">{it.name}</b>
                  <span className="g-sub">{o.done ? "とどけたよ。ありがとう！" : `${need}・${haveWord(have, !o.crop)}`}</span>
                </span>
                <Go
                  disabled={p.busy || o.done || left <= 0 || !ready}
                  onClick={async () => {
                    const r = await p.act({ type: "order", i, slug: o.slug, day: board.day });
                    /* 動詞は「とどける」1つ（案内・「？」と同じ。レビュー r5 words）。帯は案内鳥の声で、名前は札にある */
                    if (r.ok) {
                      setPeel(i);
                      p.say(`とどけたよ。お礼に${o.coins}コイン`);
                    }
                    else if (r.why === "no-material") p.say(o.crop ? "作物が足りないよ。畑で育てよう" : "料理が足りないよ。かまどで作ろう");
                  }}
                >
                  <span className="g-go-stack">
                    <span>{o.done ? "とどけた" : "とどける"}</span>
                    <Coin n={o.coins} size={13} />
                  </span>
                </Go>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/** 注文した住人の顔。読めなければ畳む（壊れた画像の印を出さない） */
function Face({ icon }: { icon: string }) {
  const [bad, setBad] = useState(false);
  if (bad) return null;
  return <img className="g-order-face" src={charImg(icon, 128)} alt="" width={44} height={44} draggable={false} onError={() => setBad(true)} />;
}

/** 材料なら、何をまかなうかの1行（「あまいものは、はちみつ・砂糖・チョコ・レーズン・くるみのこと」） */
function Holds({ k }: { k: ItemKey }) {
  const m = k.startsWith("m:") ? MATERIALS.find((x) => materialKey(x.id) === k) : null;
  if (!m) return null;
  return (
    <p className="g-holds">
      <b>{m.name}</b>は、{m.holds}のこと
    </p>
  );
}

function BuyList({ p, pick }: { p: Play; pick: (k: ItemKey) => void }) {
  if (!p.board) return <p className="g-note">品ぞろえを見ています…</p>;
  const keys = Object.entries(p.board.board)
    .filter(([, rows]) => rows.some((r) => r.qty > 0))
    .map(([k]) => k)
    .sort((a, b) => rank(a) - rank(b));
  if (!keys.length) return <p className="g-note">いまは、売りに出ているものがありません。だれかが売りに出すと、ここに並びます</p>;
  return (
    <ul className="g-list">
      {keys.map((k) => {
        const rows = p.board!.board[k].filter((r) => r.qty > 0);
        const it = itemOf(k);
        const low = Math.min(...rows.map((r) => r.price));
        const qty = rows.reduce((n, r) => n + r.qty, 0);
        return (
          <li key={k}>
            <button className="g-row is-press" onClick={() => pick(k)}>
              <Pic src={it.img} size={40} />
              <span className="g-row-main">
                <b className="g-name">{it.name}</b>
                <span className="g-sub">のこり {qty}</span>
              </span>
              <span className="g-price">
                <Coin n={low} size={14} />
                <span className="g-from">から</span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

function BuyOne({ p, k, back }: { p: Play; k: ItemKey; back: () => void }) {
  const it = itemOf(k);
  const rows = (p.board?.board[k] ?? []).filter((r) => r.qty > 0).sort((a, b) => a.step - b.step);
  const [cap, setCap] = useState(rows[0]?.step ?? 0);
  const [qty, setQty] = useState(1);
  let n = 0;
  let cost = 0;
  for (const r of rows) {
    if (r.step > cap || n >= qty) continue;
    const take = Math.min(qty - n, r.qty);
    n += take;
    cost += take * r.price;
  }
  /*
   * ボタンの約束（◯こ買う・◯コイン）と結果をそろえる（第5周レビュー bugs 5）。前は1こ目の値段とだけ比べて押せたので、
   * コイン 50 で「8こ買う 104」が押せて、3こだけ買えた。選んだ数の合計（安い段から足し上げた額）が手持ちを超えるなら
   * 押させず、足りない額（あと◯コイン）を出す
   */
  const short = Math.max(0, cost - p.me.coins);
  return (
    <Panel title={it.name} help={HELP.market} helpName={NAMES.market} onClose={back}>
      <div className="g-pick-head">
        <Pic src={it.img} size={56} />
        <Coin n={p.me.coins} size={18} />
      </div>
      <Holds k={k} />
      <h3 className="g-h3">いくらまでなら買う？</h3>
      <div className="g-chips">
        {rows.map((r) => (
          <button key={r.step} className={cap === r.step ? "g-chip is-on" : "g-chip"} onClick={() => setCap(r.step)} aria-pressed={cap === r.step}>
            <Coin n={r.price} size={13} />
            <span className="g-chip-sub">のこり{r.qty}</span>
          </button>
        ))}
      </div>
      <h3 className="g-h3">いくつ買う？</h3>
      <div className="g-chips">
        {MARKET.lots
          .filter((l) => l <= MARKET.maxBuy)
          .map((l) => (
            <button key={l} className={qty === l ? "g-chip is-on" : "g-chip"} onClick={() => setQty(l)} aria-pressed={qty === l}>
              {countWord(l)}
            </button>
          ))}
      </div>
      <div className="g-confirm">
        <Go
          disabled={p.busy || !n || short > 0}
          onClick={async () => {
            const r = await p.trade({ type: "buy", key: k, qty, maxStep: cap });
            if (r.ok) {
              p.say(`${it.name}を${countWord(r.got?.bought ?? n)}買ったよ`);
              p.loadBoard();
              back();
            }
          }}
        >
          <span className="g-go-stack">
            <span>{countWord(n)}買う</span>
            <Coin n={cost} size={13} />
          </span>
        </Go>
        {/* 足りない額はボタンの横に1つだけ（ペット屋と同じ形。第8周で2か所に出ていたのを1つに） */}
        {short > 0 && <span className="g-pet-short">あと {short.toLocaleString("ja-JP")} コイン</span>}
      </div>
    </Panel>
  );
}

function SellList({ p, pick, open }: { p: Play; pick: (k: ItemKey) => void; open: number }) {
  /* 口と同じ2つの上限。どちらかに当たっていたら、選ぶ前に止める */
  const full = open >= MARKET.maxListings || p.me.listings.length >= MARKET.maxUnclaimed;
  const keys = Object.entries(p.me.bag)
    .filter(([, n]) => n > 0)
    .map(([k]) => k)
    .sort((a, b) => rank(a) - rank(b));
  return (
    <>
      {full && <p className="g-note">{listingWord(p.me)}</p>}
      {!keys.length && <p className="g-note">売りに出せるものを、まだ持っていません</p>}
      <ul className="g-list">
        {keys.map((k) => {
          const it = itemOf(k);
          return (
            <li key={k}>
              <button className="g-row is-press" onClick={() => pick(k)} disabled={full}>
                <Pic src={it.img} size={40} />
                <span className="g-row-main">
                  <b className="g-name">{it.name}</b>
                  <span className="g-sub">{haveWord(p.me.bag[k] ?? 0, it.dish)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function SellOne({ p, k, back }: { p: Play; k: ItemKey; back: () => void }) {
  const it = itemOf(k);
  const have = p.me.bag[k] ?? 0;
  const lots = MARKET.lots.filter((l) => l <= have);
  const steps = priceSteps(k);
  const [lot, setLot] = useState(lots[0] ?? 0);
  const [step, setStep] = useState(2);
  const total = lot * steps[step];
  const low = (p.board?.board[k] ?? []).filter((r) => r.qty > 0).map((r) => r.price);
  return (
    <Panel title={it.name} help={HELP.market} helpName={NAMES.market} onClose={back}>
      <div className="g-pick-head">
        <Pic src={it.img} size={56} />
        <span className="g-sub">{haveWord(have, it.dish)}</span>
        {low.length > 0 && (
          <span className="g-sub">
            いま市場でいちばん安いのは <Coin n={Math.min(...low)} size={12} />
          </span>
        )}
      </div>
      <Holds k={k} />
      <h3 className="g-h3">いくつ売る？</h3>
      <div className="g-chips">
        {MARKET.lots.map((l) => (
          <button key={l} className={lot === l ? "g-chip is-on" : "g-chip"} onClick={() => setLot(l)} disabled={l > have} aria-pressed={lot === l}>
            {countWord(l)}
          </button>
        ))}
      </div>
      <h3 className="g-h3">1つあたりの値段</h3>
      <div className="g-chips">
        {steps.map((price, i) => (
          <button key={i} className={step === i ? "g-chip is-on" : "g-chip"} onClick={() => setStep(i)} aria-pressed={step === i}>
            <Coin n={price} size={13} />
            <span className="g-chip-sub">{STEP_WORD[i]}</span>
          </button>
        ))}
      </div>
      <div className="g-confirm">
        <p className="g-sub">
          ぜんぶ売れたら、受け取れるのは <Coin n={total ? total - marketFee(total) : 0} size={14} />
        </p>
        <Go
          disabled={p.busy || !lot}
          onClick={async () => {
            const r = await p.trade({ type: "list", key: k, lot, step });
            if (r.ok) {
              p.say(`${it.name}を${countWord(lot)}売りに出したよ`);
              back();
            }
          }}
        >
          売りに出す
        </Go>
      </div>
    </Panel>
  );
}

/** 売りに出したもの1つのいま。「持ち物にもどりました」は戻ったあとだけ（戻るのを待っているあいだは、受け取れると言う） */
function statusWord(l: Listing, now: number): string {
  if (onSale(l, now)) return l.sold ? `${countWord(l.sold)}売れた` : "売りに出しています";
  if (l.status === "cancelled") return "取り下げました";
  if (l.left > 0) return "売れ残りました。受け取れます";
  return l.sold === l.qty ? "売り切れ" : "持ち物にもどりました";
}

function Mine({ p, proceeds, claim, now }: { p: Play; proceeds: number; claim: boolean; now: number }) {
  const list = [...p.me.listings].sort((a, b) => (onSale(a, now) ? 0 : 1) - (onSale(b, now) ? 0 : 1) || b.createdAt - a.createdAt);
  const back = list.some((l) => backOf(l, now) > 0);
  return (
    <>
      {claim && (
        <div className="g-confirm">
          <Go
            tone="gold"
            disabled={p.busy}
            onClick={async () => {
              const r = await p.trade({ type: "claim" });
              if (!r.ok) return;
              const coins = r.got?.coins ?? proceeds;
              p.say(coins > 0 ? (back ? `${coins}コインと、売れ残りを受け取ったよ` : `${coins}コインを受け取ったよ`) : "売れ残りを持ち物にもどしたよ");
            }}
          >
            <span className="g-go-stack">
              <span>{proceeds > 0 ? "売り上げを受け取る" : "売れ残りを受け取る"}</span>
              {proceeds > 0 && <Coin n={proceeds} size={13} />}
            </span>
          </Go>
        </div>
      )}
      {!list.length && <p className="g-note">まだ何も売りに出していません</p>}
      <ul className="g-list">
        {list.map((l) => {
          const it = itemOf(l.key);
          return (
            <li key={l.id} className={onSale(l, now) ? "g-row" : "g-row is-closed"}>
              <Pic src={it.img} size={40} />
              <div className="g-row-main">
                <b className="g-name">
                  {it.name} ×{l.qty}
                </b>
                <span className="g-sub">
                  1こ <Coin n={l.price} size={12} />・{statusWord(l, now)}
                </span>
              </div>
              {onSale(l, now) && (
                <Go
                  tone="sub"
                  small
                  disabled={p.busy}
                  onClick={async () => {
                    const r = await p.trade({ type: "cancel", id: l.id });
                    if (r.ok) p.say(`${it.name}を取り下げたよ`);
                  }}
                >
                  取り下げる
                </Go>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
