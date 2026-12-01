// outsource dependencies
import "server-only";
import { Redis } from "@upstash/redis";
import { Ratelimit } from "@upstash/ratelimit";

// local dependencies
import { CHAT_LIMITS } from "@/lib/chat/config";

export type LimitReason = "ipShort" | "ipDaily" | "global";

export type LimitResult =
    | { ok: true }
    | { ok: false; reason: LimitReason; retryAfterSeconds: number };

export interface ChatLimiter {
    check(ip: string): Promise<LimitResult>;
}

type Counter = {
    limit(identifier: string): Promise<{ success: boolean; reset: number }>;
};

function retryAfterSeconds(reset: number): number {
    return Math.max(1, Math.ceil((reset - Date.now()) / 1000));
}

export function createChatLimiter(counters: {
    ipShort: Counter;
    ipDaily: Counter;
    global: Counter;
}): ChatLimiter {
    return {
        async check(ip: string): Promise<LimitResult> {
            const short = await counters.ipShort.limit(ip);
            if (!short.success) {
                return {
                    ok: false,
                    reason: "ipShort",
                    retryAfterSeconds: retryAfterSeconds(short.reset),
                };
            }

            const daily = await counters.ipDaily.limit(ip);
            if (!daily.success) {
                return {
                    ok: false,
                    reason: "ipDaily",
                    retryAfterSeconds: retryAfterSeconds(daily.reset),
                };
            }

            // The global counter is consumed only after IP checks pass, so a single abusive
            // client cannot use up the global daily limit for everyone.
            const global = await counters.global.limit("global");
            if (!global.success) {
                return {
                    ok: false,
                    reason: "global",
                    retryAfterSeconds: retryAfterSeconds(global.reset),
                };
            }

            return { ok: true };
        },
    };
}

function createUpstashLimiter(redis: Redis, envName: string): ChatLimiter {
    const ipShort = new Ratelimit({
        redis,
        limiter: Ratelimit.slidingWindow(
            CHAT_LIMITS.ipShort.limit,
            CHAT_LIMITS.ipShort.window,
        ),
        analytics: false,
        prefix: `chat:${envName}:ipShort`,
    });

    const ipDaily = new Ratelimit({
        redis,
        limiter: Ratelimit.fixedWindow(
            CHAT_LIMITS.ipDaily.limit,
            CHAT_LIMITS.ipDaily.window,
        ),
        analytics: false,
        prefix: `chat:${envName}:ipDaily`,
    });

    const globalDaily = new Ratelimit({
        redis,
        limiter: Ratelimit.fixedWindow(
            CHAT_LIMITS.globalDaily.limit,
            CHAT_LIMITS.globalDaily.window,
        ),
        analytics: false,
        prefix: `chat:${envName}:global`,
    });

    return createChatLimiter({ ipShort, ipDaily, global: globalDaily });
}

export const noopLimiter: ChatLimiter = {
    async check() {
        return { ok: true };
    },
};

let limiterInstance: ChatLimiter | undefined;

export function getChatLimiter(): ChatLimiter {
    if (limiterInstance !== undefined) return limiterInstance;

    const url = process.env.KV_REST_API_URL;
    const token = process.env.KV_REST_API_TOKEN;
    const onVercel = Boolean(process.env.VERCEL_ENV);

    if (url && token) {
        const redis = new Redis({ url, token });
        const envName = process.env.VERCEL_ENV ?? "development";
        limiterInstance = createUpstashLimiter(redis, envName);
        return limiterInstance;
    }

    if (onVercel) {
        const missing = (
            [!url && "KV_REST_API_URL", !token && "KV_REST_API_TOKEN"] as const
        )
            .filter(Boolean)
            .join(", ");
        throw new Error(
            `Chat rate limiting requires ${missing} to be set on Vercel.`,
        );
    }

    console.warn(
        "Chat rate limiting is disabled: KV_REST_API_URL or KV_REST_API_TOKEN is not set.",
    );
    limiterInstance = noopLimiter;
    return limiterInstance;
}

// On Vercel x-forwarded-for is set by the platform, so the first entry is the client IP.
export function getClientIp(headers: Headers): string {
    const forwarded = headers.get("x-forwarded-for");
    if (forwarded) {
        return (forwarded.split(",")[0] ?? forwarded).trim();
    }
    return headers.get("x-real-ip") ?? "unknown";
}
