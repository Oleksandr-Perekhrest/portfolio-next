// outsource dependencies
import { useTranslations } from "next-intl";

// local dependencies
import styles from "./Hero.module.scss";
import CvActions from "@/components/CvActions/CvActions";
import ButtonLink from "@/components/ButtonLink/ButtonLink";

export default function Hero() {
    const t = useTranslations("Hero");

    return (
        <section className={styles.hero}>
            <div className={styles.inner}>
                <div className={styles.content}>
                    <h1 className={styles.title}>{t("title")}</h1>
                    <p className={styles.keywords}>{t("keywords")}</p>
                    <p className={styles.lead}>{t("lead")}</p>
                </div>
                <div className={styles.actions}>
                    <CvActions />
                    <ButtonLink href="#contact" variant="outline">
                        {t("contact")}
                    </ButtonLink>
                </div>
            </div>
        </section>
    );
}
