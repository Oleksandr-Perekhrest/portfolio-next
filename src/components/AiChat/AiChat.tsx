"use client";

// outsource dependencies
import { Dialog } from "radix-ui";
import { useChat } from "@ai-sdk/react";
import { useRef, useState } from "react";
import { DefaultChatTransport } from "ai";
import { useTranslations } from "next-intl";

// local dependencies
import ChatPanel from "./ChatPanel";
import styles from "./AiChat.module.scss";
import { breakpoints } from "@/lib/breakpoints";

export default function AiChat() {
    const t = useTranslations("Chat");
    const [open, setOpen] = useState(false);
    const textareaRef = useRef<HTMLTextAreaElement>(null);
    const closeBtnRef = useRef<HTMLButtonElement>(null);

    const { messages, sendMessage, status, error, stop, clearError } = useChat({
        transport: new DefaultChatTransport({ api: "/api/chat" }),
    });

    function handleOpenAutoFocus(e: Event) {
        e.preventDefault();
        if (window.matchMedia(`(width < ${breakpoints.mobile}px)`).matches) {
            closeBtnRef.current?.focus();
        } else {
            textareaRef.current?.focus();
        }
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
                    <span>{t("launcher")}</span>
                </button>
            </Dialog.Trigger>
            <Dialog.Portal>
                <Dialog.Overlay className={styles.overlay} />
                <Dialog.Content
                    className={styles.panel}
                    aria-describedby={undefined}
                    onOpenAutoFocus={handleOpenAutoFocus}
                >
                    <ChatPanel
                        messages={messages}
                        sendMessage={sendMessage}
                        status={status}
                        error={error}
                        stop={stop}
                        clearError={clearError}
                        onClose={() => setOpen(false)}
                        textareaRef={textareaRef}
                        closeBtnRef={closeBtnRef}
                    />
                </Dialog.Content>
            </Dialog.Portal>
        </Dialog.Root>
    );
}
