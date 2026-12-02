// outsource dependencies
import { it, expect, describe, afterEach } from "@jest/globals";
import {
    act,
    screen,
    within,
    waitFor,
    cleanup,
    fireEvent,
} from "@testing-library/react";

// local dependencies
import TechTile from "./TechTile";
import { renderWithIntl } from "@/test/renderWithIntl";
import { getCloud, getTileTechs } from "@/content/tech";

const _originalGBCR = Element.prototype.getBoundingClientRect;

function stubFitRects(kFit: number): void {
    Element.prototype.getBoundingClientRect = function (
        this: Element,
    ): DOMRect {
        if (this.tagName === "UL") {
            return {
                bottom: 100,
                top: 0,
                left: 0,
                right: 100,
                width: 100,
                height: 100,
                x: 0,
                y: 0,
                toJSON: () => ({}),
            } as DOMRect;
        }
        if (this.tagName === "LI") {
            const idx = Array.from(this.parentElement?.children ?? []).indexOf(
                this,
            );
            const bottom = idx >= 0 && idx < kFit ? 90 : 110;
            return {
                bottom,
                top: 0,
                left: 0,
                right: 100,
                width: 100,
                height: 20,
                x: 0,
                y: 0,
                toJSON: () => ({}),
            } as DOMRect;
        }
        return {
            bottom: 0,
            top: 0,
            left: 0,
            right: 0,
            width: 0,
            height: 0,
            x: 0,
            y: 0,
            toJSON: () => ({}),
        } as DOMRect;
    };
}

describe("TechTile (frontend)", () => {
    afterEach(() => {
        Element.prototype.getBoundingClientRect = _originalGBCR;
        cleanup();
    });

    it('has accessible name "Show all Frontend technologies"', () => {
        renderWithIntl(<TechTile area="frontend" />);
        expect(
            screen.getByRole("button", {
                name: "Show all Frontend technologies",
            }),
        ).toBeInTheDocument();
    });

    it("renders all tags in order (names from getTileTechs, not hardcoded)", () => {
        renderWithIntl(<TechTile area="frontend" />);
        const names = getTileTechs("frontend");
        const items = screen.getAllByRole("listitem");
        expect(items.map((li) => li.textContent)).toEqual(Array.from(names));
    });

    it("before measuring (all rects zero): '+N more' is aria-hidden, no count announced", () => {
        renderWithIntl(<TechTile area="frontend" />);
        const moreEl = document.querySelector("p");
        expect(moreEl).toHaveAttribute("aria-hidden", "true");
        expect(moreEl).not.toHaveAttribute("data-visible");
    });

    it("only first K tags fit: tags after K are hidden, '+N more' shows total−K (en)", () => {
        const kFit = 3;
        const names = getTileTechs("frontend");
        const restCount = names.length - kFit;

        stubFitRects(kFit);
        renderWithIntl(<TechTile area="frontend" />);

        const items = screen.getAllByRole("listitem", { hidden: true });
        for (let i = 0; i < items.length; i++) {
            if (i < kFit) {
                expect(items[i]).not.toHaveAttribute("data-hidden");
                expect(items[i]).not.toHaveAttribute("aria-hidden");
            } else {
                expect(items[i]).toHaveAttribute("data-hidden", "");
                expect(items[i]).toHaveAttribute("aria-hidden", "true");
            }
        }
        const moreEl = document.querySelector("p");
        expect(moreEl).toHaveAttribute("data-visible", "");
        expect(moreEl).not.toHaveAttribute("aria-hidden");
        expect(moreEl).toHaveTextContent(`+ ${restCount} more`);
    });

    it("only first K tags fit: '+N more' shows 'ще N' in uk locale", () => {
        const kFit = 3;
        const names = getTileTechs("frontend");
        const restCount = names.length - kFit;

        stubFitRects(kFit);
        renderWithIntl(<TechTile area="frontend" />, { locale: "uk" });

        const moreEl = document.querySelector("p");
        expect(moreEl).toHaveTextContent(`+ ще ${restCount}`);
    });

    it("when every tag fits: no tag hidden, '+N more' in DOM but not visible", () => {
        const names = getTileTechs("frontend");
        stubFitRects(names.length);
        renderWithIntl(<TechTile area="frontend" />);

        const items = screen.getAllByRole("listitem", { hidden: true });
        for (const item of items) {
            expect(item).not.toHaveAttribute("data-hidden");
            expect(item).not.toHaveAttribute("aria-hidden");
        }

        const moreEl = document.querySelector("p");
        expect(moreEl).toBeInTheDocument();
        expect(moreEl).not.toHaveAttribute("data-visible");
        expect(moreEl).toHaveAttribute("aria-hidden", "true");
    });

    it('clicking the tile opens a dialog named "Frontend"', () => {
        renderWithIntl(<TechTile area="frontend" />);
        const tile = screen.getByRole("button", {
            name: "Show all Frontend technologies",
        });
        fireEvent.click(tile);
        expect(
            screen.getByRole("dialog", { name: "Frontend" }),
        ).toBeInTheDocument();
    });

    it("dialog contains all cloud items including shared techs", () => {
        const cloud = getCloud("frontend");
        const sharedItems = cloud.filter((t) => t.area === "shared");
        renderWithIntl(<TechTile area="frontend" />);
        fireEvent.click(
            screen.getByRole("button", {
                name: "Show all Frontend technologies",
            }),
        );
        const list = screen.getByRole("list", {
            name: "Frontend technologies",
        });
        const items = within(list).getAllByRole("listitem");
        expect(items).toHaveLength(cloud.length);
        for (const shared of sharedItems) {
            expect(items.some((li) => li.textContent === shared.name)).toBe(
                true,
            );
        }
    });

    it("Escape closes the dialog and returns focus to the tile", async () => {
        renderWithIntl(<TechTile area="frontend" />);
        const tile = screen.getByRole("button", {
            name: "Show all Frontend technologies",
        });
        tile.focus();
        await act(async () => {
            fireEvent.click(tile);
        });
        expect(
            screen.getByRole("dialog", { name: "Frontend" }),
        ).toBeInTheDocument();
        await act(async () => {
            fireEvent.keyDown(document.body, { key: "Escape" });
        });
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
        await waitFor(() => expect(document.activeElement).toBe(tile));
    });

    it("Close button closes the dialog", () => {
        renderWithIntl(<TechTile area="frontend" />);
        fireEvent.click(
            screen.getByRole("button", {
                name: "Show all Frontend technologies",
            }),
        );
        expect(
            screen.getByRole("dialog", { name: "Frontend" }),
        ).toBeInTheDocument();
        fireEvent.click(screen.getByRole("button", { name: "Close" }));
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    });
});
