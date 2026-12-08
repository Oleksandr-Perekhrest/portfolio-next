// outsource dependencies
import { it, expect, describe } from "@jest/globals";

// local dependencies
import { cvText } from "./cvText";

describe("cvText privacy", () => {
    it("contains no Ukrainian phone prefix (+380)", () => {
        expect(cvText).not.toContain("+380");
    });

    it("contains no email address (@ followed by a domain)", () => {
        expect(cvText).not.toMatch(/@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
    });
});
