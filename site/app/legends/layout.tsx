import type { ReactNode } from "react";
import SoloFont from "../_solo/SoloFont";

/* 伝説の面の枠。ここでしていることは、字の多い面が自分の書体の1枚を読ませることだけ
 *（`_solo/SoloFont.tsx`）。見た目は変えない。 */
export default function LegendsLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <SoloFont />
      {children}
    </>
  );
}
