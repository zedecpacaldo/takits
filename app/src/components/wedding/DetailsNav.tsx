"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useNavTone, toneThemeClass } from "./useNavTone";

export interface DetailsNavItem {
  id: string;
  number: string;
  title: string;
  teaser: string;
}

function scrollToSection(id: string) {
  document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** Tracks which section is under the top of the viewport and whether the overview has scrolled away. */
function useScrollSpy(ids: string[], overviewRef: RefObject<HTMLElement | null>) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const [pastOverview, setPastOverview] = useState(false);

  useEffect(() => {
    const update = () => {
      const overview = overviewRef.current;
      setPastOverview(overview ? overview.getBoundingClientRect().bottom < 60 : false);

      let current: string | null = null;
      for (const id of ids) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= 140) current = id;
      }
      setActiveId(current);
    };

    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids.join("|"), overviewRef]);

  return { activeId, pastOverview };
}

export function DetailsNav({ items }: { items: DetailsNavItem[] }) {
  const overviewRef = useRef<HTMLElement>(null);
  const { activeId, pastOverview } = useScrollSpy(
    items.map((item) => item.id),
    overviewRef
  );
  const tone = useNavTone("top");

  return (
    <>
      <nav
        ref={overviewRef}
        aria-label="Page summary"
        className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-14"
      >
        {items.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => scrollToSection(item.id)}
            className="group flex items-center gap-4 text-left rounded-xl border border-romantic-blush/30 bg-romantic-surface/60 backdrop-blur-sm px-4 py-3.5 shadow-sm transition-all duration-200 hover:border-romantic-gold/60 hover:bg-romantic-surface/80 hover:shadow-md"
          >
            <span className="font-display text-2xl text-romantic-gold tabular-nums">
              {item.number}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-display text-xl text-romantic-ink leading-tight">
                {item.title}
              </span>
              <span className="block text-base text-romantic-ink/75 truncate">
                {item.teaser}
              </span>
            </span>
            <span
              aria-hidden
              className="text-romantic-gold transition-transform duration-200 group-hover:translate-y-0.5"
            >
              ↓
            </span>
          </button>
        ))}
      </nav>

      <AnimatePresence>
        {pastOverview && (
          <motion.nav
            aria-label="Jump to section"
            initial={{ opacity: 0, y: -16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -16 }}
            transition={{ duration: 0.2 }}
            className="fixed top-3 inset-x-0 z-[4000] mx-auto w-fit max-w-[calc(100vw-1.5rem)]"
          >
            <div
              className={cn(
                toneThemeClass[tone],
                "flex items-center gap-1 overflow-x-auto rounded-full border border-romantic-blush/40 bg-romantic-cream/95 p-1.5 shadow-lg backdrop-blur-md transition-colors duration-300 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              )}
            >
              {items.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  aria-current={activeId === item.id ? "true" : undefined}
                  className={cn(
                    "relative shrink-0 rounded-full px-3.5 py-1.5 text-base font-medium whitespace-nowrap transition-colors duration-200",
                    activeId === item.id
                      ? "text-romantic-cream"
                      : "text-romantic-ink/85 hover:text-romantic-ink hover:bg-romantic-blush/20"
                  )}
                >
                  {activeId === item.id && (
                    <motion.span
                      layoutId="details-active-section"
                      className="absolute inset-0 rounded-full bg-romantic-ink transition-colors duration-300"
                      transition={{ type: "spring", bounce: 0.2, duration: 0.5 }}
                    />
                  )}
                  <span className="relative z-10">{item.title}</span>
                </button>
              ))}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </>
  );
}
