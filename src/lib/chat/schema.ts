// outsource dependencies
import { z } from "zod";
import type { UIMessage } from "ai";

// local dependencies
import { CHAT_LIMITS } from "./config";

const textPartSchema = z
    .object({ type: z.literal("text"), text: z.string() })
    .passthrough();

const otherPartSchema = z.object({ type: z.string() }).passthrough();

const partSchema = z.union([textPartSchema, otherPartSchema]);

function joinText(parts: Array<{ type: string }>): string {
    return parts
        .filter((p) => p.type === "text")
        .map((p) =>
            typeof (p as Record<string, unknown>)["text"] === "string"
                ? ((p as Record<string, unknown>)["text"] as string)
                : "",
        )
        .join("");
}

const userMessageSchema = z
    .object({
        id: z.string(),
        role: z.literal("user"),
        parts: z.array(partSchema).min(1).max(20),
    })
    .superRefine((msg, ctx) => {
        const text = joinText(msg.parts).trim();
        if (text.length < 1 || text.length > CHAT_LIMITS.maxUserChars) {
            ctx.addIssue(
                `user message text must be 1–${CHAT_LIMITS.maxUserChars} characters`,
            );
        }
    });

const assistantMessageSchema = z
    .object({
        id: z.string(),
        role: z.literal("assistant"),
        parts: z.array(partSchema).min(1).max(20),
    })
    .superRefine((msg, ctx) => {
        const text = joinText(msg.parts);
        if (text.length > CHAT_LIMITS.maxAssistantChars) {
            ctx.addIssue(
                `assistant message text must be at most ${CHAT_LIMITS.maxAssistantChars} characters`,
            );
        }
    });

const messageSchema = z.discriminatedUnion("role", [
    userMessageSchema,
    assistantMessageSchema,
]);

export const chatRequestSchema = z.object({
    messages: z
        .array(messageSchema)
        .min(1)
        .max(CHAT_LIMITS.maxRequestMessages)
        .superRefine((msgs, ctx) => {
            if (msgs.at(-1)?.role !== "user") {
                ctx.addIssue("last message must have role user");
            }
        }),
});

export function toChatHistory(messages: UIMessage[]): UIMessage[] {
    const windowed = messages.slice(-CHAT_LIMITS.historyWindow);
    const firstUser = windowed.findIndex((m) => m.role === "user");
    const trimmed = firstUser === -1 ? [] : windowed.slice(firstUser);
    return trimmed.map((msg) => ({
        ...msg,
        parts: msg.parts.filter((p) => p.type === "text"),
    }));
}
