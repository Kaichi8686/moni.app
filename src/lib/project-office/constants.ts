import type { ExpansionStage, OfficeShopItem } from "@/lib/project-office/types";

/** 課題完了で付与するポイント */
export const OFFICE_POINTS_ISSUE_DONE = 10;
/** ロードマップステップ達成で付与するポイント */
export const OFFICE_POINTS_ROADMAP_ACHIEVED = 50;

export const OFFICE_TILE_PX = 48;

export const EXPANSION_STAGES: ExpansionStage[] = [
  {
    level: 0,
    nameJa: "倉庫",
    nameEn: "Warehouse",
    pointsRequired: 0,
    width: 8,
    height: 6,
  },
  {
    level: 1,
    nameJa: "小さなオフィス",
    nameEn: "Small office",
    pointsRequired: 80,
    width: 10,
    height: 8,
  },
  {
    level: 2,
    nameJa: "スタンダードオフィス",
    nameEn: "Standard office",
    pointsRequired: 220,
    width: 12,
    height: 10,
  },
  {
    level: 3,
    nameJa: "拡張オフィス",
    nameEn: "Expanded office",
    pointsRequired: 450,
    width: 14,
    height: 11,
  },
  {
    level: 4,
    nameJa: "プレミアムオフィス",
    nameEn: "Premium office",
    pointsRequired: 800,
    width: 16,
    height: 12,
  },
];

export const OFFICE_SHOP_CATALOG: OfficeShopItem[] = [
  {
    id: "plant_small",
    nameJa: "観葉植物",
    nameEn: "Plant",
    descriptionJa: "デスク脇に置ける小さな植物",
    descriptionEn: "A small plant for the desk corner",
    cost: 30,
    minLevel: 0,
    emoji: "🌿",
  },
  {
    id: "desk_lamp",
    nameJa: "デスクランプ",
    nameEn: "Desk lamp",
    descriptionJa: "作業スペースを明るくするランプ",
    descriptionEn: "A lamp that brightens the work area",
    cost: 45,
    minLevel: 0,
    emoji: "💡",
  },
  {
    id: "coffee_machine",
    nameJa: "コーヒーマシン",
    nameEn: "Coffee machine",
    descriptionJa: "チームの休憩を支えるマシン",
    descriptionEn: "A machine that fuels team breaks",
    cost: 120,
    minLevel: 1,
    emoji: "☕",
  },
  {
    id: "water_cooler",
    nameJa: "ウォーターサーバー",
    nameEn: "Water cooler",
    descriptionJa: "立ち話が生まれやすいコーナー",
    descriptionEn: "A corner that invites quick chats",
    cost: 90,
    minLevel: 1,
    emoji: "💧",
  },
  {
    id: "bookshelf",
    nameJa: "本棚",
    nameEn: "Bookshelf",
    descriptionJa: "資料や本を並べられる棚",
    descriptionEn: "A shelf for docs and books",
    cost: 100,
    minLevel: 1,
    emoji: "📚",
  },
  {
    id: "rug",
    nameJa: "ラグ",
    nameEn: "Rug",
    descriptionJa: "床に温かみを足すラグ",
    descriptionEn: "A rug that warms up the floor",
    cost: 60,
    minLevel: 1,
    emoji: "🟫",
  },
  {
    id: "whiteboard",
    nameJa: "ホワイトボード",
    nameEn: "Whiteboard",
    descriptionJa: "アイデアを書き出せるボード",
    descriptionEn: "A board for sketching ideas",
    cost: 140,
    minLevel: 2,
    emoji: "🧾",
  },
  {
    id: "plant_large",
    nameJa: "大きな植物",
    nameEn: "Large plant",
    descriptionJa: "空間の印象を変える大きな鉢植え",
    descriptionEn: "A large planter that changes the room",
    cost: 150,
    minLevel: 2,
    emoji: "🪴",
  },
  {
    id: "sofa",
    nameJa: "ソファ",
    nameEn: "Sofa",
    descriptionJa: "くつろぎのミーティングコーナー",
    descriptionEn: "A lounge corner for casual talks",
    cost: 220,
    minLevel: 3,
    emoji: "🛋️",
  },
  {
    id: "aquarium",
    nameJa: "水槽",
    nameEn: "Aquarium",
    descriptionJa: "オフィスのシンボルになる水槽",
    descriptionEn: "An aquarium that becomes the office symbol",
    cost: 280,
    minLevel: 3,
    emoji: "🐠",
  },
];

export const LOCAL_OFFICE_KEY = "moni.projectOffice.v1";
export const LOCAL_AVATAR_LOOK_KEY = "moni.avatarLook.v1";

/** 倉庫の建築アニメーションの長さ（秒）。最後の部品が置かれるまで */
export const WAREHOUSE_BUILD_SECONDS = 3.75;
