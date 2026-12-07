"use client";

import { Canvas } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { useEffect, useState } from "react";
import { CameraLookAt } from "@/components/project-office/CameraLookAt";
import { OfficeAvatar3D } from "@/components/project-office/OfficeAvatar3D";
import { useI18n } from "@/lib/i18n/I18nProvider";
import {
  CLOTHES_STYLES,
  DEFAULT_AVATAR_LOOK,
  EYE_STYLES,
  HAIR_COLORS,
  HAIR_STYLES,
  MOUTH_STYLES,
  NOSE_STYLES,
  PANTS_STYLES,
  SKIN_TONES,
  type AvatarOption,
} from "@/lib/project-office/avatarLooks";
import { loadAvatarLook, saveAvatarLook } from "@/lib/project-office/store";
import type { AvatarLook } from "@/lib/project-office/types";
import { supabase } from "@/lib/supabase";

type Props = {
  userId: string;
};

export function AvatarLookCustomizer({ userId }: Props) {
  const { tx } = useI18n();
  const [look, setLook] = useState<AvatarLook>(DEFAULT_AVATAR_LOOK);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  useEffect(() => {
    let cancelled = false;
    void loadAvatarLook(supabase, userId).then((a) => {
      if (!cancelled) setLook(a);
    });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  function patch(partial: Partial<AvatarLook>) {
    setLook((prev) => ({ ...prev, ...partial }));
    setSavedMsg("");
  }

  async function onSave() {
    setSaving(true);
    setSavedMsg("");
    try {
      await saveAvatarLook(supabase, userId, look);
      setSavedMsg(tx("アバターを保存しました", "Avatar saved"));
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-3xl border border-amber-100 bg-[#fff9ef] p-4 shadow-sm">
      <h2 className="text-base font-bold text-zinc-900">
        {tx("オフィスアバター", "Office avatar")}
      </h2>
      <p className="mt-1 text-[12px] text-zinc-500">
        {tx(
          "髪型・肌・目・鼻・口・服・ズボンを選んでオフィスで歩きましょう。",
          "Pick hair, skin, eyes, nose, mouth, clothes, and pants for the office.",
        )}
      </p>

      <div className="mt-3 h-64 overflow-hidden rounded-2xl bg-gradient-to-b from-sky-200 to-lime-100">
        <Canvas camera={{ position: [0, 0.75, 3.4], fov: 32 }}>
          <CameraLookAt target={[0, 0.55, 0]} />
          <ambientLight intensity={0.95} />
          <hemisphereLight args={["#fff6dc", "#9ec9e8", 0.45]} />
          <directionalLight position={[2.5, 4, 3]} intensity={1.15} color="#fff1d6" />
          <OfficeAvatar3D look={look} position={[0, 0, 0]} facing="down" scale={1.05} />
          <ContactShadows position={[0, 0, 0]} opacity={0.28} scale={5} blur={2.2} far={2.5} />
        </Canvas>
      </div>

      <OptionRow
        label={tx("髪型", "Hair")}
        options={HAIR_STYLES}
        value={look.hair}
        onChange={(id) => patch({ hair: id })}
        tx={tx}
      />
      <OptionRow
        label={tx("髪色", "Hair color")}
        options={HAIR_COLORS}
        value={look.hairColor}
        onChange={(id) => patch({ hairColor: id })}
        tx={tx}
        swatches
      />
      <OptionRow
        label={tx("肌", "Skin")}
        options={SKIN_TONES}
        value={look.skin}
        onChange={(id) => patch({ skin: id })}
        tx={tx}
        swatches
      />
      <OptionRow
        label={tx("目", "Eyes")}
        options={EYE_STYLES}
        value={look.eyes}
        onChange={(id) => patch({ eyes: id })}
        tx={tx}
      />
      <OptionRow
        label={tx("鼻", "Nose")}
        options={NOSE_STYLES}
        value={look.nose}
        onChange={(id) => patch({ nose: id })}
        tx={tx}
      />
      <OptionRow
        label={tx("口", "Mouth")}
        options={MOUTH_STYLES}
        value={look.mouth}
        onChange={(id) => patch({ mouth: id })}
        tx={tx}
      />
      <OptionRow
        label={tx("服", "Clothes")}
        options={CLOTHES_STYLES}
        value={look.clothes}
        onChange={(id) => patch({ clothes: id })}
        tx={tx}
        swatches
      />
      <OptionRow
        label={tx("ズボン", "Pants")}
        options={PANTS_STYLES}
        value={look.pants}
        onChange={(id) => patch({ pants: id })}
        tx={tx}
        swatches
      />

      <button
        type="button"
        disabled={saving}
        onClick={() => void onSave()}
        className="mt-4 min-h-11 w-full rounded-full bg-orange-500 text-sm font-bold text-white shadow hover:bg-orange-600 disabled:opacity-60"
      >
        {saving ? tx("保存中…", "Saving…") : tx("アバターを保存", "Save avatar")}
      </button>
      {savedMsg ? <p className="mt-2 text-center text-xs font-medium text-emerald-700">{savedMsg}</p> : null}
    </section>
  );
}

function OptionRow({
  label,
  options,
  value,
  onChange,
  tx,
  swatches,
}: {
  label: string;
  options: AvatarOption[];
  value: string;
  onChange: (id: string) => void;
  tx: (ja: string, en: string) => string;
  swatches?: boolean;
}) {
  return (
    <div className="mt-3">
      <p className="mb-1.5 text-[11px] font-semibold text-zinc-600">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const active = opt.id === value;
          if (swatches && opt.swatch) {
            return (
              <button
                key={opt.id}
                type="button"
                title={tx(opt.labelJa, opt.labelEn)}
                onClick={() => onChange(opt.id)}
                className={`h-8 w-8 rounded-full border-2 ${active ? "border-orange-500 scale-110" : "border-white"} shadow`}
                style={{ background: opt.swatch }}
                aria-label={tx(opt.labelJa, opt.labelEn)}
              />
            );
          }
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onChange(opt.id)}
              className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                active ? "bg-orange-500 text-white" : "bg-white text-zinc-700 ring-1 ring-zinc-200"
              }`}
            >
              {tx(opt.labelJa, opt.labelEn)}
            </button>
          );
        })}
      </div>
    </div>
  );
}
