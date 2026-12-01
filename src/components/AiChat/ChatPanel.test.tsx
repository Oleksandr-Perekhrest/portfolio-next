// outsource dependencies
import { Dialog } from "radix-ui";
import type { UIMessage, ChatStatus } from "ai";
import { NextIntlClientProvider } from "next-intl";
import { createRef, type ComponentProps } from "react";
import {
    act,
    render,
    screen,
    cleanup,
    fireEvent,
} from "@testing-library/react";
import {
    it,
    jest,
    expect,
    describe,
    afterEach,
    beforeEach,
} from "@jest/globals";

// local dependencies
import ChatPanel from "./ChatPanel";
import { CHAT_UI } from "@/lib/chat/ui";
import en from "../../../messages/en.json";
import { contacts } from "@/content/contacts";

// ── Fixtures ─────────────────────────────────────────────────────────────────

function userMsg(id: string, text: string): UIMessage {
    return { id, role: "user", parts: [{ type: "text", text }] };
}

function assistantMsg(id: string, text: string): UIMessage {
    return { id, role: "assistant", parts: [{ type: "text", text }] };
}

// Construct a real APICallError-compatible object using the same Symbol.for markers
// that @ai-sdk/provider uses, without importing the ai package at runtime (which
// would pull in eventsource-parser and require TransformStream in jsdom).
const aiSdkMarker = Symbol.for("vercel.ai.error");
const apiCallErrorMarker = Symbol.for("vercel.ai.error.AI_APICallError");

function makeApiError(statusCode: number, responseBody: string): Error {
    const e = Object.assign(new Error("rate limit"), {
        [aiSdkMarker]: true,
        [apiCallErrorMarker]: true,
        statusCode,
        responseBody,
        isRetryable: false,
    });
    return e;
}

// ── Render helper ─────────────────────────────────────────────────────────────

type PanelOpts = {
    messages?: UIMessage[];
    status?: ChatStatus;
    error?: Error;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    sendMessage?: jest.MockedFunction<(...args: any[]) => any>;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    stop?: jest.MockedFunction<(...args: any[]) => any>;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    clearError?: jest.MockedFunction<(...args: any[]) => any>;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onGoToForm?: jest.MockedFunction<(...args: any[]) => any>;
};

function panelJsx(opts: PanelOpts = {}) {
    const textareaRef = createRef<HTMLTextAreaElement>();
    const closeBtnRef = createRef<HTMLButtonElement>();
    const props: ComponentProps<typeof ChatPanel> = {
        messages: opts.messages ?? [],
        status: opts.status ?? "ready",
        error: opts.error,
        sendMessage: (opts.sendMessage ?? jest.fn()) as ComponentProps<
            typeof ChatPanel
        >["sendMessage"],
        stop: (opts.stop ?? jest.fn()) as ComponentProps<
            typeof ChatPanel
        >["stop"],
        clearError: (opts.clearError ?? jest.fn()) as ComponentProps<
            typeof ChatPanel
        >["clearError"],
        onGoToForm: opts.onGoToForm ?? jest.fn(),
        textareaRef,
        closeBtnRef,
    };
    return (
        <NextIntlClientProvider locale="en" messages={en}>
            <Dialog.Root open>
                <Dialog.Portal>
                    <Dialog.Content aria-describedby={undefined}>
                        <ChatPanel {...props} />
                    </Dialog.Content>
                </Dialog.Portal>
            </Dialog.Root>
        </NextIntlClientProvider>
    );
}

function renderPanel(opts: PanelOpts = {}) {
    return render(panelJsx(opts));
}

// ── Tests ─────────────────────────────────────────────────────────────────────

