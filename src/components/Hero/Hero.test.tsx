// outsource dependencies
import { screen, cleanup } from "@testing-library/react";
import { it, expect, describe, afterEach } from "@jest/globals";

// local dependencies
import Hero from "./Hero";
import en from "../../../messages/en.json";
import uk from "../../../messages/uk.json";
import { renderWithIntl } from "@/test/renderWithIntl";

describe("Hero", () => {
    afterEach(cleanup);

    it("renders h1 with title", () => {
        renderWithIntl(<Hero />);
        expect(
            screen.getByRole("heading", { level: 1, name: "Web Engineer" }),
        ).toBeInTheDocument();
    });

    describe("keywords list", () => {
        it("en: keyword list items match Hero.keywords from en.json in order", () => {
            renderWithIntl(<Hero />);
            const items = screen
                .getAllByRole("listitem")
                .filter((li) =>
                    en.Hero.keywords.includes(
                        li.textContent as (typeof en.Hero.keywords)[number],
                    ),
                );
            expect(items).toHaveLength(en.Hero.keywords.length);
            items.forEach((item, i) => {
                expect(item.textContent).toBe(en.Hero.keywords[i]);
            });
        });

        it("uk: keyword list items match Hero.keywords from uk.json in order", () => {
            renderWithIntl(<Hero />, { locale: "uk" });
            const items = screen
                .getAllByRole("listitem")
                .filter((li) =>
                    uk.Hero.keywords.includes(
                        li.textContent as (typeof uk.Hero.keywords)[number],
                    ),
                );
            expect(items).toHaveLength(uk.Hero.keywords.length);
            items.forEach((item, i) => {
                expect(item.textContent).toBe(uk.Hero.keywords[i]);
            });
        });

        it("hero text does not contain '·'", () => {
            const { container } = renderWithIntl(<Hero />);
            expect(container.textContent).not.toContain("·");
        });
    });

    it("renders lead", () => {
        renderWithIntl(<Hero />);
        expect(
            screen.getByText(/I build web and mobile products/),
        ).toBeInTheDocument();
    });

    it("link Contact me has href #contact", () => {
        renderWithIntl(<Hero />);
        const link = screen.getByRole("link", { name: /Contact me/ });
        expect(link).toHaveAttribute("href", "#contact");
    });

    it("View CV link is present", () => {
        renderWithIntl(<Hero />);
        expect(
            screen.getByRole("link", { name: /View CV/ }),
        ).toBeInTheDocument();
    });

    it("Download PDF link is present", () => {
        renderWithIntl(<Hero />);
        expect(
            screen.getByRole("link", { name: /Download CV/ }),
        ).toBeInTheDocument();
    });

    it("DOM order: View CV link comes before Contact link, and Contact link is not inside the View CV group", () => {
        renderWithIntl(<Hero />);
        const viewCvLink = screen.getByRole("link", { name: /View CV/ });
        const contactLink = screen.getByRole("link", { name: /Contact me/ });
        // Node.DOCUMENT_POSITION_FOLLOWING === 4 means contactLink follows viewCvLink
        expect(
            viewCvLink.compareDocumentPosition(contactLink) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        // Contact link must not be a descendant of the View CV link's parent group
        const cvGroup = viewCvLink.closest("div");
        expect(cvGroup?.contains(contactLink)).toBe(false);
    });
});
