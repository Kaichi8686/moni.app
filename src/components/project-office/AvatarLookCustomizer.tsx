"use client";

import { Canvas } from "@react-three/fiber";
import { ContactShadows, OrbitControls } from "@react-three/drei";
import { useEffect, useMemo, useState, type ReactNode } from "react";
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

      <div className="relative h-80 touch-none bg-gradient-to-b from-sky-200 to-lime-100">
        <Canvas camera={{ position: [0, 0.9, 5.3], fov: 36 }}>
          <OrbitControls
            target={[0, 0.78, 0]}
            enablePan={false}
            enableZoom={false}
            minPolarAngle={Math.PI / 2.55}
            maxPolarAngle={Math.PI / 2.05}
            rotateSpeed={0.9}
          />
          <ambientLight intensity={0.85} />
          <hemisphereLight args={["#ffe8c8", "#8eb8d8", 0.62]} />
          <directionalLight position={[2.8, 4.2, 2.4]} intensity={1.05} color="#fff4e0" />
          <directionalLight position={[-2.2, 2.5, -1.5]} intensity={0.4} color="#a8c8ff" />
          <directionalLight position={[0, 1.5, 3.2]} intensity={0.35} color="#ffffff" />
          <OfficeAvatar3D look={look} position={[0, 0, 0]} facing="down" scale={0.92} />
          <ContactShadows position={[0, 0, 0]} opacity={0.34} scale={5} blur={2.4} far={2.6} />
        </Canvas>
        <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-[11px] font-medium text-zinc-700/75">
          {tx("ドラッグで回転", "Drag to rotate")}
        </p>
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
            <SubSection title={tx("顔の形", "Face shape")}>
              <DiagramGrid
                options={FACE_SHAPES}
                value={look.faceShape}
                onChange={(id) => patch({ faceShape: id })}
                tx={tx}
                cols={4}
                renderIcon={(id) => <FaceShapeIcon styleId={id} />}
              />
            </SubSection>
            <SubSection title={tx("目", "Eyes")}>
              <DiagramGrid
                options={EYE_STYLES}
                value={look.eyes}
                onChange={(id) => patch({ eyes: id })}
                tx={tx}
                cols={4}
                renderIcon={(id) => <EyeShapeIcon styleId={id} />}
              />
            </SubSection>
            <SubSection title={tx("鼻", "Nose")}>
              <DiagramGrid
                options={NOSE_STYLES}
                value={look.nose}
                onChange={(id) => patch({ nose: id })}
                tx={tx}
                cols={3}
                renderIcon={(id) => <NoseShapeIcon styleId={id} />}
              />
            </SubSection>
            <SubSection title={tx("口", "Mouth")}>
              <DiagramGrid
                options={MOUTH_STYLES}
                value={look.mouth}
                onChange={(id) => patch({ mouth: id })}
                tx={tx}
                cols={4}
                renderIcon={(id) => <MouthShapeIcon styleId={id} />}
              />
            </SubSection>
          </div>
        ) : null}

        {category === "hair" ? (
          <div className="space-y-4">
            <SubSection title={tx("髪型（男性16／女性16）", "Hairstyle (16♂ / 16♀)")}>
              <DiagramGrid
                options={HAIR_STYLES}
                value={look.hair}
                onChange={(id) => patch({ hair: id })}
                tx={tx}
                cols={4}
                renderIcon={(id) => <HairShapeIcon styleId={id} />}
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

function DiagramGrid({
  options,
  value,
  onChange,
  tx,
  cols,
  renderIcon,
}: {
  options: AvatarOption[];
  value: string;
  onChange: (id: string) => void;
  tx: (ja: string, en: string) => string;
  cols: 3 | 4;
  renderIcon: (id: string) => ReactNode;
}) {
  const colClass = cols === 3 ? "grid-cols-3" : "grid-cols-4";
  return (
    <div className={`grid ${colClass} gap-2.5`}>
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
            {renderIcon(opt.id)}
            <span className="text-[10px] font-semibold leading-tight text-zinc-600">
              {tx(opt.labelJa, opt.labelEn)}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** 参考写真のあつ森風シルエットに合わせた顔型アイコン */
function FaceShapeIcon({ styleId }: { styleId: string }) {
  const common = {
    className: "h-10 w-10",
    viewBox: "0 0 40 44",
    "aria-hidden": true as const,
  };
  const fill = "#f0c9a0";
  const stroke = "#d4a07a";

  // 参考チャートの下顎シルエットを簡略化したパス
  const path =
    styleId === "oval"
      ? "M20 4.5c-6 0-10.5 6-10.5 15.5 0 6.5 2.8 14 6.2 17.2C17.2 38.5 19 39.5 20 39.5s2.8-1 4.3-2.8c3.4-3.2 6.2-10.7 6.2-17.2C30.5 10.5 26 4.5 20 4.5Z"
      : styleId === "square"
        ? "M10 8c0-2.8 2.8-4.5 6.5-4.5h7c3.7 0 6.5 1.7 6.5 4.5v18.5c0 1.2-.3 2.4-1.2 3.2-.9.8-2.4 1.3-4 1.3h-9.6c-1.6 0-3.1-.5-4-1.3-.9-.8-1.2-2-1.2-3.2V8Z"
        : styleId === "heart"
          ? "M20 4.5c-7 0-11.5 5.5-11.5 13 0 5.5 2.2 11.5 5.5 16.5C16.2 37.2 18.5 40 20 40s3.8-2.8 6-6c3.3-5 5.5-11 5.5-16.5 0-7.5-4.5-13-11.5-13Z"
          : styleId === "long"
            ? "M20 2.5c-5.2 0-9 5-9 12.5v12c0 9 3.5 16.5 9 16.5s9-7.5 9-16.5v-12c0-7.5-3.8-12.5-9-12.5Z"
            : styleId === "triangle"
              ? "M9.5 8.5c1.2-3.2 5-5 10.5-5s9.3 1.8 10.5 5c1.5 6-1 13-4.2 19C24 33.5 21.2 40 20 40s-4-6.5-6.3-12.5C10.5 21.5 8 14.5 9.5 8.5Z"
              : styleId === "diamond"
                ? "M20 3.5c2.2 3.2 7 7.2 8.5 13 1.2 4.8-1.2 10-4.2 14.5C22.2 34.5 20 40 20 40s-2.2-5.5-4.3-9c-3-4.5-5.4-9.7-4.2-14.5C13 10.7 17.8 6.7 20 3.5Z"
                : styleId === "plump"
                  ? "M20 5c-8.5 0-14.5 6-14.5 15.5 0 5.5 1.8 10.5 5 14.5 2.2 2.8 5.5 4.5 9.5 4.5s7.3-1.7 9.5-4.5c3.2-4 5-9 5-14.5C34.5 11 28.5 5 20 5Z"
                  : "M20 4.5c-7.2 0-12.5 6.2-12.5 15.5S12.8 39.5 20 39.5s12.5-10.2 12.5-19.5S27.2 4.5 20 4.5Z";

  const eyeY = styleId === "long" ? 17 : styleId === "plump" ? 19.5 : 18.5;
  const mouthY =
    styleId === "long"
      ? 28
      : styleId === "plump"
        ? 28.5
        : styleId === "heart" || styleId === "triangle" || styleId === "diamond"
          ? 29.5
          : 27;

  return (
    <svg {...common}>
      <path d={path} fill={fill} stroke={stroke} strokeWidth="1.15" />
      <circle cx="14.5" cy={eyeY} r="1.7" fill="#3b2415" />
      <circle cx="25.5" cy={eyeY} r="1.7" fill="#3b2415" />
      <path
        d={`M16 ${mouthY}c1.6 2.2 6.4 2.2 8 0`}
        fill="none"
        stroke="#6b2b1a"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
    </svg>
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
    // 太い横棒の閉じ目（添付スクショ準拠）
    return (
      <svg {...common}>
        <rect x="6" y="18.75" width="18" height="2.5" rx="1.25" fill="#1a1410" />
        <rect x="32" y="18.75" width="18" height="2.5" rx="1.25" fill="#1a1410" />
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

function NoseShapeIcon({ styleId }: { styleId: string }) {
  const common = {
    className: "h-10 w-10",
    viewBox: "0 0 40 40",
    "aria-hidden": true as const,
  };
  const fill = "#c68642";

  if (styleId === "button") {
    return (
      <svg {...common}>
        <circle cx="20" cy="21" r="8" fill={fill} />
      </svg>
    );
  }
  if (styleId === "straight") {
    return (
      <svg {...common}>
        <ellipse cx="20" cy="20" rx="4.5" ry="9" fill={fill} />
      </svg>
    );
  }
  // small
  return (
    <svg {...common}>
      <circle cx="20" cy="21" r="4.5" fill={fill} />
    </svg>
  );
}

function MouthShapeIcon({ styleId }: { styleId: string }) {
  const common = {
    className: "h-10 w-14",
    viewBox: "0 0 56 40",
    "aria-hidden": true as const,
  };

  if (styleId === "neutral") {
    return (
      <svg {...common}>
        <rect x="16" y="18.5" width="24" height="3" rx="1.5" fill="#6b2b1a" />
      </svg>
    );
  }
  if (styleId === "grin") {
    return (
      <svg {...common}>
        <rect x="12" y="16" width="32" height="10" rx="4" fill="#f7a8b8" />
        <rect x="16" y="18" width="24" height="4" rx="1.5" fill="#fff" />
      </svg>
    );
  }
  if (styleId === "open") {
    return (
      <svg {...common}>
        <ellipse cx="28" cy="20" rx="8" ry="9" fill="#6b2b1a" />
        <ellipse cx="28" cy="18" rx="5" ry="3.5" fill="#f7a8b8" />
      </svg>
    );
  }
  // smile
  return (
    <svg {...common} fill="none">
      <path
        d="M16 16c3.5 10 20.5 10 24 0"
        stroke="#6b2b1a"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function HairShapeIcon({ styleId }: { styleId: string }) {
  const common = {
    className: "h-11 w-11",
    viewBox: "0 0 48 48",
    "aria-hidden": true as const,
  };
  const hair = "#3d2918";
  const skin = "#e8b98a";
  const face = <circle cx="24" cy="26" r="11" fill={skin} />;
  const faceLow = <circle cx="24" cy="28" r="10.5" fill={skin} />;

  // 男性
  if (styleId === "m_spiky" || styleId === "m_fauxhawk" || styleId === "m_crop") {
    return (
      <svg {...common}>
        {face}
        <path d="M12 24c1-8 22-8 24 0" fill={hair} />
        <path d="M14 18l2-9 3 7 4-11 3 11 4-8 3 8 3-6 2 8" fill={hair} />
      </svg>
    );
  }
  if (styleId === "m_curly" || styleId === "m_wavy") {
    return (
      <svg {...common}>
        {face}
        <circle cx="14" cy="16" r="5" fill={hair} />
        <circle cx="24" cy="12" r="5.5" fill={hair} />
        <circle cx="34" cy="16" r="5" fill={hair} />
        <circle cx="18" cy="22" r="4.5" fill={hair} />
        <circle cx="30" cy="22" r="4.5" fill={hair} />
        <path d="M14 24c2-5 18-5 20 0" fill={skin} />
      </svg>
    );
  }
  if (styleId === "m_buzz") {
    return (
      <svg {...common}>
        {face}
        <ellipse cx="24" cy="20" rx="13" ry="10" fill={hair} />
        <path d="M13 24c2-6 20-6 22 0" fill={skin} />
      </svg>
    );
  }
  if (
    styleId === "m_center_part" ||
    styleId === "m_formal_part" ||
    styleId === "m_curtain" ||
    styleId === "m_split_fringe"
  ) {
    return (
      <svg {...common}>
        {face}
        <path d="M11 20c1-10 25-10 26 0-1 4-6 7-13 7s-12-3-13-7Z" fill={hair} />
        <path d="M24 14v12" stroke={skin} strokeWidth="2.5" strokeLinecap="round" />
        <path d="M13 24c2-5 18-5 22 0" fill={skin} />
      </svg>
    );
  }
  if (styleId === "m_side_sweep" || styleId === "m_textured") {
    return (
      <svg {...common}>
        {face}
        <path d="M11 22c2-11 24-10 26 1-3 2-10 5-14 5-5 0-10-2-12-6Z" fill={hair} />
        <path d="M18 16c6 2 12 1 16-2" stroke={hair} strokeWidth="4" strokeLinecap="round" />
        <path d="M13 24c2-5 18-5 22 0" fill={skin} />
      </svg>
    );
  }
  if (styleId.startsWith("m_")) {
    // bowl / messy / mushroom / schoolboy
    return (
      <svg {...common}>
        {face}
        <path d="M11 22c1-12 25-12 26 0-2 3-8 5-13 5s-11-2-13-5Z" fill={hair} />
        <path d="M13 24c2-7 20-7 22 0" fill={skin} />
      </svg>
    );
  }

  // 女性
  if (styleId === "f_ponytail") {
    return (
      <svg {...common}>
        {faceLow}
        <path d="M12 22c1-11 23-11 24 0" fill={hair} />
        <rect x="21" y="6" width="6" height="10" rx="3" fill={hair} />
        <path d="M24 16v18" stroke={hair} strokeWidth="7" strokeLinecap="round" />
        <path d="M14 26c2-5 16-5 20 0" fill={skin} />
      </svg>
    );
  }
  if (styleId === "f_pigtails") {
    return (
      <svg {...common}>
        {faceLow}
        <path d="M12 22c1-11 23-11 24 0" fill={hair} />
        <path d="M10 24c-2 6-1 14 2 16M38 24c2 6 1 14-2 16" stroke={hair} strokeWidth="6" strokeLinecap="round" />
        <path d="M14 26c2-5 16-5 20 0" fill={skin} />
      </svg>
    );
  }
  if (styleId === "f_high_bun" || styleId === "f_braided_updo" || styleId === "f_half_bun") {
    return (
      <svg {...common}>
        {faceLow}
        <circle cx="24" cy="20" r="11" fill={hair} />
        <circle cx="24" cy="8" r={styleId === "f_half_bun" ? 4.5 : 5.5} fill={hair} />
        {styleId === "f_half_bun" ? (
          <path d="M12 28c1 8 4 12 12 12s11-4 12-12" fill={hair} />
        ) : null}
        <path d="M14 26c2-5 16-5 20 0" fill={skin} />
      </svg>
    );
  }
  if (styleId === "f_side_braid") {
    return (
      <svg {...common}>
        {faceLow}
        <path d="M12 20c1-10 23-10 24 0" fill={hair} />
        <circle cx="34" cy="22" r="4" fill={hair} />
        <circle cx="36" cy="30" r="3.5" fill={hair} />
        <circle cx="35" cy="37" r="3" fill={hair} />
        <path d="M14 26c2-5 16-5 20 0" fill={skin} />
      </svg>
    );
  }
  if (
    styleId === "f_long_bangs" ||
    styleId === "f_long_waves" ||
    styleId === "f_long_center" ||
    styleId === "f_long_blunt" ||
    styleId === "f_layered"
  ) {
    return (
      <svg {...common}>
        <circle cx="24" cy="22" r="10.5" fill={skin} />
        <path d="M11 18c1-11 25-11 26 0v22c-4 2-8 3-13 3s-9-1-13-3V18Z" fill={hair} />
        <path d="M13 20c2-7 20-7 22 0" fill={skin} />
      </svg>
    );
  }
  // bob family
  return (
    <svg {...common}>
      {face}
      <path
        d="M10 22c1-12 27-12 28 0v10c0 4-4 7-10 7h-8c-6 0-10-3-10-7V22Z"
        fill={hair}
      />
      <path d="M12 24c2-8 22-8 24 0" fill={skin} />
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
