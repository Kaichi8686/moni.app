import { MessagesShell } from "@/app/messages/_components/MessagesShell";

/** メッセージ: 他タブと同じドキュメントフローで描画する。
 *  `fixed inset-0` だと iOS Safari が layout viewport を縮めたままにし、
 *  `position:fixed; bottom:0` のタブバーが画面途中に浮いて下に空白ができる。
 *  会話は shell 内で inbox の上に重ねてスライドインする。 */
export default function MessagesLayout({ children }: { children: React.ReactNode }) {
  return <MessagesShell>{children}</MessagesShell>;
}
