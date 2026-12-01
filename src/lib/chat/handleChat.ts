// Privacy: never log message text, conversations are not stored.

// outsource dependencies
import "server-only";
import type { LanguageModel, SystemModelMessage } from "ai";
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
        let originHost: string;
        try {
            originHost = new URL(origin).host;
        } catch {
            return jsonError({ error: "forbidden" }, 403);
        }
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
        const name = err instanceof Error ? err.name : "UnknownError";
        const message = err instanceof Error ? err.message : String(err);
        console.error("rate limiter error", name, message);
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

    const instructions: SystemModelMessage = {
        role: "system",
        content: deps.system,
        providerOptions: {
            anthropic: { cacheControl: { type: "ephemeral" } },
        },
    };

    const result = streamText({
        model: deps.model,
        instructions,
        messages: history,
        maxOutputTokens: CHAT_LIMITS.maxOutputTokens,
        temperature: 0.3,
        abortSignal: req.signal,
        // Thinking shares the output token budget and would crowd out the reply.
        // Answers come entirely from provided facts, so reasoning adds no value here.
        // Revisit based on evals if the model is swapped for one that benefits from it.
        providerOptions: {
            anthropic: { effort: "medium", thinking: { type: "disabled" } },
        },
    });

    return createUIMessageStreamResponse({
        stream: toUIMessageStream({
            stream: result.stream,
            sendReasoning: false,
            onError: (err) => {
                const name = err instanceof Error ? err.name : "UnknownError";
                const message =
                    err instanceof Error ? err.message : String(err);
                console.error("stream error", name, message);
                return "The assistant is unavailable right now.";
            },
        }),
    });
}
