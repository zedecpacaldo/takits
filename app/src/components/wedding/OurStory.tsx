"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { HoverBorderGradient } from "@/components/ui/hover-border-gradient";
import { FloralCorner, FloralDivider } from "./Floral";

interface Chapter {
  /** Name of the file in /images/story (without extension). `-sm` is the 480px version. */
  image: string;
  /** Pixel size of the full-size file. */
  width: number;
  height: number;
  /** Narrower cap than the default `max-w-sm`, for tall images that would tower over the text. */
  maxWidth?: string;
  alt: string;
  /** Small label above the title, e.g. the year. */
  when: string;
  title: string;
  caption: string;
}

const CHAPTERS: Chapter[] = [
  {
    image: "restaurant",
    width: 846,
    height: 719,
    alt: "Placeholder illustration for the first chapter",
    when: "Spring 2018",
    title: "How it began",
    caption:
      "It all started in spring 2018, when two people crossed paths through a mutual friend, never knowing that this simple meeting would eventually turn into something special.",
  },
  {
    image: "videocall",
    width: 900,
    height: 649,
    alt: "Placeholder illustration for the second chapter",
    when: "2020",
    title: "Miles apart",
    caption:
      "What began as a friendship slowly blossomed into love. In 2020, life took them to different cities, and they began a long-distance relationship. Miles apart, they learned that love wasn\u2019t always about being in the same place, but about choosing each other every day.",
  },
  {
    image: "globe",
    width: 900,
    height: 656,
    alt: "Placeholder illustration for the third chapter",
    when: "2020 \u2013 2026",
    title: "Adventures together",
    caption:
      "Through yearly visits, adventures, and unforgettable memories, their love only grew stronger.",
  },
  {
    image: "proposal",
    width: 856,
    height: 953,
    alt: "Placeholder illustration for the fourth chapter",
    when: "February 14, 2026",
    title: "Forever starts here",
    caption:
      "On a quiet seaside evening, Alex asked Jamie to spend forever together. After years of waiting, counting down the days, and making plans for their future, they were finally ready to begin their next chapter.",
  },
];

interface OurStoryProps {
  onNavigate: (page: string) => void;
  /** Reopens the prenup gallery shown after the cover. */
  onOpenGallery: () => void;
}

export function OurStory({ onNavigate, onOpenGallery }: OurStoryProps) {
  return (
    <section
      id="our-story"
      data-tone="light"
      className="relative overflow-hidden px-4 pt-28 pb-40 sm:pt-24 sm:pb-32"
    >
      <FloralCorner position="top-right" variant="drape" className="h-24 sm:h-40" />
      <FloralCorner position="bottom-left" variant="spray" bloom className="h-24 sm:h-44" />

      <div className="relative z-10 mx-auto max-w-4xl">
        <motion.header
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.5, ease: "easeOut" }}
          className="text-center mb-14"
        >
          <h2 className="mb-4 text-romantic-ink">
            <span className="block font-script text-5xl sm:text-6xl leading-none -mb-1 sm:-mb-2">
              Our
            </span>
            <span className="block font-display text-4xl sm:text-5xl font-medium uppercase tracking-[0.06em]">
              Story
            </span>
          </h2>
          <FloralDivider className="max-w-xs mx-auto" />
          <button
            type="button"
            onClick={onOpenGallery}
            className="mt-6 rounded-full border border-romantic-ink/40 px-6 py-2.5 pl-[calc(1.5rem+0.25em)] text-sm font-semibold uppercase tracking-[0.25em] text-romantic-ink transition-colors hover:bg-romantic-ink hover:text-romantic-cream"
          >
            View our prenup photos
          </button>
        </motion.header>

        <ol className="flex flex-col gap-16 sm:gap-24">
          {CHAPTERS.map((chapter, index) => {
            const imageFirst = index % 2 === 0;
            return (
              <li
                key={chapter.title}
                className="grid items-center gap-6 sm:grid-cols-2 sm:gap-12"
              >
                <motion.div
                  initial={{ opacity: 0, x: imageFirst ? -30 : 30 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: "-80px" }}
                  transition={{ duration: 0.7, ease: "easeOut" }}
                  className={cn(
                    "relative mx-auto w-full",
                    chapter.maxWidth ?? "max-w-sm",
                    !imageFirst && "sm:order-2"
                  )}
                >
                  {/* Soft sage disc so the cut-out illustration sits on something. */}
                  <span
                    aria-hidden
                    className="absolute left-1/2 top-1/2 -z-10 aspect-square w-[88%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-romantic-blush/15"
                  />
                  {/* Plain <img> so the browser picks the 480px or full-size file by
                      screen density (the site is a static export, so next/image
                      doesn't resize). Downscaling one big file looks jagged on
                      fine detail like the driftwood. */}
                  <img
                    src={`/images/story/${chapter.image}.svg`}
                    srcSet={`/images/story/${chapter.image}-sm.svg 480w, /images/story/${chapter.image}.svg ${chapter.width}w`}
                    sizes="(min-width: 640px) 24rem, 90vw"
                    alt={chapter.alt}
                    width={chapter.width}
                    height={chapter.height}
                    loading="lazy"
                    decoding="async"
                    className="block h-auto w-full"
                  />
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, margin: "-80px" }}
                  transition={{ duration: 0.6, delay: 0.15, ease: "easeOut" }}
                  className={cn(
                    "text-center",
                    imageFirst ? "sm:text-left" : "sm:order-1 sm:text-right"
                  )}
                >
                  <p className="text-romantic-gold font-bold uppercase tracking-[0.3em] text-sm mb-2 pl-[0.3em] sm:pl-0">
                    {chapter.when}
                  </p>
                  <h3 className="font-script text-4xl sm:text-5xl text-romantic-ink leading-tight mb-3">
                    {chapter.title}
                  </h3>
                  <p className="text-romantic-ink/80 font-display text-lg leading-relaxed text-pretty">
                    {chapter.caption}
                  </p>
                </motion.div>
              </li>
            );
          })}
        </ol>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-60px" }}
          transition={{ duration: 0.6 }}
          className="mt-20 text-center"
        >
          <p className="font-display text-xl sm:text-2xl text-romantic-ink/85 mb-4 text-balance">
            And now, the two who once crossed paths back in 2018 are ready for their
            biggest adventure yet.
          </p>
          <p className="font-script text-5xl sm:text-6xl text-romantic-ink leading-tight mb-4">
            They&rsquo;re getting married!
          </p>
          <p className="font-display text-lg sm:text-xl text-romantic-ink/80 mb-8 text-balance">
            Join Alex and Jamie as they begin their happily ever after on October 16, 2027.
          </p>
          <HoverBorderGradient
            containerClassName="rounded-full mx-auto"
            className="bg-romantic-ink text-romantic-cream px-8 py-3 text-lg font-medium"
            onClick={() => onNavigate("rsvp")}
          >
            RSVP Now
          </HoverBorderGradient>
        </motion.div>
      </div>
    </section>
  );
}
