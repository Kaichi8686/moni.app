import { Suspense } from "react";
import { ConversationSlideIn } from "@/app/messages/_components/ConversationSlideIn";
import { ConversationView } from "@/app/messages/_components/ConversationView";
import { ConversationSkeleton } from "@/components/ui/Skeleton";

type Props = { params: Promise<{ conversationId: string }> };

export default async function ConversationPage({ params }: Props) {
  const { conversationId } = await params;
  return (
    <Suspense
      fallback={
        <div className="flex h-[100dvh] max-h-[100dvh] min-h-0 flex-col overflow-hidden bg-[#ffffff]">
          <ConversationSkeleton />
        </div>
      }
    >
      <ConversationSlideIn>
        <ConversationView conversationId={conversationId} />
      </ConversationSlideIn>
    </Suspense>
  );
}
