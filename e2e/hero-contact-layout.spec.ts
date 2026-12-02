// outsource dependencies
import { test, expect } from "@playwright/test";

test.describe("Hero + Contact layout", () => {
    test.beforeEach(({}, testInfo) => {
        testInfo.skip(
            testInfo.project.name !== "chromium",
            "Layout geometry does not depend on the browser engine",
        );
    });

    // ── Case 1: Desktop — split button does not wrap ──────────────────────────

    for (const locale of ["uk", "en"] as const) {
        test(`Desktop 1280×900 ${locale}: View CV and download links share the same top and height 48`, async ({
            page,
        }) => {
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
                `[${locale}] View CV top=${viewTop.toFixed(1)} h=${viewH.toFixed(1)} | Download top=${dlTop.toFixed(1)} h=${dlH.toFixed(1)}`,
            );

            expect(Math.abs(viewTop - dlTop)).toBeLessThanOrEqual(1);
            expect(Math.abs(viewH - 48)).toBeLessThanOrEqual(1);
            expect(Math.abs(dlH - 48)).toBeLessThanOrEqual(1);
        });
    }

    // ── Case 2: Desktop uk — Contact link left-aligns with View CV text ───────

    test("Desktop 1280×900 uk: Contact link text left-aligns with View CV text (±1px)", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto("/uk");

        const viewCv = page.getByRole("link", { name: "Переглянути CV" });
        const contactLink = page.getByRole("link", { name: "Зв’язатися" });

        await expect(viewCv).toBeVisible();
        await expect(contactLink).toBeVisible();

        const { viewCvTextLeft, contactTextLeft } = await page.evaluate(() => {
            function firstTextLeft(el: Element): number {
                for (const node of el.childNodes) {
                    if (
                        node.nodeType === Node.TEXT_NODE &&
                        node.textContent?.trim()
                    ) {
                        const range = document.createRange();
                        range.selectNodeContents(node);
                        return range.getBoundingClientRect().left;
                    }
                }
                return el.getBoundingClientRect().left;
            }

            const viewCvEl = document.querySelector(
                'a[href*="pdf"]:not([download])',
            );
            // The hero contact link is the only a[href="#contact"] outside <header>
            const contactEl = Array.from(
                document.querySelectorAll('a[href="#contact"]'),
            ).find((el) => !el.closest("header"));

            return {
                viewCvTextLeft: viewCvEl ? firstTextLeft(viewCvEl) : -1,
                contactTextLeft: contactEl ? firstTextLeft(contactEl) : -1,
            };
        });

        console.log(
            `View CV text left=${viewCvTextLeft.toFixed(1)} | Contact link text left=${contactTextLeft.toFixed(1)}`,
        );

        expect(viewCvTextLeft).toBeGreaterThan(0);
        expect(contactTextLeft).toBeGreaterThan(0);
        expect(Math.abs(viewCvTextLeft - contactTextLeft)).toBeLessThanOrEqual(
            1,
        );
    });

    // ── Case 3: Mobile uk — split button spans full width, Contact centered ───

    test("Mobile 390×844 uk: split button spans actions width and Contact link is centered", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("/uk");

        const viewCv = page.getByRole("link", { name: "Переглянути CV" });
        const download = page.getByRole("link", {
            name: "Завантажити CV (PDF)",
        });
        const contactLink = page.getByRole("link", { name: "Зв’язатися" });

        const viewBox = await viewCv.boundingBox();
        const dlBox = await download.boundingBox();
        const contactBox = await contactLink.boundingBox();

        expect(viewBox).not.toBeNull();
        expect(dlBox).not.toBeNull();
        expect(contactBox).not.toBeNull();

        // The split button spans the actions container width:
        // combined width of View CV + download = actions container width
        const splitBtnLeft = Math.min(viewBox!.x, dlBox!.x);
        const splitBtnRight = Math.max(
            viewBox!.x + viewBox!.width,
            dlBox!.x + dlBox!.width,
        );
        const splitBtnWidth = splitBtnRight - splitBtnLeft;

        // Actions container: use the split button's extent as the reference width
        // since it spans the full container width at mobile
        const actionsWidth = await page.evaluate(() => {
            const splitBtn = document.querySelector(
                '[class*="splitBtn"]',
            ) as HTMLElement | null;
            if (!splitBtn) return -1;
            const parent = splitBtn.parentElement;
            return parent ? parent.getBoundingClientRect().width : -1;
        });

        console.log(
            `Split button width=${splitBtnWidth.toFixed(1)} | Actions container width=${actionsWidth.toFixed(1)}`,
        );

        expect(actionsWidth).toBeGreaterThan(0);
        expect(Math.abs(splitBtnWidth - actionsWidth)).toBeLessThanOrEqual(1);

        // Contact link is centered under it
        const contactMidX = contactBox!.x + contactBox!.width / 2;
        const actionsMidX = splitBtnLeft + actionsWidth / 2;
        const leftGap = contactBox!.x - splitBtnLeft;
        const rightGap =
            splitBtnLeft + actionsWidth - (contactBox!.x + contactBox!.width);

        console.log(
            `Contact: left gap=${leftGap.toFixed(1)} right gap=${rightGap.toFixed(1)} | mid diff=${Math.abs(contactMidX - actionsMidX).toFixed(1)}`,
        );

        expect(Math.abs(leftGap - rightGap)).toBeLessThanOrEqual(1);
    });

    // ── Case 4: Contact section alignment ─────────────────────────────────────

    test("Contact section 1280×900 uk: email button and logos share vertical center (±2px)", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto("/uk");

        const emailBtn = page.getByRole("button", { name: "Написати мені" });
        const telegramLink = page.getByRole("link", { name: /Telegram/ });
        const linkedinLink = page.getByRole("link", {
            name: /LinkedIn/,
        });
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
    }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("/uk");

        const emailBtn = page.getByRole("button", { name: "Написати мені" });
        await emailBtn.scrollIntoViewIfNeeded();

        const emailBox = await emailBtn.boundingBox();
        expect(emailBox).not.toBeNull();

        // links container width (the flex column that holds button + icon group)
        const { linksWidth, iconGroupLeft, iconGroupRight } =
            await page.evaluate(() => {
                const btn = document.querySelector(
                    '[class*="emailMeBtn"]',
                ) as HTMLElement | null;
                const iconGroup = document.querySelector(
                    '[class*="iconGroup"]',
                ) as HTMLElement | null;
                if (!btn || !iconGroup)
                    return {
                        linksWidth: -1,
                        iconGroupLeft: -1,
                        iconGroupRight: -1,
                    };
                const linksEl = btn.parentElement;
                if (!linksEl)
                    return {
                        linksWidth: -1,
                        iconGroupLeft: -1,
                        iconGroupRight: -1,
                    };
                const linksRect = linksEl.getBoundingClientRect();
                const iconRect = iconGroup.getBoundingClientRect();
                return {
                    linksWidth: linksRect.width,
                    iconGroupLeft: iconRect.left - linksRect.left,
                    iconGroupRight: linksRect.right - iconRect.right,
                };
            });

        expect(linksWidth).toBeGreaterThan(0);

        const emailWidth = emailBox!.width;

        console.log(
            `Contact mobile: emailMe width=${emailWidth.toFixed(1)} | links container width=${linksWidth.toFixed(1)} | iconGroup leftGap=${iconGroupLeft.toFixed(1)} rightGap=${iconGroupRight.toFixed(1)}`,
        );

        expect(Math.abs(emailWidth - linksWidth)).toBeLessThanOrEqual(1);
        expect(Math.abs(iconGroupLeft - iconGroupRight)).toBeLessThanOrEqual(1);
    });

    // ── Case 5: Narrow 320×640 uk — labels don't wrap (height stays 48) ───────

    test("Narrow 320×640 uk: View CV and Email me button keep height 48 (±1px)", async ({
        page,
    }) => {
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
            `Narrow 320: View CV height=${viewBox!.height.toFixed(1)} | Email me button height=${emailBox!.height.toFixed(1)}`,
        );

        expect(Math.abs(viewBox!.height - 48)).toBeLessThanOrEqual(1);
        expect(Math.abs(emailBox!.height - 48)).toBeLessThanOrEqual(1);
    });
});
