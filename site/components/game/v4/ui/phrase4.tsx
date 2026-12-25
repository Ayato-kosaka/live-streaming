/**
 * **語の途中で折らない1行**（会話・思い出・知らせ・帯・決めるボタン）。
 *
 * ブラウザの `word-break: auto-phrase` は端末で効かないことがあり、効いても「ネクストレベルニ／キと話す」「1／泊」「ひと／皿」
 * 「コイン／+25」のように、人名・数と単位・この島の言葉の途中で折れた（レビュー 2026-12-23・記録 #425）。会話の板の塊
 * （`talk.ts` の `talkPhrases`）を土台に、人名と島の言葉・片仮名の続き・数と単位を1つに固め、塊と塊のあいだでだけ折る。
 */
import { Fragment, type ReactNode } from "react";
import { talkPhrases } from "../../talk";
import { WORDS4 } from "./wrap4";

/** 途中で折らない言葉（人名・場所・島の言葉）と、語の切れ目を誤る言い回し。「・」は語に含めない（「コイン +25・島民経験値 +40」が
    1つの長い塊になり、箱の中で「島／民経験値」と折れた） */
const KEEP =
  /[^\s、。・]{1,6} ?[+＋]\d[\d,]*|(?:島民)?経験値|デイリー依頼|第\d+話(?:の)?|ほったらかしパン|案内鳥|料理通り|展望の塔|宿の台所|編集所|編集の机|島民レベル(?: ?\d+)?|名所写真家|美食家|掘りごろ|受け取る|小麦粉?|結構好きかもしれん|ひと皿|仕上がったら|仕上がった|ペットの家(?:で|へ)?|1つ|2つ|3つ|島の端|[ァ-ヴー][ァ-ヴー・]*(?:おじ|ニキ)?(?:[とをのにへはがで](?![ぁ-ん]))?|約?\d[\d,.]*(?:か月|時間|年|月|日|円|泊|回|人|本|個|こ|品|点|分|秒|つ|皿|枚|か所)?(?:ぶり)?/gu;
/** 物語の題になっている、あやとの言葉。品の名前の切れ目（`wrap4.ts` は、題を狭い表の中で折るために「結構」でも切る）で割らない */
const SAID = /結構好きかもしれん/gu;
/** 1つの塊の上限（これより長い塊は、箱の中で折ってよい） */
const LONG = 13;
/** これより長い塊は、品の名前の切れ目（`wrap4.ts`）でも折ってよい（「チーズオリーブ／フォカッチャを」。帯の1行は9字ほど） */
const NAME_LONG = 8;
/** 助詞のあとで、ひらがなから始まる語の頭（ひらがなの続きは前の塊に付くので、「ピポにごはんを」が1つの長い塊になり、幅 360 の帯で端が切れた）。
    助詞の1字から当て、切るのはそのうしろ。後読み（`(?<=…)`）では書かない（iOS 16.3 までの Safari が落ちる。`lib/cut.ts`） */
const HEADS = /[をにへがはのでと、](?:ごはん|お風呂|おなか|さっぱり|はちみつ)/gu;
/** 語の切り出し（`Intl.Segmenter`）が分けてしまう所: 漢字と漢字のあいだ（「お風／呂」「大／階段」「土産／話」）と、片仮名に続く1字
    （「スケート／場」「ジョージア／風」） */
const GLUED = [/\p{Script=Han}$/u, /^\p{Script=Han}/u, /[ァ-ヴー]$/u, /^(?:場|風|屋|店|人|語|駅|製|用|島|号|代)/u] as const;
const glued = (a: string, b: string) => (GLUED[0].test(a) && GLUED[1].test(b)) || (GLUED[2].test(a) && GLUED[3].test(b));

/** 数と単位（「1万円」「5〜10本」「30℃」「1,800円」）と、2つの語でできた1つの言葉（店の席の問いで、途中で折れていた） */
const WORDS = /約?\d[\d,.]*(?:[〜～]\d[\d,.]*)?[万億]?(?:か月|ヶ月|時間|年|月|日|円|泊|回|人|本|個|こ|品|点|分|秒|つ|皿|枚|か所|℃|度|ユーロ|タップ|階|杯|位)?|あやと島|[一-龠ァ-ヴー]{1,6}屋さん|もう撮った光です。|LINEスタンプ|Googleマップ|揚げパン|ごまパン|パン屋|白?インゲン豆|買い込|買い食い|目の前|次の日|真夏日/gu;

