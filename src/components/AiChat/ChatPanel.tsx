"use client";

// outsource dependencies
import { Dialog } from "radix-ui";
import { APICallError } from "ai";
import { useTranslations } from "next-intl";
import { useRef, useState, useEffect, type RefObject } from "react";

// local dependencies
import styles from "./ChatPanel.module.scss";
import { contacts } from "@/content/contacts";
import { CHAT_LIMITS } from "@/lib/chat/config";

type Status = "submitted" | "streaming" | "ready" | "error";

type MessagePart = { type: string; text?: string };
type Message = {
    id: string;
    role: "user" | "assistant" | "system";
    parts: MessagePart[];
};

type SendFn = (message: { text: string }) => Promise<void>;

type ChatPanelProps = {
    messages: Message[];
    status: Status;
    error: Error | undefined;
    sendMessage: SendFn;
    stop: () => void;
    clearError: () => void;
    onClose: () => void;
    textareaRef: RefObject<HTMLTextAreaElement | null>;
    closeBtnRef: RefObject<HTMLButtonElement | null>;
};

type ErrorReason = "ipShort" | "ipDaily" | "global" | "generic";

function getErrorReason(error: Error | undefined): ErrorReason | null {
    if (!error) return null;
    if (APICallError.isInstance(error) && error.statusCode === 429) {
        try {
            const body = JSON.parse(error.responseBody ?? "") as Record<
                string,
                unknown
            >;
            const reason = body?.reason;
            if (
                reason === "ipShort" ||
                reason === "ipDaily" ||
                reason === "global"
            ) {
                return reason;
            }
        } catch {}
        return "generic";
    }
    return "generic";
}

