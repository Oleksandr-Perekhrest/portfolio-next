// outsource dependencies
import { it, expect, describe, afterEach } from "@jest/globals";
import { screen, cleanup, fireEvent } from "@testing-library/react";

// local dependencies
import About from "./About";
import en from "../../../messages/en.json";
import uk from "../../../messages/uk.json";
import { journey } from "@/content/journey";
import { languages } from "@/content/languages";
import { renderWithIntl } from "@/test/renderWithIntl";

describe("About", () => {
    afterEach(cleanup);

    describe("en locale", () => {
        it("renders h2 section title 'About'", () => {
            renderWithIntl(<About />);
            expect(
                screen.getByRole("heading", { level: 2, name: "About" }),
            ).toBeInTheDocument();
        });

        it("h3 contains a button whose name includes 'Long story short'", () => {
            renderWithIntl(<About />);
            const heading = screen.getByRole("heading", {
                level: 3,
                name: /Long story short/,
            });
            const button = screen.getByRole("button", {
                name: /Long story short/,
            });
            expect(heading).toContainElement(button as HTMLElement);
        });

        it("button is initially collapsed: aria-expanded='false'", () => {
            renderWithIntl(<About />);
            expect(
                screen.getByRole("button", { name: /Long story short/ }),
            ).toHaveAttribute("aria-expanded", "false");
        });

        it("renders 'From kitchen to web engineering'", () => {
            renderWithIntl(<About />);
            expect(
                screen.getByText("From kitchen to web engineering"),
            ).toBeInTheDocument();
        });

        it("intro and all 7 journey steps are in the DOM while closed (forceMount)", () => {
            renderWithIntl(<About />);
            expect(
                screen.getByText(/I came to IT in 2022/),
            ).toBeInTheDocument();
            expect(screen.getByText("Cook")).toBeInTheDocument();
            expect(screen.getByText("Head chef")).toBeInTheDocument();
            expect(screen.getByText("Logistics")).toBeInTheDocument();
            expect(screen.getByText("Head of sales")).toBeInTheDocument();
            expect(screen.getByText("Into IT")).toBeInTheDocument();
            expect(screen.getByText("Frontend developer")).toBeInTheDocument();
            expect(screen.getByText("Full-stack")).toBeInTheDocument();
        });

        it("last journey step shows 'Now'", () => {
            renderWithIntl(<About />);
            expect(screen.getByText("Now")).toBeInTheDocument();
        });

        it("clicking the trigger sets aria-expanded='true'", () => {
            renderWithIntl(<About />);
            const button = screen.getByRole("button", {
                name: /Long story short/,
            });
            fireEvent.click(button);
            expect(button).toHaveAttribute("aria-expanded", "true");
        });
    });

    describe("uk locale", () => {
        it("renders section title 'Про мене'", () => {
            renderWithIntl(<About />, { locale: "uk" });
            expect(
                screen.getByRole("heading", { level: 2, name: "Про мене" }),
            ).toBeInTheDocument();
        });

        it("button name includes 'Якщо коротко'", () => {
            renderWithIntl(<About />, { locale: "uk" });
            expect(
                screen.getByRole("button", { name: /Якщо коротко/ }),
            ).toBeInTheDocument();
        });

        it("last journey step shows 'Зараз'", () => {
            renderWithIntl(<About />, { locale: "uk" });
            expect(screen.getByText("Зараз")).toBeInTheDocument();
        });
    });

    describe("Languages section", () => {
        it("languages heading 'Languages' is visible while accordion is collapsed (en)", () => {
            renderWithIntl(<About />);
            expect(
                screen.getByRole("heading", { level: 3, name: "Languages" }),
            ).toBeInTheDocument();
        });

        it("languages heading 'Мови' is visible while accordion is collapsed (uk)", () => {
            renderWithIntl(<About />, { locale: "uk" });
            expect(
                screen.getByRole("heading", { level: 3, name: "Мови" }),
            ).toBeInTheDocument();
        });

        it("language list has one listitem per entry in languages.ts", () => {
            renderWithIntl(<About />);
            // The about card has two lists: languages and journey (inside collapsible forceMount).
            // Find the ul inside the languages section by its heading.
            const heading = screen.getByRole("heading", {
                level: 3,
                name: "Languages",
            });
            const listEl = heading.nextElementSibling;
            expect(listEl).not.toBeNull();
            const items = listEl
                ? Array.from(listEl.querySelectorAll("li"))
                : [];
            expect(items).toHaveLength(languages.length);
        });

        it("each language item text is exactly '<Name> — <level>' with single spaces (en)", () => {
            renderWithIntl(<About />);
            const heading = screen.getByRole("heading", {
                level: 3,
                name: "Languages",
            });
            const list = heading.nextElementSibling;
            expect(list).not.toBeNull();
            const texts = Array.from(list?.querySelectorAll("li") ?? []).map(
                (li) => li.textContent?.trim(),
            );
            expect(texts).toContain("Ukrainian — native");
            expect(texts).toContain("English — B2");
            expect(texts).toContain("Czech — C1");
        });

        it("each language item text is exactly '<Name> — <level>' with single spaces (uk)", () => {
            renderWithIntl(<About />, { locale: "uk" });
            const heading = screen.getByRole("heading", {
                level: 3,
                name: "Мови",
            });
            const list = heading.nextElementSibling;
            expect(list).not.toBeNull();
            const texts = Array.from(list?.querySelectorAll("li") ?? []).map(
                (li) => li.textContent?.trim(),
            );
            expect(texts).toContain("Українська — рідна");
            expect(texts).toContain("Англійська — B2");
            expect(texts).toContain("Чеська — C1");
        });

        it("accordion trigger accessible name does not contain the language names", () => {
            renderWithIntl(<About />);
            const trigger = screen.getByRole("button", {
                name: /Long story short/,
            });
            const name =
                trigger.getAttribute("aria-label") ?? trigger.textContent ?? "";
            expect(name).not.toMatch(/Ukrainian/);
            expect(name).not.toMatch(/English/);
            expect(name).not.toMatch(/Czech/);
        });
    });

    describe("timeline outside collapsible (stage 10.6)", () => {
        // Helper: returns the Collapsible.Content div element.
        // DOM structure: Collapsible.Root > h3.heading > button.trigger
        //                              and > div.content[data-state]
        // The content div is the sibling after the h3 inside the root.
        function getCollapsibleContent(): Element {
            const trigger = screen.getByRole("button", {
                name: /Long story short|Якщо коротко/,
            });
            // trigger is inside h3, which is inside the root div
            const h3 = trigger.closest("h3");
            expect(h3).not.toBeNull();
            const contentDiv = h3!.nextElementSibling;
            expect(contentDiv).not.toBeNull();
            expect(contentDiv).toHaveAttribute("data-state");
            return contentDiv!;
        }

        it("en: all journey entries are visible while collapsible is closed", () => {
            renderWithIntl(<About />);
            const button = screen.getByRole("button", {
                name: /Long story short/,
            });
            expect(button).toHaveAttribute("aria-expanded", "false");

            for (const entry of journey) {
                const title = en.About.journey[entry.id];
                expect(screen.getByText(title)).toBeInTheDocument();
            }
        });

        it("en: journey item count equals journey.ts length", () => {
            const { container } = renderWithIntl(<About />);
            // Timeline is an <ol> outside the collapsible; count its <li> items
            const timelineOl = container.querySelector("ol");
            expect(timelineOl).not.toBeNull();
            const items = Array.from(timelineOl!.querySelectorAll("li"));
            expect(items).toHaveLength(journey.length);
        });

        it("en: journey entries are NOT inside the collapsible content element", () => {
            renderWithIntl(<About />);
            const collapsibleContent = getCollapsibleContent();

            for (const entry of journey) {
                const title = en.About.journey[entry.id];
                const el = screen.getByText(title);
                expect(collapsibleContent.contains(el)).toBe(false);
            }
        });

        it("en: intro paragraph IS inside the collapsible content element", () => {
            renderWithIntl(<About />);
            const collapsibleContent = getCollapsibleContent();
            const intro = screen.getByText(/I came to IT in 2022/);
            expect(collapsibleContent.contains(intro)).toBe(true);
        });

        it("en: DOM order — languages heading precedes timeline list which precedes trigger", () => {
            const { container } = renderWithIntl(<About />);
            const langsHeading = screen.getByRole("heading", {
                level: 3,
                name: "Languages",
            });
            // The timeline ordered list
            const timelineOl = container.querySelector("ol");
            expect(timelineOl).not.toBeNull();
            const trigger = screen.getByRole("button", {
                name: /Long story short/,
            });

            // langsHeading precedes timelineOl
            expect(
                langsHeading.compareDocumentPosition(timelineOl!) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
            ).toBeTruthy();
            // timelineOl precedes trigger
            expect(
                timelineOl!.compareDocumentPosition(trigger) &
                    Node.DOCUMENT_POSITION_FOLLOWING,
            ).toBeTruthy();
        });

        it("uk: journey entries use uk titles from uk.json", () => {
            renderWithIntl(<About />, { locale: "uk" });
            for (const entry of journey) {
                const title = uk.About.journey[entry.id];
                expect(screen.getByText(title)).toBeInTheDocument();
            }
        });

        it("uk: 'Зараз' label appears on the last journey entry", () => {
            renderWithIntl(<About />, { locale: "uk" });
            expect(screen.getByText("Зараз")).toBeInTheDocument();
        });
    });
});