describe("ChatPanel", () => {
    afterEach(cleanup);

    describe("Empty state", () => {
        it("shows intro text", () => {
            renderPanel();
            expect(screen.getByText(en.Chat.intro)).toBeInTheDocument();
        });

        it("shows all 3 suggestion buttons with the correct text", () => {
            renderPanel();
            for (const s of en.Chat.suggestions) {
                expect(
                    screen.getByRole("button", { name: s }),
                ).toBeInTheDocument();
            }
        });

        it.each(en.Chat.suggestions)(
            "clicking '%s' calls sendMessage with its text",
            (suggestion) => {
                const sendMessage = jest.fn();
                renderPanel({ sendMessage });
                fireEvent.click(
                    screen.getByRole("button", { name: suggestion }),
                );
                expect(sendMessage).toHaveBeenCalledWith({ text: suggestion });
            },
        );

        it("empty state is hidden when messages are present", () => {
            renderPanel({ messages: [userMsg("u1", "hi")] });
            expect(screen.queryByText(en.Chat.intro)).not.toBeInTheDocument();
        });
    });

    describe("Input", () => {
        it("Enter sends the trimmed text and clears the field", () => {
            const sendMessage = jest.fn();
            renderPanel({ sendMessage });
            const textarea = screen.getByRole("textbox");
            fireEvent.change(textarea, {
                target: { value: "  hello world  " },
            });
            fireEvent.keyDown(textarea, { key: "Enter" });
            expect(sendMessage).toHaveBeenCalledWith({ text: "hello world" });
            expect(textarea).toHaveValue("");
        });

        it("Shift+Enter does not send", () => {
            const sendMessage = jest.fn();
            renderPanel({ sendMessage });
            const textarea = screen.getByRole("textbox");
            fireEvent.change(textarea, { target: { value: "hello" } });
            fireEvent.keyDown(textarea, { key: "Enter", shiftKey: true });
            expect(sendMessage).not.toHaveBeenCalled();
        });

        it("whitespace-only input disables the Send button", () => {
            renderPanel();
            const textarea = screen.getByRole("textbox");
            fireEvent.change(textarea, { target: { value: "   " } });
            expect(
                screen.getByRole("button", { name: en.Chat.send }),
            ).toBeDisabled();
        });

        it("whitespace-only input does not call sendMessage on Enter", () => {
            const sendMessage = jest.fn();
            renderPanel({ sendMessage });
            const textarea = screen.getByRole("textbox");
            fireEvent.change(textarea, { target: { value: "   " } });
            fireEvent.keyDown(textarea, { key: "Enter" });
            expect(sendMessage).not.toHaveBeenCalled();
        });
    });

    describe("Streaming", () => {
        it.each(["submitted", "streaming"] as ChatStatus[])(
            "status '%s': Stop button is shown and calls stop; Send button is absent",
            (status) => {
                const stop = jest.fn();
                renderPanel({ status, stop });
                const stopBtn = screen.getByRole("button", {
                    name: en.Chat.stop,
                });
                expect(stopBtn).toBeInTheDocument();
                expect(
                    screen.queryByRole("button", { name: en.Chat.send }),
                ).not.toBeInTheDocument();
                fireEvent.click(stopBtn);
                expect(stop).toHaveBeenCalledTimes(1);
            },
        );
    });

    describe("Messages", () => {
        it("user message text renders as plain text", () => {
            renderPanel({ messages: [userMsg("u1", "Hello from user")] });
            expect(screen.getByText("Hello from user")).toBeInTheDocument();
        });

        it("assistant message text renders as plain text", () => {
            renderPanel({
                messages: [
                    userMsg("u1", "question"),
                    assistantMsg("a1", "Answer from AI"),
                ],
            });
            expect(screen.getByText("Answer from AI")).toBeInTheDocument();
        });

        it("message text '<b>x</b>' is not parsed as HTML — no <b> element exists", () => {
            renderPanel({
                messages: [
                    userMsg("u1", "<b>x</b>"),
                    assistantMsg("a1", "<b>x</b>"),
                ],
            });
            expect(document.querySelector("b")).toBeNull();
            expect(screen.getAllByText("<b>x</b>")).toHaveLength(2);
        });

        it("empty assistant message is not rendered when status is ready", () => {
            renderPanel({
                messages: [assistantMsg("a1", "")],
                status: "ready",
            });
            expect(
                screen.queryByText(en.Chat.assistantLabel),
            ).not.toBeInTheDocument();
        });
    });

    describe("Errors", () => {
        it.each([
            ["ipShort", en.Chat.errors.ipShort],
            ["ipDaily", en.Chat.errors.ipDaily],
            ["global", en.Chat.errors.global],
        ] as const)(
            "429 with reason '%s' shows the matching error text",
            (reason, text) => {
                const error = makeApiError(429, JSON.stringify({ reason }));
                renderPanel({ error });
                expect(screen.getByText(text)).toBeInTheDocument();
            },
        );

        it.each(["ipDaily", "global"] as const)(
            "reason '%s' disables the textarea and shows the unavailable placeholder",
            (reason) => {
                const error = makeApiError(429, JSON.stringify({ reason }));
                renderPanel({ error });
                const textarea = screen.getByRole("textbox");
                expect(textarea).toBeDisabled();
                expect(textarea).toHaveAttribute(
                    "placeholder",
                    en.Chat.unavailablePlaceholder,
                );
            },
        );

        it("reason 'ipShort' does not disable the textarea", () => {
            const error = makeApiError(
                429,
                JSON.stringify({ reason: "ipShort" }),
            );
            renderPanel({ error });
            expect(screen.getByRole("textbox")).not.toBeDisabled();
        });

        it("503 APICallError shows the generic error text", () => {
            const error = makeApiError(503, "");
            renderPanel({ error });
            expect(
                screen.getByText(en.Chat.errors.generic),
            ).toBeInTheDocument();
        });

        it("plain Error shows the generic error text", () => {
            renderPanel({ error: new Error("something broke") });
            expect(
                screen.getByText(en.Chat.errors.generic),
            ).toBeInTheDocument();
        });

        it("'Go to form' button calls onGoToForm; Telegram link points to contacts.telegram and opens in a new tab", () => {
            const onGoToForm = jest.fn();
            const error = makeApiError(
                429,
                JSON.stringify({ reason: "ipDaily" }),
            );
            renderPanel({ error, onGoToForm });
            fireEvent.click(
                screen.getByRole("button", { name: en.Chat.toForm }),
            );
            expect(onGoToForm).toHaveBeenCalledTimes(1);

            const tgLink = screen.getByRole("link", { name: en.Chat.telegram });
            expect(tgLink).toHaveAttribute("href", contacts.telegram);
            expect(tgLink).toHaveAttribute("target", "_blank");
        });
    });

    describe("Thinking pacing", () => {
        beforeEach(() => {
            jest.useFakeTimers();
        });
        afterEach(() => {
            jest.useRealTimers();
        });

        it("dots shown after send; newly arrived assistant message hidden before minThinkingMs; visible after advancing past it", async () => {
            const sendMessage = jest.fn();
            const { rerender } = renderPanel({ messages: [], sendMessage });
            const firstSuggestion = en.Chat.suggestions[0]!;

            fireEvent.click(
                screen.getByRole("button", { name: firstSuggestion }),
            );
            expect(sendMessage).toHaveBeenCalledTimes(1);

            const assistantText = "Here is the answer";
            rerender(
                panelJsx({
                    messages: [
                        userMsg("u1", firstSuggestion),
                        assistantMsg("a1", assistantText),
                    ],
                    status: "ready",
                    sendMessage,
                }),
            );

            expect(screen.queryByText(assistantText)).not.toBeInTheDocument();
            expect(
                screen.getByText(en.Chat.assistantLabel),
            ).toBeInTheDocument();

            await act(async () => {
                await jest.advanceTimersByTimeAsync(CHAT_UI.minThinkingMs + 50);
            });

            expect(screen.getByText(assistantText)).toBeInTheDocument();
        });

        it("user message renders immediately during the pacing window", async () => {
            const sendMessage = jest.fn();
            const { rerender } = renderPanel({ messages: [], sendMessage });
            const firstSuggestion = en.Chat.suggestions[0]!;

            fireEvent.click(
                screen.getByRole("button", { name: firstSuggestion }),
            );

            rerender(
                panelJsx({
                    messages: [
                        userMsg("u1", firstSuggestion),
                        assistantMsg("a1", "reply"),
                    ],
                    status: "ready",
                    sendMessage,
                }),
            );

            expect(screen.getByText(firstSuggestion)).toBeInTheDocument();
        });

        it("error shows immediately without advancing timers", async () => {
            const sendMessage = jest.fn();
            const { rerender } = renderPanel({ messages: [], sendMessage });
            const firstSuggestion = en.Chat.suggestions[0]!;

            fireEvent.click(
                screen.getByRole("button", { name: firstSuggestion }),
            );

            const error = new Error("server error");
            rerender(
                panelJsx({ messages: [], status: "error", error, sendMessage }),
            );

            expect(
                screen.getByText(en.Chat.errors.generic),
            ).toBeInTheDocument();
            expect(
                screen.queryByText(en.Chat.assistantLabel),
            ).not.toBeInTheDocument();
        });

        it("no dots shown in initial idle state before any send", () => {
            renderPanel();
            expect(
                screen.queryByText(en.Chat.assistantLabel),
            ).not.toBeInTheDocument();
        });
    });
});
