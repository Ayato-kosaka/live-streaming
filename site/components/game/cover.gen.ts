/** 自動生成（`node tools/sprites/gameposter.mjs`）。手で直さない。表紙の止まった1枚を焼いたときの控え */
export const COVER_ART = {
  /** 焼いたときの島の定義・絵・描き方の指紋（`tools/sprites/gameposter_selftest.mjs` が、いまのものと比べる） */
  print: "183529820b4dffe3",
  /** 焼いた絵の中身の指紋（絵の道に付ける） */
  v: "b5f98bc24a",
  /** 絵が届く前に敷く、にじんだ1枚（`GameIsland.tsx`） */
  blur: {
    phone: "data:image/webp;base64,UklGRvwAAABXRUJQVlA4IPAAAADQBQCdASoUAB8APu1iqU2ppaOiMAgBMB2JZgCpJzFv/ngDKr1VQrrOorJeFuP5BaZ9s4KYaa/oAP7GAWRfV9KnXFoJ6vA8E8WXrNa2UFrj/pU3uR4tDN0tLODLuMS+INlXmYxWcQ4sAVRn5SNhhSd5dwGGACKyUck27+XH6ZDOKPZwEUAi17J+E7tss2KlQdfSX634E8lHnb/hum7E9WMe4ONfMggL1ikUrwd9WfPTBjeh7LzFMjVbt9vplkeKSNyTUVT+YDwYpZqiVMVEEViQfUZqYF6cQD3vhnBvc7bSqOT0+cIwg4+4BM5g7ggAAAA=",
    wide: "data:image/webp;base64,UklGRoIAAABXRUJQVlA4IHYAAAAQBACdASoUAAsAPu1kqU2ppaQiMAgBMB2JbAC06B0bP+aHoKLhwyybAAD+mDHzHNVGyApcYxpUCKBDmYhNRPXBwiCzapdOUlhI1MI7R1KExb+64TPFaXFcBTvNrom1S4mAAVJzk+2mk/H7StRg/5aXzNr6AAAA",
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
