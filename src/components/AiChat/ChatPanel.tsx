"use client";

// outsource dependencies
import { Dialog } from "radix-ui";
import { useChat } from "@ai-sdk/react";
import { useTranslations } from "next-intl";
import { APICallError, type UIMessage, type ChatStatus } from "ai";
import { useRef, useState, useEffect, type RefObject } from "react";

// local dependencies
import { CHAT_UI } from "@/lib/chat/ui";
import styles from "./ChatPanel.module.scss";
import { contacts } from "@/content/contacts";
import { CHAT_LIMITS } from "@/lib/chat/config";

type ChatPanelProps = {
    messages: UIMessage[];
    status: ChatStatus;
    error: Error | undefined;
    sendMessage: ReturnType<typeof useChat>["sendMessage"];
    stop: ReturnType<typeof useChat>["stop"];
    clearError: ReturnType<typeof useChat>["clearError"];
    onGoToForm: () => void;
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
    onGoToForm,
    textareaRef,
    closeBtnRef,
}: ChatPanelProps) {
    const t = useTranslations("Chat");
    const [input, setInput] = useState("");
    const logRef = useRef<HTMLDivElement>(null);

    // Pacing: revealAt is the timestamp after which the assistant response shows.
    const [revealAt, setRevealAt] = useState<number | null>(null);

    const isStreaming = status === "submitted" || status === "streaming";
    const errorReason = getErrorReason(error);
    const isHardLimited = errorReason === "ipDaily" || errorReason === "global";
    const showThinking = revealAt !== null && !error;

    // Scroll to bottom whenever the log content changes.
    useEffect(() => {
        const log = logRef.current;
        if (!log) return;
        log.scrollTop = log.scrollHeight;
    }, [messages, status, revealAt]);

    // Pacing timer: fires when the minimum thinking window expires.
    useEffect(() => {
        if (revealAt === null) return;
        const delay = Math.max(0, revealAt - Date.now());
        const id = setTimeout(() => setRevealAt(null), delay);
        return () => clearTimeout(id);
    }, [revealAt]);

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
        setRevealAt(Date.now() + CHAT_UI.minThinkingMs);
        sendMessage({ text });
        setInput("");
        if (textareaRef.current) {
            textareaRef.current.style.height = "auto";
        }
    }

    function handleSuggestion(text: string) {
        if (error) clearError();
        setRevealAt(Date.now() + CHAT_UI.minThinkingMs);
        sendMessage({ text });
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
                aria-busy={isStreaming}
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
                    const isCurrentlyStreaming =
                        status === "streaming" &&
                        msg.role === "assistant" &&
                        idx === messages.length - 1;

                    if (msg.role === "user") {
                        const text = msg.parts
                            .filter((p) => p.type === "text")
                            .map((p) => (p.type === "text" ? p.text : ""))
                            .join("");
                        return (
                            <div key={msg.id} className={styles.userRow}>
                                <div className={styles.userBubble}>{text}</div>
                            </div>
                        );
                    }

                    if (msg.role === "assistant") {
                        // Hide the latest assistant message during the pacing window.
                        if (showThinking && idx === messages.length - 1)
                            return null;

                        const textParts = msg.parts.filter(
                            (p) => p.type === "text",
                        );
                        const text = textParts
                            .map((p) => (p.type === "text" ? p.text : ""))
                            .join("");
                        // Skip empty assistant messages (stopped before first token).
                        if (!text && !isCurrentlyStreaming) return null;
                        return (
                            <div key={msg.id} className={styles.assistantRow}>
                                <span className={styles.assistantLabel}>
                                    {t("assistantLabel")}
                                </span>
                                <div className={styles.assistantBubble}>
                                    {textParts.map((p, i) => (
                                        <span key={i}>
                                            {p.type === "text" ? p.text : ""}
                                        </span>
                                    ))}
                                    {isCurrentlyStreaming && (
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

                {showThinking && (
                    <div className={styles.assistantRow}>
                        <span className={styles.assistantLabel}>
                            {t("assistantLabel")}
                        </span>
                        <div className={styles.assistantBubble}>
                            <span className={styles.dots} aria-hidden>
                                <span className={styles.dot} />
                                <span className={styles.dot} />
                                <span className={styles.dot} />
                            </span>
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
                                onClick={onGoToForm}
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
