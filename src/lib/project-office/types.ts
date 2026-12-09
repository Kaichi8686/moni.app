export type AvatarLook = {
  hair: string;
  hairColor: string;
  skin: string;
  /** 丸顔 / 卵型 / 四角顔 / ハート型 / 面長 / 三角顔 / ひし形 / ふっくら顔 */
  faceShape: string;
  eyes: string;
  nose: string;
  mouth: string;
  clothes: string;
  pants: string;
};

export type OfficeItemId =
  | "plant_small"
  | "plant_large"
  | "coffee_machine"
  | "desk_lamp"
  | "sofa"
  | "whiteboard"
  | "water_cooler"
  | "bookshelf"
  | "rug"
  | "aquarium";

export type PlacedOfficeItem = {
  id: string;
  itemId: OfficeItemId;
  x: number;
  y: number;
};

export type ProjectOfficeState = {
  projectId: string;
  /** 使える残高ポイント */
  points: number;
  /** 累計獲得ポイント（拡張レベル計算用） */
  totalEarned: number;
  expansionLevel: number;
  purchasedItems: OfficeItemId[];
  placedItems: PlacedOfficeItem[];
  updatedAt: string;
};

export type OfficePresenceMeta = {
  userId: string;
  displayName: string;
  avatarLook: AvatarLook;
  x: number;
  y: number;
  facing: "down" | "up" | "left" | "right";
  /** 全画面オフィスに入っているか（観察のみは false） */
  controlling: boolean;
  updatedAt: number;
};

export type OfficeShopItem = {
  id: OfficeItemId;
  nameJa: string;
  nameEn: string;
  descriptionJa: string;
  descriptionEn: string;
  cost: number;
  /** 配置に必要な最低拡張レベル */
  minLevel: number;
  emoji: string;
};

export type ExpansionStage = {
  level: number;
  nameJa: string;
  nameEn: string;
  pointsRequired: number;
  /** フロアグリッド幅（タイル数） */
  width: number;
  /** フロアグリッド高さ（タイル数） */
  height: number;
};
