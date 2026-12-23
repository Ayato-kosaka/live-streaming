/**
 * **語の途中で折らない1行**（会話・思い出・知らせ・帯・決めるボタン）。
 *
 * ブラウザの `word-break: auto-phrase` は端末で効かないことがあり、効いても「ネクストレベルニ／キと話す」「1／泊」「ひと／皿」
 * 「コイン／+25」のように、人名・数と単位・この島の言葉の途中で折れた（レビュー 2026-12-23・記録 #425）。会話の板の塊
 * （`talk.ts` の `talkPhrases`）を土台に、人名と島の言葉・片仮名の続き・数と単位を1つに固め、塊と塊のあいだでだけ折る。
 */
import type { ReactNode } from "react";
import { talkPhrases } from "../../talk";

/** 途中で折らない言葉（人名・場所・島の言葉）と、語の切れ目を誤る言い回し。「・」は語に含めない（「コイン +25・島民経験値 +40」が
    1つの長い塊になり、箱の中で「島／民経験値」と折れた） */
const KEEP =
  /[^\s、。・]{1,6} ?[+＋]\d[\d,]*|(?:島民)?経験値|デイリー依頼|第\d+話(?:の)?|ほったらかしパン|案内鳥|料理通り|展望の塔|宿の台所|編集所|編集の机|島民レベル(?: ?\d+)?|名所写真家|美食家|小麦粉?|結構好きかもしれん|ひと皿|仕上がったら|仕上がった|ペットの家(?:で|へ)?|1つ|2つ|3つ|島の端|[ァ-ヴー][ァ-ヴー・]*(?:おじ|ニキ)?(?:[とをのにへはがで](?![ぁ-ん]))?|約?\d[\d,.]*(?:か月|時間|年|月|日|円|泊|回|人|本|個|こ|品|点|分|秒|つ|皿|枚|か所)?(?:ぶり)?/gu;
/** 1つの塊の上限（これより長い塊は、箱の中で折ってよい） */
const LONG = 13;

/**
 * 折ってよい所で分ける。つなぐと元の字。
 * @param t 字
 * @return 塊
 */
export function phrases4(t: string): string[] {
  const cuts = new Set<number>();
  let at = 0;
  for (const p of talkPhrases(t)) cuts.add((at += p.length));
  for (const m of t.matchAll(KEEP)) {
    const from = m.index ?? 0;
    /* 言葉のとちゅうの切れ目を外し、言葉の頭では折ってよい */
    for (let i = from + 1; i < from + m[0].length; i++) cuts.delete(i);
  }
  cuts.add(t.length);
  const out: string[] = [];
  let from = 0;
  for (const c of [...cuts].sort((a, b) => a - b)) {
    if (c > from) out.push(t.slice(from, c));
    from = Math.max(from, c);
  }
  /* 1〜2字だけの塊は前に付ける（行の頭に「な」「う」だけが落ちない） */
  return out.reduce<string[]>((a, p) => {
    const last = a[a.length - 1];
    if (last && /^[ぁ-んー]{1,2}$/u.test(p) && !/[、。！？\s]$/u.test(last) && last.length + p.length <= LONG) a[a.length - 1] = last + p;
    else a.push(p);
    return a;
  }, []);
}

/** 字を塊ごとに包む（`.u4-ph` は折らない） */
export function Ph4({ t }: { t: string }): ReactNode {
  return phrases4(t).map((p, i) => (
    <span key={i} className={[...p].length <= LONG ? "u4-ph" : undefined}>
      {p}
    </span>
  ));
}
