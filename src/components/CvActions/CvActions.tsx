"use client";

// outsource dependencies
import { Dialog } from "radix-ui";
import { useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";

// local dependencies
import { getCvPath } from "@/content/cv";
import styles from "./CvActions.module.scss";
import { breakpoints } from "@/lib/breakpoints";
import CvDialog from "@/components/CvDialog/CvDialog";
import ButtonLink from "@/components/ButtonLink/ButtonLink";

export default function CvActions() {
    const t = useTranslations("Hero");
    const pdfPath = getCvPath(useLocale());
    const [cvOpen, setCvOpen] = useState(false);
    const viewCvRef = useRef<HTMLAnchorElement>(null);

    return (
        <>
            <ButtonLink
                href={pdfPath}
                variant="primary"
                external
                ref={viewCvRef}
                onClick={(e) => {
                    if (
                        window.matchMedia(`(width >= ${breakpoints.tablet}px)`)
                            .matches &&
                        e.button === 0 &&
                        !e.metaKey &&
                        !e.ctrlKey &&
                        !e.shiftKey &&
                        !e.altKey
                    ) {
                        e.preventDefault();
                        setCvOpen(true);
                    }
                }}
            >
                {t("cv.viewCv")}
            </ButtonLink>
            <ButtonLink href={pdfPath} variant="ghost" download>
                <span className={styles.srOnly}>{t("cv.downloadPdf")}</span>
                <svg
                    aria-hidden
                    width={20}
                    height={20}
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                >
                    <path d="M12 3v14M5 11l7 7 7-7M4 20h16" />
                </svg>
            </ButtonLink>
            <Dialog.Root open={cvOpen} onOpenChange={setCvOpen}>
                <Dialog.Portal>
                    <CvDialog
                        pdfPath={pdfPath}
                        // On mobile the "View CV" link is a plain anchor that opens the PDF
                        // in a new tab, so Dialog.Trigger cannot be used. Radix only returns
                        // focus to a Trigger on close, so focus is returned manually via the ref.
                        onCloseAutoFocus={(e) => {
                            e.preventDefault();
                            viewCvRef.current?.focus();
                        }}
                    />
                </Dialog.Portal>
            </Dialog.Root>
        </>
    );
}
