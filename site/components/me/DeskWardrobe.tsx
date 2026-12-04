"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  addOutfit,
  deleteOutfit,
  getWardrobe,
  putOutfit,
  wearOutfit,
  type Character,
  type CharacterPicture,
  type Outfit,
  type Wardrobe,
} from "@/lib/api";
import { useAuth, withRead, type Read } from "@/lib/auth";
import { saveFile, saveName } from "@/lib/saveFile";
import Icon from "@/components/ui/Icon";
import ReadAgain from "./ReadAgain";
import { ROLE_NAME, bake, type Role } from "./bake";
import { outfitName } from "./Wardrobe";

/* 机の図鑑の、1人ぶんの絵の棚（決定の記録 0040・`docs/island-character.md` 5章）。**あやとだけ。**

   ## 前の絵を消さない

   前は「背景なし／背景あり」を選び直すと、同じ名前のファイルを上書きして**前の絵が置き場から
   消えていた。** すでに居る人の絵は、ここから棚に足す。いまの差し替え（`putCharacter` に絵を
   渡す道）は、すでに居る人の画面からは呼ばない。

   ## 棚が空の人

   まだ棚を持っていない人（着せ替えより前に作った人）は、いまの1組を「いまの絵」として見せる。
   新しい1枚を足すと、口が先にいまの1組を棚の1枚目に入れる（C-9）。その名前を打てる欄を出す
   （空なら口が「はじめの絵」にする）。

   ## 送り方

   役どころは1つずつ送る（2枚まとめると細い電波で落ちる。`Characters.tsx` の `send` と同じ）。
   1本目で新しい1枚を作り、2本目はその1枚に足す。**足しただけでは着替えない**ので、
   着せるときは3本目に `/wear` を呼ぶ（既定は着せる）。 */

const ROLES: Role[] = ["plain", "scene"];

/** 小さいほうから選ぶ。無ければ元のまま */
const small = (p: CharacterPicture | null) =>
  p ? p.sizes?.["128"] ?? p.sizes?.["256"] ?? p.full ?? null : null;

const only = (r: Wardrobe): Wardrobe => ({ wearing: r.wearing, outfits: r.outfits ?? [] });

/** 断られたときの字。**中の番号は出さない**（`docs/island-standards.md` 6章） */
function said(e: unknown): string {
  const m = String(e instanceof Error ? e.message : e);
  if (m.startsWith("409")) return "着ている絵は消せません。先に別の絵を着せてください";
  if (m.startsWith("404")) return "その絵は、もう棚にありません。開き直してください";
  if (m.startsWith("401") || m.startsWith("403")) return "入り直してください";
  if (/[ぁ-んァ-ヶ一-龯]/.test(m)) return m.slice(0, 120);
  return "いま入れられませんでした。少し待って、もう一度押してください";
}

