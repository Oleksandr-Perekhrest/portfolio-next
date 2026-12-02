// outsource dependencies
import { it, jest, expect, describe, afterEach } from "@jest/globals";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";

// local dependencies
import GalleryNav from "./GalleryNav";

const defaultProps = {
    tone: "default" as const,
    prevLabel: "Prev",
    nextLabel: "Next",
    canPrev: true,
    canNext: true,
    onPrev: () => {},
    onNext: () => {},
};

describe("GalleryNav", () => {
    afterEach(cleanup);

    it("centerSlot is rendered between the prev and next buttons", () => {
        render(
            <GalleryNav
                {...defaultProps}
                centerSlot={<div data-testid="slot">center</div>}
            />,
        );
        const prevBtn = screen.getByRole("button", { name: "Prev" });
        const nextBtn = screen.getByRole("button", { name: "Next" });
        const slot = screen.getByTestId("slot");

        expect(
            prevBtn.compareDocumentPosition(slot) &
                Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        expect(
            nextBtn.compareDocumentPosition(slot) &
                Node.DOCUMENT_POSITION_PRECEDING,
        ).toBeTruthy();
    });

    it("without centerSlot only the two buttons render", () => {
        render(<GalleryNav {...defaultProps} />);
        const buttons = screen.getAllByRole("button");
        expect(buttons).toHaveLength(2);
        expect(buttons[0]).toHaveAttribute("aria-label", "Prev");
        expect(buttons[1]).toHaveAttribute("aria-label", "Next");
    });

    it("clicks call onPrev and onNext", () => {
        const onPrev = jest.fn();
        const onNext = jest.fn();
        render(
            <GalleryNav {...defaultProps} onPrev={onPrev} onNext={onNext} />,
        );
        fireEvent.click(screen.getByRole("button", { name: "Prev" }));
        expect(onPrev).toHaveBeenCalledTimes(1);
        fireEvent.click(screen.getByRole("button", { name: "Next" }));
        expect(onNext).toHaveBeenCalledTimes(1);
    });

    it("Prev is disabled when canPrev=false, Next is enabled when canNext=true", () => {
        render(<GalleryNav {...defaultProps} canPrev={false} canNext={true} />);
        expect(screen.getByRole("button", { name: "Prev" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Next" })).not.toBeDisabled();
    });

    it("Next is disabled when canNext=false, Prev is enabled when canPrev=true", () => {
        render(<GalleryNav {...defaultProps} canPrev={true} canNext={false} />);
        expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
        expect(screen.getByRole("button", { name: "Prev" })).not.toBeDisabled();
    });
});
