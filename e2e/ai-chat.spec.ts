// outsource dependencies
import { test, expect, type Page } from "@playwright/test";

// local dependencies
import en from "../messages/en.json";
import uk from "../messages/uk.json";

const SSE_SUCCESS_BODY = [
    'data: {"type":"start"}',
    "",
    'data: {"type":"start-step"}',
    "",
    'data: {"type":"text-start","id":"0"}',
    "",
    'data: {"type":"text-delta","id":"0","delta":"Oleksandr builds "}',
    "",
    'data: {"type":"text-delta","id":"0","delta":"web apps."}',
    "",
    'data: {"type":"text-end","id":"0"}',
    "",
    'data: {"type":"finish-step"}',
    "",
    'data: {"type":"finish","finishReason":"stop"}',
    "",
    "data: [DONE]",
    "",
    "",
].join("\n");

async function routeSuccess(page: Page) {
    await page.route("**/api/chat", (route) =>
        route.fulfill({
            status: 200,
            headers: {
                "content-type": "text/event-stream",
                "x-vercel-ai-ui-message-stream": "v1",
            },
            body: SSE_SUCCESS_BODY,
        }),
    );
}

async function routeLimit(page: Page) {
    await page.route("**/api/chat", (route) =>
        route.fulfill({
            status: 429,
            headers: { "content-type": "application/json" },
            body: JSON.stringify({
                error: "rate_limited",
                reason: "global",
                retryAfterSeconds: 60,
            }),
        }),
    );
}

test("Desktop: launcher opens dialog with focused textarea, suggestion sends one request, answer appears, Escape closes dialog and returns focus, reopening keeps answer", async ({
    page,
}, testInfo) => {
    test.skip(testInfo.project.name === "mobile-chrome", "Desktop only");

    const requestBodies: unknown[] = [];
    await page.route("**/api/chat", async (route) => {
        requestBodies.push(route.request().postDataJSON());
        await route.fulfill({
            status: 200,
            headers: {
                "content-type": "text/event-stream",
                "x-vercel-ai-ui-message-stream": "v1",
            },
            body: SSE_SUCCESS_BODY,
        });
    });

    await page.goto("/en");

    const launcher = page.getByRole("button", {
        name: en.Chat.launcherLabel,
    });
    await launcher.click();

    const dialog = page.getByRole("dialog", { name: en.Chat.title });
    await expect(dialog).toBeVisible();
    await expect(
        page.getByRole("textbox", { name: en.Chat.inputLabel }),
    ).toBeFocused();

    const suggestion = en.Chat.suggestions[0]!;
    await page.getByRole("button", { name: suggestion }).click();

    await expect(page.getByRole("log")).toContainText(
        "Oleksandr builds web apps.",
    );
    expect(requestBodies).toHaveLength(1);
    expect(JSON.stringify(requestBodies[0])).toContain(suggestion);

    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
    await expect(launcher).toBeFocused();

    await launcher.click();
    await expect(dialog).toBeVisible();
    await expect(page.getByRole("log")).toContainText(
        "Oleksandr builds web apps.",
    );
});

test("Desktop: global rate limit shows error text, disables textarea, go-to-form closes chat and opens contact dialog", async ({
    page,
}, testInfo) => {
    test.skip(testInfo.project.name === "mobile-chrome", "Desktop only");

    await routeLimit(page);
    await page.goto("/en");

    const launcher = page.getByRole("button", {
        name: en.Chat.launcherLabel,
    });
    await launcher.click();

    const dialog = page.getByRole("dialog", { name: en.Chat.title });
    await expect(dialog).toBeVisible();

    const textarea = page.getByRole("textbox", { name: en.Chat.inputLabel });
    await textarea.fill("What is his experience?");
    await textarea.press("Enter");

    await expect(page.getByText(en.Chat.errors.global)).toBeVisible();
    await expect(textarea).toBeDisabled();

    await page.getByRole("button", { name: en.Chat.toForm }).click();

    await expect(dialog).not.toBeVisible();
    await expect(
        page.getByRole("dialog", { name: en.ContactForm.title }),
    ).toBeVisible();
});

test("Mobile /uk: launcher and controls pill are on the same row with gap ≥ 8px; dialog covers viewport and focuses close button", async ({
    page,
}, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-chrome", "Mobile only");

    await routeSuccess(page);
    await page.goto("/uk");

    const launcher = page.getByRole("button", {
        name: uk.Chat.launcherLabel,
    });
    const launcherBox = await launcher.boundingBox();
    expect(launcherBox).not.toBeNull();

    // Locate the controls pill as the grandparent of the locale switch nav.
    const pillBox = await page.evaluate((label: string) => {
        const nav = document.querySelector<HTMLElement>(
            `[aria-label="${label}"]`,
        );
        if (!nav) return null;
        const pill = nav.parentElement?.parentElement;
        if (!pill) return null;
        const r = pill.getBoundingClientRect();
        return { x: r.x, y: r.y, width: r.width, height: r.height };
    }, uk.LocaleSwitch.label);
    expect(pillBox).not.toBeNull();

    // Launcher and pill share the same vertical position (tops within 1px).
    expect(Math.abs(launcherBox!.y - pillBox!.y)).toBeLessThanOrEqual(1);

    // Horizontal gap between pill right edge and launcher left edge.
    const gap = launcherBox!.x - (pillBox!.x + pillBox!.width);
    console.log(`Mobile controls-pill → launcher gap: ${gap.toFixed(1)}px`);
    expect(gap).toBeGreaterThanOrEqual(8);

    // Open chat; dialog must cover the full viewport.
    await launcher.click();

    const dialog = page.getByRole("dialog", { name: uk.Chat.title });
    await expect(dialog).toBeVisible();

    const dialogBox = await dialog.boundingBox();
    expect(dialogBox).not.toBeNull();
    const viewport = page.viewportSize();
    expect(viewport).not.toBeNull();

    expect(Math.abs(dialogBox!.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(dialogBox!.y)).toBeLessThanOrEqual(1);
    expect(Math.abs(dialogBox!.width - viewport!.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(dialogBox!.height - viewport!.height)).toBeLessThanOrEqual(
        1,
    );

    // On mobile the close button, not the textarea, receives initial focus.
    await expect(
        page.getByRole("button", { name: uk.Chat.close }),
    ).toBeFocused();
});
