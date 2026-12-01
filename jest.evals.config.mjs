// outsource dependencies
import nextJest from "next/jest.js";

const createJestConfig = nextJest({ dir: "./" });

/** @type {import("jest").Config} */
const config = {
    testEnvironment: "node",
    testMatch: ["<rootDir>/evals/**/*.eval.ts"],
    testTimeout: 60000,
    moduleNameMapper: {
        "^@/(.*)$": "<rootDir>/src/$1",
    },
};

export default async function getJestEvalsConfig() {
    const resolved = await createJestConfig(config)();
    resolved.transformIgnorePatterns = [
        "/node_modules/(?!(.pnpm/.+/node_modules/)?(next-intl|use-intl|intl-messageformat|icu-minify|@formatjs/fast-memoize|@formatjs/icu-messageformat-parser|@formatjs/icu-skeleton-parser|@formatjs/intl-localematcher|@schummar/icu-type-parser|ai|@ai-sdk\\/[^/]+|@workflow\\/[^/]+|uncrypto|zod)/)",
        "^.+\\.module\\.(css|sass|scss)$",
    ];
    return resolved;
}
