// Privacy: never log message text, conversations are not stored.

// outsource dependencies
import "server-only";
import type { LanguageModel } from "ai";
import {
    streamText,
    toUIMessageStream,
    convertToModelMessages,
    createUIMessageStreamResponse,
} from "ai";

// local dependencies
import { CHAT_LIMITS } from "@/lib/chat/config";
import { toChatHistory, chatRequestSchema } from "@/lib/chat/schema";
import { getClientIp, type ChatLimiter } from "@/lib/chat/rateLimit";

export interface HandleChatDeps {
    limiter: ChatLimiter;
    model: LanguageModel;
    system: string;
}

function jsonError(body: Record<string, unknown>, status: number): Response {
    return Response.json(body, { status });
}

export async function handleChatRequest(
    req: Request,
    deps: HandleChatDeps,
): Promise<Response> {
    // Stops other sites from using the chat from their visitors' browsers; not a security boundary against scripts.
    const origin = req.headers.get("origin");
    if (origin) {
        const originHost = new URL(origin).host;
        const host = req.headers.get("host") ?? "";
        if (originHost !== host) {
            return jsonError({ error: "forbidden" }, 403);
        }
    }

    let body: unknown;
    try {
        body = await req.json();
    } catch {
        return jsonError({ error: "invalid_request" }, 400);
    }

    const parsed = chatRequestSchema.safeParse(body);
    if (!parsed.success) {
        return jsonError({ error: "invalid_request" }, 400);
    }

    let limitResult;
    try {
        limitResult = await deps.limiter.check(getClientIp(req.headers));
    } catch (err) {
        const e = err as Error;
        console.error("rate limiter error", e.name, e.message);
        return jsonError({ error: "unavailable" }, 503);
    }

    if (!limitResult.ok) {
        return Response.json(
            {
                error: "rate_limited",
                reason: limitResult.reason,
                retryAfterSeconds: limitResult.retryAfterSeconds,
            },
            {
                status: 429,
                headers: {
                    "Retry-After": String(limitResult.retryAfterSeconds),
                },
            },
        );
    }

    const history = await convertToModelMessages(
        toChatHistory(parsed.data.messages),
    );

    const result = streamText({
        model: deps.model,
        messages: [
            {
                role: "system",
                content: deps.system,
                providerOptions: {
                    anthropic: { cacheControl: { type: "ephemeral" } },
                },
            },
            ...history,
        ],
        maxOutputTokens: CHAT_LIMITS.maxOutputTokens,
        temperature: 0.3,
        abortSignal: req.signal,
    });

    return createUIMessageStreamResponse({
        stream: toUIMessageStream({
            stream: result.stream,
            onError: (err) => {
                const e = err as Error;
                console.error("stream error", e.name, e.message);
                return "The assistant is unavailable right now.";
            },
        }),
    });
}
