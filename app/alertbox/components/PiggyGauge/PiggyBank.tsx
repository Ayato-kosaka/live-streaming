import React from "react";
import { Platform, View, StyleSheet } from "react-native";

// 既存SVG（そのまま使う）
import PiggyGaugeFill from "../../assets/PiggyGaugeFill.svg";
import PiggyGaugeBase from "../../assets/PiggyGaugeBase.svg";
import { WaveFill } from "./WaveFill";

type Props = {
  width: number;
  height: number;
  progress: number; // 0..1
};

export const PiggyBank: React.FC<Props> = ({ width, height, progress }) => {
  // Web以外はこの方式は使えない（必要なら別実装にする）
  const isWeb = Platform.OS === "web";

  return (
    <View style={[styles.wrap, { width, height }]}>
      {/* ベース（グレー） */}
      <PiggyGaugeBase width={width} height={height} />

      {/* Fill（青）を“波形の上端”で切り抜く。溜まり方は季節の貯金箱と共通（`WaveFill.tsx`・`wave.ts`）。
          待機中に JS を起こさない（合成だけで回る動き） */}
      {isWeb ? (
        <WaveFill width={width} height={height} progress={progress}>
          <PiggyGaugeFill width={width} height={height} />
        </WaveFill>
      ) : (
        // Web以外は一旦そのまま表示（必要ならここにネイティブ用実装を入れる）
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <PiggyGaugeFill width={width} height={height} />
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { position: "relative" },
});
