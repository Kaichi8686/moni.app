import type { AvatarLook } from "@/lib/project-office/types";

export type AvatarOption = {
  id: string;
  labelJa: string;
  labelEn: string;
  /** CSS color or pattern key used by the renderer */
  swatch?: string;
};

export const HAIR_STYLES: AvatarOption[] = [
  { id: "short", labelJa: "ショート", labelEn: "Short" },
  { id: "bob", labelJa: "ボブ", labelEn: "Bob" },
  { id: "long", labelJa: "ロング", labelEn: "Long" },
  { id: "spiky", labelJa: "スパイキー", labelEn: "Spiky" },
  { id: "curly", labelJa: "カール", labelEn: "Curly" },
  { id: "bun", labelJa: "おだんご", labelEn: "Bun" },
];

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
];

export const PANTS_STYLES: AvatarOption[] = [
  { id: "jeans", labelJa: "ジーンズ", labelEn: "Jeans", swatch: "#3b5998" },
  { id: "chinos", labelJa: "チノ", labelEn: "Chinos", swatch: "#b08968" },
  { id: "black", labelJa: "ブラック", labelEn: "Black", swatch: "#1f2937" },
  { id: "khaki", labelJa: "カーキ", labelEn: "Khaki", swatch: "#8a9a5b" },
  { id: "slate", labelJa: "スレート", labelEn: "Slate", swatch: "#64748b" },
];

export const DEFAULT_AVATAR_LOOK: AvatarLook = {
  hair: "short",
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

export function normalizeAvatarLook(raw: unknown): AvatarLook {
  const obj = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  return {
    hair: pickId(obj.hair, HAIR_STYLES, DEFAULT_AVATAR_LOOK.hair),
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
