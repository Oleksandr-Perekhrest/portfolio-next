// outsource dependencies
import { z } from "zod";
import type { UIMessage } from "ai";

// local dependencies
import { CHAT_LIMITS } from "./config";

const textPartSchema = z.looseObject({
    type: z.literal("text"),
    text: z.string(),
});

// Rejects type "text" so { type:"text", text:123 } fails both branches of the union.
const otherPartSchema = z.looseObject({
    type: z.string().refine((t) => t !== "text"),
});

const partSchema = z.union([textPartSchema, otherPartSchema]);

function joinText(parts: Array<z.infer<typeof partSchema>>): string {
    return parts
        .filter((p): p is z.infer<typeof textPartSchema> => p.type === "text")
        .map((p) => p.text)
        .join("");
}

const userMessageSchema = z
    .looseObject({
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
    .looseObject({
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

export type ChatRequestMessage = z.infer<typeof messageSchema>;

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

// Drop empties before windowing so the window always captures the last N real messages;
// then drop leading non-user messages so the history always starts with a user turn.
export function toChatHistory(messages: ChatRequestMessage[]): UIMessage[] {
    const withText = messages.filter(
        (m) => joinText(m.parts).trim().length > 0,
    );
    const windowed = withText.slice(-CHAT_LIMITS.historyWindow);
    const firstUser = windowed.findIndex((m) => m.role === "user");
    const trimmed = firstUser === -1 ? [] : windowed.slice(firstUser);
    return trimmed.map((msg) => ({
        id: msg.id,
        role: msg.role,
        parts: [{ type: "text" as const, text: joinText(msg.parts).trim() }],
    }));
}
