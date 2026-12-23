"use client";

import { useEffect, useState } from "react";

/**
 * The two invitation page colours a floating nav can sit on.
 * Any element tagged `data-tone="light" | "olive"` is picked up by `useNavTone`.
 */
export type NavTone = "light" | "olive";

/** Class that re-themes a nav pill so it blends with the section behind it. */
export const toneThemeClass: Record<NavTone, string> = {
  olive: "theme-olive",
  light: "theme-light",
};

/**
 * Returns the tone of whichever `[data-tone]` section is currently behind a
 * floating nav, so the nav can switch between olive and beige to match it.
 *
 * @param anchor     where the element is pinned: a viewport edge, or the
 *                   vertical middle of the viewport ("center")
 * @param refreshKey change this (e.g. the current page) to re-sample after navigation
 * @param edgeOffset distance in px from the anchored edge to sample at (the
 *                   element's vertical centre); defaults suit the nav pills.
 *                   Ignored for "center".
 */
export function useNavTone(
  anchor: "top" | "bottom" | "center",
  refreshKey?: string,
  edgeOffset: number = anchor === "top" ? 36 : 44
): NavTone {
  const [tone, setTone] = useState<NavTone>("light");

  useEffect(() => {
    const sampleY = () => {
      if (anchor === "center") return window.innerHeight / 2;
      return anchor === "top" ? edgeOffset : window.innerHeight - edgeOffset;
    };

    const update = () => {
      const y = sampleY();
      let next: NavTone = "light";
      document.querySelectorAll<HTMLElement>("[data-tone]").forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top <= y && rect.bottom > y) {
          next = el.dataset.tone === "olive" ? "olive" : "light";
        }
      });
      setTone(next);
    };

    update();
    // Content for a newly selected page mounts a tick later.
    const timer = window.setTimeout(update, 350);
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [anchor, refreshKey, edgeOffset]);

  return tone;
}
