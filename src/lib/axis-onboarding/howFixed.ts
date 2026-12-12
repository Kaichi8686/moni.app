import type { AxisWhatForm } from "@/lib/axis-onboarding/types";
import { CONTRIBUTION_WORDS } from "@/lib/why/words";

export type HowMethod = {
  id: string;
  form: AxisWhatForm;
  label: string;
  minutes: string;
  difficulty: string;
  needs: string;
  cost: string;
  approach: "self" | "tool" | "people" | "ready";
  steps: string[];
  contributionHints: string[];
  source: string;
  retrievedAt: string;
  dummy: boolean;
};

export const HOW_PROCESS: Record<
  AxisWhatForm,
  { stageId: string; label: string; stages: string[] }
> = {
  app: {
    stageId: "app_proto",
    label: "アプリ・ソフト",
    stages: ["企画", "画面設計", "試作（ノーコード可）", "実装", "試す", "公開"],
  },
  object: {
    stageId: "object_proto",
    label: "モノ",
    stages: ["企画", "要件整理", "設計", "試作品", "試験", "量産・販売"],
  },
  place: {
    stageId: "place_proto",
    label: "場",
    stages: ["企画", "場所・仕組みの設計", "小さく試す", "運営の型づくり", "開始"],
  },
  system: {
    stageId: "system_proto",
    label: "仕組み・サービス",
    stages: ["企画", "提供方法の設計", "手作業で試す", "仕組み化", "開始"],
  },
};

export const HOW_METHODS: HowMethod[] = [
  {
    id: "app_nocode",
    form: "app",
    label: "ノーコードで画面を1枚つくる",
    minutes: "1〜3時間",
    difficulty: "やさしい",
    needs: "PC、Glide / Softr など",
    cost: "無料枠あり",
    approach: "tool",
    steps: [
      "いちばん大事な画面を1つ決める",
      "テンプレから新規プロジェクトを作る",
      "ボタンと文言だけ自分の言葉に直す",
      "スマホで自分に送って触る",
    ],
    contributionHints: ["make", "arrange"],
    source: "Glide / Softr 公式ドキュメント",
    retrievedAt: "2026-12-13",
    dummy: false,
  },
  {
    id: "app_paper",
    form: "app",
    label: "紙の画面で試す",
    minutes: "30〜60分",
    difficulty: "やさしい",
    needs: "紙とペン",
    cost: "ほぼ無料",
    approach: "self",
    steps: [
      "画面を3枚まで紙に描く",
      "知人1人に「この順で使って」と渡す",
      "つまずいたところをメモする",
      "次に直す1点だけ決める",
    ],
    contributionHints: ["draw", "listen"],
    source: "ペーパープロトタイプ（一般手法）",
    retrievedAt: "2026-12-13",
    dummy: false,
  },
  {
    id: "app_ask_dev",
    form: "app",
    label: "詳しい人に壁打ちする",
    minutes: "30分",
    difficulty: "ふつう",
    needs: "相談相手",
    cost: "無料〜",
    approach: "people",
    steps: [
      "作りたい画面を1文で書く",
      "「最初の試作は何が現実的か」を聞く",
      "候補ツールを1つに絞る",
      "次の一手の期限を決める",
    ],
    contributionHints: ["listen", "convey"],
    source: "一般的なメンタリング手法",
    retrievedAt: "2026-12-13",
    dummy: false,
  },
  {
    id: "object_mock",
    form: "object",
    label: "段ボールや紙で形を作る",
    minutes: "1〜2時間",
    difficulty: "やさしい",
    needs: "工作材料",
    cost: "数百円〜",
    approach: "self",
    steps: [
      "手に取る大きさだけ決める",
      "粗く組み立てる",
      "想定ユーザーに持ってもらう",
      "持ちにくさを1つ直す",
    ],
    contributionHints: ["make", "draw"],
    source: "ラピッドプロトタイピング（一般手法）",
    retrievedAt: "2026-12-13",
    dummy: false,
  },
  {
    id: "object_buy",
    form: "object",
    label: "近い既製品を買って改造する",
    minutes: "半日",
    difficulty: "ふつう",
    needs: "既製品",
    cost: "商品代",
    approach: "ready",
    steps: [
      "近い商品を1つ買う／借りる",
      "何が足りないかメモする",
      "シールや説明書きだけ足す",
      "使う場面を写真に残す",
    ],
    contributionHints: ["arrange", "research"],
    source: "既存品リサーチ（一般手法）",
    retrievedAt: "2026-12-13",
    dummy: false,
  },
  {
    id: "place_pop",
    form: "place",
    label: "1回だけの小さな集まりを開く",
    minutes: "半日〜1日",
    difficulty: "ふつう",
    needs: "場所、案内文",
    cost: "会場代〜無料",
    approach: "self",
    steps: [
      "人数を3〜5人に絞る",
      "場所と日時を決める",
      "案内を送る",
      "終わったら「次も来たいか」だけ聞く",
    ],
    contributionHints: ["connect", "convey"],
    source: "ポップアップ／試験開催（一般手法）",
    retrievedAt: "2026-12-13",
    dummy: false,
  },
  {
    id: "place_borrow",
    form: "place",
    label: "既存の場に乗せて試す",
    minutes: "数日",
    difficulty: "ふつう",
    needs: "協力者",
    cost: "無料〜",
    approach: "people",
    steps: [
      "近い場の主催者に声をかける",
      "30分の枠をもらう",
      "自分の企画を短くやる",
      "反応をメモする",
    ],
    contributionHints: ["connect", "listen"],
    source: "既存コミュニティ連携（一般手法）",
    retrievedAt: "2026-12-13",
    dummy: false,
  },
  {
    id: "system_manual",
    form: "system",
    label: "手作業で1件だけ回す",
    minutes: "1〜3時間",
    difficulty: "やさしい",
    needs: "スプレッドシート等",
    cost: "無料",
    approach: "self",
    steps: [
      "提供の流れを5ステップ以内で書く",
      "1人分だけ手でやってみる",
      "つまずきをメモする",
      "自動化する前に残す手順を決める",
    ],
    contributionHints: ["arrange", "teach"],
    source: "マニュアル運用からの仕組み化（一般手法）",
    retrievedAt: "2026-12-13",
    dummy: false,
  },
  {
    id: "system_form",
    form: "system",
    label: "受付フォームだけ先に置く",
    minutes: "1時間",
    difficulty: "やさしい",
    needs: "Google フォーム等",
    cost: "無料",
    approach: "tool",
    steps: [
      "聞きたいことを3問に絞る",
      "フォームを公開する",
      "知人に1回入れてもらう",
      "回答を見て次の一手を決める",
    ],
    contributionHints: ["convey", "arrange"],
    source: "Google フォーム",
    retrievedAt: "2026-12-13",
    dummy: false,
  },
];

export function methodsForForm(form: AxisWhatForm): HowMethod[] {
  return HOW_METHODS.filter((m) => m.form === form && !m.dummy);
}

export function contributionLabel(id: string | null | undefined): string | null {
  if (!id) return null;
  return CONTRIBUTION_WORDS.find((w) => w.id === id)?.label ?? null;
}
