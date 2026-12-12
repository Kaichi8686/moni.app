import type { ShapeExample } from "@/lib/shape/types";

/**
 * 固定事例データ。
 * summary / problem は出典ページに書かれている範囲だけにする。
 * 人が内容と出典を確認するまで dummy: true。
 */
export const SHAPE_EXAMPLES: ShapeExample[] = [
  {
    id: "khan-academy",
    name: "Khan Academy",
    summary:
      "無料で学べるオンライン教材を公開している非営利の教育サービスです（公式サイトの説明による）。",
    problem: "学びたい人が、お金や場所の制約なく教材に触れられるようにしたい、という課題に向き合っています。",
    form: "app",
    tags: { audience: ["children", "youth"], domain: ["education"] },
    sourceUrl: "https://www.khanacademy.org/about",
    sourceTitle: "Khan Academy — About",
    retrievedAt: "2026-12-12",
    dummy: true,
    generic: true,
  },
  {
    id: "kodomo-shokudo",
    name: "こども食堂",
    summary:
      "地域の子どもや家庭に、食事や居場所を届ける取り組みの総称です（こども食堂支援センター等の説明による）。",
    problem: "子どもや家庭が、地域のなかで食事やつながりを得にくくなる状況に向き合います。",
    form: "place",
    tags: { audience: ["children", "family", "hometown"], domain: ["local", "poverty", "nearby"] },
    sourceUrl: "https://www.musubie.org/",
    sourceTitle: "認定NPO法人全国こども食堂支援センター・むすびえ",
    retrievedAt: "2026-12-12",
    dummy: true,
    generic: true,
  },
  {
    id: "lifestraw",
    name: "LifeStraw",
    summary:
      "水をろ過して飲めるようにする携帯型の浄水製品を扱うブランドです（公式サイトの説明による）。",
    problem: "安全な飲み水にすぐ手が届かない人の困りごとに向き合います。",
    form: "object",
    tags: { audience: ["distant", "hometown"], domain: ["health", "environment", "poverty"] },
    sourceUrl: "https://www.lifestraw.com/pages/about-us",
    sourceTitle: "LifeStraw — About us",
    retrievedAt: "2026-12-12",
    dummy: true,
    generic: true,
  },
  {
    id: "be-my-eyes",
    name: "Be My Eyes",
    summary:
      "視覚に障害のある人と、ボランティアをつなぐアプリです（公式サイトの説明による）。",
    problem: "目で確認しづらい場面で、誰かの目を借りたいという困りごとに向き合います。",
    form: "app",
    tags: { audience: ["elderly", "workers"], domain: ["isolation", "health", "nearby"] },
    sourceUrl: "https://www.bemyeyes.com/about",
    sourceTitle: "Be My Eyes — About",
    retrievedAt: "2026-12-12",
    dummy: true,
    generic: true,
  },
  {
    id: "m-pesa",
    name: "M-Pesa",
    summary:
      "携帯電話を使った送金・決済のサービスです（提供会社の説明による）。",
    problem: "銀行口座がなくても、お金のやりとりをしたい人の困りごとに向き合います。",
    form: "system",
    tags: { audience: ["distant", "workers"], domain: ["poverty", "work"] },
    sourceUrl: "https://www.safaricom.co.ke/personal/m-pesa",
    sourceTitle: "Safaricom — M-PESA",
    retrievedAt: "2026-12-12",
    dummy: true,
    generic: true,
  },
];

export function exampleById(id: string): ShapeExample | undefined {
  return SHAPE_EXAMPLES.find((e) => e.id === id);
}
