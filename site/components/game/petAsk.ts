/**
 * **ペット屋の「迎える」の確かめ（レビュー r6 requests 高）。**
 *
 * 迎えた子は手放せない（売る口が無い）。いちばん高い子は 5万コインで、数週間ぶんの貯めが1回の押し間違いで
 * 戻せない形で消えていた（確かめでは2回の押しで2匹が続けて買われた）。あつ森が高い買い物の前に必ず
 * 「はい／いいえ」を挟むのと同じく、**1回目の押しでは買わず、確かめの板を開くだけ**にする。
 *
 * - 「迎える」 … 確かめの板を開く（口へは何も送らない）
 * - 「はい」   … ここで初めて `pet.buy` を1通だけ組む。送っている途中の2度目の「はい」は何も組まない（連打で2匹にしない）
 * - 「やめておく」 … 板を閉じる。送っている途中は閉じない（答えを待つ）
 * - 確かめの板が開いているあいだ・送っているあいだは、どの「迎える」も押せない
 *
 * 画面（`PetShopSheet.tsx`）は `pet.buy` の字を持たず、送る中身は必ずここの `confirmAdopt` から受け取る。
 * 確かめは `site/selftest/petask_selftest.mjs`（守りを外すと赤になる対照つき）。
 */

export type PetAsk = {
  /** 確かめの板に載せている子の id。閉じていれば null */
  asking: string | null;
  /** 「はい」を押して、口の答えを待っているあいだ */
  sending: boolean;
};

export type PetBuy = { type: "pet.buy"; pet: string };

export const PET_IDLE: PetAsk = { asking: null, sending: false };

/** 確かめのあいだ・送っているあいだは、どの「迎える」も押せない */
export const adoptLocked = (s: PetAsk): boolean => s.asking !== null || s.sending;

/** 「迎える」を押した。**買わない。** 確かめの板を開くだけ（もう開いていれば何もしない） */
export function pressAdopt(s: PetAsk, pet: string): PetAsk {
  if (adoptLocked(s)) return s;
  return { asking: pet, sending: false };
}

/** 「やめておく」・板の外・Esc。送っている途中は閉じない */
export function cancelAdopt(s: PetAsk): PetAsk {
  return s.sending ? s : PET_IDLE;
}

/** 「はい」。口へ送る中身を1通だけ返す（板が閉じている・送っている途中なら null） */
export function confirmAdopt(s: PetAsk): { next: PetAsk; body: PetBuy | null } {
  if (s.asking === null || s.sending) return { next: s, body: null };
  return { next: { asking: s.asking, sending: true }, body: { type: "pet.buy", pet: s.asking } };
}

/** 口の答えが来た（通っても断られても板を閉じる。断られた理由は帯に出る） */
export const settleAdopt = (): PetAsk => PET_IDLE;
