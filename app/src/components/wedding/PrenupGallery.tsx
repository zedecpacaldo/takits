"use client";

import { useCallback, useEffect, useLayoutEffect, useState, type ImgHTMLAttributes } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { HoverBorderGradient } from "@/components/ui/hover-border-gradient";
import { cn } from "@/lib/utils";
import { FloralCorner } from "./Floral";

interface PrenupPhoto {
  /** Name of the file in /images/prenup (without extension). `-sm` is the 640px-wide version. */
  image: string;
  /** Pixel size of the full-size file, so tiles keep their space while loading. */
  width: number;
  height: number;
  alt: string;
}

const LANDSCAPE = { width: 1600, height: 1067 };
const PORTRAIT = { width: 1067, height: 1600 };

// Sample gallery tiles (placeholder art in this showcase copy).
const PHOTOS: PrenupPhoto[] = [
  { image: "3016", ...LANDSCAPE, alt: "Placeholder for a sample gallery photo" },
  { image: "3164", ...LANDSCAPE, alt: "Placeholder for a sample gallery photo" },
  { image: "3782", ...PORTRAIT, alt: "Placeholder for a sample gallery photo" },
  { image: "3819", ...PORTRAIT, alt: "Placeholder for a sample gallery photo" },
  { image: "3938", ...LANDSCAPE, alt: "Placeholder for a sample gallery photo" },
  { image: "3900", ...PORTRAIT, alt: "Placeholder for a sample gallery photo" },
  { image: "3917", ...PORTRAIT, alt: "Placeholder for a sample gallery photo" },
  { image: "4337", ...LANDSCAPE, alt: "Placeholder for a sample gallery photo" },
  { image: "4355", width: 1600, height: 996, alt: "Placeholder for a sample gallery photo" },
  { image: "4406", ...PORTRAIT, alt: "Placeholder for a sample gallery photo" },
  { image: "4508", ...PORTRAIT, alt: "Placeholder for a sample gallery photo" },
  { image: "4522", ...LANDSCAPE, alt: "Placeholder for a sample gallery photo" },
  { image: "4630", ...PORTRAIT, alt: "Placeholder for a sample gallery photo" },
  { image: "4653", ...LANDSCAPE, alt: "Placeholder for a sample gallery photo" },
  { image: "4697", ...LANDSCAPE, alt: "Placeholder for a sample gallery photo" },
  { image: "4800", ...LANDSCAPE, alt: "Placeholder for a sample gallery photo" },
  { image: "4943", ...LANDSCAPE, alt: "Placeholder for a sample gallery photo" },
];

const photoSrc = (photo: PrenupPhoto) => `/images/prenup/${photo.image}.svg`;
const thumbSrc = (photo: PrenupPhoto) => `/images/prenup/${photo.image}-sm.svg`;

/**
 * An <img> that stays hidden over a pulsing sage placeholder until it has
 * loaded, then fades in. `className` styles the image; `wrapperClassName` the box.
 */
function FadeInImage({
  className,
  wrapperClassName,
  placeholder = true,
  onLoad,
  ...props
}: ImgHTMLAttributes<HTMLImageElement> & {
  wrapperClassName?: string;
  /** Off when something else (a thumbnail) already fills the box underneath. */
  placeholder?: boolean;
}) {
  const [loaded, setLoaded] = useState(false);
  // A cached image can finish before React attaches onLoad, so check on mount too.
  const ref = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth > 0) setLoaded(true);
  }, []);

  return (
    <span className={cn("relative block", wrapperClassName)}>
      {placeholder && (
        <span
          aria-hidden
          className={cn(
            "absolute inset-0 rounded-[inherit] bg-romantic-blush/25 transition-opacity duration-500",
            loaded ? "opacity-0" : "animate-pulse"
          )}
        />
      )}
      <img
        ref={ref}
        {...props}
        onLoad={(e) => {
          setLoaded(true);
          onLoad?.(e);
        }}
        className={cn("relative transition-opacity duration-700 ease-out", loaded ? "opacity-100" : "opacity-0", className)}
      />
    </span>
  );
}

// An eased white-to-clear gradient. A plain linear one starts with a visible
// edge and greys the photos halfway down; easing the stops avoids both.
const BOTTOM_FADE = `linear-gradient(to top, ${[
  [1, 0], [0.738, 19], [0.541, 34], [0.382, 47], [0.278, 56.5], [0.194, 65],
  [0.126, 73], [0.075, 80.2], [0.042, 86.1], [0.021, 91], [0.008, 95.2], [0.002, 98.2], [0, 100],
]
  .map(([alpha, at]) => `rgb(var(--romantic-cream) / ${alpha}) ${at}%`)
  .join(", ")})`;

interface PrenupGalleryProps {
  open: boolean;
  onContinue: () => void;
  /**
   * Fade in on opening. Off when opening from the cover: the gallery is then
   * already in place underneath, so the fading cover reveals it rather than
   * the page behind both.
   */
  fadeIn?: boolean;
}

/**
 * Full-screen prenup gallery shown right after "View Invitation", before the
 * guest reaches the invitation itself. Tapping a photo opens it larger.
 */
