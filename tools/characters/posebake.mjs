/**
 * **あやとの「遊びの姿」を描いて、1枚のシートに焼く。**（決定の記録 0134・VU-102「体で返事をする」）
 *
 *     node tools/characters/posebake.mjs            # site/public/characters/ayato-pose.webp を焼く
 *     node tools/characters/posebake.mjs --look x.png   # 緑の地に並べた見本も書く
 *
 * 歩きの絵（`ayato-walk.webp`）は、いつも片手にスマホ、もう片手にパソコンを持って笑っている。鍋を振る・がっかりする・座って
 * 食べるときも同じ絵だったので、道具が宙に浮き、焦がしても笑って見えた。頭（髪・輪郭・鼻・耳）は、いまの1枚絵
 * （`ayato.webp`）の画素をそのまま使い、目・口・体・腕・手・足だけを、同じ太い線と同じ色で描き直す。
 * 新しい描き手の絵にしないため（別人に見えたら、島の中であやとが2人になる）。
 *
 * コマの約束: 1コマ 280×400（元の絵の半分の細かさ）。足の下の線は枠の下から 10・足のまん中は枠のまん中。横を向く姿は左向き。
 * 並び・寸法・手の所は `site/components/game/v4/world/pose4.ts`（食い違いは `site/selftest/gamev4_world_selftest.mjs` が見る）
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { loadPlaywright } from "../sprites/repo.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const HEAD = `data:image/webp;base64,${readFileSync(resolve(ROOT, "site/public/characters/ayato.webp")).toString("base64")}`;
const OUT = resolve(ROOT, "site/public/characters/ayato-pose.webp");

/** 描く広さ（元の絵の画素）と、足のまん中・足の下 */
const W = 560;
const H = 800;
const CX = 280;
const FY = 780;
const INK = "#0d0a0a";
const SKIN = "#fcc996";
const SHADE = "#f0a56c";

/* ------------------------------------------------------------ 部品 */

const lerp = (a, b, t) => a + (b - a) * t;
const f1 = (n) => n.toFixed(1);
/** 3点の曲線の上の点 */
const curve = ([a, b, c], t) => [lerp(lerp(a[0], b[0], t), lerp(b[0], c[0], t), t), lerp(lerp(a[1], b[1], t), lerp(b[1], c[1], t), t)];

