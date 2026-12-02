// outsource dependencies
import { test, expect } from "@playwright/test";

// ── Case 1: Desktop — split button does not wrap ──────────────────────────────
// Runs on chromium + webkit: height measurement is engine-independent but we
// verify cross-engine consistency here.

for (const locale of ["uk", "en"] as const) {
    test(`Desktop 1280×900 ${locale}: View CV and download links share the same top and height 48`, async ({
        page,
    }, testInfo) => {
        testInfo.skip(
            testInfo.project.name === "mobile-chrome",
            "Layout geometry tested on desktop engines only",
        );
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto(`/${locale}`);

        const viewCvName = locale === "uk" ? "Переглянути CV" : "View CV";
        const downloadName =
            locale === "uk" ? "Завантажити CV (PDF)" : "Download CV (PDF)";

        const viewCv = page.getByRole("link", { name: viewCvName });
        const download = page.getByRole("link", { name: downloadName });

        const viewBox = await viewCv.boundingBox();
        const dlBox = await download.boundingBox();

        expect(viewBox).not.toBeNull();
        expect(dlBox).not.toBeNull();

        const viewTop = viewBox!.y;
        const dlTop = dlBox!.y;
        const viewH = viewBox!.height;
        const dlH = dlBox!.height;

        console.log(
            `[${locale}][${testInfo.project.name}] View CV top=${viewTop.toFixed(1)} h=${viewH.toFixed(1)} | Download top=${dlTop.toFixed(1)} h=${dlH.toFixed(1)}`,
        );

        expect(Math.abs(viewTop - dlTop)).toBeLessThanOrEqual(1);
        expect(Math.abs(viewH - 48)).toBeLessThanOrEqual(1);
        expect(Math.abs(dlH - 48)).toBeLessThanOrEqual(1);
    });
}

// ── Case 2: Desktop uk — Contact link left-aligns with View CV text ───────────
// Runs on chromium + webkit: Range text measurement can differ between engines.

test("Desktop 1280×900 uk: Contact link text left-aligns with View CV text (±1px)", async ({
    page,
}, testInfo) => {
    testInfo.skip(
        testInfo.project.name === "mobile-chrome",
        "Layout geometry tested on desktop engines only",
    );
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/uk");

    const viewCv = page.getByRole("link", { name: "Переглянути CV" });
    // Scope to <main> so the header nav link (Контакти) is never matched.
    const contactLink = page
        .getByRole("main")
        .getByRole("link", { name: "Зв’язатися" });

    await expect(viewCv).toBeVisible();
    await expect(contactLink).toBeVisible();

    const viewCvTextLeft = await viewCv.evaluate((el) => {
        for (const node of el.childNodes) {
            if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
                const range = document.createRange();
                range.selectNodeContents(node);
                return range.getBoundingClientRect().left;
            }
        }
        return el.getBoundingClientRect().left;
    });

    const contactTextLeft = await contactLink.evaluate((el) => {
        for (const node of el.childNodes) {
            if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
                const range = document.createRange();
                range.selectNodeContents(node);
                return range.getBoundingClientRect().left;
            }
        }
        return el.getBoundingClientRect().left;
    });

    console.log(
        `[${testInfo.project.name}] View CV text left=${viewCvTextLeft.toFixed(1)} | Contact link text left=${contactTextLeft.toFixed(1)}`,
    );

    expect(viewCvTextLeft).toBeGreaterThan(0);
    expect(contactTextLeft).toBeGreaterThan(0);
    expect(Math.abs(viewCvTextLeft - contactTextLeft)).toBeLessThanOrEqual(1);
});

// ── Case 3: Mobile uk — split button spans full width, Contact centered ────────
// Chromium only: container measurement does not vary between engines.

