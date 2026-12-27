"use client";

import { useMemo, useState } from "react";
import { ProjectGoogleDocsShell } from "@/components/projects/ProjectGoogleDocsShell";
import { wordCountFromDocContent } from "@/lib/projects/documents";

const DOC_ID = "preview-doc";

export function DocumentEditorPreviewClient() {
  const [title, setTitle] = useState("無題のドキュメント");
  const [content, setContent] = useState("");
  const documents = useMemo(() => [{ id: DOC_ID, content }], [content]);

  return (
    <main className="flex h-dvh w-full flex-col bg-white">
      <ProjectGoogleDocsShell
        activeDocId={DOC_ID}
        documents={documents}
        docTitle={title}
        onDocTitleChange={setTitle}
        onDocContentChange={setContent}
        onSave={(payload) => {
          setTitle(payload.title);
          setContent(payload.content);
        }}
        autoSave
        wordCount={wordCountFromDocContent(content)}
        updatedByLabel="プレビュー"
        hideSidebar
        fullscreen
        appearance="paper"
      />
    </main>
  );
}
