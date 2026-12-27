/** 自動生成（`node tools/sprites/gameposter.mjs`）。手で直さない。表紙の止まった1枚を焼いたときの控え */
export const COVER_ART = {
  /** 焼いたときの島の定義・絵・描き方の指紋（`tools/sprites/gameposter_selftest.mjs` が、いまのものと比べる） */
  print: "0fe1101666cdbe6d",
  /** 焼いた絵の中身の指紋（絵の道に付ける） */
  v: "84c09ad7cc",
  /** 絵が届く前に敷く、にじんだ1枚（`GameIsland.tsx`） */
  blur: {
    phone: "data:image/webp;base64,UklGRvgAAABXRUJQVlA4IOwAAADwBQCdASoUAB8APu1mqk2ppaQiMAgBMB2JaACpJ2WvgKV8UCOcEzU9nBzJd79Pj8mjIK2gTWr1YAD+xgFkBwOAlobuhtgGAwA5utBpwp+CevauRyTHwLxBA4BGu99PlFs1Ho36bo9aD/PK0y/kIG9ix1lJYkGy1n1fTrVN+UT/wNGGQ9k++BFmwHt+jOlj3xZr12/O33g1hnO7TsUv/VftVZCex1IWyZsvhW15HMZtSEQfCTzEWeER1OnMvqysMl7k30UljPAMtFBBsLhnHfkfSIIkk2Ipt4PWbdaorgX0xxa86xsdrMwduOAAAA==",
    wide: "data:image/webp;base64,UklGRoIAAABXRUJQVlA4IHYAAAAQBACdASoUAAsAPu1iqk4ppaQiMAgBMB2JbAC06B0erO5J9QWMmlpAAAD+mC3vew6ti09HkvyyKidzKkfE9Si5JAHcSVnMyh2WCegoWioaKufC26c4+UjaK6fBUtzgcodZ+ulktnzUdn5nrf38ZfXyCFbg/MAA",
  },
  /** 写っている、みんなの島の建ち具合: 建った名所・開いたコンロ・置かれた予定地 */
  built: [
    "white-stairs",
    "river-galleon",
    "queue-diner",
    "statue-bridge",
  ] as readonly string[],
  stoves: [
    "stove-2",
    "stove-3",
  ] as readonly string[],
  placed: [
    "white-stairs",
    "river-galleon",
    "queue-diner",
    "statue-bridge",
    "city-arch",
    "hill-fortress",
    "canyon-boathouse",
    "terrace-cafe",
  ] as readonly string[],
} as const;
