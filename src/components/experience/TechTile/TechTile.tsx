"use client";

// outsource dependencies
import { Dialog } from "radix-ui";
import { useTranslations } from "next-intl";

// local dependencies
import styles from "./TechTile.module.scss";
import { useFitCount } from "./useFitCount";
import { getTileTechs } from "@/content/tech";
import TechCloud from "../TechCloud/TechCloud";

type TechTileProps = {
    area: "frontend" | "backend";
};

export default function TechTile({ area }: TechTileProps) {
    const t = useTranslations("Experience");
    const names = getTileTechs(area);
    const title = area === "frontend" ? "Frontend" : "Backend";
    const { containerRef, visibleCount } = useFitCount(names.length);
    const measured = visibleCount !== null;
    const visible = visibleCount ?? names.length;
    const restCount = Math.max(0, names.length - visible);
    const showMore = measured && restCount > 0;

    return (
        <Dialog.Root>
            <Dialog.Trigger asChild>
                <button
                    type="button"
                    className={styles.tile}
                    aria-label={t("showAll", { area: title })}
                >
                    <div className={styles.topRow}>
                        <span className={styles.title}>{title}</span>
                        <svg
                            aria-hidden
                            width={18}
                            height={18}
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                            className={styles.icon}
                        >
                            <path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7" />
                        </svg>
                    </div>
                    <ul ref={containerRef} className={styles.tags}>
                        {names.map((name, i) => {
                            const hidden = measured && i >= visible;
                            return (
                                <li
                                    key={name}
                                    className={styles.tag}
                                    data-hidden={hidden ? "" : undefined}
                                    aria-hidden={hidden || undefined}
                                >
                                    {name}
                                </li>
                            );
                        })}
                    </ul>
                    <p
                        className={styles.more}
                        data-visible={showMore ? "" : undefined}
                        aria-hidden={showMore ? undefined : true}
                    >
                        {t("more", { count: restCount })}
                    </p>
                </button>
            </Dialog.Trigger>
            <Dialog.Portal>
                <TechCloud area={area} />
            </Dialog.Portal>
        </Dialog.Root>
    );
}