test("Mobile 390×844 uk: split button spans actions width and Contact link is centered", async ({
    page,
}, testInfo) => {
    testInfo.skip(
        testInfo.project.name !== "chromium",
        "Container geometry does not depend on the browser engine",
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/uk");

    const viewCv = page.getByRole("link", { name: "Переглянути CV" });
    const download = page.getByRole("link", {
        name: "Завантажити CV (PDF)",
    });
    const contactLink = page
        .getByRole("main")
        .getByRole("link", { name: "Зв’язатися" });

    const viewBox = await viewCv.boundingBox();
    const dlBox = await download.boundingBox();
    const contactBox = await contactLink.boundingBox();

    expect(viewBox).not.toBeNull();
    expect(dlBox).not.toBeNull();
    expect(contactBox).not.toBeNull();

    const splitBtnLeft = Math.min(viewBox!.x, dlBox!.x);
    const splitBtnRight = Math.max(
        viewBox!.x + viewBox!.width,
        dlBox!.x + dlBox!.width,
    );
    const splitBtnWidth = splitBtnRight - splitBtnLeft;

    // Actions container width: measure the parent of the "View CV" link's parent
    // (splitBtn > actions). The split button group is the parent of the View CV link.
    const actionsWidth = await viewCv.evaluate((el) => {
        const splitBtnEl = el.parentElement;
        const actionsEl = splitBtnEl?.parentElement;
        return actionsEl ? actionsEl.getBoundingClientRect().width : -1;
    });

    console.log(
        `Split button width=${splitBtnWidth.toFixed(1)} | Actions container width=${actionsWidth.toFixed(1)}`,
    );

    expect(actionsWidth).toBeGreaterThan(0);
    expect(Math.abs(splitBtnWidth - actionsWidth)).toBeLessThanOrEqual(1);

    const leftGap = contactBox!.x - splitBtnLeft;
    const rightGap =
        splitBtnLeft + actionsWidth - (contactBox!.x + contactBox!.width);

    console.log(
        `Contact: left gap=${leftGap.toFixed(1)} right gap=${rightGap.toFixed(1)}`,
    );

    expect(Math.abs(leftGap - rightGap)).toBeLessThanOrEqual(1);
});

// ── Case 4: Contact section alignment ─────────────────────────────────────────
// Chromium only: flex alignment does not depend on the browser engine.

test("Contact section 1280×900 uk: email button and logos share vertical center (±2px)", async ({
    page,
}, testInfo) => {
    testInfo.skip(
        testInfo.project.name !== "chromium",
        "Flex alignment geometry does not depend on the browser engine",
    );
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/uk");

    const emailBtn = page.getByRole("button", { name: "Написати мені" });
    const telegramLink = page.getByRole("link", { name: /Telegram/ });
    const linkedinLink = page.getByRole("link", { name: /LinkedIn/ });
    const githubLink = page.getByRole("link", { name: /GitHub/ });

    await emailBtn.scrollIntoViewIfNeeded();

    const emailBox = await emailBtn.boundingBox();
    const telegramBox = await telegramLink.boundingBox();
    const linkedinBox = await linkedinLink.boundingBox();
    const githubBox = await githubLink.boundingBox();

    expect(emailBox).not.toBeNull();
    expect(telegramBox).not.toBeNull();
    expect(linkedinBox).not.toBeNull();
    expect(githubBox).not.toBeNull();

    const emailMidY = emailBox!.y + emailBox!.height / 2;
    const telegramMidY = telegramBox!.y + telegramBox!.height / 2;
    const linkedinMidY = linkedinBox!.y + linkedinBox!.height / 2;
    const githubMidY = githubBox!.y + githubBox!.height / 2;

    console.log(
        `Contact desktop: emailMe midY=${emailMidY.toFixed(1)} | Telegram midY=${telegramMidY.toFixed(1)} | LinkedIn midY=${linkedinMidY.toFixed(1)} | GitHub midY=${githubMidY.toFixed(1)}`,
    );

    expect(Math.abs(emailMidY - telegramMidY)).toBeLessThanOrEqual(2);
    expect(Math.abs(emailMidY - linkedinMidY)).toBeLessThanOrEqual(2);
    expect(Math.abs(emailMidY - githubMidY)).toBeLessThanOrEqual(2);
});

test("Contact section 390×844 uk: email button spans row width and logos group is centered (±1px)", async ({
    page,
}, testInfo) => {
    testInfo.skip(
        testInfo.project.name !== "chromium",
        "Flex alignment geometry does not depend on the browser engine",
    );
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/uk");

    const emailBtn = page.getByRole("button", { name: "Написати мені" });
    // The logo group is the parent of the Telegram link.
    const telegramLink = page.getByRole("link", { name: /Telegram/ });

    await emailBtn.scrollIntoViewIfNeeded();

    const emailBox = await emailBtn.boundingBox();
    expect(emailBox).not.toBeNull();

    // The logo group is the parent of the Telegram link; its parent is the
    // contact row (links container) that also contains the email button.
    const { linksWidth, iconGroupLeftGap, iconGroupRightGap } =
        await telegramLink.evaluate((el) => {
            const iconGroupEl = el.parentElement;
            const linksEl = iconGroupEl?.parentElement;
            if (!iconGroupEl || !linksEl)
                return {
                    linksWidth: -1,
                    iconGroupLeftGap: -1,
                    iconGroupRightGap: -1,
                };
            const linksRect = linksEl.getBoundingClientRect();
            const iconRect = iconGroupEl.getBoundingClientRect();
            return {
                linksWidth: linksRect.width,
                iconGroupLeftGap: iconRect.left - linksRect.left,
                iconGroupRightGap: linksRect.right - iconRect.right,
            };
        });

    expect(linksWidth).toBeGreaterThan(0);

    const emailWidth = emailBox!.width;

    console.log(
        `Contact mobile: emailMe width=${emailWidth.toFixed(1)} | links container width=${linksWidth.toFixed(1)} | iconGroup leftGap=${iconGroupLeftGap.toFixed(1)} rightGap=${iconGroupRightGap.toFixed(1)}`,
    );

    expect(Math.abs(emailWidth - linksWidth)).toBeLessThanOrEqual(1);
    expect(Math.abs(iconGroupLeftGap - iconGroupRightGap)).toBeLessThanOrEqual(
        1,
    );
});

// ── Case 5: Narrow 320×640 uk — labels don't wrap (height stays 48) ───────────
// Runs on chromium + webkit: element height can differ between engines.

test("Narrow 320×640 uk: View CV and Email me button keep height 48 (±1px)", async ({
    page,
}, testInfo) => {
    testInfo.skip(
        testInfo.project.name === "mobile-chrome",
        "Layout geometry tested on desktop engines only",
    );
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto("/uk");

    const viewCv = page.getByRole("link", { name: "Переглянути CV" });
    const emailBtn = page.getByRole("button", { name: "Написати мені" });

    const viewBox = await viewCv.boundingBox();
    await emailBtn.scrollIntoViewIfNeeded();
    const emailBox = await emailBtn.boundingBox();

    expect(viewBox).not.toBeNull();
    expect(emailBox).not.toBeNull();

    console.log(
        `[${testInfo.project.name}] Narrow 320: View CV height=${viewBox!.height.toFixed(1)} | Email me button height=${emailBox!.height.toFixed(1)}`,
    );

    expect(Math.abs(viewBox!.height - 48)).toBeLessThanOrEqual(1);
    expect(Math.abs(emailBox!.height - 48)).toBeLessThanOrEqual(1);
});
