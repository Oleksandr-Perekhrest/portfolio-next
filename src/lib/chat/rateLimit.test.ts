// outsource dependencies
import {
    it,
    jest,
    expect,
    describe,
    afterEach,
    beforeAll,
    beforeEach,
} from "@jest/globals";

// local dependencies
// rateLimit.ts is loaded via dynamic import in beforeAll because @upstash/redis pulls in
// an ESM sub-dependency (uncrypto) that cannot be statically required by Jest's transform.
import type * as RateLimitModule from "./rateLimit";

type FakeResult = { success: boolean; reset: number };

function makeCounter(result: FakeResult) {
    return {
        calls: [] as string[],
        async limit(identifier: string) {
            this.calls.push(identifier);
            return result;
        },
    };
}

const IP = "1.2.3.4";

let createChatLimiter: (typeof RateLimitModule)["createChatLimiter"];
let getClientIp: (typeof RateLimitModule)["getClientIp"];

beforeAll(async () => {
    jest.mock("@upstash/redis", () => ({ Redis: class {} }));
    jest.mock("@upstash/ratelimit", () => ({
        Ratelimit: Object.assign(class {}, {
            slidingWindow: () => null,
            fixedWindow: () => null,
        }),
    }));
    const mod = await import("./rateLimit");
    createChatLimiter = mod.createChatLimiter;
    getClientIp = mod.getClientIp;
});

describe("createChatLimiter", () => {
    describe("all pass", () => {
        it("returns ok:true and calls each counter once with the right identifier", async () => {
            const ipShort = makeCounter({ success: true, reset: 0 });
            const ipDaily = makeCounter({ success: true, reset: 0 });
            const global = makeCounter({ success: true, reset: 0 });
            const limiter = createChatLimiter({ ipShort, ipDaily, global });

            const result = await limiter.check(IP);

            expect(result).toEqual({ ok: true });
            expect(ipShort.calls).toEqual([IP]);
            expect(ipDaily.calls).toEqual([IP]);
            expect(global.calls).toEqual(["global"]);
        });
    });

    describe("ipShort fails", () => {
        it("returns reason ipShort and does not call ipDaily or global", async () => {
            const ipShort = makeCounter({
                success: false,
                reset: Date.now() + 1_000,
            });
            const ipDaily = makeCounter({ success: true, reset: 0 });
            const global = makeCounter({ success: true, reset: 0 });
            const limiter = createChatLimiter({ ipShort, ipDaily, global });

            const result = await limiter.check(IP);

            expect(result.ok).toBe(false);
            if (!result.ok) expect(result.reason).toBe("ipShort");
            expect(ipDaily.calls).toHaveLength(0);
            expect(global.calls).toHaveLength(0);
        });
    });

    describe("ipDaily fails", () => {
        it("returns reason ipDaily and does not call global", async () => {
            const ipShort = makeCounter({ success: true, reset: 0 });
            const ipDaily = makeCounter({
                success: false,
                reset: Date.now() + 1_000,
            });
            const global = makeCounter({ success: true, reset: 0 });
            const limiter = createChatLimiter({ ipShort, ipDaily, global });

            const result = await limiter.check(IP);

            expect(result.ok).toBe(false);
            if (!result.ok) expect(result.reason).toBe("ipDaily");
            expect(global.calls).toHaveLength(0);
        });
    });

    describe("global fails", () => {
        it("returns reason global", async () => {
            const ipShort = makeCounter({ success: true, reset: 0 });
            const ipDaily = makeCounter({ success: true, reset: 0 });
            const global = makeCounter({
                success: false,
                reset: Date.now() + 1_000,
            });
            const limiter = createChatLimiter({ ipShort, ipDaily, global });

            const result = await limiter.check(IP);

            expect(result.ok).toBe(false);
            if (!result.ok) expect(result.reason).toBe("global");
        });
    });

    describe("retryAfterSeconds", () => {
        let nowSpy: ReturnType<typeof jest.spyOn>;

        beforeEach(() => {
            nowSpy = jest.spyOn(Date, "now").mockReturnValue(1_000_000);
        });

        afterEach(() => {
            nowSpy.mockRestore();
        });

        it("reset 30.2 s ahead → 31", async () => {
            const ipShort = makeCounter({ success: false, reset: 1_030_200 });
            const limiter = createChatLimiter({
                ipShort,
                ipDaily: makeCounter({ success: true, reset: 0 }),
                global: makeCounter({ success: true, reset: 0 }),
            });
            const result = await limiter.check(IP);
            expect(result.ok).toBe(false);
            if (!result.ok) expect(result.retryAfterSeconds).toBe(31);
        });

        it("reset in the past → 1", async () => {
            const ipShort = makeCounter({ success: false, reset: 999_000 });
            const limiter = createChatLimiter({
                ipShort,
                ipDaily: makeCounter({ success: true, reset: 0 }),
                global: makeCounter({ success: true, reset: 0 }),
            });
            const result = await limiter.check(IP);
            expect(result.ok).toBe(false);
            if (!result.ok) expect(result.retryAfterSeconds).toBe(1);
        });
    });
});

describe("getClientIp", () => {
    it.each<[string, Record<string, string>, string]>([
        [
            "x-forwarded-for: 'a, b' — first entry trimmed",
            { "x-forwarded-for": "a, b" },
            "a",
        ],
        [
            "x-real-ip when no x-forwarded-for",
            { "x-real-ip": "5.6.7.8" },
            "5.6.7.8",
        ],
        ["unknown when neither header is set", {}, "unknown"],
    ])("%s", (_label, headersInit, expected) => {
        expect(getClientIp(new Headers(headersInit))).toBe(expected);
    });
});
