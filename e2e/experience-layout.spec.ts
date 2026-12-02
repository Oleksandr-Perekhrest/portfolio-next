// outsource dependencies
import { test, expect } from "@playwright/test";

function tileLabel(locale: "uk" | "en", area: "frontend" | "backend"): string {
    if (locale === "uk") {
        return area === "frontend"
            ? "Показати всі Frontend-технології"
            : "Показати всі Backend-технології";
    }
    return area === "frontend"
        ? "Show all Frontend technologies"
        : "Show all Backend technologies";
}

// ── Test 1: TechTile tag visibility ───────────────────────────────────────────
// Chromium + webkit: text widths differ between engines.

test.describe("TechTile — tag visibility and +N count", () => {
    test.beforeEach(({}, testInfo) => {
        testInfo.skip(
            testInfo.project.name === "mobile-chrome",
            "Viewport is set per test; mobile-chrome duplicates chromium results",
        );
    });

    for (const locale of ["uk", "en"] as const) {
        for (const area of ["frontend", "backend"] as const) {
            test(`${area} tile tags fit, +N count correct, 1440≥1280 visible — ${locale}`, async ({
                page,
            }, testInfo) => {
                let count1280 = 0;
                let count1440 = 0;

                for (const [vpW, vpH] of [
                    [1280, 900],
                    [1440, 1200],
                    [375, 812],
                ] as const) {
                    await page.setViewportSize({ width: vpW, height: vpH });
                    await page.goto(`/${locale}`);
                    // useFitCount re-measures one rAF after document.fonts.ready;
                    // wait here so the font is loaded before we start asserting.
                    await page.evaluate(() =>
                        document.fonts.ready.then(() => undefined),
                    );

                    const tile = page.getByRole("button", {
                        name: tileLabel(locale, area),
                    });
                    await tile.scrollIntoViewIfNeeded();

                    let result: {
                        ulBottom: number;
                        tagData: { text: string; bottom: number }[];
                        hiddenCount: number;
                        totalCount: number;
                        visibleCount: number;
                        moreText: string | null;
                    } | null = null;

                    // Measurement settles one frame after the web font loads;
                    // retry until the hidden flags reflect the final layout.
                    await expect(async () => {
                        result = await tile.evaluate((tileEl) => {
                            const ul =
                                tileEl.querySelector<HTMLUListElement>("ul");
                            if (!ul) return null;

                            const ulBottom = ul.getBoundingClientRect().bottom;
                            const lis = Array.from(
                                ul.querySelectorAll<HTMLLIElement>("li"),
                            );
                            const visibleLis = lis.filter(
                                (li) => !li.hasAttribute("data-hidden"),
                            );

                            const tagData = visibleLis.map((li) => ({
                                text: (li.textContent ?? "").trim(),
                                bottom: li.getBoundingClientRect().bottom,
                            }));

                            const moreEl =
                                tileEl.querySelector<HTMLParagraphElement>(
                                    "p[data-visible]",
                                );

                            return {
                                ulBottom,
                                tagData,
                                hiddenCount: lis.length - visibleLis.length,
                                totalCount: lis.length,
                                visibleCount: visibleLis.length,
                                moreText: moreEl?.textContent ?? null,
                            };
                        });

                        expect(result).not.toBeNull();

                        for (const tag of result!.tagData) {
                            expect(tag.bottom).toBeLessThanOrEqual(
                                result!.ulBottom + 0.5,
                            );
                        }

                        if (result!.hiddenCount > 0) {
                            expect(result!.moreText).not.toBeNull();
                            const num = Number(
                                result!.moreText?.match(/\d+/)?.[0] ?? "-1",
                            );
                            expect(num).toBe(result!.hiddenCount);
                        }
                    }).toPass({ timeout: 2000 });

                    console.log(
                        `[${locale}][${testInfo.project.name}] ${area} ${vpW}×${vpH}: ` +
                            `visible=${result!.visibleCount}/${result!.totalCount} ` +
                            `ulBottom=${result!.ulBottom.toFixed(1)} ` +
                            `moreText="${result!.moreText ?? "(hidden)"}"`,
                    );

                    for (const tag of result!.tagData) {
                        console.log(
                            `  tag "${tag.text}" bottom=${tag.bottom.toFixed(1)} ulBottom=${result!.ulBottom.toFixed(1)}`,
                        );
                    }

                    if (result!.hiddenCount > 0) {
                        const num = Number(
                            result!.moreText?.match(/\d+/)?.[0] ?? "-1",
                        );
                        console.log(
                            `  +N more num=${num} hiddenCount=${result!.hiddenCount}`,
                        );
                    }

                    if (vpW === 1280) count1280 = result!.visibleCount;
                    if (vpW === 1440) count1440 = result!.visibleCount;
                }

                console.log(
                    `[${locale}][${testInfo.project.name}] ${area}: 1280 visible=${count1280} 1440 visible=${count1440}`,
                );
                expect(count1440).toBeGreaterThanOrEqual(count1280);
            });
        }
    }
});

