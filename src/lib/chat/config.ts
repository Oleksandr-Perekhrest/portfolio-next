// All chat limits live here so they can change without touching logic.

export const CHAT_LIMITS = {
    maxUserChars: 400,
    maxAssistantChars: 4000,
    maxRequestMessages: 50,
    historyWindow: 8,
    maxOutputTokens: 400,
    ipShort: { limit: 5, window: "10 m" },
    ipDaily: { limit: 15, window: "1 d" },
    globalDaily: { limit: 150, window: "1 d" },
} as const;

export const DEFAULT_CHAT_MODEL = "claude-haiku-5-5";

export function getChatModelId(): string {
    const env = process.env.AI_CHAT_MODEL?.trim();
    return env && env.length > 0 ? env : DEFAULT_CHAT_MODEL;
}
