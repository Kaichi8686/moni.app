import type { ExpansionStage, OfficeItemId } from "@/lib/project-office/types";

/**
 * 家具ごとの置き場所（部屋の中心が原点、奥の壁が -z）。
 * 中央はアバターが歩けるように空け、家具は壁ぎわや机の上に置く。
 */
export type FurnitureSlot = {
  position: [number, number, number];
  rotationY: number;
};

/** 机の位置（倉庫は StarterDesk、レベル1以上は作り付けの左の机） */
export function deskForStage(stage: ExpansionStage) {
  const hw = stage.width / 2;
  const hd = stage.height / 2;
  if (stage.level <= 0) {
    return { x: -hw * 0.45, z: -hd + 0.6, topY: 0.66, halfW: 1.0 };
  }
  return { x: -hw + 1.2, z: -hd + 0.9, topY: 0.625, halfW: 0.7 };
}

export function furnitureSlot(
  itemId: OfficeItemId,
  stage: ExpansionStage,
): FurnitureSlot {
  const hw = stage.width / 2;
  const hd = stage.height / 2;
  const warehouse = stage.level <= 0;
  const desk = deskForStage(stage);
  const shelfX = warehouse ? 0.6 : 0;
  const toRoom = -Math.PI / 2;
  const fromLeft = Math.PI / 2;

  switch (itemId) {
    case "desk_lamp":
      return {
        position: [desk.x - desk.halfW + 0.3, desk.topY, desk.z - 0.12],
        rotationY: 0.4,
      };
    case "plant_small":
      return {
        position: [desk.x + desk.halfW + 0.35, 0, -hd + 0.4],
        rotationY: 0,
      };
    case "bookshelf":
      return { position: [shelfX, 0, -hd + 0.27], rotationY: 0 };
    case "plant_large":
      return { position: [shelfX + 1.0, 0, -hd + 0.4], rotationY: 0 };
    case "coffee_machine":
      return { position: [hw - 0.4, 0, -hd + 1.9], rotationY: toRoom };
    case "water_cooler":
      return { position: [hw - 0.36, 0, -hd + 3.0], rotationY: toRoom };
    case "aquarium":
      return { position: [hw - 0.38, 0, hd - 0.9], rotationY: toRoom };
    case "whiteboard":
      return { position: [-hw + 0.38, 0, -hd + 2.25], rotationY: fromLeft };
    case "sofa":
      return { position: [-hw + 0.5, 0, hd - 1.3], rotationY: fromLeft };
    case "rug":
      return { position: [0.3, 0, 0.6], rotationY: 0 };
    default:
      return { position: [0, 0, 0], rotationY: 0 };
  }
}