// ── Test 2: Commercial highlights — healthcare slide ──────────────────────────
// Chromium only: CSS display:none behaviour is layout-independent.

test.describe("Commercial highlights — healthcare slide", () => {
    test.beforeEach(({}, testInfo) => {
        testInfo.skip(
            testInfo.project.name !== "chromium",
            "CSS display:none on highlights is layout-independent; chromium only",
        );
    });

    test("390×844 uk: healthcare slide shows exactly 2 visible highlight items", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        await page.goto("/uk");

        const card = page.getByTestId("project-gallery");
        await card.scrollIntoViewIfNeeded();
        await expect(card.locator('[aria-live="polite"]')).toContainText("1 /");

        const result = await card.evaluate((cardEl) => {
            const h3s = Array.from(
                cardEl.querySelectorAll<HTMLHeadingElement>("h3"),
            );
            const activeH3 = h3s.find((h3) => !h3.closest("[inert]"));
            if (!activeH3) return null;

            const activeItem = activeH3.parentElement;
            if (!activeItem) return null;

            const uls = Array.from(
                activeItem.querySelectorAll<HTMLUListElement>("ul"),
            );
            const highlightsUl = uls.find(
                (ul) => ul.parentElement !== activeItem,
            );
            if (!highlightsUl) return null;

            const items = Array.from(highlightsUl.children);
            const visibleItems = items.filter(
                (li) =>
                    window.getComputedStyle(li as HTMLElement).display !==
                    "none",
            );

            return { total: items.length, visibleCount: visibleItems.length };
        });

        expect(result).not.toBeNull();
        console.log(
            `390×844 uk healthcare highlights: ${result!.visibleCount} visible of ${result!.total}`,
        );
        expect(result!.visibleCount).toBe(2);
    });

    test("1280×900 uk: healthcare slide shows all highlights and last is inside panel", async ({
        page,
    }) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto("/uk");

        const card = page.getByTestId("project-gallery");
        await expect(card.locator('[aria-live="polite"]')).toContainText("1 /");

        const result = await card.evaluate((cardEl) => {
            const h3s = Array.from(
                cardEl.querySelectorAll<HTMLHeadingElement>("h3"),
            );
            const activeH3 = h3s.find((h3) => !h3.closest("[inert]"));
            if (!activeH3) return null;

            const activeItem = activeH3.parentElement;
            if (!activeItem) return null;

            const uls = Array.from(
                activeItem.querySelectorAll<HTMLUListElement>("ul"),
            );
            const highlightsUl = uls.find(
                (ul) => ul.parentElement !== activeItem,
            );
            if (!highlightsUl) return null;

            const items = Array.from(highlightsUl.children);
            const visibleItems = items.filter(
                (li) =>
                    window.getComputedStyle(li as HTMLElement).display !==
                    "none",
            );

            let frameEl: Element | null = highlightsUl.parentElement;
            while (frameEl && frameEl.parentElement !== activeItem) {
                frameEl = frameEl.parentElement;
            }

            const lastItem = items[items.length - 1];
            const lastItemBottom =
                lastItem?.getBoundingClientRect().bottom ?? -1;
            const frameBottom = frameEl?.getBoundingClientRect().bottom ?? -1;

            return {
                total: items.length,
                visibleCount: visibleItems.length,
                lastItemBottom,
                frameBottom,
            };
        });

        expect(result).not.toBeNull();
        console.log(
            `1280×900 uk healthcare: ${result!.visibleCount}/${result!.total} visible ` +
                `lastItemBottom=${result!.lastItemBottom.toFixed(1)} frameBottom=${result!.frameBottom.toFixed(1)}`,
        );
        expect(result!.visibleCount).toBe(result!.total);
        expect(result!.lastItemBottom).toBeLessThanOrEqual(result!.frameBottom);
    });
});