export function PrenupGallery({ open, onContinue, fadeIn = true }: PrenupGalleryProps) {
  const photos = PHOTOS;
  const count = photos.length;
  const [active, setActive] = useState<number | null>(null);
  // The bottom fade hints there's more below; it goes once the guest scrolls.
  const [scrolled, setScrolled] = useState(false);
  const step = (by: number) => setActive((i) => (i === null ? i : (i + by + count) % count));

  // Same as the splash: keep the page behind from scrolling while this is up.
  useLayoutEffect(() => {
    if (!open) return;
    // It can be reopened from Our Story; it starts back at the top.
    setScrolled(false);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);

  useEffect(() => {
    if (active === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActive(null);
      if (e.key === "ArrowRight") setActive((i) => (i === null ? i : (i + 1) % count));
      if (e.key === "ArrowLeft") setActive((i) => (i === null ? i : (i - 1 + count) % count));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, count]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          key="prenup-gallery"
          role="dialog"
          aria-label="Prenup photo gallery"
          data-tone="light"
          initial={fadeIn ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.7, ease: "easeInOut" }}
          onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 40)}
          className="theme-light fixed inset-0 z-[90] overflow-y-auto bg-romantic-cream font-display [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          <FloralCorner position="top-left" variant="sprig" className="h-16 sm:h-28" />

          <div className="relative z-10 mx-auto max-w-4xl px-4 pb-24 pt-24 sm:pt-40">
            <header className="mb-8 text-center sm:mb-12">
              <motion.p
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.4, duration: 0.8, ease: "easeOut" }}
                className="font-script text-4xl leading-tight text-romantic-ink sm:text-6xl"
              >
                Every love story has a beginning.
              </motion.p>
              <motion.p
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 1.1, duration: 0.8, ease: "easeOut" }}
                className="mt-3 text-sm uppercase tracking-[0.35em] text-romantic-gold sm:text-base"
              >
                Here&rsquo;s ours.
              </motion.p>
            </header>

            {/* Masonry via CSS columns, so each photo keeps its own shape. */}
            <div className="columns-2 gap-2 sm:columns-3">
              {photos.map((photo, i) => (
                <motion.button
                  key={i}
                  type="button"
                  onClick={() => setActive(i)}
                  aria-label={`Open ${photo.alt}`}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 1.4 + i * 0.06, duration: 0.7, ease: "easeOut" }}
                  className="group mb-2 block w-full break-inside-avoid overflow-hidden rounded-md"
                >
                  {/* Plain <img> with srcSet: the static export has no image resizing. */}
                  <FadeInImage
                    src={thumbSrc(photo)}
                    srcSet={`${thumbSrc(photo)} 640w, ${photoSrc(photo)} 1600w`}
                    sizes="(min-width: 640px) 18rem, 50vw"
                    alt={photo.alt}
                    width={photo.width}
                    height={photo.height}
                    loading="lazy"
                    decoding="async"
                    wrapperClassName="transition-transform duration-300 ease-out group-hover:scale-[1.02]"
                    className="block h-auto w-full"
                  />
                </motion.button>
              ))}
            </div>

            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 1.8 + count * 0.06, duration: 0.6, ease: "easeOut" }}
              className="mt-10 flex justify-center"
            >
              <HoverBorderGradient
                containerClassName="rounded-full border-romantic-ink/60 shadow-lg"
                className="bg-white px-8 py-3 text-sm font-semibold uppercase tracking-[0.25em] pl-[calc(2rem+0.25em)] text-romantic-ink"
                onClick={onContinue}
              >
                Continue
              </HoverBorderGradient>
            </motion.div>
          </div>

          <div
            aria-hidden
            className={`pointer-events-none fixed inset-x-0 bottom-0 z-20 h-20 transition-opacity duration-500 sm:h-24 ${
              scrolled ? "opacity-0" : "opacity-100"
            }`}
            style={{ background: BOTTOM_FADE }}
          />

          <AnimatePresence>
            {active !== null && (
              <motion.div
                key="lightbox"
                role="dialog"
                aria-label={`${photos[active].alt}, ${active + 1} of ${count}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.3 }}
                onClick={() => setActive(null)}
                className="fixed inset-0 z-[95] flex flex-col items-center justify-center gap-4 bg-[rgba(40,43,18,0.92)] p-4 font-sans text-sm text-[#F6EBC8]"
              >
                <motion.div
                  key={active}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3, ease: "easeOut" }}
                  onClick={(e) => e.stopPropagation()}
                  // Sized from the photo's known shape, so the frame (and its
                  // loading placeholder) is in place before either file arrives.
                  style={{
                    aspectRatio: `${photos[active].width} / ${photos[active].height}`,
                    width: `min(calc(100vw - 2rem), calc(80dvh * ${photos[active].width / photos[active].height}))`,
                  }}
                  className="relative overflow-hidden rounded-md shadow-2xl"
                >
                  {/* The grid's thumbnail is usually cached already, so it shows
                      straight away (a little soft) while the full-size file loads
                      and fades in over it. */}
                  <FadeInImage
                    src={thumbSrc(photos[active])}
                    alt=""
                    aria-hidden
                    width={photos[active].width}
                    height={photos[active].height}
                    wrapperClassName="!absolute inset-0"
                    className="h-full w-full object-cover"
                  />
                  <FadeInImage
                    src={photoSrc(photos[active])}
                    alt={photos[active].alt}
                    width={photos[active].width}
                    height={photos[active].height}
                    placeholder={false}
                    wrapperClassName="!absolute inset-0"
                    className="h-full w-full object-cover"
                  />
                </motion.div>

                <div className="flex items-center gap-6" onClick={(e) => e.stopPropagation()}>
                  <button type="button" aria-label="Previous photo" onClick={() => step(-1)} className="px-3 py-1 text-2xl hover:text-white">
                    &#8249;
                  </button>
                  <span className="tabular-nums">
                    {active + 1} / {count}
                  </span>
                  <button type="button" aria-label="Next photo" onClick={() => step(1)} className="px-3 py-1 text-2xl hover:text-white">
                    &#8250;
                  </button>
                </div>

                <button
                  type="button"
                  aria-label="Close"
                  className="absolute right-4 top-4 text-3xl leading-none text-[#F6EBC8]/80 hover:text-white"
                >
                  &times;
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
