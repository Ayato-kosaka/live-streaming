/**
 * **押せる描き手。** React の部品を、ブラウザ無しで木にし、押し、描き直す。（これ自体は確かめではない）
 *
 * `react-dom/server` は字にするだけで、押せない。札を替えた先・品を選んだ先・買ったあとは見えず、そこで起きた漏れが見つからない。
 * ここは React の部品をそのまま呼び（使うのは表に出ている hook だけ）、状態を置き場の道ごとに持つ。中身の部品は1行も替えない。
 *
 * - `mount(el)` → `{ root, press(node), draw() }`。`root` は素の節 `{ tag, props, kids, up }`（字は文字列）
 * - 効果（`useEffect`）は、既定では走らせない（開いた直後の1枚を見る）。`{ effects: true }` で走らせる
 * - 絵の大きさ・位置・見えるかどうかは分からない（それはブラウザの検査 `tools/sprites/v4look.mjs` が見る）
 */
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const req = createRequire(new URL("../../package.json", import.meta.url));
const React = (await import(pathToFileURL(req.resolve("react")).href)).default;
const INNER = React.__CLIENT_INTERNALS_DO_NOT_USE_OR_WARN_USERS_THEY_CANNOT_UPGRADE;
if (!INNER || !("H" in INNER)) throw new Error("React の中の形が変わった（tiny.mjs の INNER）");
export const h = React.createElement;

const T = (n) => Symbol.for(n);
const [FRAG, STRICT, PROF, SUSP, MEMO, FWD, CTX, CONSUMER, LAZY] = ["react.fragment", "react.strict_mode", "react.profiler", "react.suspense", "react.memo", "react.forward_ref", "react.context", "react.consumer", "react.lazy"].map(T);
const PASS = new Set([FRAG, STRICT, PROF, SUSP]);
const same = (a, b) => !!a && !!b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));

export function mount(el, { effects = false } = {}) {
  const insts = new Map();
  let live, dirty = false, queue = [], ids = 0;
  const ctx = [];
  /** `wait`: 答えを待っている操作の数（`calm` は、これが 0 になるまで待つ） */
  const M = { root: null, wait: 0 };

  function hooks(inst) {
    let i = 0;
    const slot = (make) => (inst.slots[i] === undefined && (inst.slots[i] = make()), inst.slots[i++]);
    const reducer = (red, init, start) => {
      const s = slot(() => {
        const c = { v: start ? start(init) : init, red };
        c.set = (a) => {
          const n = c.red(c.v, a);
          if (!Object.is(n, c.v)) (c.v = n), (dirty = true);
        };
        return c;
      });
      s.red = red;
      return [s.v, s.set];
    };
    const memo = (f, d) => {
      const s = slot(() => ({ d: null, v: undefined }));
      if (!d || !same(s.d, d)) (s.v = f()), (s.d = d ?? null);
      return s.v;
    };
    const effect = (f, d) => {
      const s = slot(() => ({ d: undefined, off: undefined, fx: true }));
      if (effects && (!d || !same(s.d, d))) queue.push(() => (s.off?.(), (s.off = f() ?? undefined)));
      s.d = d;
    };
    const read = (c) => {
      for (let k = ctx.length - 1; k >= 0; k--) if (ctx[k][0] === c) return ctx[k][1];
      return c._currentValue;
    };
    return {
      useState: (init) => reducer((v, a) => (typeof a === "function" ? a(v) : a), init, (x) => (typeof x === "function" ? x() : x)),
      useReducer: reducer,
      useRef: (v) => slot(() => ({ current: v })),
      useMemo: memo,
      useCallback: (f, d) => memo(() => f, d),
      useEffect: effect, useLayoutEffect: effect, useInsertionEffect: effect,
      useImperativeHandle: (ref, make, d) => effect(() => void (ref && typeof ref === "object" && (ref.current = make())), d),
      useContext: read,
      use: read,
      useId: () => slot(() => `t${ids++}`),
      useSyncExternalStore: (sub, snap) => (effect(() => sub(() => void (dirty = true)), [sub]), snap()),
      useTransition: () => (slot(() => 0), [false, (f) => f()]),
      useDeferredValue: (v) => v,
      useDebugValue() {},
    };
  }

  function call(fn, props, path, arg) {
    let inst = insts.get(path);
    if (!inst || inst.fn !== fn) insts.set(path, (inst = { fn, slots: [] }));
    live.add(path);
    const was = INNER.H;
    INNER.H = hooks(inst);
    try {
      return fn(props, arg);
    } finally {
      INNER.H = was;
    }
  }
  function walk(x, path, out) {
    if (x === null || x === undefined || typeof x === "boolean") return;
    if (typeof x === "string" || typeof x === "number") return void out.kids.push(String(x));
    if (Array.isArray(x) || typeof x[Symbol.iterator] === "function") return void [...x].forEach((c, i) => walk(c, `${path}/${c?.key ?? i}`, out));
    const { type: t, props: p } = x;
    const at = `${path}/${x.key ?? ""}`;
    if (typeof t === "string") {
      const n = { tag: t, props: p, kids: [], up: out };
      out.kids.push(n);
      if (p.ref && typeof p.ref === "object") p.ref.current ??= node(n);
      if (p.dangerouslySetInnerHTML) n.kids.push(p.dangerouslySetInnerHTML.__html.replace(/<[^>]+>/g, ""));
      return walk(p.children, `${at}<${t}`, n);
    }
    if (PASS.has(t)) return walk(p.children, at, out);
    if (typeof t === "function") {
      if (t.prototype?.isReactComponent) {
        /* 受け止め（`Guard`・`Quiet`）。ここでは受け止めさせず、投げたら検査が見つける */
        const c = new t(p);
        return walk(c.render(), `${at}#${t.name}`, out);
      }
      return walk(call(t, p, `${at}#${t.name}`), `${at}#${t.name}`, out);
    }
    if (t.$$typeof === MEMO) return walk({ ...x, type: t.type }, at, out);
    if (t.$$typeof === FWD) return walk(call(t.render, p, `${at}#fwd`, p.ref ?? null), `${at}#fwd`, out);
    if (t.$$typeof === LAZY) return walk({ ...x, type: t._init(t._payload) }, at, out);
    if (t.$$typeof === CONSUMER) return walk(p.children(hooks({ slots: [] }).useContext(t._context)), at, out);
    if (t.$$typeof === CTX) {
      ctx.push([t, p.value]);
      try {
        return walk(p.children, at, out);
      } finally {
        ctx.pop();
      }
    }
    throw new Error(`描けない部品: ${String(t.$$typeof ?? t)}`);
  }
  M.draw = () => {
    for (let n = 0; ; n++) {
      if (n > 40) throw new Error("描き直しが終わらない");
      live = new Set();
      dirty = false;
      queue = [];
      const root = { tag: "#root", props: {}, kids: [], up: null };
      walk(el, "", root);
      M.root = root;
      for (const [k, i] of insts) if (!live.has(k)) (i.slots.forEach((s) => s?.fx && s.off?.()), insts.delete(k));
      for (const f of queue) f();
      if (!dirty) return M;
    }
  };
  /** 押す（送った答えが返り、描き直すまで待つ） */
  M.press = async (n, more = {}) => {
    const e = { detail: 1, type: "click", currentTarget: node(n), target: node(n), preventDefault() {}, stopPropagation() {}, nativeEvent: {}, clientX: 0, clientY: 0, ...more };
    /* マウスで1回押したときと同じ順（指を置いた瞬間に働く「外を押して閉じる」も当たる） */
    for (const on of ["onPointerDown", "onClick"]) for (let x = n; x; x = x.up) x.props?.[on]?.({ ...e, ...(on === "onClick" ? {} : { type: "pointerdown", pointerType: "mouse", pointerId: 1 }), currentTarget: node(x) });
    await M.calm();
  };
  M.calm = async () => {
    for (let i = 0; i < 4 || M.wait > 0; i++) await new Promise((r) => setImmediate(r));
    M.draw();
  };
  return M.draw();
}

