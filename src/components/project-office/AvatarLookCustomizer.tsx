"use client";

/**
 * 設定タブのアバター変更。
 * 上に大きなプレビュー（顔まわりを選ぶと顔に寄る）、その下に部位のタブ、選択肢は実際のアバターから
 * 切り出した画像で選ぶ。「おまかせ」でランダム、変更があるときだけ保存ボタンが押せる。
 */
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { Check, Dices, Lock, RotateCcw } from "lucide-react";
import * as THREE from "three";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import { OfficeAvatar3D } from "@/components/project-office/OfficeAvatar3D";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  CLOTHES_STYLES,
  DEFAULT_AVATAR_LOOK,
  EYE_STYLES,
  FACE_SHAPES,
  HAIR_COLORS,
  HAIR_STYLES,
  MOUTH_STYLES,
  NOSE_STYLES,
  PANTS_STYLES,
  SKIN_TONES,
  type AvatarOption,
} from "@/lib/project-office/avatarLooks";
import { loadPersonalRecord } from "@/lib/gamification/loadMomentum";
import type { PersonalRecord } from "@/lib/gamification/momentum";
import { isSkinUnlocked } from "@/lib/project-office/skins";
import { loadAvatarLook, saveAvatarLook } from "@/lib/project-office/store";
import type { AvatarLook } from "@/lib/project-office/types";
import { supabase } from "@/lib/supabase";

type Props = {
  userId: string;
};

type TabId = "hair" | "hairColor" | "face" | "eyes" | "mouth" | "skin" | "tops" | "bottoms";

const TABS: { id: TabId; ja: string; en: string; focus: "face" | "body" }[] = [
  { id: "hair", ja: "髪型", en: "Hair", focus: "face" },
  { id: "hairColor", ja: "髪の色", en: "Hair color", focus: "face" },
  { id: "face", ja: "顔の形", en: "Face", focus: "face" },
  { id: "eyes", ja: "目", en: "Eyes", focus: "face" },
  { id: "mouth", ja: "口・鼻", en: "Mouth", focus: "face" },
  { id: "skin", ja: "肌", en: "Skin", focus: "face" },
  { id: "tops", ja: "トップス", en: "Tops", focus: "body" },
  { id: "bottoms", ja: "ボトムス", en: "Bottoms", focus: "body" },
];

const PRESS = "transition active:scale-[0.98] active:brightness-[0.85]";

function sameLook(a: AvatarLook, b: AvatarLook) {
  return (Object.keys(a) as (keyof AvatarLook)[]).every((k) => a[k] === b[k]);
}

function pick<T>(list: readonly T[]) {
  return list[Math.floor(Math.random() * list.length)]!;
}

