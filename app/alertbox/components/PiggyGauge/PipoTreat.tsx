/**
 * 豚のときの、アラート明けのピポ（#1478。親 #1469「ピポ＝みんなの応援を預かる」）。
 *
 * 投げ銭のアラートが明けて豚が出直したとき、**前に見せていた額より増えていたら**、ピポが豚のおしりの横へ跳んできて、
 * アラートの面の真ん中（額の字が出ていた所）から飛んでくるちゅ～るを抱えて受け取り（`hug`）、ゆらゆら喜んで、
 * バンザイで2回跳ね（`cheer`）、跳んで帰る。約 3.4 秒。出どころ（スパチャ・Doneru・島の投げ銭）で分けない。
 *
 * - **豚そのもの（溜まり方・額・目標・字）は今のまま。** 豚の上に重ねるだけで、豚の部品には触らない
 * - 終わったら何も残さない（DOM ごと外す）。ふだんの豚は今と画素まで同じ・待機中に動くものも増えない
 * - 飛ばし方は 11月の城と同じ `season/bank/treat.ts`。動かすのは transform と opacity だけ（`Motion`）
 * - 絵（`public/alert/tip/`。7枚で約 250KB のうち、使う5枚）は開いたときには読まない。投げ銭が来て
 *   アラートを待っているあいだ（`alertPending`）に読み、解読まで済ませておく（アラートは 30 秒あるので間に合う）
 */
import React, { useEffect, useRef, useState } from "react";
import { loadImage, type LoadedImage } from "../../season/useSeason";
import { Motion } from "../../season/rig/motion";
import { seededRandom } from "../../season/plan";
import { arcPoints } from "../../season/bank/castle";
import {
  CATCH_SQUASH,
  SPARK_BG,
  SPARK_FRAMES,
  SPARK_MS,
  TREAT_EASING,
  TREAT_FLIGHT,
  TREAT_URL,
  TREATS,
  alertCenterIn,
  noteShown,
  treatFlights,
  treatsDue,
  treatsLandBy,
  type ShownAmount,
} from "../../season/bank/treat";
import { TIP_POSES, tipPoseSize, treatLayout, type TipPose } from "./treatLayout";

type Props = {
  /** 豚の箱の大きさ（px。`PiggyGauge` の gaugeWidth × gaugeHeight） */
  width: number;
  height: number;
  /** いまの額 */
  amount: number;
  /** 出す前のアラートがあるか（`index.tsx` が渡す。`treat.ts` の `noteShown`） */
  alertPending: boolean;
};

type Art = Map<string, LoadedImage>;

/** 出直しをまたいで覚えておく、前に見せていた額 */
const shown: ShownAmount = { amount: 0, seen: false };

const POSES = Object.keys(TIP_POSES) as TipPose[];
const FILES = [TREAT_URL, ...POSES.map((p) => TIP_POSES[p].file)];

let artP: Promise<Art | null> | null = null;
/** 絵を読む（ページに1回。読めなかったら次に頼まれたとき読み直す） */
function loadArt(): Promise<Art | null> {
  if (artP) return artP;
  const p = Promise.all(FILES.map((f) => loadImage(f))).then((ims) =>
    ims.every(Boolean) ? new Map(FILES.map((f, i) => [f, ims[i]!])) : null
  );
  artP = p;
  p.then((v) => {
    if (!v) artP = null;
  });
  return p;
}

/**
 * 出直してから絵が読み終わるまで、これより長くかかったら飛ばさない（明けてしばらくしてから飛ぶと、何のことか分からない）。
 * 絵はアラートのあいだに読み終わっているのがふつう
 */
const LATE_MS = 800;

export const PipoTreat: React.FC<Props> = ({ width, height, amount, alertPending }) => {
  const [art, setArt] = useState<Art | null>(null);
  const now = useRef({ amount, alertPending });
  now.current = { amount, alertPending };

  // 出直した瞬間に1回だけ決める（下の控えより先に走る）
  useEffect(() => {
    if (!treatsDue(shown, now.current.amount, now.current.alertPending)) return;
    let alive = true;
    const t0 = Date.now();
    loadArt().then((a) => {
      if (alive && a && Date.now() - t0 < LATE_MS) setArt(a);
    });
    return () => {
      alive = false;
    };
  }, []);

  // いま見せている額を控える。アラートを待っているあいだは控えず、絵を読んでおく
  useEffect(() => {
    if (alertPending) loadArt();
    noteShown(shown, amount, alertPending);
  }, [amount, alertPending]);

  if (!art) return null;
  return <TreatScene width={width} height={height} art={art} seed={amount} onDone={() => setArt(null)} />;
};

