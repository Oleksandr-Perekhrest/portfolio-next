// outsource dependencies
import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

// local dependencies
import { getCvPath } from "../src/content/cv";

// Paths and filenames derived from src/content/cv.ts
const EN_PDF_PATH = getCvPath("en");
const EN_PDF_FILENAME = EN_PDF_PATH.replace(/^\/cv\//, "");
const UK_PDF_PATH = getCvPath("uk");
const UK_PDF_FILENAME = UK_PDF_PATH.replace(/^\/cv\//, "");

test.describe("CV", () => {
    test("Download PDF on /en triggers download with the EN filename", async ({
        page,
    }) => {
        await page.goto("/en");
        const [download] = await Promise.all([
            page.waitForEvent("download"),
            page.getByRole("link", { name: "Download CV (PDF)" }).click(),
        ]);
        expect(download.suggestedFilename()).toBe(EN_PDF_FILENAME);
        const filePath = await download.path();
        expect(filePath).not.toBeNull();
        expect(readFileSync(filePath!).subarray(0, 4).toString("ascii")).toBe(
            "%PDF",
        );
    });

    test("Download PDF on /uk triggers download with the UA filename", async ({
        page,
    }) => {
        await page.goto("/uk");
        const [download] = await Promise.all([
            page.waitForEvent("download"),
            page.getByRole("link", { name: "Завантажити CV (PDF)" }).click(),
        ]);
        expect(download.suggestedFilename()).toBe(UK_PDF_FILENAME);
        const filePath = await download.path();
        expect(filePath).not.toBeNull();
        expect(readFileSync(filePath!).subarray(0, 4).toString("ascii")).toBe(
            "%PDF",
        );
    });

    test("View CV on /en opens a dialog on desktop", async ({
        page,
        context,
        isMobile,
    }) => {
        // Below the tablet breakpoint the link opens a new tab by design
        test.skip(
            isMobile,
            "below the tablet breakpoint the link opens a new tab by design",
        );

        await page.goto("/en");
        await page.getByRole("link", { name: "View CV" }).click();

        // Dialog appears and no new tab was opened
        await expect(page.getByRole("dialog", { name: "CV" })).toBeVisible();
        expect(context.pages()).toHaveLength(1);

        // iframe carries the EN PDF path
        await expect(page.getByTitle("CV")).toHaveAttribute("src", EN_PDF_PATH);

        // Escape closes dialog and returns focus to the trigger link
        await page.keyboard.press("Escape");
        await expect(page.getByRole("dialog")).not.toBeVisible();
        await expect(page.getByRole("link", { name: "View CV" })).toBeFocused();
    });

    test("View CV on /en opens a new tab on mobile", async ({
        page,
        context,
        isMobile,
    }) => {
        // Below the tablet breakpoint the link opens a new tab by design
        test.skip(
            !isMobile,
            "below the tablet breakpoint the link opens a new tab by design",
        );

        await page.goto("/en");
        // Headless Chromium has no PDF viewer — the popup stays at about:blank and
        // the PDF becomes a download. The popup's first navigation request has no
        // frame yet, so the test asserts the popup event plus the PDF request.
        await Promise.all([
            page.waitForEvent("popup"),
            context.waitForEvent("request", (r) =>
                r.url().includes(EN_PDF_PATH),
            ),
            page.getByRole("link", { name: "View CV" }).click(),
        ]);

        // No dialog on the original page
        await expect(page.getByRole("dialog")).not.toBeVisible();
    });
});
