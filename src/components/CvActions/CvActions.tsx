"use client";

// outsource dependencies
import { useRef, useState } from "react";
import { Dialog, Tooltip } from "radix-ui";
import { useLocale, useTranslations } from "next-intl";

// local dependencies
import { getCvPath } from "@/content/cv";
import styles from "./CvActions.module.scss";
import { breakpoints } from "@/lib/breakpoints";
import CvDialog from "@/components/CvDialog/CvDialog";

export default function CvActions() {
    const t = useTranslations("Hero");
    const tBtn = useTranslations("ButtonLink");
    const pdfPath = getCvPath(useLocale());
    const [cvOpen, setCvOpen] = useState(false);
    const viewCvRef = useRef<HTMLAnchorElement>(null);

    return (
        <>
            <div className={styles.splitBtn}>
                <a
                    className={`${styles.segment} ${styles.viewCv}`}
                    href={pdfPath}
                    target="_blank"
                    rel="noopener noreferrer"
                    ref={viewCvRef}
                    onClick={(e) => {
                        if (
                            window.matchMedia(
                                `(width >= ${breakpoints.tablet}px)`,
                            ).matches &&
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
                    <span className={styles.newTab}>{tBtn("newTab")}</span>
                </a>
                <div className={styles.divider} aria-hidden />
                <Tooltip.Provider>
                    <Tooltip.Root>
                        <Tooltip.Trigger asChild>
                            <a
                                className={`${styles.segment} ${styles.download}`}
                                href={pdfPath}
                                download
                                aria-label={t("cv.downloadPdf")}
                            >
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
                            </a>
                        </Tooltip.Trigger>
                        <Tooltip.Portal>
                            <Tooltip.Content
                                className={styles.tooltip}
                                sideOffset={6}
                            >
                                {t("cv.downloadPdf")}
                                <Tooltip.Arrow
                                    className={styles.tooltipArrow}
                                />
                            </Tooltip.Content>
                        </Tooltip.Portal>
                    </Tooltip.Root>
                </Tooltip.Provider>
            </div>
            <Dialog.Root open={cvOpen} onOpenChange={setCvOpen}>
                <Dialog.Portal>
                    <CvDialog
                        pdfPath={pdfPath}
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