export default function ChatPanel({
    messages,
    status,
    error,
    sendMessage,
    stop,
    clearError,
    onClose,
    textareaRef,
    closeBtnRef,
}: ChatPanelProps) {
    const t = useTranslations("Chat");
    const [input, setInput] = useState("");
    const logRef = useRef<HTMLDivElement>(null);

    const isStreaming = status === "submitted" || status === "streaming";
    const errorReason = getErrorReason(error);
    const isHardLimited = errorReason === "ipDaily" || errorReason === "global";

    useEffect(() => {
        const log = logRef.current;
        if (!log) return;
        log.scrollTop = log.scrollHeight;
    }, [messages, status]);

    function resizeTextarea() {
        const el = textareaRef.current;
        if (!el) return;
        el.style.height = "auto";
        el.style.height = `${el.scrollHeight}px`;
    }

    function handleChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
        setInput(e.target.value);
        resizeTextarea();
    }

    function handleKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
        if (e.key === "Enter" && !e.shiftKey) {
            e.preventDefault();
            handleSend();
        }
    }

    function handleSend() {
        const text = input.trim();
        if (!text || isHardLimited || isStreaming) return;
        if (error) clearError();
        sendMessage({ text });
        setInput("");
        if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
        }
    }

    function handleSuggestion(text: string) {
        if (error) clearError();
        sendMessage({ text });
    }

    function handleGoToForm() {
        onClose();
        setTimeout(() => {
            document
                .getElementById("contact")
                ?.scrollIntoView({ behavior: "smooth" });
        }, 150);
    }

    const suggestions = t.raw("suggestions") as string[];

    return (
        <div className={styles.root}>
            <div className={styles.header}>
                <div className={styles.titles}>
                    <Dialog.Title className={styles.title}>
                        {t("title")}
                    </Dialog.Title>
                    <p className={styles.subtitle}>{t("subtitle")}</p>
                </div>
                <Dialog.Close
                    ref={closeBtnRef}
                    className={styles.closeBtn}
                    aria-label={t("close")}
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
                        <path d="M18 6L6 18M6 6l12 12" />
                    </svg>
                </Dialog.Close>
            </div>

            <div
                ref={logRef}
                role="log"
                aria-live="polite"
                className={styles.log}
            >
                {messages.length === 0 && !isStreaming && !error && (
                    <div>
                        <p className={styles.intro}>{t("intro")}</p>
                        <div className={styles.suggestions}>
                            {suggestions.map((s, i) => (
                                <button
                                    key={i}
                                    className={styles.suggestionBtn}
                                    onClick={() => handleSuggestion(s)}
                                    type="button"
                                >
                                    {s}
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {messages.map((msg, idx) => {
                    const isLastAssistant =
                        status === "streaming" &&
                        msg.role === "assistant" &&
                        idx === messages.length - 1;

                    if (msg.role === "user") {
                        const text = msg.parts
                            .filter((p) => p.type === "text")
                            .map((p) => p.text)
                            .join("");
                        return (
                            <div key={msg.id} className={styles.userRow}>
                                <div className={styles.userBubble}>{text}</div>
                            </div>
                        );
                    }

                    if (msg.role === "assistant") {
                        const textParts = msg.parts.filter(
                            (p) => p.type === "text",
                        );
                        return (
                            <div key={msg.id} className={styles.assistantRow}>
                                <span className={styles.assistantLabel}>
                                    {t("assistantLabel")}
                                </span>
                                <div className={styles.assistantBubble}>
                                    {textParts.map((p, i) => (
                                        <span key={i}>{p.text}</span>
                                    ))}
                                    {isLastAssistant && (
                                        <span
                                            className={styles.caret}
                                            aria-hidden
                                        />
                                    )}
                                </div>
                            </div>
                        );
                    }

                    return null;
                })}

                {status === "submitted" && (
                    <div className={styles.assistantRow}>
                        <span className={styles.assistantLabel}>
                            {t("assistantLabel")}
                        </span>
                        <div className={styles.assistantBubble}>
                            <span className={styles.caret} aria-hidden />
                        </div>
                    </div>
                )}

                {error && errorReason && (
                    <div role="status" className={styles.errorNotice}>
                        <p className={styles.errorText}>
                            {t(`errors.${errorReason}`)}
                        </p>
                        <div className={styles.errorLinks}>
                            <button
                                type="button"
                                className={styles.errorLink}
                                onClick={handleGoToForm}
                            >
                                {t("toForm")}
                            </button>
                            <a
                                href={contacts.telegram}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={styles.errorLink}
                            >
                                {t("telegram")}
                            </a>
                        </div>
                    </div>
                )}
            </div>

            <div className={styles.footer}>
                <div className={styles.inputRow}>
                    <label htmlFor="chat-input" className={styles.inputLabel}>
                        {t("inputLabel")}
                    </label>
                    <textarea
                        id="chat-input"
                        ref={textareaRef}
                        className={styles.textarea}
                        rows={1}
                        value={input}
                        onChange={handleChange}
                        onKeyDown={handleKeyDown}
                        placeholder={
                            isHardLimited
                                ? t("unavailablePlaceholder")
                                : t("placeholder")
                        }
                        maxLength={CHAT_LIMITS.maxUserChars}
                        disabled={isHardLimited}
                        aria-disabled={isHardLimited}
                    />
                    {isStreaming ? (
                        <button
                            type="button"
                            className={`${styles.actionBtn} ${styles.stop}`}
                            onClick={stop}
                            aria-label={t("stop")}
                        >
                            <svg
                                aria-hidden
                                width={14}
                                height={14}
                                viewBox="0 0 14 14"
                                fill="currentColor"
                            >
                                <rect width={14} height={14} rx={2} />
                            </svg>
                        </button>
                    ) : (
                        <button
                            type="button"
                            className={`${styles.actionBtn} ${styles.send}`}
                            onClick={handleSend}
                            disabled={isHardLimited || !input.trim()}
                            aria-label={t("send")}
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
                                <path d="M12 19V5M5 12l7-7 7 7" />
                            </svg>
                        </button>
                    )}
                </div>
                <p className={styles.disclaimer}>{t("disclaimer")}</p>
            </div>
        </div>
    );
}