/** ダウンの袖（肩 → ひじ → 手首）。丸い筒を重ねる。`r` は太さの半分 */
function sleeve(path, r = [47, 34], n = 5) {
  let s = "";
  const at = Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1);
    const p = curve(path, t);
    const q = curve(path, Math.min(1, t + 0.04));
    const o = curve(path, Math.max(0, t - 0.04));
    return { p, a: (Math.atan2(q[1] - o[1], q[0] - o[0]) * 180) / Math.PI, r: lerp(r[0], r[1], t) };
  });
  const len = Math.hypot(path[1][0] - path[0][0], path[1][1] - path[0][1]) + Math.hypot(path[2][0] - path[1][0], path[2][1] - path[1][1]);
  const half = (len / (n - 1)) * 0.86;
  for (const { p, a, r: rr } of at)
    s += `<g transform="translate(${f1(p[0])} ${f1(p[1])}) rotate(${f1(a)})"><ellipse rx="${f1(half)}" ry="${f1(rr)}" fill="url(#puff)" stroke="${INK}" stroke-width="7"/><path d="M${f1(-half * 0.45)} ${f1(-rr * 0.62)}Q${f1(half * 0.5)} ${f1(-rr * 0.75)} ${f1(half * 0.6)} ${f1(rr * 0.1)}" fill="none" stroke="#7d7d84" stroke-width="5" stroke-linecap="round" opacity=".55"/></g>`;
  return s;
}
/** 袖口（リブ） */
function cuff(path, r = 27) {
  const p = curve(path, 1);
  const o = curve(path, 0.9);
  const a = (Math.atan2(p[1] - o[1], p[0] - o[0]) * 180) / Math.PI;
  return `<g transform="translate(${f1(p[0])} ${f1(p[1])}) rotate(${f1(a)})"><rect x="6" y="${-r}" width="26" height="${r * 2}" rx="9" fill="#1c1c1f" stroke="${INK}" stroke-width="7"/>${[-0.5, 0, 0.5].map((k) => `<path d="M12 ${f1(k * r * 1.2)}h14" stroke="#55555b" stroke-width="3.4" stroke-linecap="round"/>`).join("")}</g>`;
}
/** にぎった手（指4本）。`a` は指の付け根の向き（度）・`flip` は指を裏へ */
function fist(x, y, a = 0, flip = 1, k = 1) {
  return `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k} ${k * flip})"><path d="M-26 -20Q-6 -34 16 -26Q34 -16 32 6Q28 28 4 30Q-22 30 -30 10Q-34 -8 -26 -20Z" fill="${SKIN}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M-24 14Q-8 22 6 20" fill="none" stroke="${SHADE}" stroke-width="5" stroke-linecap="round"/><path d="M-27 -8Q-12 -12 -2 -6M-29 4Q-14 0 -4 6" fill="none" stroke="${INK}" stroke-width="5" stroke-linecap="round"/></g>`;
}
/** ひらいた手（下から支える） */
const palm = (x, y, a = 0, flip = 1) =>
  `<g transform="translate(${x} ${y}) rotate(${a}) scale(${flip} 1)"><path d="M-24 18Q-34 -2 -24 -18Q-16 -30 -8 -18Q-2 -36 8 -20Q18 -34 22 -14Q34 -18 30 0Q28 26 4 30Q-14 30 -24 18Z" fill="${SKIN}" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M-6 -14V-4M9 -14V-4" stroke="${INK}" stroke-width="4.6" stroke-linecap="round"/></g>`;

/** 足（ズボン・くつ）。立つ姿 */
function legs({ spread = 0, bend = 0 } = {}) {
  const leg = (x, dx, near) => {
    const top = 590;
    const foot = FY - 26;
    return `<path d="M${x - 38} ${top - 20}Q${x - 44 + bend} ${(top + foot) / 2} ${x - 34 + dx} ${foot - 14}Q${x + dx} ${foot + 4} ${x + 34 + dx} ${foot - 14}Q${x + 44 + bend} ${(top + foot) / 2} ${x + 40} ${top - 20}Z" fill="url(#pants)" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/>
<path d="M${x - 26 + dx} ${foot - 40}Q${x + dx} ${foot - 28} ${x + 24 + dx} ${foot - 42}M${x - 28 + dx} ${foot - 66}Q${x - 8 + dx} ${foot - 58} ${x + 6 + dx} ${foot - 64}" fill="none" stroke="#4d4d53" stroke-width="4.6" stroke-linecap="round"/>${shoe(x + dx - 4, foot + 2, near)}`;
  };
  return leg(CX + 40, spread, true) + leg(CX - 40, -spread, false);
}
/** 左向きのくつ */
const shoe = (x, y, near) =>
  `<g transform="translate(${x} ${y})"><path d="M36 -20Q42 6 38 14Q36 22 24 22H-44Q-58 22 -58 8Q-56 -8 -38 -10Q-24 -14 -16 -26Q14 -14 36 -20Z" fill="#26262a" stroke="${INK}" stroke-width="7" stroke-linejoin="round"/><path d="M-57 8Q-54 -8 -38 -9Q-26 -4 -30 10L-56 12Z" fill="#fff" stroke="${INK}" stroke-width="4"/><path d="M-57 10H38Q38 22 24 22H-44Q-57 22 -57 10Z" fill="#fff" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><path d="M-22 -8L-10 -2M-15 -16L-2 -9" stroke="#fff" stroke-width="5.4" stroke-linecap="round"/>${near ? "" : ""}</g>`;

