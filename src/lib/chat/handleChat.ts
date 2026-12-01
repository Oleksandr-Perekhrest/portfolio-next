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
import { getChatCallSettings } from "@/lib/chat/modelSettings";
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

    const result = streamText({
        model: deps.model,
        messages: history,
        abortSignal: req.signal,
        ...getChatCallSettings(deps.system),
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
