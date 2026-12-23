/** 自動生成（`node tools/sprites/gameposter.mjs`）。手で直さない。表紙の止まった1枚を焼いたときの控え */
export const COVER_ART = {
  /** 焼いたときの島の定義・絵・描き方の指紋（`tools/sprites/gameposter_selftest.mjs` が、いまのものと比べる） */
  print: "bea1fae4ab8b0250",
  /** 焼いた絵の中身の指紋（絵の道に付ける） */
  v: "5b9b6b9f5b",
  /** 絵が届く前に敷く、にじんだ1枚（`GameIsland.tsx`） */
  blur: {
    phone: "data:image/webp;base64,UklGRvIAAABXRUJQVlA4IOYAAADwBQCdASoUAB8APu1kqk2ppaQiMAgBMB2JaACpJ5Bv/s0EEB2AvawTUhNg8hrtBdoD74hNHZ4QHAD+xgFkb4ypmQ8j5wRbsfxtG324qUHFaDf+SZ+G/Vn/UT3aapgSutrdun3/kYPf/UvA6o+WcN++pC+j2d0+OSXmMRBiFWsoQyISDXejz0WvMDv57pCcCzOT9HZtsZFlLFlglmyuEgOpJTC/QKiIGDF6Ab+mZCvXkEjH/XpY73lKeVxuKZNiXlkE3KC+phOcpOXgnmOF+OBTn1P9N+6gggu2xInyhk1/pNqWI4AAAA==",
    wide: "data:image/webp;base64,UklGRn4AAABXRUJQVlA4IHIAAAAwBACdASoUAAsAPu1iqU2ppaOiMAgBMB2JbACxJUAAw0LQQwjhTMDTQAAA/pgt73sOrahFAIeLEWaaRJmggR5dRI5YNBsQde1kNG30jRWbLlA67WW4EMuO8xM8iZTN2O5Hb7X367eeaYHc79pZCuwAAAA=",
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
