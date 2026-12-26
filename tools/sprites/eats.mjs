/**
 * **見本の口の時計を、頼んだ店が開いている所まで送る。**（美食家。VU-103・V-C04-3）
 *
 * 店は時刻表で現れて消えるので、「いま、入れる店が開いている」は運しだいになる。撮る道具・押す検査は、待つかわりに、見本の口の時計だけを
 * 先へ送る（書類は書き換えない）。画面は、読み直す（開き直す）と口の時計に合わせる（`clock4.ts`）。
 *
 * **通しのプレイでは使わない**（遊ぶ人と同じに、歩いて見つける。`game_tour.mjs` の `findEatery`）
 */

const shopsNow = async (server) => {
  const [, r] = await server.answer("GET", "/game/v4/me", null);
  return { g: r.me?.gourmet, now: server.now() };
};
/** 置き場の字 → 扉の前の点の id */
const spotOf = (G, at) => [...G.district.SHOPS4, ...G.district.CARTS4].find((s) => s.at === at)?.spot ?? null;

/**
 * @param {object} server 見本の口（`makeServer`）
 * @param {object} G 画面の表（`loadGame`）
 * @param {{ face?: string, when?: string, street?: string, off?: number }} q 面（own・met・new・any）・時（`WHEN`）・通りか店の `at`・さらに進めるミリ秒
 * @return {Promise<{ x: object, spot: string, skip: number } | null>} 店と、進めた長さ（12時間のうちに無ければ null）
 */
export async function eatAt(server, G, { face = "own", when = "open", street = "", off = 0 } = {}) {
  let skip = 0;
  const go = (ms) => {
    server.advance(ms);
    skip += ms;
  };
  for (let i = 0; i < 720; i++) {
    const { g, now } = await shopsNow(server);
    const x = (g?.shops ?? []).find((s) => (when === "first" ? s.first : !s.first && !s.ate && s.closeAt && (face === "any" || s.face === face) && (!street || s.street === street || s.at === street) && s.litAt - 12_000 > now));
    if (x) {
      const third = (x.closeAt - x.openAt) / 3;
      const at = { first: now, soon: x.litAt - 6000, lit: x.litAt + 8000, turn: x.openAt - 4500, open: x.openAt + 6000, late: x.closeAt - third - 4500, shut: x.closeAt - 4500, ember: x.closeAt + 6000 }[when];
      if (!at) throw new Error(`時 ${when} は無い`);
      go(at + off - now);
      return { x, spot: spotOf(G, x.at), skip };
    }
    if (when === "first") return null;
    go(60_000);
  }
  return null;
}

/**
 * いま入れる店（食べかけの席が在れば、その店）。`min` ミリ秒より長く開いている店が無ければ、次に開く所まで送る
 * @return {Promise<{ spot: string, moved: boolean } | null>} 扉の前の点と、時計を送ったか（送ったら、画面を開き直す）
 */
export async function ownShop(server, G, min = 60_000) {
  const { g, now } = await shopsNow(server);
  if (g?.play) return { spot: spotOf(G, g.play.at), moved: false };
  const x = (g?.shops ?? []).find((s) => s.own && !s.ate && !s.first && s.openAt <= now && s.closeAt - now > min);
  if (x) return { spot: spotOf(G, x.at), moved: false };
  const y = await eatAt(server, G, { face: "own" });
  return y && { spot: y.spot, moved: true };
}
