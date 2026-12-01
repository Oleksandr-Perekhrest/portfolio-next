/**
 * @jest-environment node
 */

// outsource dependencies
import { simulateReadableStream } from "ai";
import { MockLanguageModelV4 } from "ai/test";
import {
    it,
    jest,
    expect,
    describe,
    afterEach,
    beforeEach,
} from "@jest/globals";

// local dependencies
import { CHAT_LIMITS } from "@/lib/chat/config";
import { handleChatRequest } from "./handleChat";
import type {
    ChatLimiter,
    LimitReason,
    LimitResult,
} from "@/lib/chat/rateLimit";

// --- helpers ---

type ReqOpts = { origin?: string | null; body?: unknown; rawBody?: string };

function buildRequest({
    origin = "http://localhost:3000",
    body,
    rawBody,
}: ReqOpts = {}): Request {
    const headers: Record<string, string> = {
        "content-type": "application/json",
        host: "localhost:3000",
    };
    if (origin !== null) headers.origin = origin;
    return new Request("http://localhost:3000/api/chat", {
        method: "POST",
        headers,
        body:
            rawBody !== undefined
                ? rawBody
                : body !== undefined
                  ? JSON.stringify(body)
                  : undefined,
    });
}

function validBody(text = "Tell me about yourself") {
    return {
        messages: [{ id: "u1", role: "user", parts: [{ type: "text", text }] }],
    };
}

function makeLimiter(result: LimitResult | Error): {
    calls: string[];
    limiter: ChatLimiter;
} {
    const calls: string[] = [];
    return {
        calls,
        limiter: {
            async check(ip: string): Promise<LimitResult> {
                calls.push(ip);
                if (result instanceof Error) throw result;
                return result;
            },
        },
    };
}

const FINISH_CHUNK = {
    type: "finish" as const,
    finishReason: { unified: "stop" as const, raw: undefined },
    logprobs: undefined,
    usage: {
        inputTokens: {
            total: 10,
            noCache: 10,
            cacheRead: undefined,
            cacheWrite: undefined,
        },
        outputTokens: { total: 5, text: 5, reasoning: undefined },
    },
};

function successStream(deltas: string[] = ["hello"]) {
    return simulateReadableStream({
        chunks: [
            { type: "text-start" as const, id: "t1" },
            ...deltas.map((d) => ({
                type: "text-delta" as const,
                id: "t1",
                delta: d,
            })),
            { type: "text-end" as const, id: "t1" },
            FINISH_CHUNK,
        ],
    });
}

const SYSTEM = "You are a test assistant.";

// --- Guard order ---

describe("Guard order: rejected before limiter or model", () => {
    it.each([
        [
            "foreign Origin → 403",
            buildRequest({ origin: "http://evil.com", body: validBody() }),
            403,
        ],
        [
            '"Origin: null" → 403',
            buildRequest({ origin: "null", body: validBody() }),
            403,
        ],
        ["invalid JSON → 400", buildRequest({ rawBody: "{bad json" }), 400],
        [
            "schema failure (empty messages) → 400",
            buildRequest({ body: { messages: [] } }),
            400,
        ],
    ] as [string, Request, number][])(
        "%s",
        async (_label, req, expectedStatus) => {
            const { calls, limiter } = makeLimiter({ ok: true });
            const model = new MockLanguageModelV4({
                doStream: async () => ({ stream: successStream() }),
            });
            const res = await handleChatRequest(req, {
                limiter,
                model,
                system: SYSTEM,
            });
            expect(res.status).toBe(expectedStatus);
            expect(calls).toHaveLength(0);
            expect(model.doStreamCalls).toHaveLength(0);
        },
    );
});

// --- Limiter ---

describe("Limiter", () => {
    it("throws → 503 { error: 'unavailable' }, model not called, error logged without message text", async () => {
        const consoleSpy = jest
            .spyOn(console, "error")
            .mockImplementation(() => {});
        const { limiter } = makeLimiter(new Error("Redis down"));
        const model = new MockLanguageModelV4({
            doStream: async () => ({ stream: successStream() }),
        });
        const res = await handleChatRequest(
            buildRequest({ body: validBody() }),
            {
                limiter,
                model,
                system: SYSTEM,
            },
        );
        expect(res.status).toBe(503);
        const body = await res.json();
        expect(body).toEqual({ error: "unavailable" });
        expect(model.doStreamCalls).toHaveLength(0);
        expect(consoleSpy).toHaveBeenCalledWith(
            "rate limiter error",
            "Error",
            "Redis down",
        );
        consoleSpy.mockRestore();
    });

    it.each<[LimitReason, number]>([
        ["ipShort", 30],
        ["ipDaily", 60],
        ["global", 90],
    ])(
        "reason %s → 429 with Retry-After = retryAfterSeconds, body { error, reason, retryAfterSeconds }",
        async (reason, retryAfterSeconds) => {
            const { limiter } = makeLimiter({
                ok: false,
                reason,
                retryAfterSeconds,
            });
            const model = new MockLanguageModelV4({
                doStream: async () => ({ stream: successStream() }),
            });
            const res = await handleChatRequest(
                buildRequest({ body: validBody() }),
                {
                    limiter,
                    model,
                    system: SYSTEM,
                },
            );
            expect(res.status).toBe(429);
            expect(res.headers.get("retry-after")).toBe(
                String(retryAfterSeconds),
            );
            const body = await res.json();
            expect(body).toEqual({
                error: "rate_limited",
                reason,
                retryAfterSeconds,
            });
            expect(model.doStreamCalls).toHaveLength(0);
        },
    );
});

