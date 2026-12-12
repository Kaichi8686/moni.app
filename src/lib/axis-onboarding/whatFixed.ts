import type { AxisWhatCandidate, AxisWhatForm } from "@/lib/axis-onboarding/types";

/** AI失敗時・出典確認済みの固定候補（本番用・dummyなし） */
export const FIXED_WHAT_CANDIDATES: AxisWhatCandidate[] = [
  {
    id: "fixed-bemyeyes",
    form: "app",
    name: "困った瞬間に頼れるアプリ",
    summary: "その場で誰かにつながり、目の前の困りごとを一緒に確認できる方向。",
    exampleName: "Be My Eyes",
    exampleUrl: "https://www.bemyeyes.com/about",
    needsReview: false,
    source: "fixed",
  },
  {
    id: "fixed-lifestraw",
    form: "object",
    name: "持ち運べる解決のモノ",
    summary: "場所を選ばず、手に取ってすぐ使える道具として困りごとに向き合う方向。",
    exampleName: "LifeStraw",
    exampleUrl: "https://www.lifestraw.com/pages/about-us",
    needsReview: false,
    source: "fixed",
  },
  {
    id: "fixed-kodomo",
    form: "place",
    name: "人が集まれる小さな場",
    summary: "地域のなかで、顔の見える相手とつながれる居場所をつくる方向。",
    exampleName: "こども食堂（むすびえ）",
    exampleUrl: "https://www.musubie.org/",
    needsReview: false,
    source: "fixed",
  },
  {
    id: "fixed-mpesa",
    form: "system",
    name: "手間を減らす仕組み",
    summary: "手続きややりとりの流れそのものを変え、届きにくさを減らす方向。",
    exampleName: "M-Pesa",
    exampleUrl: "https://www.safaricom.co.ke/personal/m-pesa",
    needsReview: false,
    source: "fixed",
  },
];

export function pickFixedWhatCandidates(preferForms?: AxisWhatForm[]): AxisWhatCandidate[] {
  const pool = [...FIXED_WHAT_CANDIDATES];
  const picked: AxisWhatCandidate[] = [];
  const forms = new Set<AxisWhatForm>();

  if (preferForms?.length) {
    for (const form of preferForms) {
      const next = pool.find((c) => c.form === form && !picked.some((p) => p.id === c.id));
      if (next) {
        picked.push(next);
        forms.add(next.form);
      }
    }
  }

  for (const c of pool) {
    if (picked.length >= 3) break;
    if (picked.some((p) => p.id === c.id)) continue;
    if (forms.size < 2 || !forms.has(c.form) || picked.length < 2) {
      picked.push(c);
      forms.add(c.form);
    }
  }

  while (picked.length < 3) {
    const next = pool.find((c) => !picked.some((p) => p.id === c.id));
    if (!next) break;
    picked.push(next);
  }

  return picked.slice(0, 3);
}

export function formsAreMixed(candidates: AxisWhatCandidate[]): boolean {
  return new Set(candidates.map((c) => c.form)).size >= 2;
}
