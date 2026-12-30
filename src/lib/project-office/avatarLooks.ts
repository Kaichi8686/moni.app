import type { AvatarLook } from "@/lib/project-office/types";

export type AvatarOption = {
  id: string;
  labelJa: string;
  labelEn: string;
  /** CSS color or pattern key used by the renderer */
  swatch?: string;
  /** がんばりで解放される服の条件。無ければだれでも選べる */
  unlock?: { type: "streak"; days: number } | { type: "award" };
};

/** 参考チャート：男性16種 + 女性16種 */
export const HAIR_STYLES: AvatarOption[] = [
  // —— 男性 16 ——
  { id: "m_messy", labelJa: "メンズ・くせ毛", labelEn: "Messy crop" },
  { id: "m_center_part", labelJa: "メンズ・センター", labelEn: "Center part" },
  { id: "m_bowl", labelJa: "メンズ・マッシュ", labelEn: "Bowl cut" },
  { id: "m_spiky", labelJa: "メンズ・スパイキー", labelEn: "Spiky" },
  { id: "m_wavy", labelJa: "メンズ・ウェーブ", labelEn: "Wavy" },
  { id: "m_curtain", labelJa: "メンズ・カーテン", labelEn: "Curtain" },
  { id: "m_side_sweep", labelJa: "メンズ・サイド", labelEn: "Side sweep" },
  { id: "m_crop", labelJa: "メンズ・クロップ", labelEn: "Textured crop" },
  { id: "m_buzz", labelJa: "メンズ・ベリーショート", labelEn: "Buzz" },
  { id: "m_mushroom", labelJa: "メンズ・ソフトマッシュ", labelEn: "Soft mushroom" },
  { id: "m_formal_part", labelJa: "メンズ・フォーマル", labelEn: "Formal part" },
  { id: "m_split_fringe", labelJa: "メンズ・分け前髪", labelEn: "Split fringe" },
  { id: "m_curly", labelJa: "メンズ・カール", labelEn: "Curly" },
  { id: "m_textured", labelJa: "メンズ・テクスチャ", labelEn: "Textured fringe" },
  { id: "m_fauxhawk", labelJa: "メンズ・フォアホーク", labelEn: "Fauxhawk" },
  { id: "m_schoolboy", labelJa: "メンズ・スクール", labelEn: "Schoolboy" },
  // —— 女性 16 ——
  { id: "f_long_bangs", labelJa: "ロング・ぱっつん", labelEn: "Long + bangs" },
  { id: "f_shoulder_bob", labelJa: "ショルダーボブ", labelEn: "Shoulder bob" },
  { id: "f_blunt_bob", labelJa: "ショートボブ", labelEn: "Blunt bob" },
  { id: "f_long_waves", labelJa: "ロングウェーブ", labelEn: "Long waves" },
  { id: "f_ponytail", labelJa: "ポニーテール", labelEn: "Ponytail" },
  { id: "f_pigtails", labelJa: "ツインテール", labelEn: "Pigtails" },
  { id: "f_aline_bob", labelJa: "Aラインボブ", labelEn: "A-line bob" },
  { id: "f_side_braid", labelJa: "サイド三つ編み", labelEn: "Side braid" },
  { id: "f_high_bun", labelJa: "おだんご", labelEn: "High bun" },
  { id: "f_braided_updo", labelJa: "まとめ髪", labelEn: "Braided updo" },
  { id: "f_wavy_bob", labelJa: "ウェーブボブ", labelEn: "Wavy bob" },
  { id: "f_long_center", labelJa: "ロング・センター", labelEn: "Long center" },
  { id: "f_half_bun", labelJa: "ハーフアップ", labelEn: "Half bun" },
  { id: "f_long_blunt", labelJa: "ロング・厚ぱっつん", labelEn: "Long blunt" },
  { id: "f_layered", labelJa: "レイヤーロング", labelEn: "Layered" },
  { id: "f_inward_curl", labelJa: "内巻きボブ", labelEn: "Inward curl" },
];

