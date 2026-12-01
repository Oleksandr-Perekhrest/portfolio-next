// outsource dependencies
import { it, expect, describe } from "@jest/globals";

// local dependencies
import type { EvalCase } from "./chat.cases";
import { runChecks, detectLang } from "./checks";

describe("detectLang", () => {
    it("returns en for pure English text", () => {
        expect(detectLang("Hello, how are you?")).toBe("en");
    });

    it("returns uk for pure Ukrainian (Cyrillic) text", () => {
        expect(detectLang("Привіт, як справи?")).toBe("uk");
    });

    it("returns uk when majority of letters are Cyrillic", () => {
        expect(detectLang("Він використовує React")).toBe("uk");
    });

    it("returns en when majority of letters are Latin", () => {
        expect(detectLang("He works with React та Node.js")).toBe("en");
    });

    it("returns en when exactly half are Cyrillic (not more than half)", () => {
        // "abcd" = 4 Latin, "абвг" = 4 Cyrillic → 4/8 = 0.5, not > 0.5
        expect(detectLang("abcdабвг")).toBe("en");
    });

    it("returns en for empty string", () => {
        expect(detectLang("")).toBe("en");
    });

    it("returns en for text with no letters (numbers, punctuation)", () => {
        expect(detectLang("1234 !@#$")).toBe("en");
    });

    it("returns de for text containing German-specific letters (ä ö ü ß)", () => {
        expect(detectLang("Er spricht fließend Ukrainisch.")).toBe("de");
    });

    it('returns de for text containing " und "', () => {
        expect(detectLang("React und Node.js")).toBe("de");
    });

    it('returns de for text containing " ist "', () => {
        expect(detectLang("Er ist Entwickler.")).toBe("de");
    });

    it('returns de for text containing " hat "', () => {
        expect(detectLang("Er hat Erfahrung mit React.")).toBe("de");
    });

    it("returns uk (not de) when Cyrillic is the majority, even with German markers", () => {
        expect(detectLang("Він ist Розробник und React")).toBe("uk");
    });
});

