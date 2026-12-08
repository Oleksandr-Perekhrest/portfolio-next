// outsource dependencies
import { test, expect, describe } from "@jest/globals";
import { screen, cleanup } from "@testing-library/react";

// local dependencies
import Home from "./page";
import en from "../../../messages/en.json";
import { renderWithIntl } from "@/test/renderWithIntl";

test("renders h1 with Hero.title from en.json", () => {
    renderWithIntl(<Home />);
    expect(
        screen.getByRole("heading", { level: 1, name: en.Hero.title }),
    ).toBeInTheDocument();
    cleanup();
});

describe("section h2 outline intact", () => {
    test("en: Experience h2 visible", () => {
        renderWithIntl(<Home />);
        expect(
            screen.getByRole("heading", { level: 2, name: "Experience" }),
        ).toBeInTheDocument();
        cleanup();
    });

    test("en: About h2 visible", () => {
        renderWithIntl(<Home />);
        expect(
            screen.getByRole("heading", { level: 2, name: "About" }),
        ).toBeInTheDocument();
        cleanup();
    });

    test("en: Contact h2 visible", () => {
        renderWithIntl(<Home />);
        expect(
            screen.getByRole("heading", { level: 2, name: "Contact" }),
        ).toBeInTheDocument();
        cleanup();
    });

    test("uk: Experience h2 'Досвід' visible", () => {
        renderWithIntl(<Home />, { locale: "uk" });
        expect(
            screen.getByRole("heading", { level: 2, name: "Досвід" }),
        ).toBeInTheDocument();
        cleanup();
    });

    test("uk: About h2 'Про мене' visible", () => {
        renderWithIntl(<Home />, { locale: "uk" });
        expect(
            screen.getByRole("heading", { level: 2, name: "Про мене" }),
        ).toBeInTheDocument();
        cleanup();
    });

    test("uk: Contact h2 'Контакти' visible", () => {
        renderWithIntl(<Home />, { locale: "uk" });
        expect(
            screen.getByRole("heading", { level: 2, name: "Контакти" }),
        ).toBeInTheDocument();
        cleanup();
    });
});
