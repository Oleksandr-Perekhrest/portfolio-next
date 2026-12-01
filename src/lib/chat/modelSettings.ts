// outsource dependencies
import type { SystemModelMessage } from "ai";

// local dependencies
import { CHAT_LIMITS } from "@/lib/chat/config";

export function getChatCallSettings(system: string) {
    const instructions: SystemModelMessage = {
        role: "system",
        content: system,
        providerOptions: {
            anthropic: { cacheControl: { type: "ephemeral" } },
        },
    };

    return {
        instructions,
        maxOutputTokens: CHAT_LIMITS.maxOutputTokens,
        // Thinking shares the output token budget and would crowd out the reply.
        // Answers come entirely from provided facts, so reasoning adds no value here.
        // Revisit based on evals if the model is swapped for one that benefits from it.
        providerOptions: {
            anthropic: { effort: "medium", thinking: { type: "disabled" } },
        },
    };
}