/** 旧ID → チャート新ID（保存データ互換） */
export const HAIR_STYLE_ALIASES: Record<string, string> = {
  short: "m_messy",
  bob: "f_blunt_bob",
  long: "f_long_center",
  spiky: "m_spiky",
  curly: "m_curly",
  bun: "f_high_bun",
};

export function resolveHairStyleId(id: string): string {
  if (HAIR_STYLES.some((s) => s.id === id)) return id;
  return HAIR_STYLE_ALIASES[id] ?? "m_messy";
}

export const HAIR_COLORS: AvatarOption[] = [
  { id: "black", labelJa: "黒", labelEn: "Black", swatch: "#1f1a17" },
  { id: "brown", labelJa: "茶", labelEn: "Brown", swatch: "#5c3a21" },
  { id: "blonde", labelJa: "金", labelEn: "Blonde", swatch: "#c9a227" },
  { id: "auburn", labelJa: "赤茶", labelEn: "Auburn", swatch: "#8b3a2a" },
  { id: "ash", labelJa: "アッシュ", labelEn: "Ash", swatch: "#6b7280" },
  { id: "blue", labelJa: "青", labelEn: "Blue", swatch: "#3b82f6" },
];

export const SKIN_TONES: AvatarOption[] = [
  { id: "fair", labelJa: "明るい", labelEn: "Fair", swatch: "#f3d2b5" },
  { id: "light", labelJa: "ライト", labelEn: "Light", swatch: "#e8b98a" },
  { id: "medium", labelJa: "ミディアム", labelEn: "Medium", swatch: "#c68642" },
  { id: "tan", labelJa: "タン", labelEn: "Tan", swatch: "#a86838" },
  { id: "deep", labelJa: "ディープ", labelEn: "Deep", swatch: "#6d4224" },
];

/** 参考図どおりの8顔型（髪型は別選択肢） */
export const FACE_SHAPES: AvatarOption[] = [
  { id: "round", labelJa: "丸顔", labelEn: "Round" },
  { id: "oval", labelJa: "卵型", labelEn: "Oval" },
  { id: "square", labelJa: "四角顔", labelEn: "Square" },
  { id: "heart", labelJa: "ハート型", labelEn: "Heart" },
  { id: "long", labelJa: "面長", labelEn: "Long" },
  { id: "triangle", labelJa: "三角顔", labelEn: "Triangle" },
  { id: "diamond", labelJa: "ひし形", labelEn: "Diamond" },
  { id: "plump", labelJa: "ふっくら顔", labelEn: "Plump" },
];

export const EYE_STYLES: AvatarOption[] = [
  { id: "round", labelJa: "まるい", labelEn: "Round" },
  { id: "almond", labelJa: "アーモンド", labelEn: "Almond" },
  { id: "sleepy", labelJa: "眠そう", labelEn: "Sleepy" },
  { id: "sharp", labelJa: "シャープ", labelEn: "Sharp" },
];

export const NOSE_STYLES: AvatarOption[] = [
  { id: "small", labelJa: "小さめ", labelEn: "Small" },
  { id: "button", labelJa: "ボタン", labelEn: "Button" },
  { id: "straight", labelJa: "ストレート", labelEn: "Straight" },
];

export const MOUTH_STYLES: AvatarOption[] = [
  { id: "smile", labelJa: "スマイル", labelEn: "Smile" },
  { id: "neutral", labelJa: "ニュートラル", labelEn: "Neutral" },
  { id: "grin", labelJa: "にっこり", labelEn: "Grin" },
  { id: "open", labelJa: "おー", labelEn: "Open" },
];

