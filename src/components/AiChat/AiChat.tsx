"use client";

// outsource dependencies
import { useState } from "react";
import { Dialog } from "radix-ui";
import dynamic from "next/dynamic";
import { useTranslations } from "next-intl";

// local dependencies
import styles from "./AiChat.module.scss";

const loadChatSession = () => import("./ChatSession");
const ChatSessionLazy = dynamic(loadChatSession, { ssr: false });

export default function AiChat() {
    const t = useTranslations("Chat");
    const [open, setOpen] = useState(false);
    const [hasOpened, setHasOpened] = useState(false);

    function handleOpenChange(next: boolean) {
        if (next) setHasOpened(true);
        setOpen(next);
    }

    return (
        <Dialog.Root open={open} onOpenChange={handleOpenChange}>
            <Dialog.Trigger asChild>
                <button
                    className={styles.launcher}
                    aria-label={t("launcherLabel")}
                    onPointerEnter={loadChatSession}
                    onFocus={loadChatSession}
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
            {hasOpened && <ChatSessionLazy onClose={() => setOpen(false)} />}
        </Dialog.Root>
    );
}
