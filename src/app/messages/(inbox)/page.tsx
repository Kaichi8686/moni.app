/**
 * Inbox は layout の MessagesShell が描画する。
 *
 * 静的ページにしない（force-dynamic を外さない）こと。静的だと、`/messages?project=…` を
 * 直接読み込んだとき（再読込・PWA 復帰など）に Next（16.2 系で確認）が、クエリなしの
 * `/messages` の行き先を `?project=…` 付きとしてキャッシュする。その結果、プロフィール側の
 * メッセージを開くとプロジェクト側へ飛んでしまう。
 */
export const dynamic = "force-dynamic";

export default function MessagesPage() {
  return null;
}