export default function DeskWardrobe({
  c,
  onWorn,
}: {
  /** 開いている1人（図鑑の行） */
  c: Character;
  /** 着せたあとの1人。**図鑑の行をそのまま差し替える**（`/wear` は `GET /characters` の1人と同じ形を返す） */
  onWorn: (c: Character) => void;
}) {
  const { token } = useAuth();
  const [w, setW] = useState<Wardrobe | null>(null);
  const [read, setRead] = useState<Read>("wait");
  /** 押している最中のもの（棚の絵の id か "add"）。**このあいだは、どれも押せない** */
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const [done, setDone] = useState("");
  /** 名前を打ち直している1枚ぶん */
  const [names, setNames] = useState<Record<string, string>>({});
  const [name, setName] = useState("");
  const [keep, setKeep] = useState("");
  const [files, setFiles] = useState<Partial<Record<Role, File>>>({});
  const [wearNew, setWearNew] = useState(true);
  /** ファイルの欄を空に戻すための鍵（file の欄は value で空にできない） */
  const [pick, setPick] = useState(0);
  const going = useRef(false);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const load = useCallback(async () => {
    setRead("wait");
    try {
      const t = await token();
      if (!t) throw new Error("no token");
      const r = await withRead(getWardrobe(c.id, t));
      if (!alive.current) return;
      setW(only(r));
      setRead("ok");
    } catch {
      if (alive.current) setRead("down");
    }
  }, [token, c.id]);

  useEffect(() => {
    void load();
  }, [load]);

  /** 1つ押す。押しているあいだは関所を閉じる（state は描き直すまで古いので ref で止める） */
  const run = async (what: string, f: (t: string) => Promise<string>) => {
    if (going.current) return;
    going.current = true;
    setBusy(what);
    setErr("");
    setDone("");
    try {
      const t = await token();
      if (!t) throw new Error("入り直してください");
      const ok = await f(t);
      if (alive.current) setDone(ok);
    } catch (e) {
      if (alive.current) setErr(said(e));
    } finally {
      going.current = false;
      if (alive.current) setBusy("");
    }
  };

  const wear = (o: Outfit) =>
    run(o.id, async (t) => {
      const r = await wearOutfit(c.id, o.id, t);
      if (!alive.current) return "";
      setW(only(r));
      onWorn(r.character);
      return `「${outfitName(o)}」を着せました`;
    });

  const rename = (o: Outfit) =>
    run(o.id, async (t) => {
      const r = await putOutfit(c.id, o.id, { name: (names[o.id] ?? "").trim() }, t);
      if (!alive.current) return "";
      setW(only(r));
      setNames((was) => {
        const next = { ...was };
        delete next[o.id];
        return next;
      });
      return "名前を直しました";
    });

  const drop = (o: Outfit) => {
    if (!window.confirm(`「${outfitName(o)}」を棚から消します。絵も消えます。`)) return;
    return run(o.id, async (t) => {
      const r = await deleteOutfit(c.id, o.id, t);
      if (!alive.current) return "";
      setW(only(r));
      return "消しました";
    });
  };

  /** 1枚に、無い役どころを入れる（足す途中で2本目が落ちたときの入れ直し） */
  const fill = (o: Outfit, role: Role, f: File) =>
    run(o.id, async (t) => {
      const up = await bake(f, role);
      if (!up) throw new Error(`${ROLE_NAME[role]}の絵が読めませんでした`);
      const r = await putOutfit(c.id, o.id, { [role]: up }, t);
      if (!alive.current) return "";
      setW(only(r));
      /* 着ている1枚に入れたら島にも写る。一覧の絵も差し替える */
      if (r.character) onWorn(r.character);
      return `${ROLE_NAME[role]}を入れました`;
    });

  const empty = read === "ok" && (w?.outfits.length ?? 0) === 0;
  const hasFile = ROLES.some((r) => files[r]);

  const add = () =>
    run("add", async (t) => {
      const roles = ROLES.filter((r) => files[r]);
      const first = roles.shift();
      if (!first) throw new Error("絵を1つ以上えらんでください");
      const up = await bake(files[first]!, first);
      if (!up) throw new Error(`${ROLE_NAME[first]}の絵が読めませんでした`);
      let r = await addOutfit(
        c.id,
        { name: name.trim(), [first]: up, ...(empty && keep.trim() ? { keepName: keep.trim() } : {}) },
        t,
      );
      const made = r.outfit;
      if (alive.current) setW(only(r));
      for (const role of roles) {
        try {
          const u = await bake(files[role]!, role);
          if (!u) throw new Error(`${ROLE_NAME[role]}の絵が読めませんでした`);
          r = await putOutfit(c.id, made.id, { [role]: u }, t);
          if (alive.current) setW(only(r));
        } catch (e) {
          /* 1本目は入っている。**棚の1枚に「入れる」が出る**ので、そこから入れ直せる */
          throw new Error(
            `${ROLE_NAME[first]}は棚に入りました。${ROLE_NAME[role]}が入りませんでした` +
              `（${said(e)}）。棚の「${ROLE_NAME[role]}を入れる」から入れ直してください`,
          );
        }
      }
      /* 着せるまで済んでから欄を空ける。先に空けると、ボタンが「足しています…」の
         あいだに欄だけ消えて、足し損ねたように見える（2026-12-03 の録画） */
      let x: Awaited<ReturnType<typeof wearOutfit>> | null = null;
      let missed: unknown = null;
      if (wearNew) {
        try {
          x = await wearOutfit(c.id, made.id, t);
        } catch (e) {
          missed = e;
        }
      }
      if (!alive.current) return "";
      setName("");
      setKeep("");
      setFiles({});
      setPick((n) => n + 1);
      if (x) {
        setW(only(x));
        onWorn(x.character);
        return "棚に足して、着せました";
      }
      /* 足すまでは済んでいる。棚の1枚の「着せる」から押し直せる */
      if (missed) throw new Error(`棚には足しました。着せられませんでした（${said(missed)}）。棚の「着せる」から押してください`);
      return "棚に足しました";
    });

  const worn = w?.wearing.outfit ?? null;

  return (
    <div className="wd">
      <span className="dlabel">絵の棚</span>

      {read === "down" ? (
        <ReadAgain what="絵の棚" onRetry={() => void load()} />
      ) : read === "wait" ? (
        /* 骨。棚の1枚の形のまま2枚ぶん置く */
        <div className="wait is-card wd-wait" aria-hidden>
          <span />
          <span />
        </div>
      ) : empty ? (
        /* 棚が空。**いまの1組を「いまの絵」として見せる**（足すと棚の1枚目に入る） */
        <div className="wd-one is-on">
          <div className="wd-pics">
            {ROLES.map((role) => {
              const src = small(c[role]);
              return src ? (
                <img key={role} className="wd-pic" src={src} alt={ROLE_NAME[role]} />
              ) : (
                <span key={role} className="wd-pic wd-pic-none" aria-label={ROLE_NAME[role]}>
                  絵なし
                </span>
              );
            })}
          </div>
          <div className="wd-head">
            <b className="wd-title">いまの絵</b>
            <span className="wd-on">
              <Icon name="check" size={14} /> 着ている
            </span>
          </div>
          <div className="wd-acts">
            {ROLES.map((role) => {
              const full = c[role]?.full;
              return full ? (
                <button
                  key={role}
                  type="button"
                  className="ch-get"
                  onClick={() => saveFile(full, saveName(`${c.id}-${role}`, full))}
                >
                  <Icon name="download" /> {ROLE_NAME[role]}
                </button>
              ) : null;
            })}
          </div>
        </div>
      ) : (
        <ul className="wd-list">
          {(w?.outfits ?? []).map((o) => {
            const on = o.id === worn;
            const typed = names[o.id];
            const changed = typed !== undefined && typed.trim() !== o.name;
            return (
              <li key={o.id} className={`wd-one${on ? " is-on" : ""}`}>
                <div className="wd-pics">
                  {ROLES.map((role) => {
                    const src = small(o[role]);
                    return src ? (
                      <img key={role} className="wd-pic" src={src} alt={ROLE_NAME[role]} loading="lazy" />
                    ) : (
                      /* 入っていない役どころ。**その場で入れられる**（足す途中で落ちたとき） */
                      <label key={`${role}-${pick}`} className="wd-pic wd-pic-none wd-fill">
                        {/* 96px の器で「入れ / る」と切れないよう、折る場所を決めておく */}
                        <span>
                          {ROLE_NAME[role]}を
                          <br />
                          入れる
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={!!busy}
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void fill(o, role, f);
                          }}
                        />
                      </label>
                    );
                  })}
                </div>
                <div className="wd-head">
                  <input
                    className="wd-name"
                    value={typed ?? o.name}
                    placeholder={outfitName({ ...o, name: "" })}
                    aria-label="この絵の名前"
                    onChange={(e) => setNames({ ...names, [o.id]: e.target.value })}
                  />
                  {changed && (
                    <button
                      type="button"
                      className="trip-week-plus"
                      disabled={!!busy}
                      onClick={() => void rename(o)}
                    >
                      {busy === o.id ? "直しています…" : "名前を直す"}
                    </button>
                  )}
                </div>
                <div className="wd-acts">
                  {on ? (
                    <span className="wd-on">
                      <Icon name="check" size={14} /> 着ている
                    </span>
                  ) : (
                    <button
                      type="button"
                      className="wd-go"
                      disabled={!!busy}
                      onClick={() => void wear(o)}
                    >
                      {busy === o.id ? "着せています…" : "着せる"}
                    </button>
                  )}
                  {ROLES.map((role) => {
                    const full = o[role]?.full;
                    return full ? (
                      <button
                        key={role}
                        type="button"
                        className="ch-get"
                        onClick={() => saveFile(full, saveName(`${c.id}-${o.id}-${role}`, full))}
                      >
                        <Icon name="download" /> {ROLE_NAME[role]}
                      </button>
                    ) : null;
                  })}
                  {/* 着ている絵は消せない（口も 409 で断る）。押せないものは出さない */}
                  {!on && (
                    <button
                      type="button"
                      className="wd-drop"
                      disabled={!!busy}
                      onClick={() => void drop(o)}
                    >
                      消す
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {done && <p className="nph-ok">{done}</p>}
      {err && <p className="err">{err}</p>}

      {read === "ok" && (
        <>
          <span className="dlabel">新しい絵を足す</span>
          {empty && (
            <label className="nph-post-row">
              <span>いまの絵の名前</span>
              <input
                value={keep}
                placeholder="はじめの絵"
                onChange={(e) => setKeep(e.target.value)}
              />
            </label>
          )}
          <label className="nph-post-row">
            <span>新しい絵の名前</span>
            <input
              value={name}
              placeholder="2周年 など"
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          {ROLES.map((role) => {
            const f = files[role];
            return (
              <div className="ch-pic" key={`${role}-${pick}`}>
                <span className="ch-pic-h">{ROLE_NAME[role]}</span>
                {f && <p className="ch-pic-new">{f.name} を入れます</p>}
                <div className="ch-pic-row">
                  <label className="ch-pick">
                    {f ? "選び直す" : "選ぶ"}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => {
                        const x = e.target.files?.[0];
                        if (x) setFiles({ ...files, [role]: x });
                      }}
                    />
                  </label>
                </div>
              </div>
            );
          })}
          <label className="wd-check">
            <input
              type="checkbox"
              checked={wearNew}
              onChange={(e) => setWearNew(e.target.checked)}
            />
            <span>足したら、この絵を着せる</span>
          </label>
          <button
            type="button"
            className="mp-send"
            disabled={!!busy || !hasFile}
            onClick={() => void add()}
          >
            {busy === "add" ? "足しています…" : "棚に足す"}
          </button>
        </>
      )}
    </div>
  );
}
