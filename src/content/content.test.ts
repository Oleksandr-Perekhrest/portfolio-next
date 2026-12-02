// outsource dependencies
import fs from "fs";
import path from "path";
import { it, expect, describe } from "@jest/globals";

// local dependencies
import { journey } from "./journey";
import { projects } from "./projects";
import en from "../../messages/en.json";
import uk from "../../messages/uk.json";
import { languages } from "./languages";
import { commercial } from "./commercial";

describe("projects message key parity", () => {
    it("every project id has a key in en.json and uk.json", () => {
        const enProjects = en.Experience.projects as Record<string, unknown>;
        const ukProjects = uk.Experience.projects as Record<string, unknown>;
        for (const project of projects) {
            expect(enProjects[project.id]).toBeDefined();
            expect(ukProjects[project.id]).toBeDefined();
        }
    });
});

describe("commercial message key parity", () => {
    it("every commercial id has a key in en.json and uk.json", () => {
        const enItems = en.Experience.commercial.items as Record<
            string,
            unknown
        >;
        const ukItems = uk.Experience.commercial.items as Record<
            string,
            unknown
        >;
        for (const item of commercial) {
            expect(enItems[item.id]).toBeDefined();
            expect(ukItems[item.id]).toBeDefined();
        }
    });
});

describe("journey message key parity", () => {
    it("every journey id has a key in en.json and uk.json", () => {
        const enJourney = en.About.journey as Record<string, unknown>;
        const ukJourney = uk.About.journey as Record<string, unknown>;
        for (const entry of journey) {
            expect(enJourney[entry.id]).toBeDefined();
            expect(ukJourney[entry.id]).toBeDefined();
        }
    });
});

describe("languages message key parity", () => {
    it("every language code has a key in en.json and uk.json", () => {
        const enLangs = en.About.languages as Record<string, unknown>;
        const ukLangs = uk.About.languages as Record<string, unknown>;
        for (const lang of languages) {
            expect(enLangs[lang.code]).toBeDefined();
            expect(ukLangs[lang.code]).toBeDefined();
        }
    });
});

describe("Experience.demo key parity", () => {
    it("en.json and uk.json have the same keys under Experience.demo", () => {
        const enKeys = Object.keys(en.Experience.demo).sort();
        const ukKeys = Object.keys(uk.Experience.demo).sort();
        expect(enKeys).toEqual(ukKeys);
    });
});

describe("project images", () => {
    it("every project image exists in public/", () => {
        for (const project of projects) {
            const fullPath = path.join(process.cwd(), "public", project.image);
            expect(fs.existsSync(fullPath)).toBe(true);
        }
    });
});

describe("commercial content – description and highlights", () => {
    it("every item: names and descriptions are non-empty", () => {
        for (const item of commercial) {
            const enItem = en.Experience.commercial.items[item.id];
            const ukItem = uk.Experience.commercial.items[item.id];
            expect(enItem.name.trim()).not.toBe("");
            expect(enItem.description.trim()).not.toBe("");
            expect(ukItem.name.trim()).not.toBe("");
            expect(ukItem.description.trim()).not.toBe("");
        }
    });

    it("every item: en description has 15–45 words", () => {
        for (const item of commercial) {
            const { description } = en.Experience.commercial.items[item.id];
            const wordCount = description.trim().split(/\s+/).length;
            expect(wordCount).toBeGreaterThanOrEqual(15);
            expect(wordCount).toBeLessThanOrEqual(45);
        }
    });

    it("every item: highlights has 2–5 non-empty items and en/uk counts match", () => {
        for (const item of commercial) {
            const enItem = en.Experience.commercial.items[item.id];
            const ukItem = uk.Experience.commercial.items[item.id];
            expect(enItem.highlights.length).toBeGreaterThanOrEqual(2);
            expect(enItem.highlights.length).toBeLessThanOrEqual(5);
            for (const h of enItem.highlights) {
                expect(h.trim()).not.toBe("");
            }
            for (const h of ukItem.highlights) {
                expect(h.trim()).not.toBe("");
            }
            expect(ukItem.highlights.length).toBe(enItem.highlights.length);
        }
    });
});