/** 上着（胴）。前は開いて、黒いシャツと白いファスナー */
const torso = (o = {}) => {
  const y = o.y ?? 0;
  return `<g transform="translate(0 ${y})"><path d="M${CX - 84} 428Q${CX - 104} 500 ${CX - 92} 580Q${CX - 90} 604 ${CX - 60} 604H${CX + 66}Q${CX + 98} 604 ${CX + 100} 578Q${CX + 112} 500 ${CX + 88} 424Q${CX} 392 ${CX - 84} 428Z" fill="url(#coat)" stroke="${INK}" stroke-width="9" stroke-linejoin="round"/>
<path d="M${CX - 34} 412Q${CX - 2} 440 ${CX - 30} 498L${CX - 44} 600H${CX + 30}L${CX + 18} 500Q${CX + 12} 440 ${CX + 32} 408Z" fill="#1a1a1c"/>
<path d="M${CX - 14} 470Q${CX - 6} 530 ${CX - 18} 590M${CX + 8} 480Q${CX + 6} 530 ${CX + 12} 572" fill="none" stroke="#333338" stroke-width="5" stroke-linecap="round"/>
<path d="M${CX - 37} 414Q${CX - 8} 446 ${CX - 33} 498L${CX - 46} 600M${CX + 34} 410Q${CX + 14} 444 ${CX + 20} 500L${CX + 32} 600" fill="none" stroke="#f4f4f2" stroke-width="8" stroke-dasharray="7 4.4"/>
<path d="M${CX + 46} 470Q${CX + 74} 482 ${CX + 98} 474M${CX + 46} 530Q${CX + 74} 544 ${CX + 100} 534M${CX - 92} 480Q${CX - 70} 490 ${CX - 54} 482M${CX - 96} 540Q${CX - 74} 552 ${CX - 58} 542" fill="none" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>
<path d="M${CX + 54} 458Q${CX + 74} 464 ${CX + 90} 460M${CX + 54} 516Q${CX + 76} 526 ${CX + 92} 520" fill="none" stroke="#77777e" stroke-width="5" stroke-linecap="round" opacity=".6"/></g>`;
};
/** 首と、うしろのフード */
const hood = (y = 0) =>
  `<g transform="translate(0 ${y})"><path d="M${CX - 60} 408Q${CX - 20} 384 ${CX + 40} 384Q${CX + 128} 372 ${CX + 122} 440Q${CX + 112} 480 ${CX + 60} 462Q${CX + 30} 440 ${CX + 6} 426Z" fill="url(#coat)" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M${CX + 46} 402Q${CX + 92} 398 ${CX + 100} 436M${CX + 30} 414Q${CX + 66} 416 ${CX + 78} 450" fill="none" stroke="#6b6b72" stroke-width="5" stroke-linecap="round" opacity=".6"/><path d="M${CX - 26} 384H${CX + 20}V424Q${CX - 2} 440 ${CX - 26} 424Z" fill="${SHADE}" stroke="${INK}" stroke-width="6"/></g>`;

