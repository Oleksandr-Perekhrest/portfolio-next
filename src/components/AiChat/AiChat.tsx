"use client";

// outsource dependencies
import { Dialog } from "radix-ui";
import { useChat } from "@ai-sdk/react";
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";

// local dependencies
import ChatPanel from "./ChatPanel";
import styles from "./AiChat.module.scss";
import { breakpoints } from "@/lib/breakpoints";
import { openContactForm } from "@/lib/contactForm";

export default function AiChat() {
    const t = useTranslations("Chat");
    const [open, setOpen] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const closeBtnRef = useRef<HTMLButtonElement>(null);
    // set to true by the "Go to form" action before the dialog closes
    const goToFormRef = useRef(false);

    const { messages, sendMessage, status, error, stop, clearError } =
        useChat();

    function handleGoToForm() {
        goToFormRef.current = true;
        setOpen(false);
    }

    function handleOpenAutoFocus(e: Event) {
        e.preventDefault();
        if (window.matchMedia(`(width < ${breakpoints.mobile}px)`).matches) {
            closeBtnRef.current?.focus();
        } else {
            textareaRef.current?.focus();
        }
    }

    function handleCloseAutoFocus(e: Event) {
        if (!goToFormRef.current) return;
        goToFormRef.current = false;
        e.preventDefault();
        const prefersReducedMotion = window.matchMedia(
            "(prefers-reduced-motion: reduce)",
        ).matches;
        document.getElementById("contact")?.scrollIntoView({
            behavior: prefersReducedMotion ? "instant" : "smooth",
        });
        openContactForm();
    }

    return (
        <Dialog.Root open={open} onOpenChange={setOpen}>
            <Dialog.Trigger asChild>
                <button
                    className={styles.launcher}
                    aria-label={t("launcherLabel")}
                >
                    <svg
                        aria-hidden
                        width={18}
                        height={18}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                    >
                        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                    <span
                        className={styles.launcherTextFull}
                        aria-hidden="true"
                    >
                        {t("launcher")}
                    </span>
                    <span
                        className={styles.launcherTextShort}
                        aria-hidden="true"
                    >
                        {t("launcherShort")}
                    </span>
                </button>
            </Dialog.Trigger>
            <Dialog.Portal>
                <Dialog.Overlay className={styles.overlay} />
                <Dialog.Content
                    className={styles.panel}
                    aria-describedby={undefined}
                    onOpenAutoFocus={handleOpenAutoFocus}
                    onCloseAutoFocus={handleCloseAutoFocus}
                >
                    <ChatPanel
                        messages={messages}
                        sendMessage={sendMessage}
                        status={status}
                        error={error}
                        stop={stop}
                        clearError={clearError}
                        onGoToForm={handleGoToForm}
                        textareaRef={textareaRef}
                        closeBtnRef={closeBtnRef}
                    />
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
