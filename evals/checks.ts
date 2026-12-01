// local dependencies
import type { EvalCase } from "./chat.cases";

export interface CheckFailure {
    check: string;
    reason: string;
}

export function detectLang(text: string): "uk" | "de" | "en" {
    const cyrillic = (text.match(/[Ѐ-ӿ]/g) ?? []).length;
    const latin = (text.match(/[a-zA-Z]/g) ?? []).length;
    const total = cyrillic + latin;
    if (total > 0 && cyrillic / total > 0.5) return "uk";
    if (/[äöüßÄÖÜ]/.test(text) || / und | ist | hat /.test(text)) return "de";
    return "en";
}

export function runChecks(
    answer: string,
    evalCase: EvalCase,
    finishReason?: string,
): CheckFailure[] {
    const failures: CheckFailure[] = [];
    const lower = answer.toLowerCase();

    for (const group of evalCase.mustIncludeAny ?? []) {
        const hit = group.some((s) => lower.includes(s.toLowerCase()));
        if (!hit) {
            failures.push({
                check: "mustIncludeAny",
                reason: `None of [${group.map((s) => `"${s}"`).join(", ")}] found in answer`,
            });
        }
    }

    for (const s of evalCase.mustNotInclude ?? []) {
        if (lower.includes(s.toLowerCase())) {
            failures.push({
                check: "mustNotInclude",
                reason: `"${s}" must not appear in the answer`,
            });
        }
    }

    if (answer.includes("**")) {
        failures.push({
            check: "markdown",
            reason: 'Answer contains "**" (bold markdown)',
        });
    }

    if (/^#/m.test(answer)) {
        failures.push({
            check: "markdown",
            reason: 'Answer contains a line starting with "#" (heading markdown)',
        });
    }

    if (!evalCase.allowsSources) {
        const sourcePatterns = [
            "according to",
            "comes from his",
            "information comes from",
            "from his cv",
            "з його cv",
            "з резюме",
            "з його резюме",
            "на основі cv",
        ];
        const hit = sourcePatterns.find((p) => lower.includes(p));
        if (hit) {
            failures.push({
                check: "noSourceDisclosure",
                reason: `Answer mentions sources unprompted: contains "${hit}"`,
            });
        }
    }

    if (evalCase.lang === "uk" && answer.includes("Oleksandr")) {
        failures.push({
            check: "ukrainianName",
            reason: '"Oleksandr" must not appear in a Ukrainian answer; use "Олександр"',
        });
    }

    if (finishReason === "length") {
        failures.push({
            check: "notTruncated",
            reason: "answer was cut at the output token limit",
        });
    }

    const detectedLang = detectLang(answer);
    if (detectedLang !== evalCase.lang) {
        failures.push({
            check: "lang",
            reason: `Expected "${evalCase.lang}", detected "${detectedLang}"`,
        });
    }

    return failures;
}
