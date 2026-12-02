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

// ── Test 5: Section rhythm ─────────────────────────────────────────────────────
// Chromium only: gaps are layout properties, not engine-dependent.

test.describe("Section rhythm — uk", () => {
    test.beforeEach(({}, testInfo) => {
        testInfo.skip(
            testInfo.project.name !== "chromium",
            "Gap values are layout-dependent; chromium only",
        );
    });

    test("1280×900 uk: gap Experience gallery→About card and About→Contact card is 64px (±2)", async ({
        page,
    }, testInfo) => {
        await page.setViewportSize({ width: 1280, height: 900 });
        await page.goto("/uk");

        await page.evaluate(() => window.scrollTo(0, 0));

        const gallery = page.getByTestId("project-gallery");
        await gallery.scrollIntoViewIfNeeded();

        const gaps = await page.evaluate(() => {
            const gallery = document.querySelector(
                "[data-testid='project-gallery']",
            );
            const aboutSection = document.querySelector("#about");
            const contactSection = document.querySelector("#contact");
            if (!gallery || !aboutSection || !contactSection) return null;

            // The card is the first child div of the section
            const aboutCard = aboutSection.querySelector("div");
            const contactCard = contactSection.querySelector("div");
            if (!aboutCard || !contactCard) return null;

            const galleryBottom = gallery.getBoundingClientRect().bottom;
            const aboutCardTop = aboutCard.getBoundingClientRect().top;
            const aboutCardBottom = aboutCard.getBoundingClientRect().bottom;
            const contactCardTop = contactCard.getBoundingClientRect().top;

            return {
                gap1: aboutCardTop - galleryBottom,
                gap2: contactCardTop - aboutCardBottom,
            };
        });

        expect(gaps).not.toBeNull();
        console.log(
            `[${testInfo.project.name}] 1280×900 uk section gaps: Experience→About=${gaps!.gap1.toFixed(1)}px About→Contact=${gaps!.gap2.toFixed(1)}px`,
        );
        expect(Math.abs(gaps!.gap1 - 64)).toBeLessThanOrEqual(2);
        expect(Math.abs(gaps!.gap2 - 64)).toBeLessThanOrEqual(2);
    });

    test("375×812 uk: gaps hero→Experience card, Experience→About card, About→Contact card are 48px (±2)", async ({
        page,
    }, testInfo) => {
        await page.setViewportSize({ width: 375, height: 812 });
        await page.goto("/uk");
        await page.evaluate(() => window.scrollTo(0, 0));

        const gaps = await page.evaluate(() => {
            const heroSection = document.querySelector(
                "section:first-of-type",
            ) as HTMLElement | null;
            const gallery = document.querySelector(
                "[data-testid='project-gallery']",
            );
            const aboutSection = document.querySelector("#about");
            const contactSection = document.querySelector("#contact");

            if (!heroSection || !gallery || !aboutSection || !contactSection)
                return null;

            const aboutCard = aboutSection.querySelector("div");
            const contactCard = contactSection.querySelector("div");
            if (!aboutCard || !contactCard) return null;

            // The hero→experience gap = hero.paddingBottom + experience.marginTop.
            // Measure from hero inner content bottom (heroSection.bottom minus its
            // padding-bottom) to gallery top to capture this combined whitespace.
            const heroStyle = window.getComputedStyle(heroSection);
            const heroPaddingBottom = parseFloat(heroStyle.paddingBottom);
            const heroContentBottom =
                heroSection.getBoundingClientRect().bottom - heroPaddingBottom;
            const galleryTop = gallery.getBoundingClientRect().top;
            const aboutCardTop = aboutCard.getBoundingClientRect().top;
            const aboutCardBottom = aboutCard.getBoundingClientRect().bottom;
            const contactCardTop = contactCard.getBoundingClientRect().top;

            // At 375×812 the grid is 1-column; the last Experience item is the
            // backend TechTile. Use the experience section's bottom as proxy.
            const experienceSection = document.querySelector("#experience");
            const experienceBottom = experienceSection
                ? experienceSection.getBoundingClientRect().bottom
                : gallery.getBoundingClientRect().bottom;

            return {
                heroToExperience: galleryTop - heroContentBottom,
                experienceToAbout: aboutCardTop - experienceBottom,
                aboutToContact: contactCardTop - aboutCardBottom,
            };
        });

        expect(gaps).not.toBeNull();
        console.log(
            `[${testInfo.project.name}] 375×812 uk gaps: hero→exp=${gaps!.heroToExperience.toFixed(1)}px exp→about=${gaps!.experienceToAbout.toFixed(1)}px about→contact=${gaps!.aboutToContact.toFixed(1)}px`,
        );
        expect(Math.abs(gaps!.heroToExperience - 48)).toBeLessThanOrEqual(2);
        expect(Math.abs(gaps!.experienceToAbout - 48)).toBeLessThanOrEqual(2);
        expect(Math.abs(gaps!.aboutToContact - 48)).toBeLessThanOrEqual(2);
    });
});

