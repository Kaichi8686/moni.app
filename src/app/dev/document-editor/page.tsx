import { notFound } from "next/navigation";
import { DocumentEditorPreviewClient } from "./DocumentEditorPreviewClient";

/** Local visual QA for the document editor (disabled in production). */
export default function DocumentEditorPreviewPage() {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }
  return <DocumentEditorPreviewClient />;
}
