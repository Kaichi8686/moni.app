import { notFound } from "next/navigation";
import { SubmittedMissionsPreviewClient } from "./SubmittedMissionsPreviewClient";

/** 「提出したミッション」の見た目確認用（本番では出さない） */
export default function SubmittedMissionsPreviewPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return <SubmittedMissionsPreviewClient />;
}