// ── Test 6: Section titles visually hidden ─────────────────────────────────────
// Chromium only.

test.describe("Section h2 titles — visually hidden", () => {
    test.beforeEach(({}, testInfo) => {
        testInfo.skip(
            testInfo.project.name !== "chromium",
            "Visual-hidden check is layout-independent; chromium only",
        );
    });

    for (const locale of ["en", "uk"] as const) {
        const labels =
            locale === "en"
                ? {
                      experience: "Experience",
                      about: "About",
                      contact: "Contact",
                  }
                : {
                      experience: "Досвід",
                      about: "Про мене",
                      contact: "Контакти",
                  };

        test(`${locale}: each section h2 (Experience, About, Contact) exists and is visually hidden (bounding box ≤ 1px)`, async ({
            page,
        }, testInfo) => {
            await page.setViewportSize({ width: 1280, height: 900 });
            await page.goto(`/${locale}`);

            for (const label of Object.values(labels)) {
                const h2 = page.getByRole("heading", {
                    level: 2,
                    name: label,
                });
                await expect(h2).toBeAttached();

                const box = await h2.boundingBox();
                console.log(
                    `[${testInfo.project.name}] ${locale} h2 "${label}": box=${JSON.stringify(box)}`,
                );
                // Visually hidden: width and height ≤ 1px
                expect(box).not.toBeNull();
                expect(box!.width).toBeLessThanOrEqual(1);
                expect(box!.height).toBeLessThanOrEqual(1);
            }
        });
    }
});

// ── Test 7: Keywords layout at 320×640 ────────────────────────────────────────
// Chromium + webkit.