// ── Test 3: Badge height across slides ────────────────────────────────────────
// Chromium + webkit: element height may differ between engines.

test.describe("Badge height across slides", () => {
    test.beforeEach(({}, testInfo) => {
        testInfo.skip(
            testInfo.project.name === "mobile-chrome",
            "Viewport is set per test",
        );
    });

    test("320×640 uk: badge height is stable across all slides (±1px)", async ({
        page,
    }, testInfo) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await page.goto("/uk");

        const card = page.getByTestId("project-gallery");
        await card.scrollIntoViewIfNeeded();

        const counter = card.locator('[aria-live="polite"]');
        const nextBtn = card.getByRole("button", {
            name: "Наступний проєкт",
        });
        const badge = card.locator('[aria-live="polite"] + span');

        const labelText = await counter.textContent();
        const total = Number(labelText?.match(/\/\s*(\d+)/)?.[1] ?? "0");
        expect(total).toBeGreaterThan(1);

        const firstBox = await badge.boundingBox();
        expect(firstBox).not.toBeNull();
        const baseHeight = firstBox!.height;

        console.log(
            `[${testInfo.project.name}] Slide 1 badge height=${baseHeight.toFixed(1)}`,
        );

        for (let i = 1; i < total; i++) {
            await nextBtn.click();
            await expect(counter).toContainText(`${i + 1} /`);

            const box = await badge.boundingBox();
            expect(box).not.toBeNull();

            console.log(
                `[${testInfo.project.name}] Slide ${i + 1} badge height=${box!.height.toFixed(1)}`,
            );
            expect(Math.abs(box!.height - baseHeight)).toBeLessThanOrEqual(1);
        }
    });
});

// ── Test 4: Gallery arrow positioning ─────────────────────────────────────────
// Chromium only: arrow position is a layout property, not engine-dependent.

test.describe("Gallery arrow positioning", () => {
    test.beforeEach(({}, testInfo) => {
        testInfo.skip(
            testInfo.project.name !== "chromium",
            "Arrow position is layout-dependent, not engine-dependent",
        );
    });

    test("375×812 uk: prev button top is below active slide tags list bottom", async ({
        page,
    }, testInfo) => {
        await page.setViewportSize({ width: 375, height: 812 });
        await page.goto("/uk");

        const card = page.getByTestId("project-gallery");
        await card.scrollIntoViewIfNeeded();

        const prevBtn = card.getByRole("button", {
            name: "Попередній проєкт",
        });

        const tagsBottom = await card.evaluate((cardEl) => {
            const h3s = Array.from(
                cardEl.querySelectorAll<HTMLHeadingElement>("h3"),
            );
            const activeH3 = h3s.find((h3) => !h3.closest("[inert]"));
            if (!activeH3) return -1;

            const activeItem = activeH3.parentElement;
            if (!activeItem) return -1;

            const directUls = Array.from(
                activeItem.querySelectorAll<HTMLUListElement>(":scope > ul"),
            );
            return directUls[0]?.getBoundingClientRect().bottom ?? -1;
        });

        const prevBox = await prevBtn.boundingBox();
        expect(prevBox).not.toBeNull();

        console.log(
            `[${testInfo.project.name}] 375×812: prevBtn top=${prevBox!.y.toFixed(1)} tagsBottom=${tagsBottom.toFixed(1)}`,
        );
        expect(prevBox!.y).toBeGreaterThan(tagsBottom);
    });

    test("1280×900 uk: prev button top is above active slide title top", async ({
        page,
    }, testInfo) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto("/uk");

        const card = page.getByTestId("project-gallery");
        const prevBtn = card.getByRole("button", {
            name: "Попередній проєкт",
        });
        const slideTitle = card.getByRole("heading", { level: 3 });

        const prevBox = await prevBtn.boundingBox();
        const titleBox = await slideTitle.boundingBox();

        expect(prevBox).not.toBeNull();
        expect(titleBox).not.toBeNull();

        console.log(
            `[${testInfo.project.name}] 1280×900: prevBtn top=${prevBox!.y.toFixed(1)} slideTitle top=${titleBox!.y.toFixed(1)}`,
        );
        expect(prevBox!.y).toBeLessThan(titleBox!.y);
    });
});