// --- Success ---

describe("Success", () => {
    it("200 and body contains the mocked text deltas", async () => {
        const { limiter } = makeLimiter({ ok: true });
        const model = new MockLanguageModelV4({
            doStream: async () => ({ stream: successStream(["Hel", "lo!"]) }),
        });
        const res = await handleChatRequest(
            buildRequest({ body: validBody() }),
            {
                limiter,
                model,
                system: SYSTEM,
            },
        );
        expect(res.status).toBe(200);
        const body = await res.text();
        expect(body).toContain("Hel");
        expect(body).toContain("lo!");
    });

    it("model receives system prompt as system message with cacheControl ephemeral; no other system message", async () => {
        const { limiter } = makeLimiter({ ok: true });
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        let capturedPrompt: any[] = [];
        const model = new MockLanguageModelV4({
            doStream: async (opts) => {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                capturedPrompt = opts.prompt as any[];
                return { stream: successStream() };
            },
        });
        const res = await handleChatRequest(
            buildRequest({ body: validBody() }),
            {
                limiter,
                model,
                system: SYSTEM,
            },
        );
        await res.text();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const sysMsgs = capturedPrompt.filter((m: any) => m.role === "system");
        expect(sysMsgs).toHaveLength(1);
        expect(sysMsgs[0].content).toBe(SYSTEM);
        expect(sysMsgs[0].providerOptions?.anthropic?.cacheControl?.type).toBe(
            "ephemeral",
        );
    });

    it("only last CHAT_LIMITS.historyWindow non-empty messages reach the model", async () => {
        // Use all-user messages so the window boundary never lands on an assistant
        // message (toChatHistory trims leading non-user messages after windowing).
        const total = CHAT_LIMITS.historyWindow + 2;
        const messages = Array.from({ length: total }, (_, i) => ({
            id: `m${i}`,
            role: "user" as const,
            parts: [{ type: "text", text: `text-${i}` }],
        }));
        const { limiter } = makeLimiter({ ok: true });
        let capturedPrompt: Array<{ role: string; content: unknown }> = [];
        const model = new MockLanguageModelV4({
            doStream: async (opts) => {
                capturedPrompt = opts.prompt as typeof capturedPrompt;
                return { stream: successStream() };
            },
        });
        const res = await handleChatRequest(
            buildRequest({ body: { messages } }),
            {
                limiter,
                model,
                system: SYSTEM,
            },
        );
        await res.text();

        const promptText = JSON.stringify(
            capturedPrompt.filter((m) => m.role !== "system"),
        );

        // Messages before the window must be absent
        expect(promptText).not.toContain("text-0");
        expect(promptText).not.toContain("text-1");

        // Last historyWindow messages must appear in order
        const windowStart = total - CHAT_LIMITS.historyWindow;
        let searchFrom = 0;
        for (let i = windowStart; i < total; i++) {
            const text = `text-${i}`;
            const idx = promptText.indexOf(text, searchFrom);
            expect(idx).toBeGreaterThan(-1);
            searchFrom = idx + text.length;
        }
    });

    it("providerOptions carry thinking disabled", async () => {
        const { limiter } = makeLimiter({ ok: true });
        let capturedOpts: unknown = null;
        const model = new MockLanguageModelV4({
            doStream: async (opts) => {
                capturedOpts = opts;
                return { stream: successStream() };
            },
        });
        const res = await handleChatRequest(
            buildRequest({ body: validBody() }),
            {
                limiter,
                model,
                system: SYSTEM,
            },
        );
        await res.text();

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const opts = capturedOpts as any;
        expect(opts?.providerOptions?.anthropic?.thinking?.type).toBe(
            "disabled",
        );
    });
});

// --- Error during streaming ---

describe("Error during streaming", () => {
    let consoleSpy: ReturnType<typeof jest.spyOn>;

    beforeEach(() => {
        consoleSpy = jest.spyOn(console, "error").mockImplementation(() => {});
    });

    afterEach(() => {
        consoleSpy.mockRestore();
    });

    // Emit a LanguageModelV4StreamPart error chunk so streamText's onError path is exercised
    // rather than erroring the ReadableStream itself, which escapes the retry handler.
    function errorStream(msg: string) {
        return simulateReadableStream({
            chunks: [{ type: "error" as const, error: new Error(msg) }],
        });
    }

    it("body contains generic message; does not contain the mocked provider error", async () => {
        const { limiter } = makeLimiter({ ok: true });
        const PROVIDER_MSG = "PROVIDER_ERROR_SECRET_XYZ";
        const model = new MockLanguageModelV4({
            doStream: async () => ({ stream: errorStream(PROVIDER_MSG) }),
        });
        const res = await handleChatRequest(
            buildRequest({ body: validBody() }),
            {
                limiter,
                model,
                system: SYSTEM,
            },
        );
        const body = await res.text();
        expect(body).toContain("The assistant is unavailable right now.");
        expect(body).not.toContain(PROVIDER_MSG);
    });

    it("console.error args do not contain the user message text", async () => {
        const { limiter } = makeLimiter({ ok: true });
        const USER_MSG = "my-secret-user-message-text-9876";
        const model = new MockLanguageModelV4({
            doStream: async () => ({ stream: errorStream("boom") }),
        });
        const res = await handleChatRequest(
            buildRequest({ body: validBody(USER_MSG) }),
            {
                limiter,
                model,
                system: SYSTEM,
            },
        );
        await res.text();
        const allArgs: string[] = consoleSpy.mock.calls.flat().map(String);
        expect(allArgs.some((a) => a.includes(USER_MSG))).toBe(false);
    });
});
