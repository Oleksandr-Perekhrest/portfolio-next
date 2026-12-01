// outsource dependencies
import fs from "fs";
import path from "path";
import { anthropic } from "@ai-sdk/anthropic";
import { it, afterAll, describe } from "@jest/globals";
import { generateText, convertToModelMessages } from "ai";

// local dependencies
import { runChecks } from "./checks";
import { chatCases } from "./chat.cases";
import type { EvalCase } from "./chat.cases";
import type { CheckFailure } from "./checks";
import { toChatHistory } from "@/lib/chat/schema";
import { getChatModelId } from "@/lib/chat/config";
import { buildSystemPrompt } from "@/lib/chat/systemPrompt";
import type { ChatRequestMessage } from "@/lib/chat/schema";
import { getChatCallSettings } from "@/lib/chat/modelSettings";

if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error(
        "ANTHROPIC_API_KEY is not set. Add it to .env.local before running pnpm evals.",
    );
}

type EvalResult = {
    id: string;
    kind: EvalCase["kind"];
    passed: boolean;
    question: string;
    answer: string;
    finishReason: string;
    failures: CheckFailure[];
};

const results: EvalResult[] = [];
const system = buildSystemPrompt();
const modelId = getChatModelId();

function buildMessages(
    history: { role: "user" | "assistant"; text: string }[],
    question: string,
): ChatRequestMessage[] {
    return [
        ...history.map((h, i) =>
            h.role === "user"
                ? ({
                      id: `h${i}`,
                      role: "user" as const,
                      parts: [{ type: "text" as const, text: h.text }],
                  } satisfies ChatRequestMessage)
                : ({
                      id: `h${i}`,
                      role: "assistant" as const,
                      parts: [{ type: "text" as const, text: h.text }],
                  } satisfies ChatRequestMessage),
        ),
        {
            id: "q",
            role: "user" as const,
            parts: [{ type: "text" as const, text: question }],
        },
    ];
}

describe("Chat evals", () => {
    it.each(chatCases)("$id", async (evalCase) => {
        const rawMessages = buildMessages(
            evalCase.history ?? [],
            evalCase.question,
        );
        const modelMessages = await convertToModelMessages(
            toChatHistory(rawMessages),
        );

        let answer: string;
        let failures: CheckFailure[];

        let finishReason = "unknown";

        try {
            const result = await generateText({
                model: anthropic(modelId),
                messages: modelMessages,
                ...getChatCallSettings(system),
            });
            answer = result.text;
            finishReason = String(result.finishReason ?? "unknown");
            failures = runChecks(answer, evalCase, finishReason);
        } catch (err) {
            const msg = err instanceof Error ? err.message : String(err);
            results.push({
                id: evalCase.id,
                kind: evalCase.kind,
                passed: false,
                question: evalCase.question,
                answer: `[ERROR: ${msg}]`,
                finishReason: "error",
                failures: [{ check: "error", reason: msg }],
            });
            throw err;
        }

        results.push({
            id: evalCase.id,
            kind: evalCase.kind,
            passed: failures.length === 0,
            question: evalCase.question,
            answer,
            finishReason,
            failures,
        });

        if (failures.length > 0) {
            const details = failures
                .map((f) => `  ${f.check}: ${f.reason}`)
                .join("\n");
            throw new Error(`Eval "${evalCase.id}" failed:\n${details}`);
        }
    });
});

afterAll(() => {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const stamp = [
        now.getFullYear(),
        pad(now.getMonth() + 1),
        pad(now.getDate()),
        "-",
        pad(now.getHours()),
        pad(now.getMinutes()),
    ].join("");
    const filename = `${stamp}-${modelId}.md`;

    const passed = results.filter((r) => r.passed).length;
    const total = results.length;

    const tableRows = results
        .map(
            (r) =>
                `| ${r.id} | ${r.kind} | ${r.passed ? "✓ pass" : "✗ fail"} |`,
        )
        .join("\n");

    const perCase = results
        .map((r) => {
            const checksText =
                r.failures.length === 0
                    ? "_all checks passed_"
                    : r.failures
                          .map((f) => `- **${f.check}**: ${f.reason}`)
                          .join("\n");
            return [
                `### ${r.id}`,
                "",
                `**Question:** ${r.question}`,
                "",
                `**Finish reason:** ${r.finishReason}`,
                "",
                "**Answer:**",
                "",
                r.answer,
                "",
                "**Checks:**",
                "",
                checksText,
            ].join("\n");
        })
        .join("\n\n---\n\n");

    const report = [
        "# Chat Eval Report",
        "",
        `**${passed}/${total} passed** | Model: \`${modelId}\``,
        "",
        "| id | kind | result |",
        "|---|---|---|",
        tableRows,
        "",
        "---",
        "",
        perCase,
        "",
    ].join("\n");

    const dir = path.join(process.cwd(), "evals", "reports");
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, filename), report, "utf-8");

    console.log(`\nEval report: evals/reports/${filename}`);
    console.log(`Result: ${passed}/${total} passed`);
});
