// local dependencies
import styles from "./page.module.scss";
import Hero from "@/components/Hero/Hero";
import About from "@/components/About/About";
import Contact from "@/components/Contact/Contact";
import Experience from "@/components/experience/Experience/Experience";

export default function Home() {
    return (
        <>
            <div className={styles.aboveFold}>
                <Hero />
                <Experience />
            </div>
            <About />
            <Contact />
        </>
    );
}