/**
 * 折ってよい所で分ける。つなぐと元の字。
 * @param t 字
 * @return 塊
 */
export function phrases4(t: string): string[] {
  const cuts = new Set<number>();
  let at = 0;
  for (const p of talkPhrases(t)) cuts.add((at += p.length));
  for (const m of [...t.matchAll(KEEP), ...t.matchAll(WORDS)]) {
    const from = m.index ?? 0;
    /* 言葉のとちゅうの切れ目を外し、言葉の頭では折ってよい */
    for (let i = from + 1; i < from + m[0].length; i++) cuts.delete(i);
  }
  for (const m of t.matchAll(HEADS)) cuts.add((m.index ?? 0) + 1);
  /* 「を」と、閉じのかっこのあとの助詞は、前の語に付ける（行の頭に「を」が来ない）。「を」のあとの語の頭では折ってよい */
  for (const m of t.matchAll(/を|）[にへがはでと](?=[^ぁ-ん])/gu)) {
    const i = (m.index ?? 0) + m[0].length - 1;
    cuts.delete(i);
    if (/^[^、。，．！？!?）」』\sぁ-ん]/u.test(t.slice(i + 1))) cuts.add(i + 1);
  }
  for (const c of [...cuts]) if (c < t.length && glued(t.slice(0, c), t.slice(c))) cuts.delete(c);
  cuts.add(t.length);
  /* 長い塊は、品の名前の切れ目でも分ける（助詞の前・あやとの言葉の中では分けない） */
  const said = [...t.matchAll(SAID)].map((m) => [m.index ?? 0, (m.index ?? 0) + m[0].length] as const);
  const names = [...t.matchAll(WORDS4)].map((m) => (m.index ?? 0) + m[0].length).filter((c) => !/^(?:を|[にへがはでも](?![ぁ-ん]))/u.test(t.slice(c)) && !said.some(([a, b]) => c > a && c < b));
  let head = 0;
  for (const c of [...cuts].sort((a, b) => a - b)) {
    if (c - head > NAME_LONG) for (const n of names) if (n > head + 1 && n < c - 1) cuts.add(n);
    head = c;
  }
  const out: string[] = [];
  let from = 0;
  for (const c of [...cuts].sort((a, b) => a - b)) {
    if (c > from) out.push(t.slice(from, c));
    from = Math.max(from, c);
  }
  /* 1〜2字だけの塊は前に付ける（行の頭に「な」「う」だけが落ちない） */
  return out.reduce<string[]>((a, p, n) => {
    const last = a[a.length - 1];
    /* 終わりの漢字1字も前に付ける（「スフラキの／店」「いちばん安いと言われる／店」） */
    if (last && n === out.length - 1 && /^\p{Script=Han}$/u.test(p) && /[ぁ-ん]$/u.test(last) && last.length < LONG) {
      a[a.length - 1] = last + p;
      return a;
    }
    if (last && /^[ぁ-んー]{1,2}$/u.test(p) && !/[、。！？\s]$/u.test(last) && last.length + p.length <= LONG) a[a.length - 1] = last + p;
    else a.push(p);
    return a;
  }, []);
}

/**
 * 字を塊ごとに包む（`.u4-ph` は折らない）。渡された改行は、塊の外に置く: 塊の中に入ると、箱の終わりの改行として消え、
 * 「デイリー依頼 達成」の知らせが「コイン +25・」で行を終えた（2026-12-24）
 */
export function Ph4({ t }: { t: string }): ReactNode {
  return t.split("\n").map((line, n) => (
    <Fragment key={n}>
      {n > 0 ? "\n" : null}
      {phrases4(line).map((p, i) => (
        <span key={i} className={[...p].length <= LONG ? "u4-ph" : undefined}>
          {p}
        </span>
      ))}
    </Fragment>
  ));
}
