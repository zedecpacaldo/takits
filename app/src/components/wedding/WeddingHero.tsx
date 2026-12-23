"use client";

import { motion } from "framer-motion";
import { Spotlight } from "@/components/ui/spotlight";
import { SparklesCore } from "@/components/ui/sparkles";
import { CountdownCards } from "./CountdownCards";
import { FloralCorner, FloralDivider } from "./Floral";
import { CoupleTitle } from "./CoupleTitle";
import { OurStory } from "./OurStory";
import type { Wedding } from "@/lib/types";

interface WeddingHeroProps {
  wedding: Wedding;
  onNavigate: (page: string) => void;
  onOpenGallery: () => void;
}

export function WeddingHero({ wedding, onNavigate, onOpenGallery }: WeddingHeroProps) {
  const formatDate = (timestamp: number | null) => {
    if (!timestamp) return "Date to be announced";
    return new Date(timestamp).toLocaleDateString("en-US", {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    });
  };

  return (
    <>
    <div data-tone="light" className="relative min-h-dvh flex flex-col items-center justify-evenly px-4 pt-32 pb-36 sm:pt-safe-top sm:pb-24 overflow-hidden">
      <Spotlight
        className="-top-40 left-0 md:left-60 md:-top-20"
        fill="rgba(143, 165, 138, 0.35)"
      />

      <FloralCorner position="top-left" variant="sprig" className="h-24 sm:h-44" />
      <FloralCorner position="bottom-right" variant="branch" bloom className="h-28 sm:h-56" />
      <FloralCorner position="top-right" variant="drape" className="hidden sm:block sm:h-40" />
      <FloralCorner position="bottom-left" variant="spray" className="hidden sm:block sm:h-40" />
      
      <div className="absolute inset-0 w-full h-full">
        <SparklesCore
          id="hero-sparkles"
          background="transparent"
          minSize={0.4}
          maxSize={1.5}
          particleDensity={40}
          particleColor="#8FA58A"
          className="w-full h-full"
        />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 30 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.8, ease: "easeOut" }}
        className="relative z-10 text-center max-w-4xl mx-auto"
      >
        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="text-romantic-ink/85 font-bold uppercase tracking-[0.18em] sm:tracking-[0.3em] text-base mb-4 pl-[0.18em] sm:pl-[0.3em]"
        >
          With love in their hearts and
          <br />
          family by their side
        </motion.p>

        <motion.h1
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3, duration: 0.6 }}
          // Script-font swashes rise ~0.45em above a tight line box, so the
          // top padding clears the intro line instead of letting them overlap.
          className="font-couple text-romantic-ink mb-6 pt-[0.45em] leading-[1.15]"
          style={{ fontSize: "clamp(2.75rem, min(9.5vh, 17vw), 6.25rem)" }}
        >
          <CoupleTitle names={wedding.coupleNames} />
        </motion.h1>

        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5, duration: 0.8 }}
          className="max-w-md mx-auto mb-8"
        >
          <FloralDivider />
        </motion.div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.6 }}
          className="font-script text-4xl sm:text-5xl text-romantic-ink mb-2"
        >
          {formatDate(wedding.date)}
        </motion.p>

        {(wedding.ceremonyVenue || wedding.venue) && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.7 }}
            className="mt-4 mb-12 flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-0"
          >
            {[
              { label: "Ceremony", name: wedding.ceremonyVenue },
              { label: "Reception", name: wedding.venue },
            ]
              .filter((place) => place.name)
              .map((place, index) => (
                <div
                  key={place.label}
                  className={`px-6 sm:px-10 ${
                    index > 0 ? "sm:border-l sm:border-romantic-gold/40" : ""
                  }`}
                >
                  <p className="text-romantic-gold uppercase tracking-[0.3em] text-[0.8rem] mb-1 pl-[0.3em]">
                    {place.label}
                  </p>
                  <p className="text-romantic-ink/85 font-display text-lg sm:text-xl leading-snug">
                    {place.name}
                  </p>
                </div>
              ))}
          </motion.div>
        )}

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.8 }}
          className="mb-8"
        >
          <CountdownCards targetDate={wedding.date} />
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1 }}
          className="flex flex-col items-center gap-4"
        >
          <button
            type="button"
            onClick={() =>
              document
                .getElementById("our-story")
                ?.scrollIntoView({ behavior: "smooth", block: "start" })
            }
            className="text-romantic-gold uppercase tracking-[0.3em] text-[0.8rem] pl-[0.3em] hover:text-romantic-ink transition-colors"
          >
            Our story &darr;
          </button>
        </motion.div>
      </motion.div>
    </div>
    <OurStory onNavigate={onNavigate} onOpenGallery={onOpenGallery} />
    </>
  );
}
