/**
 * 事例データの健全性チェック。
 * 実行: npx tsx src/lib/shape/checkExamples.ts
 */
import { SHAPE_EXAMPLES } from "@/lib/shape/examples";
import { productionExamplesHaveNoDummy, selectableExamples } from "@/lib/shape/selectExamples";

export type ExampleCheckIssue = {
  exampleId: string;
  level: "warn" | "error";
  message: string;
};

export function collectExampleIssues(): ExampleCheckIssue[] {
  const issues: ExampleCheckIssue[] = [];

  for (const ex of SHAPE_EXAMPLES) {
    if (!ex.sourceUrl?.trim() || !ex.sourceTitle?.trim()) {
      issues.push({
        exampleId: ex.id,
        level: "error",
        message: "sourceUrl / sourceTitle が必須です",
      });
    }
    if (!ex.summary?.trim() || !ex.problem?.trim()) {
      issues.push({
        exampleId: ex.id,
        level: "error",
        message: "summary / problem が必須です",
      });
    }
    if (ex.dummy) {
      issues.push({
        exampleId: ex.id,
        level: "warn",
        message: "仮データ (dummy: true)。本番では出ません。出典を確認して dummy を外してください",
      });
    }
    if (!ex.retrievedAt && !ex.dummy) {
      issues.push({
        exampleId: ex.id,
        level: "warn",
        message: "retrievedAt がありません",
      });
    }
  }

  if (!productionExamplesHaveNoDummy()) {
    issues.push({
      exampleId: "*",
      level: "error",
      message: "本番用 selectableExamples(true) に dummy が含まれています",
    });
  }

  const prod = selectableExamples(true);
  if (prod.length > 0 && prod.length < 3) {
    issues.push({
      exampleId: "*",
      level: "warn",
      message: `本番で出せる事例が ${prod.length} 件です（3件以上推奨）`,
    });
  }
  if (prod.length === 0) {
    issues.push({
      exampleId: "*",
      level: "warn",
      message: "本番で出せる事例が 0 件です。確認済み事例を dummy: false にしてください",
    });
  }

  return issues;
}

export function reportExampleIssues(log: (msg: string) => void = console.warn): ExampleCheckIssue[] {
  const issues = collectExampleIssues();
  for (const issue of issues) {
    const tag = issue.level === "error" ? "ERROR" : "WARN";
    log(`[shape-examples:${tag}] ${issue.exampleId}: ${issue.message}`);
  }
  return issues;
}

const isMain =
  typeof process !== "undefined" &&
  Array.isArray(process.argv) &&
  process.argv[1] &&
  /checkExamples\.(ts|js|mjs|cjs)$/.test(process.argv[1].replace(/\\/g, "/"));

if (isMain) {
  const issues = reportExampleIssues();
  const errors = issues.filter((i) => i.level === "error");
  if (errors.length) {
    process.exitCode = 1;
  } else {
    console.log(
      `[shape-examples] checked ${SHAPE_EXAMPLES.length} examples, ${issues.length} warning(s); production pool=${selectableExamples(true).length}`,
    );
  }
}
