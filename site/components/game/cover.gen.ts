/** 自動生成（`node tools/sprites/gameposter.mjs`）。手で直さない。表紙の止まった1枚を焼いたときの控え */
export const COVER_ART = {
  /** 焼いたときの島の定義・絵・描き方の指紋（`tools/sprites/gameposter_selftest.mjs` が、いまのものと比べる） */
  print: "a12c3292e706bcd3",
  /** 焼いた絵の中身の指紋（絵の道に付ける） */
  v: "15092be928",
  /** 絵が届く前に敷く、にじんだ1枚（`GameIsland.tsx`） */
  blur: {
    phone: "data:image/webp;base64,UklGRvwAAABXRUJQVlA4IPAAAAAQBgCdASoUAB8APu1mqk2ppaQiMAgBMB2JaAC2+t18zn/ZoIIDssHRuTOBV8+xtXDG2iQlZ33KnQAA/sYBZAc4L5QaiviVH7L+AJ9HZoGEMaZgcfkM5OlRn6lx23xbTZaBl80WHDlv8CTcuwV6RJ49wk4ecWSDTOAej1IDH4QRxY6r89BfEHFKGnsn4Sw589frfgTxledv94dovyvqw7oaYXfeJPdA87hSDvmT70LL08I9BknrBpTOVywUAFEEO+TqDhGGBvKR6dT1LRKmKiSqKdd9Hw5WS+gHaS3obN6PQhCNxgem8M0veRbx2kxLgAA=",
    wide: "data:image/webp;base64,UklGRoQAAABXRUJQVlA4IHgAAACwAwCdASoUAAsAPu1kqU2ppaQiMAgBMB2JbAC06B0ZK2VLQFhHSAD+mDHzHNVczntM8xpMxuUN//9LdFcaCJ6Ng0zaLzJ905SV7Y/v7DgfoGZ3v01QVs30rw3nB/Q6mP2aLBNGqTcYe+79Yj7YdpyPj/I9UbgAAAA=",
  },
  /** 写っている、みんなの島の建ち具合: 建った名所・開いたコンロ・置かれた予定地 */
  built: [
    "white-stairs",
    "river-galleon",
  ] as readonly string[],
  stoves: [
    "stove-2",
    "stove-3",
  ] as readonly string[],
  placed: [
    "white-stairs",
    "river-galleon",
    "queue-diner",
  ] as readonly string[],
} as const;
