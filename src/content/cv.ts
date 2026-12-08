// outsource dependencies
import type { Locale } from "next-intl";

const cvPaths: Record<Locale, string> = {
    en: "/cv/CV-Perekhrest-Oleksandr-Full-Stack-Developer-EN.pdf",
    uk: "/cv/CV-Perekhrest-Oleksandr-Full-Stack-Developer-UA.pdf",
};

export function getCvPath(locale: Locale): string {
    return cvPaths[locale];
}
