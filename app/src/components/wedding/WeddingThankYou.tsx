"use client";

import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { TextGenerateEffect } from "@/components/ui/text-generate-effect";
import { FloralCorners } from "./Floral";
import type { Wedding } from "@/lib/types";

interface WeddingThankYouProps {
  wedding: Wedding;
  onNavigate: (page: string) => void;
}

export function WeddingThankYou({ wedding, onNavigate }: WeddingThankYouProps) {
  const [showContent, setShowContent] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setShowContent(true), 300);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div data-tone="olive" className="theme-olive relative min-h-dvh flex flex-col items-center justify-center px-4 pt-32 pb-40 sm:pt-0 sm:pb-24 overflow-hidden">
      <FloralCorners
        specs={[
          { position: "top-left", variant: "sprig", bloom: true },
          { position: "bottom-right", variant: "branch", bloom: true },
          { position: "top-right", variant: "drape" },
          { position: "bottom-left", variant: "spray" },
        ]}
      />

      <motion.div
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className="relative z-10 text-center max-w-lg mx-auto"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
          // Cream arch behind the cut-out so the white veil and gown stay legible on olive.
          className="mx-auto mb-8 flex h-56 w-40 items-end justify-center overflow-hidden rounded-t-full bg-romantic-ink px-3 pt-8 sm:h-64 sm:w-44"
        >
          <img
            src="/images/story/wedding.svg"
            srcSet="/images/story/wedding-sm.svg 300w, /images/story/wedding.svg 698w"
            sizes="8rem"
            alt="Illustration of the couple in their wedding attire, laughing together"
            width={698}
            height={1106}
            className="block h-full w-auto max-w-none"
          />
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="font-display text-4xl sm:text-5xl text-romantic-ink mb-6"
        >
          Thank You!
        </motion.h1>

        <div className="mb-8">
          {showContent && (
            <TextGenerateEffect
              words="Your RSVP has been received. A confirmation email will be sent to you shortly."
              className="text-romantic-ink/85"
              duration={0.3}
            />
          )}
        </div>

        <motion.p
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.5 }}
          className="text-xl text-romantic-gold font-display mb-10"
        >
          We can&apos;t wait to celebrate with you!
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 1.8 }}
          className="flex flex-col sm:flex-row gap-4 justify-center"
        >
          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onNavigate("home")}
            className="px-6 py-3 rounded-full border-2 border-romantic-ink/30 text-romantic-ink hover:bg-romantic-ink hover:text-romantic-cream transition-all duration-200"
          >
            Back to Home
          </motion.button>

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => onNavigate("details")}
            className="px-6 py-3 rounded-full bg-romantic-ink text-romantic-cream shadow-lg hover:shadow-xl transition-all duration-200"
          >
            View Details
          </motion.button>
        </motion.div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 0.3 }}
        transition={{ delay: 2 }}
        className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-romantic-blush/20 to-transparent"
      />
    </div>
  );
}
