// outsource dependencies
import { screen } from "@testing-library/react";
import { it, expect, describe } from "@jest/globals";

// local dependencies
import Hero from "./Hero";
import { renderWithIntl } from "@/test/renderWithIntl";

describe("Hero", () => {
    it("renders h1 with title", () => {
        renderWithIntl(<Hero />);
        expect(
            screen.getByRole("heading", { level: 1, name: "Web Engineer" }),
        ).toBeInTheDocument();
    });

    it("renders keywords", () => {
        renderWithIntl(<Hero />);
        expect(
            screen.getByText(
                "Full-stack · React · Next.js · Node.js · React Native",
            ),
        ).toBeInTheDocument();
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
