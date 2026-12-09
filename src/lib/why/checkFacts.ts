/**
 * 事実データの健全性チェック。
 * 実行: npx tsx src/lib/why/checkFacts.ts
 * package.json の check から呼ぶ。
 */
import { WHY_FACTS } from "@/lib/why/facts";

export type FactCheckIssue = {
  factId: string;
  level: "warn" | "error";
  message: string;
};

export function collectFactIssues(): FactCheckIssue[] {
  const issues: FactCheckIssue[] = [];

  for (const fact of WHY_FACTS) {
    if (!fact.source?.trim()) {
      issues.push({
        factId: fact.id,
        level: "error",
        message: "source が必須です",
      });
    }

    if (fact.valueTodo) {
      issues.push({
        factId: fact.id,
        level: "warn",
        message: `数値未確認 (valueTodo)。retrievedAt=${fact.retrievedAt ?? "null"} — 出典を確認して値を埋めてください`,
      });
    }

    if (fact.dummy) {
      issues.push({
        factId: fact.id,
        level: "warn",
        message: "仮データ (dummy: true) です。本番向けに差し替えてください",
      });
    }

    if (!fact.retrievedAt && !fact.valueTodo && !fact.dummy) {
      issues.push({
        factId: fact.id,
        level: "warn",
        message: "retrievedAt がありません。取得日を入れるか valueTodo/dummy を明示してください",
      });
    }

    if (/TODO/i.test(fact.text)) {
      issues.push({
        factId: fact.id,
        level: "warn",
        message: "本文に TODO が含まれています",
      });
    }
  }

  return issues;
}

export function reportFactIssues(log: (msg: string) => void = console.warn): FactCheckIssue[] {
  const issues = collectFactIssues();
  for (const issue of issues) {
    const tag = issue.level === "error" ? "ERROR" : "WARN";
    log(`[why-facts:${tag}] ${issue.factId}: ${issue.message}`);
  }
  return issues;
}

const isMain =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  /checkFacts\.(ts|js|mjs|cjs)$/.test(process.argv[1].replace(/\\/g, "/"));

if (isMain) {
  const issues = reportFactIssues();
  const errors = issues.filter((i) => i.level === "error");
  if (errors.length) {
    process.exitCode = 1;
  } else {
    console.log(`[why-facts] checked ${WHY_FACTS.length} facts, ${issues.length} warning(s)`);
  }
}
