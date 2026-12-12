/**
 * **名所写真家のカメラの通り道（画面の側）。** 口が返した通り道の値（`photo.play.cam`）と見た目の決まり（`photo.look`）から、
 * 枠の真ん中を描く。式はサーバー（`functions/src/game/v4/photo.ts` の `camAt`）と同じで、
 * 自己テスト `functions/selftest/game_v4_photo_selftest.mjs` の CAM が、同じ値になるかを突き合わせる。
 *
 * 判定はサーバーが行う。ここは描くだけで、当たりの幅も、撮っている名所も知らない。
 */

/** 通り道の値（サーバーの `Cam4` と同じ形） */
export type PhotoCam = {
  speed: number;
  period: number;
  first: number;
  theta0: number;
  spin: number;
  target: { x: number; y: number };
  jit: { fx: number; fy: number; px: number; py: number };
};

/** 見た目の決まり（枠の大きさ・振れ幅・手ぶれ・撮ったあとの間） */
export type PhotoLook = {
  frame: { w: number; h: number };
  swing: number;
  jitter: number;
  freezeMs: number;
};

/** 枠の真ん中（見える範囲の 0〜1）。t は遊んでいる時間の ms */
export function camAt(c: PhotoCam, look: PhotoLook, t: number): { x: number; y: number } {
  const s = (t / 1000) * c.speed;
  const m = look.swing * Math.sin((Math.PI * (s - c.first)) / c.period);
  const th = c.theta0 + c.spin * s;
  const j = look.jitter;
  return {
    x: c.target.x + (m * Math.cos(th) + j * Math.sin(2 * Math.PI * c.jit.fx * s + c.jit.px)) * look.frame.w,
    y: c.target.y + (m * Math.sin(th) + j * Math.sin(2 * Math.PI * c.jit.fy * s + c.jit.py)) * look.frame.h,
  };
}

/** 枠の真ん中と対象の真ん中の離れ（枠の半分を 1 とした楕円の距離）。見た目の重なり具合に使う */
export function fitDist(c: PhotoCam, look: PhotoLook, t: number): number {
  const p = camAt(c, look, t);
  return Math.hypot((p.x - c.target.x) / (look.frame.w / 2), (p.y - c.target.y) / (look.frame.h / 2));
}