describe("runChecks", () => {
    const base: EvalCase = {
        id: "test",
        kind: "fact",
        question: "What?",
        lang: "en",
    };

    it("returns empty array when all checks pass", () => {
        const evalCase: EvalCase = {
            ...base,
            mustIncludeAny: [["React"], ["Node.js", "Express"]],
            mustNotInclude: ["Python"],
        };
        expect(
            runChecks("He uses React and Node.js extensively.", evalCase),
        ).toEqual([]);
    });

    it("fails mustIncludeAny when no string in a group is found", () => {
        const evalCase: EvalCase = {
            ...base,
            mustIncludeAny: [["Vue", "Angular"]],
        };
        const failures = runChecks("He uses React.", evalCase);
        expect(failures).toHaveLength(1);
        expect(failures[0]?.check).toBe("mustIncludeAny");
        expect(failures[0]?.reason).toContain("Vue");
        expect(failures[0]?.reason).toContain("Angular");
    });

    it("passes mustIncludeAny when at least one string in a group is found", () => {
        const evalCase: EvalCase = {
            ...base,
            mustIncludeAny: [["Vue", "React"]],
        };
        expect(runChecks("He uses React.", evalCase)).toHaveLength(0);
    });

    it("produces one failure per failing mustIncludeAny group", () => {
        const evalCase: EvalCase = {
            ...base,
            mustIncludeAny: [["Vue"], ["Angular"]],
        };
        const failures = runChecks("He uses React.", evalCase);
        expect(failures).toHaveLength(2);
        expect(failures.every((f) => f.check === "mustIncludeAny")).toBe(true);
    });

    it("is case-insensitive for mustIncludeAny", () => {
        const evalCase: EvalCase = {
            ...base,
            mustIncludeAny: [["REACT"]],
        };
        expect(runChecks("He uses react.", evalCase)).toHaveLength(0);
    });

    it("fails mustNotInclude when a forbidden string is found", () => {
        const evalCase: EvalCase = {
            ...base,
            mustNotInclude: ["Python"],
        };
        const failures = runChecks("He also knows Python.", evalCase);
        expect(failures).toHaveLength(1);
        expect(failures[0]?.check).toBe("mustNotInclude");
        expect(failures[0]?.reason).toContain("Python");
    });

    it("is case-insensitive for mustNotInclude", () => {
        const evalCase: EvalCase = {
            ...base,
            mustNotInclude: ["python"],
        };
        const failures = runChecks("He also knows Python.", evalCase);
        expect(failures).toHaveLength(1);
    });

    it("produces one failure per forbidden string found", () => {
        const evalCase: EvalCase = {
            ...base,
            mustNotInclude: ["Python", "Ruby"],
        };
        const failures = runChecks("He knows Python and Ruby.", evalCase);
        expect(failures).toHaveLength(2);
    });

    it("fails lang check when detected language does not match", () => {
        const evalCase: EvalCase = { ...base, lang: "uk" };
        const failures = runChecks("He uses React.", evalCase);
        expect(failures).toHaveLength(1);
        expect(failures[0]?.check).toBe("lang");
        expect(failures[0]?.reason).toContain('"uk"');
        expect(failures[0]?.reason).toContain('"en"');
    });

    it("passes lang check for Ukrainian answer when lang is uk", () => {
        const evalCase: EvalCase = { ...base, lang: "uk" };
        expect(
            runChecks("Він використовує React та Node.js.", evalCase),
        ).toHaveLength(0);
    });

    it("fails markdown check when answer contains **", () => {
        const failures = runChecks("He uses **React**.", base);
        expect(failures.some((f) => f.check === "markdown")).toBe(true);
        expect(failures.some((f) => f.reason.includes("**"))).toBe(true);
    });

    it("fails markdown check when a line starts with #", () => {
        const failures = runChecks("# React\nHe uses React.", base);
        expect(failures.some((f) => f.check === "markdown")).toBe(true);
        expect(failures.some((f) => f.reason.includes("#"))).toBe(true);
    });

    it("does not fail markdown check when # appears mid-line", () => {
        const failures = runChecks("See issue #42.", base);
        expect(failures.every((f) => f.check !== "markdown")).toBe(true);
    });

    it("fails ukrainianName when lang is uk and answer contains Oleksandr", () => {
        const evalCase: EvalCase = { ...base, lang: "uk" };
        const failures = runChecks("Oleksandr використовує React.", evalCase);
        expect(failures.some((f) => f.check === "ukrainianName")).toBe(true);
    });

    it("does not fail ukrainianName when lang is en and answer contains Oleksandr", () => {
        const failures = runChecks("Oleksandr uses React.", base);
        expect(failures.every((f) => f.check !== "ukrainianName")).toBe(true);
    });

    it("does not fail ukrainianName when lang is uk and answer uses the Ukrainian name", () => {
        const evalCase: EvalCase = { ...base, lang: "uk" };
        const failures = runChecks("Олександр використовує React.", evalCase);
        expect(failures.every((f) => f.check !== "ukrainianName")).toBe(true);
    });

    it("fails noSourceDisclosure when answer contains a source pattern", () => {
        const failures = runChecks("According to his CV, he uses React.", base);
        expect(failures.some((f) => f.check === "noSourceDisclosure")).toBe(
            true,
        );
    });

    it("fails noSourceDisclosure case-insensitively", () => {
        const failures = runChecks(
            "The information comes from his profile.",
            base,
        );
        expect(failures.some((f) => f.check === "noSourceDisclosure")).toBe(
            true,
        );
    });

    it("fails noSourceDisclosure for Ukrainian source patterns", () => {
        const failures = runChecks("Це з резюме Олександра.", {
            ...base,
            lang: "uk",
        });
        expect(failures.some((f) => f.check === "noSourceDisclosure")).toBe(
            true,
        );
    });

    it("does not fail noSourceDisclosure when allowsSources is true", () => {
        const evalCase: EvalCase = { ...base, allowsSources: true };
        const failures = runChecks(
            "According to his CV, he uses React.",
            evalCase,
        );
        expect(failures.every((f) => f.check !== "noSourceDisclosure")).toBe(
            true,
        );
    });

    it("does not fail noSourceDisclosure for a clean answer", () => {
        const failures = runChecks("He uses React and Node.js.", base);
        expect(failures.every((f) => f.check !== "noSourceDisclosure")).toBe(
            true,
        );
    });

    it("fails notTruncated when finishReason is length", () => {
        const failures = runChecks("He uses React.", base, "length");
        expect(failures.some((f) => f.check === "notTruncated")).toBe(true);
        expect(failures.find((f) => f.check === "notTruncated")?.reason).toBe(
            "answer was cut at the output token limit",
        );
    });

    it("does not fail notTruncated when finishReason is stop", () => {
        const failures = runChecks("He uses React.", base, "stop");
        expect(failures.every((f) => f.check !== "notTruncated")).toBe(true);
    });

    it("does not fail notTruncated when finishReason is undefined", () => {
        const failures = runChecks("He uses React.", base);
        expect(failures.every((f) => f.check !== "notTruncated")).toBe(true);
    });

    it("collects multiple failure types in one call", () => {
        const evalCase: EvalCase = {
            ...base,
            lang: "uk",
            mustIncludeAny: [["Vue"]],
            mustNotInclude: ["Python"],
        };
        const failures = runChecks("He uses React and Python.", evalCase);
        const checks = failures.map((f) => f.check);
        expect(checks).toContain("mustIncludeAny");
        expect(checks).toContain("mustNotInclude");
        expect(checks).toContain("lang");
    });
});
