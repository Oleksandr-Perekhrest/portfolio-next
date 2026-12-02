// outsource dependencies
import { render } from "@testing-library/react";
import { siGithub, siTelegram } from "simple-icons";
import { it, expect, describe } from "@jest/globals";

// local dependencies
import GitHubIcon from "./GitHubIcon";
import LinkedInIcon from "./LinkedInIcon";
import TelegramIcon from "./TelegramIcon";

describe("TelegramIcon", () => {
    it("renders a path whose d equals siTelegram.path", () => {
        const { container } = render(<TelegramIcon />);
        const path = container.querySelector("path");
        expect(path).not.toBeNull();
        expect(path?.getAttribute("d")).toBe(siTelegram.path);
    });
});

describe("GitHubIcon", () => {
    it("renders a path whose d equals siGithub.path", () => {
        const { container } = render(<GitHubIcon />);
        const path = container.querySelector("path");
        expect(path).not.toBeNull();
        expect(path?.getAttribute("d")).toBe(siGithub.path);
    });
});

type IconComponent = (props: { size?: number }) => React.JSX.Element;

const iconCases: [string, IconComponent, number][] = [
    ["TelegramIcon", TelegramIcon, 18],
    ["GitHubIcon", GitHubIcon, 18],
    ["LinkedInIcon", LinkedInIcon, 18],
];

describe("icon SVG attributes", () => {
    it.each(iconCases)(
        "%s: svg has aria-hidden=true and fill=currentColor with default size",
        (_name, Icon, defaultSize) => {
            const { container } = render(<Icon />);
            const svg = container.querySelector("svg");
            expect(svg).not.toBeNull();
            expect(svg?.getAttribute("aria-hidden")).toBe("true");
            expect(svg?.getAttribute("fill")).toBe("currentColor");
            expect(svg?.getAttribute("width")).toBe(String(defaultSize));
            expect(svg?.getAttribute("height")).toBe(String(defaultSize));
        },
    );

    it.each(iconCases)(
        "%s: svg width and height equal the size prop when size=24",
        (_name, Icon) => {
            const { container } = render(<Icon size={24} />);
            const svg = container.querySelector("svg");
            expect(svg?.getAttribute("width")).toBe("24");
            expect(svg?.getAttribute("height")).toBe("24");
        },
    );
});
