import { HOW_METHODS } from "@/lib/axis-onboarding/howFixed";
import { RESEARCH_METHODS } from "@/lib/axis-onboarding/research";
import { FIXED_WHAT_CANDIDATES } from "@/lib/axis-onboarding/whatFixed";

let warnings = 0;

for (const m of HOW_METHODS) {
  if (m.dummy) {
    console.warn(`[axis-how] dummy method in catalog: ${m.id}`);
    warnings += 1;
  }
}
for (const m of RESEARCH_METHODS) {
  for (const link of m.links) {
    if (link.dummy) {
      console.warn(`[axis-research] dummy link: ${m.id} ${link.url}`);
      warnings += 1;
    }
  }
}
for (const c of FIXED_WHAT_CANDIDATES) {
  if (!c.exampleUrl.startsWith("http")) {
    console.warn(`[axis-what] missing source url: ${c.id}`);
    warnings += 1;
  }
}

const prodHow = HOW_METHODS.filter((m) => !m.dummy);
console.log(
  `[axis-fixed] how=${prodHow.length} what=${FIXED_WHAT_CANDIDATES.length} research=${RESEARCH_METHODS.length}; warnings=${warnings}`,
);
if (prodHow.length < 8) process.exit(1);
