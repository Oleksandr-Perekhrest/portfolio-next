"use client";

// outsource dependencies
import { useRef, useState, useEffect, useLayoutEffect } from "react";

// `useLayoutEffect` warns during SSR; fall back to `useEffect` on the server
// so Next.js' React 19 renderer stays quiet. The hook only runs in the browser.
const useIsoLayoutEffect =
    typeof window === "undefined" ? useEffect : useLayoutEffect;

const FIT_TOLERANCE = 0.5;

/**
 * Returns a container ref and the count of leading children whose bounding box
 * lies fully inside the container. `visibleCount` is `null` before the first
 * measurement so callers can reserve layout space without rendering wrong numbers.
 */
export function useFitCount(total: number) {
    const containerRef = useRef<HTMLUListElement>(null);
    const [visibleCount, setVisibleCount] = useState<number | null>(null);

    useIsoLayoutEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        let mounted = true;
        let frameId: number | null = null;

        const measure = () => {
            const el = containerRef.current;
            if (!el) return;

            const bottom = el.getBoundingClientRect().bottom;
            const children = el.children;

            let count = 0;
            for (let i = 0; i < children.length; i++) {
                const child = children[i];
                if (!(child instanceof HTMLElement)) continue;
                const rect = child.getBoundingClientRect();
                if (rect.bottom <= bottom + FIT_TOLERANCE) {
                    count++;
                } else {
                    break;
                }
            }

            if (mounted) setVisibleCount(count);
        };

        const schedule = () => {
            if (frameId !== null) return;
            frameId = requestAnimationFrame(() => {
                frameId = null;
                if (mounted) measure();
            });
        };

        measure();

        const observer = new ResizeObserver(schedule);
        observer.observe(container);

        if (document.fonts) {
            void document.fonts.ready.then(() => {
                if (mounted) schedule();
            });
        }

        return () => {
            mounted = false;
            observer.disconnect();
            if (frameId !== null) cancelAnimationFrame(frameId);
        };
    }, [total]);

    return { containerRef, visibleCount };
}
