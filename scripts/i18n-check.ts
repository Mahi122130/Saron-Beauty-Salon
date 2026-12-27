/** Fails if a translation is missing, empty, unknown, or uses different placeholders from English. */
import { readFileSync } from "node:fs";
import { checkTranslations, type MessageTree } from "../src/lib/i18n-check";

const read = (name: string) => JSON.parse(readFileSync(new URL(`../messages/${name}.json`, import.meta.url), "utf8"));
const source: MessageTree = read("en");
const review: Record<string, Record<string, string | { reviewedBy: string; date: string }>> = read("review-status");
const problems: string[] = [];

for (const locale of ["am", "om"]) {
  problems.push(...checkTranslations(source, read(locale)).map((p) => `${locale}: ${p}`));
  const status = review[locale] ?? {};
  for (const section of Object.keys(source)) {
    if (!status[section]) problems.push(`${locale}: ${section} has no entry in review-status.json`);
  }
  const waiting = Object.values(status).filter((s) => s === "needs-review").length;
  console.log(`${locale}: ${waiting} of ${Object.keys(source).length} sections await native-speaker review`);
}

if (problems.length > 0) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("Translations are complete.");