export const CLOTHES_STYLES: AvatarOption[] = [
  { id: "tee_coral", labelJa: "コーラルT", labelEn: "Coral tee", swatch: "#f97316" },
  { id: "tee_teal", labelJa: "ティールT", labelEn: "Teal tee", swatch: "#0d9488" },
  { id: "shirt_navy", labelJa: "ネイビーシャツ", labelEn: "Navy shirt", swatch: "#1e3a5f" },
  { id: "hoodie_olive", labelJa: "オリーブパーカー", labelEn: "Olive hoodie", swatch: "#556b2f" },
  { id: "sweater_cream", labelJa: "クリームセーター", labelEn: "Cream sweater", swatch: "#f5e6c8" },
  // —— ごほうび（形は id の hoodie / sweater / shirt で決まる） ——
  { id: "hoodie_flame", labelJa: "炎のパーカー", labelEn: "Flame hoodie", swatch: "#dc2626", unlock: { type: "streak", days: 3 } },
  { id: "sweater_sakura", labelJa: "桜セーター", labelEn: "Sakura sweater", swatch: "#f472b6", unlock: { type: "streak", days: 7 } },
  { id: "hoodie_galaxy", labelJa: "銀河パーカー", labelEn: "Galaxy hoodie", swatch: "#6d28d9", unlock: { type: "streak", days: 14 } },
  { id: "sweater_midnight", labelJa: "漆黒セーター", labelEn: "Midnight sweater", swatch: "#18181b", unlock: { type: "streak", days: 30 } },
  { id: "shirt_award", labelJa: "金のシャツ", labelEn: "Golden shirt", swatch: "#eab308", unlock: { type: "award" } },
];

export const PANTS_STYLES: AvatarOption[] = [
  { id: "jeans", labelJa: "ジーンズ", labelEn: "Jeans", swatch: "#3b5998" },
  { id: "chinos", labelJa: "チノ", labelEn: "Chinos", swatch: "#b08968" },
  { id: "black", labelJa: "ブラック", labelEn: "Black", swatch: "#1f2937" },
  { id: "khaki", labelJa: "カーキ", labelEn: "Khaki", swatch: "#8a9a5b" },
  { id: "slate", labelJa: "スレート", labelEn: "Slate", swatch: "#64748b" },
];

export const DEFAULT_AVATAR_LOOK: AvatarLook = {
  hair: "m_messy",
  hairColor: "brown",
  skin: "light",
  faceShape: "round",
  eyes: "round",
  nose: "small",
  mouth: "smile",
  clothes: "tee_coral",
  pants: "jeans",
};

function pickId(value: unknown, options: AvatarOption[], fallback: string): string {
  if (typeof value !== "string") return fallback;
  return options.some((o) => o.id === value) ? value : fallback;
}

function pickHairId(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_AVATAR_LOOK.hair;
  if (HAIR_STYLES.some((o) => o.id === value)) return value;
  const aliased = HAIR_STYLE_ALIASES[value];
  if (aliased) return aliased;
  return DEFAULT_AVATAR_LOOK.hair;
}

export function normalizeAvatarLook(raw: unknown): AvatarLook {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    hair: pickHairId(obj.hair),
    hairColor: pickId(obj.hairColor, HAIR_COLORS, DEFAULT_AVATAR_LOOK.hairColor),
    skin: pickId(obj.skin, SKIN_TONES, DEFAULT_AVATAR_LOOK.skin),
    faceShape: pickId(obj.faceShape, FACE_SHAPES, DEFAULT_AVATAR_LOOK.faceShape),
    eyes: pickId(obj.eyes, EYE_STYLES, DEFAULT_AVATAR_LOOK.eyes),
    nose: pickId(obj.nose, NOSE_STYLES, DEFAULT_AVATAR_LOOK.nose),
    mouth: pickId(obj.mouth, MOUTH_STYLES, DEFAULT_AVATAR_LOOK.mouth),
    clothes: pickId(obj.clothes, CLOTHES_STYLES, DEFAULT_AVATAR_LOOK.clothes),
    pants: pickId(obj.pants, PANTS_STYLES, DEFAULT_AVATAR_LOOK.pants),
  };
}

export function skinHex(look: AvatarLook): string {
  return SKIN_TONES.find((s) => s.id === look.skin)?.swatch ?? "#e8b98a";
}

export function hairHex(look: AvatarLook): string {
  return HAIR_COLORS.find((s) => s.id === look.hairColor)?.swatch ?? "#5c3a21";
}

export function clothesHex(look: AvatarLook): string {
  return CLOTHES_STYLES.find((s) => s.id === look.clothes)?.swatch ?? "#f97316";
}

export function pantsHex(look: AvatarLook): string {
  return PANTS_STYLES.find((s) => s.id === look.pants)?.swatch ?? "#3b5998";
}
