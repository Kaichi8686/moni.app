import { notFound } from "next/navigation";
import { FeatureRoutePreviewClient } from "./FeatureRoutePreviewClient";

export const metadata = {
  title: "機能の路線変更シミュレーション | moni",
};

/** 本番データには保存しない確認用。本番では出さない。 */
export default function FeatureRoutePreviewPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return <FeatureRoutePreviewClient />;
}