/** 頭: いまの絵の画素（髪・輪郭・鼻・耳）に、目と口だけ描き直す */
const FACES = {
  /** もとの笑顔のまま */
  joy: "",
  sad: `${brow([136, 146], [150, 134], [172, 118])}${brow([221, 118], [245, 132], [260, 146])}
${eyeDown(156, 164, 1)}${eyeDown(238, 164, -1)}<path d="M262 178Q274 196 262 202Q250 198 262 178Z" fill="#9fdcff" stroke="#3d86ad" stroke-width="3.4"/>
<path d="M172 236Q194 214 220 231" fill="none" stroke="${INK}" stroke-width="8.4" stroke-linecap="round"/><path d="M182 249Q194 244 206 248" fill="none" stroke="${SHADE}" stroke-width="5" stroke-linecap="round"/>`,
  shock: `${brow([136, 128], [150, 112], [172, 114])}${brow([222, 112], [246, 110], [258, 126])}
${eyeWide(155, 160)}${eyeWide(239, 160)}
<path d="M172 214Q196 200 222 212Q232 248 198 256Q166 252 172 214Z" fill="#3a0a0c" stroke="${INK}" stroke-width="7"/><path d="M182 244Q198 232 214 242Q208 253 198 253Q186 252 182 244Z" fill="#f4696a"/>`,
  puzzled: `${brow([138, 142], [152, 130], [174, 128])}${brow([220, 116], [240, 104], [260, 120])}
${eyeOpen(156, 164)}${eyeOpen(238, 162)}
<path d="M176 230Q188 218 198 228Q208 238 220 226" fill="none" stroke="${INK}" stroke-width="8.4" stroke-linecap="round"/>`,
  smile: `${brow([140, 136], [152, 124], [172, 128])}${brow([221, 130], [240, 124], [256, 138])}
${eyeShut(138, 171, 172)}${eyeShut(217, 172, 256)}${blush()}
<path d="M160 212Q194 246 236 210" fill="none" stroke="${INK}" stroke-width="8.4" stroke-linecap="round"/><path d="M154 212l10 -5M232 206l9 6" stroke="${INK}" stroke-width="6" stroke-linecap="round"/>`,
  chew: `${brow([140, 134], [152, 121], [172, 125])}${brow([221, 127], [240, 121], [256, 135])}
${eyeShut(138, 169, 172)}${eyeShut(217, 170, 256)}${blush()}
<path d="M128 214Q120 236 142 246" fill="none" stroke="${SHADE}" stroke-width="6" stroke-linecap="round"/><path d="M174 218Q184 232 196 220Q208 232 220 216" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/><path d="M252 208Q266 226 250 244" fill="none" stroke="${SHADE}" stroke-width="6" stroke-linecap="round"/>`,
  open: `${brow([140, 132], [152, 118], [172, 122])}${brow([221, 124], [240, 118], [256, 132])}
${eyeOpen(156, 163)}${eyeOpen(238, 163)}${blush()}
<path d="M170 212Q196 220 222 208Q226 246 196 250Q168 246 170 212Z" fill="#3a0a0c" stroke="${INK}" stroke-width="7"/><path d="M180 238Q196 226 214 236Q206 247 196 247Q184 246 180 238Z" fill="#f4696a"/>`,
  keen: `${brow([140, 124], [156, 124], [174, 133])}${brow([220, 134], [240, 124], [258, 124])}
${eyeOpen(156, 163)}${eyeOpen(238, 163)}${blush()}
<path d="M168 220Q196 240 226 216" fill="none" stroke="${INK}" stroke-width="8.4" stroke-linecap="round"/>`,
};
function brow(a, b, c) {
  return `<path d="M${a}Q${b} ${c}" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/>`;
}
function eyeShut(x0, y, x1) {
  const m = (x0 + x1) / 2;
  return `<path d="M${x0} ${y}Q${m} ${y - 28} ${x1} ${y}" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/>`;
}
function eyeOpen(x, y) {
  return `<ellipse cx="${x}" cy="${y}" rx="11" ry="15" fill="${INK}"/><circle cx="${x - 4}" cy="${y - 6}" r="4.6" fill="#fff"/>`;
}
function eyeDown(x, y, k) {
  return `<ellipse cx="${x - 2}" cy="${y + 6}" rx="9.6" ry="11" fill="${INK}"/><circle cx="${x - 5}" cy="${y + 2}" r="3.4" fill="#fff"/><path d="M${x - 17} ${y - 3 + 6 * k}Q${x} ${y - 11} ${x + 17} ${y - 3 - 6 * k}" fill="none" stroke="${INK}" stroke-width="6.6" stroke-linecap="round"/>`;
}
function eyeWide(x, y) {
  return `<ellipse cx="${x}" cy="${y}" rx="17" ry="20" fill="#fff" stroke="${INK}" stroke-width="6.4"/><circle cx="${x - 1}" cy="${y + 2}" r="6.4" fill="${INK}"/>`;
}
function blush() {
  return [124, 134, 144].map((x) => `<path d="M${x} 193l6 -11" stroke="#f39a72" stroke-width="4.4" stroke-linecap="round"/>`).join("") + [250, 260, 270].map((x) => `<path d="M${x} 196l6 -11" stroke="#f39a72" stroke-width="4.4" stroke-linecap="round"/>`).join("");
}
/** 目・まゆ・ほお・口を消す面（鼻は残す） */
const WIPE = `<g fill="${SKIN}"><path d="M140 143Q138 122 158 120L176 124L178 136L156 142Z"/><path d="M216 122L240 118L262 134L262 146L238 140L216 138Z"/><path d="M130 176Q138 148 162 149Q184 158 176 166Q162 170 162 182Q152 176 136 178Z"/><path d="M208 178Q212 152 238 151Q262 156 264 184Q236 172 210 182Z"/><path d="M116 176H148V200H116Z"/><path d="M240 176H282V202H240Z"/><path d="M140 192L160 194Q196 206 230 188L254 192V214Q244 262 200 264Q158 262 146 214Z"/></g>`;
/** 頭の輪郭（スマホ・上着を落とす） */
const CLIP = "M0 0H442V200L416 240L366 249L346 238L330 240Q300 238 295 234Q262 258 236 265Q200 272 168 266Q124 246 110 212L96 224L60 218L0 180Z";
/** 切り口に引き直す、あごの線 */
const JAW = `<path d="M108 186Q104 214 124 238Q158 270 202 271Q246 268 297 235" fill="none" stroke="${INK}" stroke-width="8" stroke-linecap="round"/>`;
function head(face, { x = 0, y = 0, rot = 0 } = {}) {
  /* 元の絵の頭のまん中 (200,150) → 枠のまん中の少し右 */
  return `<g transform="translate(${CX - 208 + x} ${140 + y}) rotate(${rot} 200 262) translate(200 262) scale(1.06) translate(-200 -262)"><g clip-path="url(#headclip)"><image href="${HEAD}" width="442" height="640"/></g>${JAW}${face === "joy" ? "" : WIPE + FACES[face]}</g>`;
}

