"use client";

import { Canvas } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { useEffect, useMemo, useState, type ReactNode } from "react";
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

type CategoryId = "skin" | "body" | "face" | "hair";

type Category = {
  id: CategoryId;
  labelJa: string;
  labelEn: string;
  icon: ReactNode;
};

export function AvatarLookCustomizer({ userId }: Props) {
  const { tx } = useI18n();
  const [look, setLook] = useState<AvatarLook>(DEFAULT_AVATAR_LOOK);
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");
  const [category, setCategory] = useState<CategoryId>("skin");

  const categories = useMemo<Category[]>(
    () => [
      {
        id: "skin",
        labelJa: "肌の色",
        labelEn: "Skin color",
        icon: <IconHead />,
      },
      {
        id: "body",
        labelJa: "服",
        labelEn: "Clothes",
        icon: <IconBody />,
      },
      {
        id: "face",
        labelJa: "顔",
        labelEn: "Face",
        icon: <IconFace />,
      },
      {
        id: "hair",
        labelJa: "髪",
        labelEn: "Hair",
        icon: <IconComb />,
      },
    ],
    [],
  );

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

  const active = categories.find((c) => c.id === category) ?? categories[0]!;

  return (
    <section className="overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-sm">
      <div className="border-b border-zinc-100 px-4 pb-3 pt-4">
        <h2 className="text-base font-bold text-zinc-900">
          {tx("オフィスアバター", "Office avatar")}
        </h2>
        <p className="mt-1 text-[12px] text-zinc-500">
          {tx(
            "上の部位を選んで、下の候補からカスタムできます。",
            "Pick a body part above, then choose from the options below.",
          )}
        </p>
      </div>

      <div className="h-80 bg-gradient-to-b from-sky-200 to-lime-100">
        <Canvas camera={{ position: [0, 0.78, 5.1], fov: 36 }}>
          <CameraLookAt target={[0, 0.68, 0]} />
          <ambientLight intensity={0.95} />
          <hemisphereLight args={["#fff6dc", "#9ec9e8", 0.45]} />
          <directionalLight position={[2.5, 4, 3]} intensity={1.15} color="#fff1d6" />
          <OfficeAvatar3D look={look} position={[0, 0, 0]} facing="down" scale={0.95} />
          <ContactShadows position={[0, 0, 0]} opacity={0.28} scale={5} blur={2.2} far={2.5} />
        </Canvas>
      </div>

      {/* 部位タブ（GeoGuessr 風） */}
      <div className="border-b border-zinc-100 bg-zinc-50">
        <div className="flex" role="tablist" aria-label={tx("部位", "Body parts")}>
          {categories.map((item) => {
            const selected = item.id === category;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setCategory(item.id)}
                className={`relative flex min-h-12 flex-1 items-center justify-center transition ${
                  selected ? "text-[#3b82f6]" : "text-zinc-400 hover:text-zinc-600"
                }`}
                aria-label={tx(item.labelJa, item.labelEn)}
                title={tx(item.labelJa, item.labelEn)}
              >
                <span className="inline-flex h-7 w-7 items-center justify-center">{item.icon}</span>
                {selected ? (
                  <span className="absolute inset-x-3 bottom-0 h-[3px] rounded-full bg-[#3b82f6]" />
                ) : null}
              </button>
            );
          })}
        </div>
      </div>

      <div className="px-4 py-3" role="tabpanel">
        <p className="mb-3 text-sm font-semibold text-zinc-800">
          {tx(active.labelJa, active.labelEn)}
        </p>

        {category === "skin" ? (
          <SwatchGrid
            options={SKIN_TONES}
            value={look.skin}
            onChange={(id) => patch({ skin: id })}
            tx={tx}
          />
        ) : null}

        {category === "body" ? (
          <div className="space-y-4">
            <SubSection title={tx("トップス", "Tops")}>
              <SwatchGrid
                options={CLOTHES_STYLES}
                value={look.clothes}
                onChange={(id) => patch({ clothes: id })}
                tx={tx}
              />
            </SubSection>
            <SubSection title={tx("ズボン", "Pants")}>
              <SwatchGrid
                options={PANTS_STYLES}
                value={look.pants}
                onChange={(id) => patch({ pants: id })}
                tx={tx}
              />
            </SubSection>
          </div>
        ) : null}

        {category === "face" ? (
          <div className="space-y-4">
            <SubSection title={tx("目", "Eyes")}>
              <EyeShapeGrid
                options={EYE_STYLES}
                value={look.eyes}
                onChange={(id) => patch({ eyes: id })}
                tx={tx}
              />
            </SubSection>
            <SubSection title={tx("鼻", "Nose")}>
              <ChipGrid
                options={NOSE_STYLES}
                value={look.nose}
                onChange={(id) => patch({ nose: id })}
                tx={tx}
              />
            </SubSection>
            <SubSection title={tx("口", "Mouth")}>
              <ChipGrid
                options={MOUTH_STYLES}
                value={look.mouth}
                onChange={(id) => patch({ mouth: id })}
                tx={tx}
              />
            </SubSection>
          </div>
        ) : null}

        {category === "hair" ? (
          <div className="space-y-4">
            <SubSection title={tx("髪型", "Hairstyle")}>
              <ChipGrid
                options={HAIR_STYLES}
                value={look.hair}
                onChange={(id) => patch({ hair: id })}
                tx={tx}
              />
            </SubSection>
            <SubSection title={tx("髪色", "Hair color")}>
              <SwatchGrid
                options={HAIR_COLORS}
                value={look.hairColor}
                onChange={(id) => patch({ hairColor: id })}
                tx={tx}
              />
            </SubSection>
          </div>
        ) : null}
      </div>

      <div className="border-t border-zinc-100 px-4 py-3">
        <button
          type="button"
          disabled={saving}
          onClick={() => void onSave()}
          className="min-h-11 w-full rounded-full bg-orange-500 text-sm font-bold text-white shadow hover:bg-orange-600 disabled:opacity-60"
        >
          {saving ? tx("保存中…", "Saving…") : tx("アバターを保存", "Save avatar")}
        </button>
        {savedMsg ? (
          <p className="mt-2 text-center text-xs font-medium text-emerald-700">{savedMsg}</p>
        ) : null}
      </div>
    </section>
  );
}

function SubSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <p className="mb-2 text-[12px] font-medium text-zinc-500">{title}</p>
      {children}
    </div>
  );
}

function SwatchGrid({
  options,
  value,
  onChange,
  tx,
}: {
  options: AvatarOption[];
  value: string;
  onChange: (id: string) => void;
  tx: (ja: string, en: string) => string;
}) {
  return (
    <div className="grid grid-cols-5 gap-2.5">
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            title={tx(opt.labelJa, opt.labelEn)}
            aria-label={tx(opt.labelJa, opt.labelEn)}
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            className={`flex aspect-square items-center justify-center rounded-xl bg-white p-1.5 transition ${
              active ? "ring-[3px] ring-[#60a5fa]" : "ring-1 ring-zinc-200"
            }`}
          >
            <span
              className="h-full w-full rounded-lg"
              style={{ background: opt.swatch ?? "#e5e7eb" }}
            />
          </button>
        );
      })}
    </div>
  );
}

function ChipGrid({
  options,
  value,
  onChange,
  tx,
}: {
  options: AvatarOption[];
  value: string;
  onChange: (id: string) => void;
  tx: (ja: string, en: string) => string;
}) {
  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            className={`min-h-11 rounded-xl px-3 text-[13px] font-semibold transition ${
              active
                ? "bg-[#3b82f6] text-white shadow-sm"
                : "bg-zinc-50 text-zinc-700 ring-1 ring-zinc-200 hover:bg-white"
            }`}
          >
            {tx(opt.labelJa, opt.labelEn)}
          </button>
        );
      })}
    </div>
  );
}

