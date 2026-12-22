export type RootFragmentGroup = "place" | "scene" | "act";

export type RootFragment = {
  id: string;
  label: string;
  group: RootFragmentGroup;
};

/** マス①の言葉の断片。固定データ。生成しない。 */
export const ROOT_FRAGMENTS: RootFragment[] = [
  { id: "place-seaside", label: "海辺の町", group: "place" },
  { id: "place-workshop", label: "小さな工房", group: "place" },
  { id: "place-home", label: "実家の近く", group: "place" },
  { id: "place-world", label: "世界のどこか", group: "place" },
  { id: "place-family", label: "家族", group: "place" },
  { id: "place-children", label: "子どもたち", group: "place" },
  { id: "place-past-self", label: "昔の自分", group: "place" },
  { id: "place-locals", label: "地元の人", group: "place" },
  { id: "place-friends", label: "仲間", group: "place" },
  { id: "scene-coffee", label: "朝のコーヒー", group: "scene" },
  { id: "scene-laugh", label: "誰かの笑い声", group: "scene" },
  { id: "scene-applause", label: "拍手", group: "scene" },
  { id: "scene-night", label: "静かな夜", group: "scene" },
  { id: "scene-free-time", label: "自由な時間", group: "scene" },
  { id: "act-teach", label: "教える", group: "act" },
  { id: "act-make", label: "作る", group: "act" },
  { id: "act-travel", label: "旅", group: "act" },
  { id: "act-listen", label: "聴く", group: "act" },
  { id: "act-arrange", label: "整える", group: "act" },
  { id: "act-convey", label: "伝える", group: "act" },
];

export const ROOT_FRAGMENT_BY_ID = new Map(ROOT_FRAGMENTS.map((fragment) => [fragment.id, fragment]));