/** 動きが止められた（片づけられた）ことを伝える印 */
const STOP = Symbol("stop");

const TreatScene: React.FC<{ width: number; height: number; art: Art; seed: number; onDone: () => void }> = ({
  width,
  height,
  art,
  seed,
  onDone,
}) => {
  const L = treatLayout(width, height);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const actorRef = useRef<HTMLDivElement | null>(null);
  const flipRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const poseRefs = useRef<Partial<Record<TipPose, HTMLImageElement | null>>>({});
  const treatRefs = useRef<(HTMLDivElement | null)[]>([]);
  const sparkRef = useRef<HTMLDivElement | null>(null);
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    const m = new Motion();
    let dead = false;
    const host = hostRef.current;
    const actor = actorRef.current;
    const flip = flipRef.current;
    const body = bodyRef.current;
    if (!host || !actor || !flip || !body) return;
    const setPhase = (p: string) => host.setAttribute("data-pipo-phase", p);
    const tr = (x: number, y: number) => `translate(${x}px, ${y}px)`;
    const put = (x: number, y: number) => {
      actor.style.transform = tr(x, y);
    };
    /** 右向きの絵を、左を向かせる（-1）・そのまま（1） */
    const face = (d: 1 | -1) => {
      flip.style.transform = `scaleX(${d})`;
    };
    const show = (p: TipPose) => {
      for (const name of POSES) {
        const el = poseRefs.current[name];
        if (el) el.style.visibility = name === p ? "visible" : "hidden";
      }
    };
    const anim = (el: Element | null | undefined, frames: Keyframe[], opts: KeyframeAnimationOptions) =>
      new Promise<void>((res, rej) => {
        if (dead) return rej(STOP);
        const a = m.play(el, frames, opts);
        if (!a) return res();
        a.finished.then(() => res(), () => rej(STOP));
      });
    const wait = (ms: number) =>
      new Promise<void>((res, rej) => {
        if (dead) return rej(STOP);
        m.after(ms, res);
      });
    /** 跳ぶ（弧を描いて `a` → `b`。透けかたも一緒に） */
    const hopTo = (a: { x: number; y: number }, b: { x: number; y: number }, ms: number, o: [number, number]) => {
      const pts = arcPoints(a, b, height * 0.3, 7);
      put(b.x, b.y);
      return anim(
        actor,
        pts.map((p, j) => ({ transform: tr(p.x, p.y), opacity: o[0] + ((o[1] - o[0]) * j) / (pts.length - 1) })),
        { duration: ms, easing: "ease-out" }
      );
    };

    /* ---- ちゅ～る: 跳んでくるあいだに飛び出す（飛ばし方は `treat.ts`） ---- */
    const LAUNCH = 250;
    const start = alertCenterIn(host, { x: width / 2, y: -height * 3 });
    const flights = treatFlights(start, L.catchAt, {
      lift: L.lift,
      spread: L.spread,
      endScale: L.endScale,
      endAngle: L.endAngle,
      rnd: seededRandom(`treats-${seed}`),
    });
    flights.forEach((f, i) => {
      const el = treatRefs.current[i];
      if (!el) return;
      m.after(LAUNCH + f.delay, () => {
        el.style.visibility = "visible";
        const fly = m.play(el, f.frames, { duration: TREAT_FLIGHT, easing: TREAT_EASING });
        const off = () => {
          el.style.visibility = "hidden";
        };
        if (fly) fly.finished.then(off, off);
        else off();
      });
      // 着いた瞬間: 1本目で抱える。毎回ぽよん・きらっ
      m.after(LAUNCH + f.delay + TREAT_FLIGHT - 30, () => {
        if (i === 0) {
          face(1);
          show("hug");
        }
        m.play(body, CATCH_SQUASH, { duration: 200, easing: "ease-out" });
        const sk = sparkRef.current;
        if (sk) {
          sk.style.transform = tr(L.catchAt.x, L.catchAt.y);
          m.play(sk.firstElementChild, SPARK_FRAMES, { duration: SPARK_MS, easing: "ease-out" });
        }
      });
    });

    const run = async () => {
      /* 右の外から跳んでくる（跳ねる絵は右向きなので、左を向かせる） */
      setPhase("in");
      face(-1);
      show("hop");
      actor.style.visibility = "visible";
      await hopTo(L.enter, L.spot, 380, [0, 1]);
      // 着地して、座って待つ（こちらを見て口を開けている絵）
      face(1);
      show("sit");
      await anim(body, CATCH_SQUASH, { duration: 180, easing: "ease-out" });
      setPhase("treats");
      await wait(Math.max(0, LAUNCH + treatsLandBy(flights.length) + 120 - 380 - 180));
      /* 抱えて、ゆらゆら（足もとを軸に） */
      await anim(body, [
        { transform: "rotate(0deg)" },
        { transform: "rotate(-6deg)", offset: 0.3 },
        { transform: "rotate(5deg)", offset: 0.7 },
        { transform: "rotate(0deg)" },
      ], { duration: 520, easing: "ease-in-out" });
      /* バンザイで2回跳ねる（城のピポのバンザイと同じ形） */
      setPhase("cheer");
      show("cheer");
      await anim(body, [
        { transform: "translateY(0px) scale(1, 1)" },
        { transform: "translateY(0px) scale(1.07, 0.9)", offset: 0.15 },
        { transform: `translateY(${-L.hopH}px) scale(0.96, 1.05)`, offset: 0.5 },
        { transform: "translateY(0px) scale(1.06, 0.92)", offset: 0.85 },
        { transform: "translateY(0px) scale(1, 1)" },
      ], { duration: 550, iterations: 2, easing: "ease-in-out" });
      /* 跳んで帰る（右へ。透けて消える） */
      setPhase("out");
      face(1);
      show("hop");
      await hopTo(L.spot, L.leave, 420, [1, 0]);
      actor.style.visibility = "hidden";
      setPhase("idle");
      done.current();
    };
    run().catch((e) => {
      if (e !== STOP) {
        console.error(e);
        done.current();
      }
    });
    return () => {
      dead = true;
      m.dispose();
    };
    // 1回きりの場面。途中で箱の大きさが変わっても組み直さない（3 秒ほどで終わる）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const abs: React.CSSProperties = { position: "absolute", left: 0, top: 0, width: 0, height: 0 };
  const treatIm = art.get(TREAT_URL)!;
  const th = (treatIm.height / treatIm.width) * L.treatW;
  const spark = L.treatW * 0.6;
  return (
    <div
      ref={hostRef}
      data-pipo-phase="in"
      style={{ position: "absolute", left: 0, top: 0, width, height, pointerEvents: "none", overflow: "visible" }}
    >
      <div ref={actorRef} style={{ ...abs, visibility: "hidden", transform: `translate(${L.enter.x}px, ${L.enter.y}px)` }}>
        <div ref={flipRef} style={abs}>
          <div ref={bodyRef} style={{ ...abs, transformOrigin: "0px 0px" }}>
            {POSES.map((p) => {
              const sp = TIP_POSES[p];
              const { w, h } = tipPoseSize(p, L.k);
              return (
                <img
                  key={p}
                  ref={(el) => {
                    poseRefs.current[p] = el;
                  }}
                  src={art.get(sp.file)!.url}
                  alt=""
                  draggable={false}
                  style={{
                    position: "absolute",
                    left: -w * sp.foot[0],
                    top: -h * sp.foot[1],
                    width: w,
                    height: h,
                    visibility: "hidden",
                    pointerEvents: "none",
                    userSelect: "none",
                  }}
                />
              );
            })}
          </div>
        </div>
      </div>
      {Array.from({ length: TREATS }, (_, i) => (
        <div
          key={i}
          ref={(el) => {
            treatRefs.current[i] = el;
          }}
          style={{ ...abs, visibility: "hidden" }}
        >
          <img
            src={treatIm.url}
            alt=""
            draggable={false}
            style={{ position: "absolute", left: -L.treatW / 2, top: -th / 2, width: L.treatW, height: th, pointerEvents: "none" }}
          />
        </div>
      ))}
      <div ref={sparkRef} style={abs}>
        <div
          style={{
            position: "absolute",
            left: -spark / 2,
            top: -spark / 2,
            width: spark,
            height: spark,
            opacity: 0,
            borderRadius: "50%",
            background: SPARK_BG,
          }}
        />
      </div>
    </div>
  );
};

/** 試験から、控えを初めに戻す */
export function resetPipoTreatForTest() {
  shown.amount = 0;
  shown.seen = false;
  artP = null;
}