function EyeShapeGrid({
  options,
  value,
  onChange,
  tx,
}: {
  options: AvatarOption[];
  value: string;
  onChange: (id: string) => void;
  tx: (ja: string, en: string) => string;
}) {
  return (
    <div className="grid grid-cols-4 gap-2.5">
      {options.map((opt) => {
        const active = opt.id === value;
        return (
          <button
            key={opt.id}
            type="button"
            title={tx(opt.labelJa, opt.labelEn)}
            aria-label={tx(opt.labelJa, opt.labelEn)}
            aria-pressed={active}
            onClick={() => onChange(opt.id)}
            className={`flex aspect-square flex-col items-center justify-center gap-1 rounded-xl bg-white p-2 transition ${
              active ? "ring-[3px] ring-[#60a5fa]" : "ring-1 ring-zinc-200 hover:bg-zinc-50"
            }`}
          >
            <EyeShapeIcon styleId={opt.id} />
            <span className="text-[10px] font-semibold text-zinc-600">
              {tx(opt.labelJa, opt.labelEn)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** GeoGuessr 風に、目の形をアイコンで図示 */
function EyeShapeIcon({ styleId }: { styleId: string }) {
  const common = {
    className: "h-10 w-14",
    viewBox: "0 0 56 40",
    "aria-hidden": true as const,
  };

  if (styleId === "sleepy") {
    // 半開き：下に白目＋瞳、上に重い瞼
    return (
      <svg {...common}>
        <ellipse cx="16" cy="22" rx="11" ry="5.5" fill="#fff" stroke="#d4d4d8" strokeWidth="1" />
        <ellipse cx="40" cy="22" rx="11" ry="5.5" fill="#fff" stroke="#d4d4d8" strokeWidth="1" />
        <path
          d="M5 20.5c2.5-6 19.5-6 22 0 0 0-3.5 3.2-11 3.2S5 20.5 5 20.5Z"
          fill="#1a1410"
        />
        <path
          d="M29 20.5c2.5-6 19.5-6 22 0 0 0-3.5 3.2-11 3.2S29 20.5 29 20.5Z"
          fill="#1a1410"
        />
        <circle cx="16" cy="23.2" r="2.6" fill="#1a1410" />
        <circle cx="40" cy="23.2" r="2.6" fill="#1a1410" />
        <circle cx="17" cy="22.4" r="0.85" fill="#fff" />
        <circle cx="41" cy="22.4" r="0.85" fill="#fff" />
      </svg>
    );
  }

  if (styleId === "almond") {
    return (
      <svg {...common}>
        <ellipse cx="16" cy="20" rx="11" ry="7" fill="#fff" stroke="#d4d4d8" strokeWidth="1" />
        <ellipse cx="40" cy="20" rx="11" ry="7" fill="#fff" stroke="#d4d4d8" strokeWidth="1" />
        <circle cx="17" cy="20" r="3.4" fill="#1a1410" />
        <circle cx="41" cy="20" r="3.4" fill="#1a1410" />
        <circle cx="18.4" cy="18.6" r="1.1" fill="#fff" />
        <circle cx="42.4" cy="18.6" r="1.1" fill="#fff" />
      </svg>
    );
  }

  if (styleId === "sharp") {
    return (
      <svg {...common}>
        <path
          d="M5 21.5c1.5-7.5 9-11 15.5-5.5 2.2 1.8 2.4 5.6 0.2 7.6C15 28 7.5 26 5 21.5Z"
          fill="#fff"
          stroke="#d4d4d8"
          strokeWidth="1"
        />
        <path
          d="M51 21.5c-1.5-7.5-9-11-15.5-5.5-2.2 1.8-2.4 5.6-0.2 7.6C41 28 48.5 26 51 21.5Z"
          fill="#fff"
          stroke="#d4d4d8"
          strokeWidth="1"
        />
        <circle cx="15" cy="19.5" r="3" fill="#1a1410" />
        <circle cx="41" cy="19.5" r="3" fill="#1a1410" />
        <circle cx="16.3" cy="18.2" r="1" fill="#fff" />
        <circle cx="42.3" cy="18.2" r="1" fill="#fff" />
      </svg>
    );
  }

  // round (default)
  return (
    <svg {...common}>
      <circle cx="16" cy="20" r="9" fill="#fff" stroke="#d4d4d8" strokeWidth="1" />
      <circle cx="40" cy="20" r="9" fill="#fff" stroke="#d4d4d8" strokeWidth="1" />
      <circle cx="16" cy="20" r="4.2" fill="#1a1410" />
      <circle cx="40" cy="20" r="4.2" fill="#1a1410" />
      <circle cx="17.8" cy="18.2" r="1.3" fill="#fff" />
      <circle cx="41.8" cy="18.2" r="1.3" fill="#fff" />
    </svg>
  );
}

function IconHead() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M12 3.5c-3.2 0-5.5 2.4-5.5 5.5 0 2.2 1.2 4.1 3 5.1v1.4c0 .6.4 1 1 1h3c.6 0 1-.4 1-1v-1.4c1.8-1 3-2.9 3-5.1 0-3.1-2.3-5.5-5.5-5.5Z"
      />
      <path strokeLinecap="round" d="M7.2 9.2c-.7.2-1.2.5-1.5.8M16.8 9.2c.7.2 1.2.5 1.5.8" />
    </svg>
  );
}

function IconBody() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M9.5 7.5h5L16 11l2.5 1.2v2.3L16 13.8V20H8v-6.2L5.5 14.5v-2.3L8 11l1.5-3.5Z"
      />
      <circle cx="12" cy="4.8" r="2" />
    </svg>
  );
}

function IconFace() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
      <circle cx="9" cy="10" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="15" cy="10" r="1.2" fill="currentColor" stroke="none" />
      <path strokeLinecap="round" d="M12 12.2v1.4" />
      <path strokeLinecap="round" d="M9.2 15.5c.8.9 1.7 1.3 2.8 1.3s2-.4 2.8-1.3" />
    </svg>
  );
}

function IconComb() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8">
      <path
        strokeLinecap="round"
        strokeLinejoin="round"
        d="M6 5.5h2.2v13H6V5.5Zm3.3 0h1.8v10H9.3V5.5Zm3.2 0h1.8v10H12.5V5.5Zm3.2 0H18v13h-2.3V5.5Z"
      />
      <path strokeLinecap="round" d="M5.5 5.5h13" />
    </svg>
  );
}