/** 部品が触る DOM の節のふり（大きさは 0。測る動きは何もしない） */
function node(n) {
  return n.dom ??= new Proxy({}, {
    get: (_, k) =>
      k === "disabled" ? !!n.props.disabled : k === "value" ? n.props.value : k === "getBoundingClientRect" ? () => ({ left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 })
      : k === "style" ? { setProperty() {}, removeProperty() {} } : k === "isConnected" ? true : /^(closest|querySelector|parentElement)$/.test(String(k)) ? (k === "parentElement" ? null : () => null)
      : k === "querySelectorAll" ? () => [] : k === "contains" ? () => false : typeof k === "symbol" || /^(scroll|client|offset|natural)(Width|Height|Top|Left)$/.test(k) ? (typeof k === "symbol" ? undefined : 0) : () => undefined,
    set: () => true,
  });
}

/* ---------------------------------------------------------------- 木を読む */

/** 下の節を全部（`skip` が真の枝は入らない） */
export function nodes(n, skip = null, out = []) {
  for (const k of n.kids ?? []) {
    if (typeof k === "string" || skip?.(k)) continue;
    out.push(k);
    nodes(k, skip, out);
  }
  return out;
}
const quiet = (n) => n.props["aria-hidden"] === true || n.props["aria-hidden"] === "true" || n.props.hidden || n.tag === "style" || n.tag === "defs";
/** 見える字（読み上げだけの字・飾りは入れない） */
export function text(n, all = false) {
  if (typeof n === "string") return n;
  if (!all && quiet(n)) return "";
  const s = n.kids.map((k) => text(k, all)).join("");
  return /^(p|li|div|button|h[1-6]|section|ul|dt|dd|br|header|footer|figure)$/.test(n.tag) ? `\n${s}\n` : s;
}
export const flat = (n, all) => text(n, all).replace(/\s+/g, " ").trim();
/** 読み上げの名前（名札があれば名札、無ければ見える字） */
export const nameOf = (n) => (n.props["aria-label"] ?? flat(n)) || [...nodes(n)].map((x) => x.props.alt).filter(Boolean).join(" ");
export const isButton = (n) => n.tag === "button" || (n.tag === "a" && n.props.href) || n.props.role === "button";
export const canPress = (n) => isButton(n) && !n.props.disabled && n.props["aria-disabled"] !== true && n.props["aria-disabled"] !== "true";
