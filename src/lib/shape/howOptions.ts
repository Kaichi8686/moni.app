import type { WhyOption } from "@/lib/why/types";

/** How のやり方の流儀（最大2） */
export const HOW_STYLE_OPTIONS: Array<WhyOption & { scene: string }> = [
  { id: "steady", label: "丁寧に積み上げる", scene: "一度に飛ばず、層を重ねる" },
  { id: "iterate", label: "速く試して直す", scene: "小さく出して、すぐ直す" },
  { id: "joy", label: "楽しさを大事にする", scene: "続く理由に、楽しさを残す" },
  { id: "persist", label: "粘り強く続ける", scene: "すぐに結果が出なくても進む" },
  { id: "support", label: "目立たず支える", scene: "前に立つ人の、後ろを固める" },
  { id: "involve", label: "人を巻き込む", scene: "一人で抱えず、席を増やす" },
  { id: "measure", label: "数字で確かめる", scene: "感覚だけに頼らない" },
  { id: "prototype", label: "手で作って見せる", scene: "言葉より、触れるものを先に" },
];

export const HOW_PROMPTS = {
  intro_title: "次は、How と What です",
  intro_note: "軸をどう実行し、何を形にするかを決めます。",
  intro_cta: "始める",
  intro_meta: "セッション2 ・ 約8分",
  strengths_title: "その軸を、あなたはどう実行しますか？",
  strengths_sub: "得意なこと（3つまで）",
  styles_title: "やり方の流儀は？",
  styles_sub: "2つまで選べます",
  note_title: "あなたの進め方を、ひと言で言うと？",
  note_optional: "任意・AIなし",
  circles_title: "あなたの3つの輪",
  circles_note: "診断ではありません。あなたが選んだ言葉、書いた言葉です。",
  circles_cta: "プロジェクトへ進む",
} as const;