export function AvatarLookCustomizer({ userId }: Props) {
  const { tx } = useI18n();
  const [look, setLook] = useState<AvatarLook>(DEFAULT_AVATAR_LOOK);
  const [savedLook, setSavedLook] = useState<AvatarLook>(DEFAULT_AVATAR_LOOK);
  const [saving, setSaving] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const [error, setError] = useState("");
  const [tab, setTab] = useState<TabId>("hair");
  const [hairGroup, setHairGroup] = useState<"m" | "f">("m");
  const [record, setRecord] = useState<PersonalRecord>({ best: 0, awards: 0 });

  useEffect(() => {
    let cancelled = false;
    void loadAvatarLook(supabase, userId).then((a) => {
      if (cancelled) return;
      setLook(a);
      setSavedLook(a);
      setHairGroup(a.hair.startsWith("f_") ? "f" : "m");
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!supabase) return;
    let cancelled = false;
    loadPersonalRecord(supabase, userId)
      .then((r) => {
        if (!cancelled) setRecord(r);
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [userId]);

  // 一度着た服は、記録が読めなくても着たままにできる
  const canWear = (id: string) => id === savedLook.clothes || isSkinUnlocked(id, record);
  const locked = !canWear(look.clothes);

  const dirty = !sameLook(look, savedLook);
  const focus = TABS.find((t) => t.id === tab)?.focus ?? "body";

  function patch(partial: Partial<AvatarLook>) {
    setLook((prev) => ({ ...prev, ...partial }));
    setJustSaved(false);
    setError("");
  }

  function randomize() {
    const hair = pick(HAIR_STYLES).id;
    setHairGroup(hair.startsWith("f_") ? "f" : "m");
    patch({
      hair,
      hairColor: pick(HAIR_COLORS).id,
      skin: pick(SKIN_TONES).id,
      faceShape: pick(FACE_SHAPES).id,
      eyes: pick(EYE_STYLES).id,
      nose: pick(NOSE_STYLES).id,
      mouth: pick(MOUTH_STYLES).id,
      clothes: pick(CLOTHES_STYLES.filter((o) => canWear(o.id))).id,
      pants: pick(PANTS_STYLES).id,
    });
  }

  async function onSave() {
    if (!dirty || locked || saving) return;
    setSaving(true);
    setError("");
    try {
      await saveAvatarLook(supabase, userId, look);
      setSavedLook(look);
      setJustSaved(true);
    } catch {
      setError(tx("保存できませんでした。もう一度お試しください。", "Couldn’t save. Please try again."));
    } finally {
      setSaving(false);
    }
  }

  const hairOptions = HAIR_STYLES.filter((h) => h.id.startsWith(`${hairGroup}_`));

  return (
    <section className="min-w-0 max-w-full" aria-label={tx("オフィスアバター", "Office avatar")}>
      <div className="mb-2 flex items-end justify-between gap-3 px-1">
        <div>
          <h2 className="text-[17px] font-bold text-zinc-900">{tx("オフィスアバター", "Office avatar")}</h2>
          <p className="mt-0.5 text-[12px] text-zinc-500">
            {tx("プロジェクトのオフィスを歩くあなたの姿です", "How you appear in your project offices")}
          </p>
        </div>
        <div className="flex shrink-0 gap-1.5">
          {dirty ? (
            <button
              type="button"
              onClick={() => {
                setLook(savedLook);
                setJustSaved(false);
              }}
              aria-label={tx("元に戻す", "Undo changes")}
              className={`flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-600 ${PRESS}`}
            >
              <RotateCcw className="h-4 w-4" aria-hidden />
            </button>
          ) : null}
          <button
            type="button"
            onClick={randomize}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full bg-[#f1e9ff] px-3 text-[13px] font-semibold text-[#8A3FFC] ${PRESS}`}
          >
            <Dices className="h-4 w-4" aria-hidden />
            {tx("おまかせ", "Surprise me")}
          </button>
        </div>
      </div>

      {/* プレビュー */}
      <div className="relative h-72 touch-none overflow-hidden rounded-[28px] bg-[radial-gradient(120%_90%_at_50%_15%,#fff8ec_0%,#ffe7cf_55%,#f7d2b4_100%)] sm:h-80">
        <Canvas dpr={[1, 2]} camera={{ position: [0, 1.0, 4.2], fov: 32 }} gl={{ antialias: true }}>
          <PreviewRig focus={focus} />
          <ambientLight intensity={0.8} />
          <hemisphereLight args={["#fff3dc", "#d9b89a", 0.55]} />
          <directionalLight position={[2.4, 4, 3]} intensity={1.15} color="#fff4e0" />
          <directionalLight position={[-2.5, 2, -1.5]} intensity={0.45} color="#c7dcff" />
          <mesh position={[0, -0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[0.42, 48]} />
            <meshStandardMaterial color="#f3c9a4" roughness={1} />
          </mesh>
          <OfficeAvatar3D look={look} />
          <ContactShadows position={[0, 0, 0]} opacity={0.32} scale={3} blur={2.2} far={1.6} color="#7a4b2e" />
        </Canvas>
        <p className="pointer-events-none absolute inset-x-0 bottom-2.5 text-center text-[11px] font-medium text-[#9a6a4a]/80">
          {tx("ドラッグで回せます", "Drag to turn")}
        </p>
      </div>

      {/* 部位のタブ */}
      <div className="-mx-1 mt-3 overflow-x-auto px-1 [contain:inline-size] [scrollbar-width:none]" role="tablist" aria-label={tx("部位", "Parts")}>
        <div className="flex w-max gap-1.5">
          {TABS.map((t) => {
            const selected = t.id === tab;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setTab(t.id)}
                className={`h-9 rounded-full px-3.5 text-[13px] font-semibold ${PRESS} ${
                  selected ? "bg-zinc-900 text-white" : "bg-zinc-100 text-zinc-600"
                }`}
              >
                {tx(t.ja, t.en)}
              </button>
            );
          })}
        </div>
      </div>

      {/* 選択肢 */}
      <div className="mt-3 min-h-[184px]" role="tabpanel">
        {tab === "hair" ? (
          <>
            <div className="mb-2.5 inline-flex rounded-full bg-zinc-100 p-1">
              {(["m", "f"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setHairGroup(g)}
                  className={`h-7 rounded-full px-3 text-[12px] font-semibold ${PRESS} ${
                    hairGroup === g ? "bg-white text-zinc-900 shadow-sm" : "text-zinc-500"
                  }`}
                >
                  {g === "m" ? tx("メンズ", "Men’s") : tx("レディース", "Women’s")}
                </button>
              ))}
            </div>
            <ImageGrid
              folder="hair"
              options={hairOptions}
              value={look.hair}
              onChange={(id) => patch({ hair: id })}
              tx={tx}
            />
          </>
        ) : null}
        {tab === "hairColor" ? (
          <ColorRow options={HAIR_COLORS} value={look.hairColor} onChange={(id) => patch({ hairColor: id })} tx={tx} />
        ) : null}
        {tab === "face" ? (
          <ImageGrid folder="face" options={FACE_SHAPES} value={look.faceShape} onChange={(id) => patch({ faceShape: id })} tx={tx} />
        ) : null}
        {tab === "eyes" ? (
          <ImageGrid folder="eyes" options={EYE_STYLES} value={look.eyes} onChange={(id) => patch({ eyes: id })} tx={tx} />
        ) : null}
        {tab === "mouth" ? (
          <div className="space-y-4">
            <ImageGrid folder="mouth" options={MOUTH_STYLES} value={look.mouth} onChange={(id) => patch({ mouth: id })} tx={tx} />
            <div>
              <p className="mb-2 px-1 text-[12px] font-semibold text-zinc-400">{tx("鼻", "Nose")}</p>
              <ImageGrid folder="nose" options={NOSE_STYLES} value={look.nose} onChange={(id) => patch({ nose: id })} tx={tx} />
            </div>
          </div>
        ) : null}
        {tab === "skin" ? (
          <ColorRow options={SKIN_TONES} value={look.skin} onChange={(id) => patch({ skin: id })} tx={tx} />
        ) : null}
        {tab === "tops" ? (
          <>
            <ColorRow
              options={CLOTHES_STYLES}
              value={look.clothes}
              onChange={(id) => patch({ clothes: id })}
              isLocked={(id) => !canWear(id)}
              tx={tx}
            />
            <p className="mt-3 px-1 text-[12px] text-zinc-500">
              {tx(
                `鍵つきの服は、プロジェクトを続けると着られます（あなたの最長 ${record.best}日連続）`,
                `Keep your projects moving to unlock the rest (your best: ${record.best} days)`,
              )}
            </p>
          </>
        ) : null}
        {tab === "bottoms" ? (
          <ColorRow options={PANTS_STYLES} value={look.pants} onChange={(id) => patch({ pants: id })} tx={tx} />
        ) : null}
      </div>

      {/* 保存 */}
      <div className="mt-3">
        <button
          type="button"
          disabled={!dirty || locked || saving}
          onClick={() => void onSave()}
          className={`flex h-12 w-full items-center justify-center gap-1.5 rounded-full text-[15px] font-bold ${PRESS} ${
            dirty && !locked
              ? "bg-[#C24A22] text-white shadow-[0_6px_16px_rgba(194,74,34,0.25)]"
              : "bg-zinc-100 text-zinc-400"
          }`}
        >
          {saving ? (
            tx("保存しています…", "Saving…")
          ) : justSaved && !dirty ? (
            <>
              <Check className="h-4 w-4" aria-hidden />
              {tx("保存しました", "Saved")}
            </>
          ) : locked ? (
            tx("まだ着られない服です", "This outfit is still locked")
          ) : dirty ? (
            tx("このアバターで保存", "Save this avatar")
          ) : (
            tx("変更はありません", "No changes")
          )}
        </button>
        {error ? <p className="mt-2 text-center text-[12px] font-medium text-rose-600">{error}</p> : null}
      </div>
    </section>
  );
}

/** 顔まわりを選んでいるときは顔に寄り、服のときは全身を映す */
function PreviewRig({ focus }: { focus: "face" | "body" }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const target = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }, dt) => {
    const step = Math.min(dt, 0.1);
    const ty = focus === "face" ? 1.3 : 0.82;
    const dist = focus === "face" ? 2.1 : 3.5;
    const c = controls.current;
    if (!c) return;
    target.copy(c.target);
    c.target.y = THREE.MathUtils.damp(target.y, ty, 6, step);
    const dir = camera.position.clone().sub(c.target);
    const cur = dir.length();
    dir.setLength(THREE.MathUtils.damp(cur, dist, 6, step));
    camera.position.copy(c.target).add(dir);
    c.update();
  });
  return (
    <OrbitControls
      ref={controls}
      target={[0, 0.78, 0]}
      enablePan={false}
      enableZoom={false}
      minPolarAngle={Math.PI / 2.6}
      maxPolarAngle={Math.PI / 1.95}
      rotateSpeed={0.9}
    />
  );
}

