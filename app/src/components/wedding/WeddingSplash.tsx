"use client";

import { useCallback, useLayoutEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { HoverBorderGradient } from "@/components/ui/hover-border-gradient";
import { FloralCorner, useArtLoaded } from "./Floral";

const MONOGRAM_SRC = "/images/brand/monogram.svg";
const MONOGRAM_MASK = `url(${MONOGRAM_SRC})`;

interface WeddingSplashProps {
  coupleNames: string;
  open: boolean;
  onOpen: () => void;
}

/**
 * Full-screen "View Invitation" cover shown on every page load, before the
 * guest sees the invitation. The parent owns `open` so it can also hide the
 * navigation while the cover is up.
 */
export function WeddingSplash({ coupleNames, open, onOpen }: WeddingSplashProps) {
  // The monogram and the couple each fade up once their file has loaded.
  const monogramLoaded = useArtLoaded(MONOGRAM_SRC);
  const [coupleLoaded, setCoupleLoaded] = useState(false);
  // A cached image can finish before React attaches onLoad, so check on mount too.
  const coupleRef = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth > 0) setCoupleLoaded(true);
  }, []);

  // Keep the page behind the cover from scrolling. A layout effect runs before
  // the first paint, so the page behind never gets a chance to flash a scrollbar.
  useLayoutEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="wedding-splash"
          role="dialog"
          aria-label="Wedding invitation cover"
          data-tone="light"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: "easeInOut" }}
          className="theme-light fixed inset-0 z-[100] flex min-h-dvh items-center justify-center overflow-hidden bg-romantic-cream px-4 font-display"
        >
          <FloralCorner position="top-left" variant="sprig" className="h-24 sm:h-44" />
          <FloralCorner position="bottom-right" variant="sprig" bloom className="h-24 sm:h-44" />

          {/* --m is the monogram's height; the couple and the spacing scale from it. */}
          <div className="relative z-10 flex flex-col items-center text-center [--m:min(39dvh,50vw)] sm:[--m:min(44dvh,40vw)]">
            <div
              className="relative mb-[calc(var(--m)*0.4)] h-[var(--m)] -translate-x-[15%]"
              style={{ aspectRatio: "427.75 / 400.75" }}
            >
              <motion.h1
                initial={{ opacity: 0, y: 16 }}
                animate={monogramLoaded ? { opacity: 1, y: 0 } : undefined}
                transition={{ duration: 0.8, ease: "easeOut" }}
                className="h-full"
              >
                <span className="sr-only">{coupleNames}</span>
                {/* The A & J monogram, tinted via mask so it follows the theme colour. */}
                <span
                  aria-hidden
                  className="block h-full w-full bg-romantic-ink"
                  style={{
                    WebkitMaskImage: MONOGRAM_MASK,
                    maskImage: MONOGRAM_MASK,
                    WebkitMaskRepeat: "no-repeat",
                    maskRepeat: "no-repeat",
                    WebkitMaskSize: "contain",
                    maskSize: "contain",
                    WebkitMaskPosition: "center",
                    maskPosition: "center",
                  }}
                />
              </motion.h1>

              {/* The couple stands just right of the "J", its feet below the
                  monogram. Plain <img> with srcSet: the static export has no
                  image resizing, and shrinking the big file looks jagged. */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={coupleLoaded ? { opacity: 1, y: 0 } : undefined}
                transition={{ delay: 0.3, duration: 0.8, ease: "easeOut" }}
                className="pointer-events-none absolute left-[93%] top-[66%] h-[58%]"
              >
                <img
                  ref={coupleRef}
                  onLoad={() => setCoupleLoaded(true)}
                  onError={() => setCoupleLoaded(true)}
                  src="/images/story/wedding.svg"
                  srcSet="/images/story/wedding-sm.svg 300w, /images/story/wedding.svg 698w"
                  sizes="12rem"
                  alt="Placeholder illustration of the couple"
                  width={698}
                  height={1106}
                  className="block h-full w-auto max-w-none"
                />
              </motion.div>
            </div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.5, duration: 0.6, ease: "easeOut" }}
            >
              <HoverBorderGradient
                containerClassName="rounded-full border-romantic-ink/60 shadow-lg"
                className="bg-white px-8 py-3 text-sm font-semibold uppercase tracking-[0.25em] pl-[calc(2rem+0.25em)] text-romantic-ink"
                onClick={onOpen}
              >
                View Invitation
              </HoverBorderGradient>
            </motion.div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