/* ------------------------------------------------------------ 姿 */

const arm = (path, hand, o) => sleeve(path, o?.r, o?.n) + cuff(path) + hand;
/** コマの並び（`pose4.ts` の `POSES4` と同じ） */
const POSES = {
  /* 鍋・フライ返しを前へ。0 は下げた所、1 ははね上げた所 */
  cook0: () => legs({ spread: 16 }) + arm([[CX - 62, 446], [CX - 128, 500], [CX - 150, 520]], "", { r: [38, 30], n: 4 }) + torso() + hood() + head("keen", { x: -8, y: 6, rot: -3 }) + arm([[CX + 66, 462], [CX + 30, 556], [CX - 66, 540]], "", { r: [48, 34], n: 5 }) + fist(CX - 186, 530, 4) + fist(CX - 116, 540, 4),
  cook1: () => legs({ spread: 16 }) + arm([[CX - 62, 446], [CX - 126, 470], [CX - 148, 452]], "", { r: [38, 30], n: 4 }) + torso({ y: -4 }) + hood(-6) + head("open", { x: 2, y: -8, rot: 3 }) + arm([[CX + 66, 458], [CX + 20, 540], [CX - 68, 476]], "", { r: [48, 34], n: 5 }) + fist(CX - 184, 446, 14) + fist(CX - 116, 462, 14),
  /* 皿を頭の上へ */
  lift: () => legs({ spread: 10 }) + torso() + hood() + arm([[CX - 72, 452], [CX - 200, 420], [CX - 172, 214]], "", { r: [42, 30], n: 6 }) + arm([[CX + 76, 452], [CX + 220, 420], [CX + 186, 214]], "", { r: [44, 30], n: 6 }) + head("joy", { y: 2 }) + palm(CX - 172, 152, -4) + palm(CX + 186, 152, 4, -1),
  /* がっかり: 肩を落とし、うつむく */
  sad: () => legs({ spread: 2 }) + arm([[CX - 74, 462], [CX - 112, 540], [CX - 104, 604]], "", { r: [40, 28], n: 5 }) + torso({ y: 10 }) + hood(16) + head("sad", { x: -10, y: 32, rot: -7 }) + arm([[CX + 76, 474], [CX + 116, 556], [CX + 96, 616]], "", { r: [44, 29], n: 5 }) + fist(CX - 100, 656, 84) + fist(CX + 88, 668, 84, -1),
  /* 焦げた: 頭を抱える */
  panic: () => legs({ spread: 12 }) + torso() + hood() + head("shock", { y: 0 }) + arm([[CX - 74, 456], [CX - 214, 470], [CX - 190, 330]], "", { r: [42, 30], n: 6 }) + arm([[CX + 78, 456], [CX + 236, 470], [CX + 208, 330]], "", { r: [44, 30], n: 6 }) + palm(CX - 160, 268, 28) + palm(CX + 176, 268, -28, -1),
  /* 座る（左向き。座る面は足の下から 190 上） */
  sit: () => seated("smile", "rest"),
  eat: () => seated("chew", "mouth"),
  /* 構える: カメラを顔の前へ */
  aim: () => legs({ spread: 20 }) + torso() + hood() + head("keen", { x: 4, y: 4, rot: 2 }) + arm([[CX - 66, 452], [CX - 160, 520], [CX - 150, 420]], "", { r: [40, 30], n: 5 }) + arm([[CX + 70, 462], [CX + 60, 580], [CX - 66, 440]], "", { r: [48, 34], n: 6 }) + camera(CX - 116, 350) + fist(CX - 160, 384, 60) + fist(CX - 76, 392, 40),
  /* 座ったまま、首をかしげる（答えがちがった）・大きく笑う（ぜんぶ合っていた） */
  hmm: () => seated("puzzled", "rest", 11),
  yum: () => seated("joy", "rest", 5),
};
function camera(x, y) {
  return `<g transform="translate(${x} ${y})"><rect x="-58" y="-44" width="112" height="80" rx="16" fill="#3a4150" stroke="${INK}" stroke-width="8"/><path d="M-54 -28Q-54 -40 -42 -40H38Q50 -40 50 -28V-18H-54Z" fill="#cdd4de"/><rect x="-20" y="-62" width="40" height="22" rx="7" fill="#cdd4de" stroke="${INK}" stroke-width="7"/><circle cx="-44" cy="2" r="29" fill="#232833" stroke="${INK}" stroke-width="8"/><circle cx="-50" cy="2" r="16" fill="#7cc4f2" stroke="${INK}" stroke-width="5"/><circle cx="-56" cy="-5" r="5" fill="#fff"/><circle cx="36" cy="-30" r="6" fill="#ff6b57"/></g>`;
}
/** 座った姿。もも は左へ、すねは下へ。`hand` は匙の手 */
function seated(face, hand, tilt = 0) {
  const thigh = (y, x) => `<path d="M${CX + 78} ${y - 40}Q${CX + 96} ${y + 34} ${CX + 40} ${y + 36}H${x + 34}V${FY - 44}Q${x} ${FY - 26} ${x - 34} ${FY - 44}V${y + 2}Q${x - 34} ${y - 38} ${x + 6} ${y - 40}Z" fill="url(#pants)" stroke="${INK}" stroke-width="8" stroke-linejoin="round"/><path d="M${x + 44} ${y + 18}Q${x + 14} ${y + 14} ${x + 8} ${y + 44}M${x - 20} ${FY - 80}Q${x} ${FY - 72} ${x + 18} ${FY - 82}" fill="none" stroke="#4d4d53" stroke-width="5" stroke-linecap="round"/>${shoe(x - 4, FY - 24)}`;
  const spoon = `<path d="M0 0L-52 -26" stroke="${INK}" stroke-width="13" stroke-linecap="round"/><path d="M0 0L-52 -26" stroke="#e3e8ee" stroke-width="6" stroke-linecap="round"/><ellipse cx="-62" cy="-31" rx="19" ry="12" transform="rotate(27 -62 -31)" fill="#eef2f6" stroke="${INK}" stroke-width="6"/>`;
  const far = arm([[CX - 58, 470], [CX - 110, 548], [CX - 146, 530]], "", { r: [36, 28], n: 4 }) + fist(CX - 180, 530, 6);
  const near =
    hand === "mouth"
      ? arm([[CX + 62, 474], [CX + 40, 580], [CX - 42, 470]], "", { r: [48, 33], n: 6 }) + `<g transform="translate(${CX - 62} 430) rotate(38)">${spoon}</g>` + fist(CX - 58, 432, 48)
      : arm([[CX + 62, 474], [CX + 44, 584], [CX - 64, 548]], "", { r: [48, 33], n: 5 }) + `<g transform="translate(${CX - 112} 530)">${spoon}</g>` + fist(CX - 106, 538, 6);
  return thigh(612, CX - 96) + far + torso({ y: 14 }) + thigh(622, CX - 66) + hood(14) + head(face, { x: -4, y: 18, rot: hand === "mouth" ? -4 : tilt }) + near;
}

