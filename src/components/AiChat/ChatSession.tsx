"use client";

// outsource dependencies
import { useRef } from "react";
import { Dialog } from "radix-ui";
import { useChat } from "@ai-sdk/react";

// local dependencies
import ChatPanel from "./ChatPanel";
import styles from "./AiChat.module.scss";
import { breakpoints } from "@/lib/breakpoints";
import { openContactForm } from "@/lib/contactForm";

type ChatSessionProps = {
    onClose: () => void;
};

export default function ChatSession({ onClose }: ChatSessionProps) {
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const closeBtnRef = useRef<HTMLButtonElement>(null);
    const goToFormRef = useRef(false);

    const { messages, sendMessage, status, error, stop, clearError } =
        useChat();

    function handleGoToForm() {
        goToFormRef.current = true;
        onClose();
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
    );
}
