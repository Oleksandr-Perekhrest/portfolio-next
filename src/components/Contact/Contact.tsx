"use client";

// outsource dependencies
import { Dialog } from "radix-ui";
import dynamic from "next/dynamic";
import { useState, useEffect } from "react";
import { useTranslations } from "next-intl";

// local dependencies
import styles from "./Contact.module.scss";
import { contacts } from "@/content/contacts";
import GitHubIcon from "@/components/icons/GitHubIcon";
import LinkedInIcon from "@/components/icons/LinkedInIcon";
import TelegramIcon from "@/components/icons/TelegramIcon";
import { CONTACT_FORM_OPEN_EVENT } from "@/lib/contactForm";
import SectionTitle from "@/components/SectionTitle/SectionTitle";

const loadContactDialog = () =>
    import("@/components/ContactDialog/ContactDialog");

const ContactDialogLazy = dynamic(loadContactDialog, { ssr: false });

export default function Contact() {
    const t = useTranslations("Contact");
    const tBtn = useTranslations("ButtonLink");
    const [emailOpen, setEmailOpen] = useState(false);
    const [hasOpened, setHasOpened] = useState(false);
    const [isUnavailable, setIsUnavailable] = useState(false);

    function handleOpenChange(open: boolean) {
        if (open) setHasOpened(true);
        setEmailOpen(open);
    }

    useEffect(() => {
        function onOpen() {
            setHasOpened(true);
            setEmailOpen(true);
        }
        window.addEventListener(CONTACT_FORM_OPEN_EVENT, onOpen);
        return () =>
            window.removeEventListener(CONTACT_FORM_OPEN_EVENT, onOpen);
    }, []);

    return (
        <section id="contact" className={styles.section}>
            <SectionTitle>{t("label")}</SectionTitle>
            <Dialog.Root open={emailOpen} onOpenChange={handleOpenChange}>
                <div className={styles.card}>
                    <div className={styles.textCol}>
                        <h3 className={styles.title}>{t("title")}</h3>
                        <p className={styles.lead}>
                            {t("lead")}
                            <br />
                            {t("reachOut")}
                        </p>
                    </div>
                    <div className={styles.links}>
                        <Dialog.Trigger asChild>
                            <button
                                type="button"
                                className={styles.emailMeBtn}
                                onPointerEnter={loadContactDialog}
                                onFocus={loadContactDialog}
                            >
                                <svg
                                    aria-hidden
                                    width={18}
                                    height={18}
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth={2}
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                >
                                    <rect
                                        x="3"
                                        y="5"
                                        width="18"
                                        height="14"
                                        rx="2"
                                    />
                                    <path d="M3 7l9 6 9-6" />
                                </svg>
                                {t("emailMe")}
                            </button>
                        </Dialog.Trigger>
                        <div className={styles.iconGroup}>
                            <a
                                href={contacts.telegram}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={styles.iconLink}
                            >
                                <TelegramIcon size={24} />
                                <span className={styles.srOnly}>
                                    {t("telegram")} {tBtn("newTab")}
                                </span>
                            </a>
                            <a
                                href={contacts.linkedin}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={styles.iconLink}
                            >
                                <LinkedInIcon size={24} />
                                <span className={styles.srOnly}>
                                    {t("linkedin")} {tBtn("newTab")}
                                </span>
                            </a>
                            <a
                                href={contacts.github}
                                target="_blank"
                                rel="noopener noreferrer"
                                className={styles.iconLink}
                            >
                                <GitHubIcon size={24} />
                                <span className={styles.srOnly}>
                                    {t("github")} {tBtn("newTab")}
                                </span>
                            </a>
                        </div>
                    </div>
                </div>
                {hasOpened && (
                    <ContactDialogLazy
                        isUnavailable={isUnavailable}
                        onUnavailable={() => setIsUnavailable(true)}
                    />
                )}
            </Dialog.Root>
        </section>
    );
}
