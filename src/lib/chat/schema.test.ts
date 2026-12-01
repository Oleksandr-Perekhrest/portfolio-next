// outsource dependencies
import { it, expect, describe } from "@jest/globals";

// local dependencies
import { CHAT_LIMITS } from "@/lib/chat/config";
import type { ChatRequestMessage } from "@/lib/chat/schema";
import { toChatHistory, chatRequestSchema } from "@/lib/chat/schema";

function userMsg(id: string, text: string): ChatRequestMessage {
    return { id, role: "user", parts: [{ type: "text" as const, text }] };
}

function assistantMsg(id: string, text: string): ChatRequestMessage {
    return { id, role: "assistant", parts: [{ type: "text" as const, text }] };
}

describe("chatRequestSchema", () => {
    describe("valid", () => {
        it.each<[string, unknown]>([
            ["one user message", { messages: [userMsg("1", "Hello")] }],
            [
                "user/assistant/user conversation",
                {
                    messages: [
                        userMsg("1", "Hello"),
                        assistantMsg("2", "Hi!"),
                        userMsg("3", "What can you do?"),
                    ],
                },
            ],
            [
                "assistant with an extra non-text part is accepted",
                {
                    messages: [
                        userMsg("1", "Hello"),
                        {
                            id: "2",
                            role: "assistant",
                            parts: [
                                { type: "text", text: "Sure" },
                                { type: "step-start" },
                            ],
                        },
                        userMsg("3", "Thanks"),
                    ],
                },
            ],
        ])("%s", (_label, input) => {
            expect(chatRequestSchema.safeParse(input).success).toBe(true);
        });
    });

    describe("rejected", () => {
        it.each<[string, unknown]>([
            [
                "user text of 401 characters",
                { messages: [userMsg("1", "a".repeat(401))] },
            ],
            [
                "user text of only spaces",
                {
                    messages: [
                        {
                            id: "1",
                            role: "user",
                            parts: [{ type: "text", text: "   " }],
                        },
                    ],
                },
            ],
            [
                "last message from assistant",
                {
                    messages: [
                        userMsg("1", "Hello"),
                        assistantMsg("2", "Reply"),
                    ],
                },
            ],
            [
                "text part with text: 123 (non-string)",
                {
                    messages: [
                        {
                            id: "1",
                            role: "user",
                            parts: [{ type: "text", text: 123 }],
                        },
                    ],
                },
            ],
            ["zero messages", { messages: [] }],
            [
                `${CHAT_LIMITS.maxRequestMessages + 1} messages (over limit)`,
                {
                    messages: Array.from(
                        { length: CHAT_LIMITS.maxRequestMessages + 1 },
                        (_, i) => userMsg(String(i), "Hi"),
                    ),
                },
            ],
        ])("%s", (_label, input) => {
            expect(chatRequestSchema.safeParse(input).success).toBe(false);
        });
    });
});

describe("toChatHistory", () => {
    it(`keeps at most ${CHAT_LIMITS.historyWindow} messages and they are the last ones`, () => {
        const count = CHAT_LIMITS.historyWindow + 2;
        const messages = Array.from({ length: count }, (_, i) =>
            userMsg(String(i), `Message ${i}`),
        );
        const result = toChatHistory(messages);
        expect(result).toHaveLength(CHAT_LIMITS.historyWindow);
        expect(result[0]?.id).toBe("2");
        expect(result.at(-1)?.id).toBe(String(count - 1));
    });

    it("drops an assistant message whose text is empty", () => {
        const messages = [
            userMsg("1", "Hello"),
            assistantMsg("2", ""),
            userMsg("3", "Again"),
        ];
        const result = toChatHistory(messages);
        expect(result.some((m) => m.id === "2")).toBe(false);
    });

    it("result starts with a user message even when the window would start with an assistant", () => {
        // 9 messages: slice(-8) gives [a2, u3, a4, u5, a6, u7, a8, u9] — starts with assistant
        const messages: ChatRequestMessage[] = [
            userMsg("u1", "First"),
            assistantMsg("a2", "Reply 1"),
            userMsg("u3", "Second"),
            assistantMsg("a4", "Reply 2"),
            userMsg("u5", "Third"),
            assistantMsg("a6", "Reply 3"),
            userMsg("u7", "Fourth"),
            assistantMsg("a8", "Reply 4"),
            userMsg("u9", "Fifth"),
        ];
        const result = toChatHistory(messages);
        expect(result[0]?.role).toBe("user");
    });

    it("every message has exactly one text part with the joined trimmed text of its parts", () => {
        const messages = [
            {
                id: "1",
                role: "user" as const,
                parts: [
                    { type: "text" as const, text: "  Hello " },
                    { type: "step-start" as string },
                    { type: "text" as const, text: " world  " },
                ],
            },
        ] satisfies ChatRequestMessage[];
        const result = toChatHistory(messages);
        expect(result).toHaveLength(1);
        expect(result[0]?.parts).toHaveLength(1);
        expect(result[0]?.parts[0]).toEqual({
            type: "text",
            text: "Hello  world",
        });
    });
});