function ImageGrid({
  folder,
  options,
  value,
  onChange,
  tx,
}: {
  folder: string;
  options: AvatarOption[];
  value: string;
  onChange: (id: string) => void;
  tx: (ja: string, en: string) => string;
}) {
  return (
    <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
      {options.map((opt) => {
        const active = opt.id === value;
        const label = tx(opt.labelJa, opt.labelEn);
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            aria-pressed={active}
            aria-label={label}
            className={`group relative flex flex-col items-center rounded-2xl pb-1.5 pt-1 ${PRESS} ${
              active ? "bg-[#fff0e6] ring-2 ring-[#C24A22]" : "bg-zinc-50"
            }`}
          >
            <Image
              src={`/avatar-options/${folder}/${opt.id}.png`}
              alt=""
              width={72}
              height={72}
              className="h-[72px] w-[72px] object-contain"
            />
            <span
              className={`mt-0.5 line-clamp-1 px-1 text-[11px] font-medium ${active ? "text-[#C24A22]" : "text-zinc-500"}`}
            >
              {label.replace(/^メンズ・/, "")}
            </span>
            {active ? (
              <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-[#C24A22] text-white">
                <Check className="h-3 w-3" strokeWidth={3} aria-hidden />
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function unlockLabel(unlock: NonNullable<AvatarOption["unlock"]>, tx: (ja: string, en: string) => string) {
  return unlock.type === "streak"
    ? tx(`${unlock.days}日連続で解放`, `${unlock.days}-day streak`)
    : tx("月間最優秀社員", "Employee of the month");
}

function ColorRow({
  options,
  value,
  onChange,
  isLocked,
  tx,
}: {
  options: AvatarOption[];
  value: string;
  onChange: (id: string) => void;
  /** 鍵つきでも試着はできる（保存はできない） */
  isLocked?: (id: string) => boolean;
  tx: (ja: string, en: string) => string;
}) {
  return (
    <div className="grid grid-cols-3 gap-x-2 gap-y-3 sm:grid-cols-6">
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            onClick={() => onChange(opt.id)}
            aria-pressed={active}
            className={`flex flex-col items-center gap-1.5 ${PRESS}`}
          >
            <span
              className={`relative flex h-14 w-14 items-center justify-center rounded-full ${
                active ? "ring-[3px] ring-[#C24A22] ring-offset-2" : "ring-1 ring-black/5"
              }`}
              style={{ background: opt.swatch ?? "#e5e7eb" }}
            >
              {isLocked?.(opt.id) ? (
                <Lock className="h-4 w-4 text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.5)]" strokeWidth={2.5} aria-hidden />
              ) : active ? (
                <Check className="h-5 w-5 text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.4)]" strokeWidth={3} aria-hidden />
              ) : null}
            </span>
            <span className={`text-[11px] font-medium ${active ? "text-[#C24A22]" : "text-zinc-500"}`}>
              {tx(opt.labelJa, opt.labelEn)}
            </span>
            {opt.unlock && isLocked?.(opt.id) ? (
              <span className="-mt-1 text-[11px] text-zinc-500">{unlockLabel(opt.unlock, tx)}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