/* ------------------------------------------------------------ 焼く */

const DEFS = `<defs>
<linearGradient id="puff" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5a5a60"/><stop offset=".45" stop-color="#2d2d31"/><stop offset="1" stop-color="#151517"/></linearGradient>
<linearGradient id="coat" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3b3b40"/><stop offset=".5" stop-color="#2a2a2e"/><stop offset="1" stop-color="#161618"/></linearGradient>
<linearGradient id="pants" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#3a3a3f"/><stop offset=".55" stop-color="#27272b"/><stop offset="1" stop-color="#18181a"/></linearGradient>
<clipPath id="headclip"><path d="${CLIP}"/></clipPath></defs>`;
const COLS = 4;
const names = Object.keys(POSES);
const rows = Math.ceil(names.length / COLS);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${(COLS * W) / 2}" height="${(rows * H) / 2}" viewBox="0 0 ${COLS * W} ${rows * H}">${DEFS}${names.map((n, i) => `<svg x="${(i % COLS) * W}" y="${Math.floor(i / COLS) * H}" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${POSES[n]()}</svg>`).join("")}</svg>`;

const pw = await loadPlaywright();
const exe = process.env.CHROME || "/opt/pw-browsers/chromium-1194/chrome-linux/chrome";
const b = await pw.chromium.launch({ ...(existsSync(exe) ? { executablePath: exe } : {}), args: ["--no-sandbox"] });
const page = await b.newPage({ viewport: { width: (COLS * W) / 2, height: (rows * H) / 2 } });
await page.setContent(`<body style="margin:0">${svg}</body>`);
await page.waitForFunction(() => [...document.images].every((i) => i.complete));
await page.waitForTimeout(300);
const png = await page.screenshot({ omitBackground: true, type: "png" });
/* webp は、この箱の画面の書き出しで作る */
const url = await page.evaluate(async (d) => {
  const i = new Image();
  i.src = d;
  await i.decode();
  const c = document.createElement("canvas");
  c.width = i.width;
  c.height = i.height;
  c.getContext("2d").drawImage(i, 0, 0);
  return c.toDataURL("image/webp", 0.9);
}, `data:image/png;base64,${png.toString("base64")}`);
const buf = Buffer.from(url.split(",")[1], "base64");
writeFileSync(OUT, buf);
const at = process.argv.indexOf("--look");
if (at > 0) {
  await page.evaluate(() => (document.body.style.background = "#7aa87a"));
  writeFileSync(resolve(process.argv[at + 1]), await page.screenshot({ type: "png" }));
}
await b.close();
console.log(`${names.join(" ")} → ${OUT} ${(buf.length / 1024).toFixed(0)}KB`);
