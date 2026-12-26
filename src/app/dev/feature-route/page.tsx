import { notFound } from "next/navigation";
import { FeatureRoutePreviewClient } from "./FeatureRoutePreviewClient";

export const metadata = {
  title: "機能の路線変更シミュレーション | moni",
};

/** 本番データには保存しない確認用。本番ドメインでは出さない。プレビューでは確認できる。 */
export default function FeatureRoutePreviewPage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  if (process.env.NODE_ENV === "production" && process.env.VERCEL_ENV !== "preview") notFound();
  return <FeatureRoutePreviewClient />;
}
