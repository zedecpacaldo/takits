"use client";

import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { useNavTone, toneThemeClass, type NavTone } from "./useNavTone";

interface MusicToggleProps {
  muted: boolean;
  onToggle: () => void;
  /** Re-samples the background tone after navigation, like the nav does. */
  currentPage: string;
  /** Use this tone instead of sampling, e.g. over a full-screen overlay. */
  tone?: NavTone;
}

/**
 * Round mute/unmute button on the right edge, vertically centred (both the top
 * and bottom edges are taken by navs), themed to the section behind it.
 */
export function MusicToggle({ muted, onToggle, currentPage, tone: toneOverride }: MusicToggleProps) {
  const sampledTone = useNavTone("center", currentPage);
  const tone = toneOverride ?? sampledTone;

  return (
    <motion.button
      type="button"
      onClick={onToggle}
      aria-label={muted ? "Unmute music" : "Mute music"}
      aria-pressed={muted}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, ease: "easeOut" }}
      className={cn(
        toneThemeClass[tone],
        "fixed right-4 top-1/2 -mt-5 z-[5000] flex h-10 w-10 items-center justify-center rounded-full border border-romantic-blush/40 bg-romantic-cream/90 text-romantic-ink shadow-lg backdrop-blur-md transition-colors duration-300 hover:bg-romantic-cream"
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
        aria-hidden
      >
        <path d="M11 5 6 9H3v6h3l5 4V5z" />
        {muted ? (
          <>
            <path d="m16 9 5 6" />
            <path d="m21 9-5 6" />
          </>
        ) : (
          <>
            <path d="M15.5 8.5a5 5 0 0 1 0 7" />
            <path d="M18.5 5.5a9 9 0 0 1 0 13" />
          </>
        )}
      </svg>
    </motion.button>
  );
}
