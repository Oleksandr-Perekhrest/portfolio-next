// outsource dependencies
import { anthropic } from "@ai-sdk/anthropic";

// local dependencies
import { getChatModelId } from "@/lib/chat/config";
import { getChatLimiter } from "@/lib/chat/rateLimit";
import { handleChatRequest } from "@/lib/chat/handleChat";
import { buildSystemPrompt } from "@/lib/chat/systemPrompt";

export const maxDuration = 30;

const system = buildSystemPrompt();

export async function POST(req: Request): Promise<Response> {
    if (!process.env.ANTHROPIC_API_KEY) {
        console.error("ANTHROPIC_API_KEY is not set");
        return Response.json({ error: "unavailable" }, { status: 503 });
    }

    let limiter;
    try {
        limiter = getChatLimiter();
    } catch (err) {
        const e = err as Error;
        console.error("getChatLimiter error", e.name, e.message);
        return Response.json({ error: "unavailable" }, { status: 503 });
    }

    return handleChatRequest(req, {
        limiter,
        model: anthropic(getChatModelId()),
        system,
    });
}
