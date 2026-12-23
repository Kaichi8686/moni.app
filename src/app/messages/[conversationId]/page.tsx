import { Suspense } from "react";
import { ConversationSlideIn } from "@/app/messages/_components/ConversationSlideIn";
import { ConversationView } from "@/app/messages/_components/ConversationView";
import { ConversationSkeleton } from "@/components/ui/Skeleton";

type Props = { params: Promise<{ conversationId: string }> };

function ConversationRoute({ conversationId }: { conversationId: string }) {
  return (
    <ConversationSlideIn>
      <Suspense fallback={<ConversationSkeleton className="!bg-white" />}>
        <ConversationView conversationId={conversationId} />
      </Suspense>
    </ConversationSlideIn>
  );
}

export default async function ConversationPage({ params }: Props) {
  const { conversationId } = await params;
  return (
    <Suspense fallback={null}>
      <ConversationRoute conversationId={conversationId} />
    </Suspense>
  );
}