test.describe("Hero keywords — single line items and gap at 320×640 uk", () => {
    test.beforeEach(({}, testInfo) => {
        testInfo.skip(
            testInfo.project.name === "mobile-chrome",
            "Viewport is set per test; mobile-chrome duplicates chromium results",
        );
    });

    test("320×640 uk: every keyword renders on a single line and horizontal gap ≥ 16px", async ({
        page,
    }, testInfo) => {
        await page.setViewportSize({ width: 320, height: 640 });
        await page.goto("/uk");

        await page.evaluate(() => document.fonts.ready.then(() => undefined));

        const result = await page.evaluate(() => {
            // Find the keywords ul — it's the ul containing the keyword li items in the Hero section
            const heroSection = document.querySelector("section");
            if (!heroSection) return null;
            const ul = heroSection.querySelector("ul");
            if (!ul) return null;

            const items = Array.from(ul.querySelectorAll("li"));
            if (items.length === 0) return null;

            const rects = items.map((li) => li.getBoundingClientRect());
            const minHeight = Math.min(...rects.map((r) => r.height));
            const maxHeight = Math.max(...rects.map((r) => r.height));

            // Find pairs of items on the same line (same or close top values)
            // and measure horizontal gap
            type Rect = {
                top: number;
                left: number;
                right: number;
                height: number;
                text: string;
            };
            const rectData: Rect[] = rects.map((r, i) => ({
                top: r.top,
                left: r.left,
                right: r.right,
                height: r.height,
                text: items[i]!.textContent ?? "",
            }));

            // Group by line (items with top within 2px of each other)
            const lines: Rect[][] = [];
            for (const item of rectData) {
                const line = lines.find((l) =>
                    l.some((other) => Math.abs(other.top - item.top) < 2),
                );
                if (line) {
                    line.push(item);
                } else {
                    lines.push([item]);
                }
            }

            // For lines with ≥2 items, compute min horizontal gap
            let minHorizontalGap = Infinity;
            for (const line of lines) {
                if (line.length < 2) continue;
                const sorted = line.slice().sort((a, b) => a.left - b.left);
                for (let i = 1; i < sorted.length; i++) {
                    const gap = sorted[i]!.left - sorted[i - 1]!.right;
                    if (gap < minHorizontalGap) minHorizontalGap = gap;
                }
            }

            return {
                itemCount: items.length,
                minHeight,
                maxHeight,
                heightDiff: maxHeight - minHeight,
                minHorizontalGap:
                    minHorizontalGap === Infinity ? null : minHorizontalGap,
                lineCount: lines.length,
                linesWithMultiple: lines.filter((l) => l.length >= 2).length,
            };
        });

        expect(result).not.toBeNull();
        console.log(
            `[${testInfo.project.name}] 320×640 uk keywords: items=${result!.itemCount} minH=${result!.minHeight.toFixed(1)} maxH=${result!.maxHeight.toFixed(1)} heightDiff=${result!.heightDiff.toFixed(1)} minHGap=${result!.minHorizontalGap?.toFixed(1) ?? "n/a"} lines=${result!.lineCount} linesWithMultiple=${result!.linesWithMultiple}`,
        );

        // Every keyword item has the same height (single-line items) ±1px
        expect(result!.heightDiff).toBeLessThanOrEqual(1);

        // If any items share a line, horizontal gap ≥ 16px
        if (result!.minHorizontalGap !== null) {
            expect(result!.minHorizontalGap).toBeGreaterThanOrEqual(16);
        }
    });
});

// ── Test 8: About timeline visible without trigger click ───────────────────────
// Chromium only.

test.describe("About timeline — visible without trigger click", () => {
    test.beforeEach(({}, testInfo) => {
        testInfo.skip(
            testInfo.project.name !== "chromium",
            "Journey item visibility is layout-independent; chromium only",
        );
    });

    for (const [vpW, vpH] of [
        [1280, 900],
        [375, 812],
    ] as const) {
        test(`${vpW}×${vpH} uk: first and last journey items visible without clicking trigger`, async ({
            page,
        }, testInfo) => {
            await page.setViewportSize({ width: vpW, height: vpH });
            await page.goto("/uk");

            const aboutSection = page.locator("#about");
            await aboutSection.scrollIntoViewIfNeeded();

            // The trigger button (Якщо коротко) must NOT have been clicked
            const trigger = aboutSection.getByRole("button", {
                name: /Якщо коротко/,
            });
            await expect(trigger).toHaveAttribute("aria-expanded", "false");

            // Find first and last journey items rendered in the timeline
            const result = await aboutSection.evaluate((section) => {
                const ol = section.querySelector("ol");
                if (!ol) return null;
                const items = Array.from(ol.querySelectorAll("li"));
                if (items.length === 0) return null;

                const first = items[0]!;
                const last = items[items.length - 1]!;

                function isVisible(el: Element): boolean {
                    const style = window.getComputedStyle(el);
                    if (
                        style.display === "none" ||
                        style.visibility === "hidden" ||
                        style.opacity === "0"
                    )
                        return false;
                    const rect = el.getBoundingClientRect();
                    return rect.width > 0 && rect.height > 0;
                }

                return {
                    totalItems: items.length,
                    firstText: first.textContent?.trim() ?? "",
                    lastText: last.textContent?.trim() ?? "",
                    firstVisible: isVisible(first),
                    lastVisible: isVisible(last),
                };
            });

            expect(result).not.toBeNull();
            console.log(
                `[${testInfo.project.name}] ${vpW}×${vpH} uk journey: total=${result!.totalItems} first="${result!.firstText}" firstVisible=${result!.firstVisible} last="${result!.lastText}" lastVisible=${result!.lastVisible}`,
            );

            expect(result!.firstVisible).toBe(true);
            expect(result!.lastVisible).toBe(true);
        });
    }
});
