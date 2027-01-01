/**
 * 中身の決まりのうち、機械で止められるもの（docs/spec/monthly-review.md MR-10a・MR-11・MR-15・MR-17・MR-17a）。
 *
 * 書き出す道具（build_<年月>.mjs）が validate() から呼ぶ。2027年1月の授賞式から効く（決定の記録 0165）。
 * 月ごとの道具に同じ検査を写さない。写すと、次の月に写し忘れた検査だけが黙って外れる。
 *
 * おもしろコメント大賞は、選んだ人と別の点検の控え（<年-月>.funny_review.json）が無いと書き出せない:
 *   { "reviewer": "点検した担当", "date": "2027-01-28",
 *     "candidates": [ { "msg": "原文", "verdict": "笑える" | "迷う" | "滑っている", "why": "1行" } ] }
 * 候補には、入賞させてはいけないと分かっているもの（funny_ng.json）を混ぜておく。点検がそれを
 * 「滑っている」と言えなければ、その点検はオーナーの感覚と合っていないので、控えごと使わない。
 */
import { readFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const SINCE = "2027-01";
export const QUIZ_LEVELS = [1, 1, 2, 2, 3, 4, 5];
export const MAX_MEIGEN = 3;
export const MAX_FUNNY = 3; // 部門賞2まで＋グランプリ1
export const MIN_CANDIDATES = 20;

/** 句読点・空白・絵文字の書き方の違いを落として比べる */
const key = (s) =>
  String(s ?? "")
    .normalize("NFKC")
    .replace(/:[a-z0-9_-]+:/g, "")
    .replace(/[^\p{L}\p{N}]/gu, "");

/** 見出しだけを読んで、話が分かる形か（MR-10a） */
export function titleProblem(t) {
  const s = String(t ?? "").trim().replace(/[。！？!?]+$/, "");
  if (/(で|に|を|は|が|へ|と|の|も|から|まで|より)$/.test(s)) return "言いかけで終わっている（何をしたかまで書く）";
  if (/の市(?![\p{Script=Han}])/u.test(s)) return "「市」は「いち」とも「し」とも読める（「クリスマスマーケット」などと書く）";
  return null;
}

/** 中身と点検の控えを見て、合わないところを字で返す（0件なら空） */
export function ruleErrors(month, D, review, ng) {
  if (month < SINCE) return [];
  const errs = [];
  const quiz = D.quiz || [];
  if (quiz.length !== QUIZ_LEVELS.length) errs.push(`クイズは${QUIZ_LEVELS.length}問（MR-15）。いま ${quiz.length}問`);
  const lv = quiz.map((q) => q.level);
  if (lv.join() !== QUIZ_LEVELS.join()) errs.push(`quiz[].level は ${QUIZ_LEVELS.join("・")} の順（MR-15）。いま ${lv.map((x) => x ?? "無し").join("・")}`);
  if ((D.meigen || []).length > MAX_MEIGEN) errs.push(`名言・いい話は${MAX_MEIGEN}つまで（MR-17）。いま ${D.meigen.length}`);

  const win = [...(D.funny?.categories || []), ...(D.funny?.grandPrix?.winner ? [D.funny.grandPrix.winner] : [])];
  if (win.length > MAX_FUNNY) errs.push(`おもしろコメント大賞は合わせて${MAX_FUNNY}つまで（MR-11）。いま ${win.length}`);
  for (const [k, list] of [["recap", D.recap], ["omake", D.omake]])
    (list || []).forEach((x, i) => {
      const p = titleProblem(x.title);
      if (p) errs.push(`${k}[${i}] の見出し「${x.title}」: ${p}（MR-10a）`);
    });

  for (const w of win) if (ng.some((n) => key(n.msg) === key(w.msg))) errs.push(`前に「入賞させない」と言われたコメントが入っている: ${w.msg}（MR-17a）`);
  if (!review) {
    errs.push(`おもしろコメント大賞の点検の控えが無い（${month}.funny_review.json。MR-17a）`);
    return errs;
  }
  const cand = review.candidates || [];
  const verdict = (msg) => cand.find((c) => key(c.msg) === key(msg))?.verdict;
  if (!review.reviewer || !review.date) errs.push("点検の控えに reviewer と date が要る（MR-17a）");
  if (cand.length < MIN_CANDIDATES) errs.push(`点検に渡す候補は${MIN_CANDIDATES}件以上（MR-17a）。いま ${cand.length}件`);
  for (const n of ng) {
    const v = verdict(n.msg);
    if (v !== "滑っている") errs.push(`点検が、入賞させてはいけない見本を落とせていない（${v ?? "候補に混ぜていない"}）: ${n.msg}（MR-17a）`);
  }
  for (const w of win) {
    const v = verdict(w.msg);
    if (v !== "笑える") errs.push(`点検で「笑える」になっていないコメントが入賞している（${v ?? "点検していない"}）: ${w.msg}（MR-17a）`);
  }
  return errs;
}

const readJson = (p) => JSON.parse(readFileSync(p, "utf8"));
/** 書き出す道具から呼ぶ口。控えと見本をファイルから読む */
export function checkRules(month, D) {
  const f = join(HERE, `${month}.funny_review.json`);
  return ruleErrors(month, D, existsSync(f) ? readJson(f) : null, readJson(join(HERE, "funny_ng.json")).items);
}
