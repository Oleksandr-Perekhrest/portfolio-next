// outsource dependencies
import { it, expect, describe, beforeAll } from "@jest/globals";

// local dependencies
import { techs } from "@/content/tech";
import en from "../../../messages/en.json";
import { projects } from "@/content/projects";
import { commercial } from "@/content/commercial";
import { buildSystemPrompt } from "./systemPrompt";

let prompt: string;

beforeAll(() => {
    prompt = buildSystemPrompt();
});

describe("buildSystemPrompt", () => {
    describe("XML section structure", () => {
        it.each([
            ["<rules>", "</rules>"],
            ["<site_content>", "</site_content>"],
            ["<cv>", "</cv>"],
            ["<about_extended>", "</about_extended>"],
        ])(
            "section %s appears exactly once with its closing tag",
            (opening, closing) => {
                const closeCount = prompt.split(closing).length - 1;
                expect(closeCount).toBe(1);

                const openAtLineStart = (
                    prompt.match(new RegExp(`^${opening}`, "gm")) ?? []
                ).length;
                expect(openAtLineStart).toBe(1);
            },
        );

        it("sections appear in order: <rules>, <site_content>, <cv>, <about_extended>", () => {
            const positions = [
                "</rules>",
                "</site_content>",
                "</cv>",
                "</about_extended>",
            ].map((tag) => prompt.indexOf(tag));
            for (let i = 1; i < positions.length; i++) {
                expect(positions[i]).toBeGreaterThan(positions[i - 1]!);
            }
        });
    });

    describe("project coverage", () => {
        it("all projects appear with name, repoUrl, and demo url", () => {
            const missing = projects.filter(
                (p) =>
                    !prompt.includes(p.name) ||
                    !prompt.includes(p.repoUrl) ||
                    !prompt.includes(p.demo.url),
            );
            expect(
                missing.map((p) => ({
                    name: p.name,
                    repoUrl: p.repoUrl,
                    demoUrl: p.demo.url,
                })),
            ).toEqual([]);
        });

        it("precondition: at least one live project and at least one apk project exist", () => {
            expect(projects.some((p) => p.demo.kind === "live")).toBe(true);
            expect(projects.some((p) => p.demo.kind === "apk")).toBe(true);
        });

        it("every live project appears in the prompt as 'Live demo: <url>'", () => {
            const liveProjects = projects.filter((p) => p.demo.kind === "live");
            for (const p of liveProjects) {
                expect(prompt).toContain(`Live demo: ${p.demo.url}`);
            }
        });

        it("every apk project appears as 'Android APK (no web demo): <url>' and NOT as 'Live demo: <url>'", () => {
            const apkProjects = projects.filter((p) => p.demo.kind === "apk");
            for (const p of apkProjects) {
                expect(prompt).toContain(
                    `Android APK (no web demo): ${p.demo.url}`,
                );
                expect(prompt).not.toContain(`Live demo: ${p.demo.url}`);
            }
        });
    });

    describe("tech coverage", () => {
        it("all techs appear by name", () => {
            const missing = techs.filter((t) => !prompt.includes(t.name));
            expect(missing.map((t) => t.name)).toEqual([]);
        });
    });

    describe("privacy", () => {
        it("contains no Ukrainian phone prefix (+380)", () => {
            expect(prompt).not.toContain("+380");
        });

        it("contains no email address (@ followed by a domain)", () => {
            expect(prompt).not.toMatch(/@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
        });
    });

    describe("commercial project coverage", () => {
        it("every commercial item: en description and each highlight appear after the project name", () => {
            for (const item of commercial) {
                const { name, description, highlights } =
                    en.Experience.commercial.items[item.id];
                const nameIdx = prompt.indexOf(name);
                expect(nameIdx).toBeGreaterThan(-1);
                const afterName = prompt.slice(nameIdx);
                expect(afterName).toContain(description);
                for (const h of highlights) {
                    expect(afterName).toContain(h);
                }
            }
        });
    });

    describe("rules section", () => {
        it("mentions all three fact-source tags by name", () => {
            const rulesContent =
                prompt.match(/<rules>([\s\S]*?)<\/rules>/)?.[1] ?? "";
            expect(rulesContent).toContain("<site_content>");
            expect(rulesContent).toContain("<cv>");
            expect(rulesContent).toContain("<about_extended>");
        });
    });

    describe("Hero.keywords coverage", () => {
        it("prompt contains every keyword from en.Hero.keywords", () => {
            for (const keyword of en.Hero.keywords) {
                expect(prompt).toContain(keyword);
            }
        });
    });

    describe("job title", () => {
        it("contains 'Full-Stack Developer'", () => {
            expect(prompt).toContain("Full-Stack Developer");
        });

        it("does not contain 'Web Engineer'", () => {
            expect(prompt).not.toContain("Web Engineer");
        });
    });
});
