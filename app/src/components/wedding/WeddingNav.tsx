"use client";

import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import { useNavTone, toneThemeClass } from "./useNavTone";

interface WeddingNavProps {
  coupleNames: string;
  currentPage: string;
  onNavigate: (page: string) => void;
}

const navItems = [
  { name: "Home", page: "home" },
  { name: "Details", page: "details" },
  { name: "Gift", page: "gift" },
  { name: "RSVP", page: "rsvp" },
];

export function WeddingNav({ coupleNames, currentPage, onNavigate }: WeddingNavProps) {
  const [scrolled, setScrolled] = useState(false);
  const tone = useNavTone("bottom", currentPage);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 50);
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <AnimatePresence mode="wait">
      <motion.nav
        initial={{ y: 100, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.3, ease: "easeOut" }}
        className={cn(
          "fixed bottom-4 inset-x-0 mx-auto z-[5000] max-w-fit pb-safe",
        )}
      >
        <div 
          className={cn(
            toneThemeClass[tone],
            "flex items-center gap-2 rounded-full border px-2 py-2 shadow-lg backdrop-blur-md transition-all duration-300",
            scrolled 
              ? "border-romantic-blush/40 bg-romantic-cream/95" 
              : "border-romantic-blush/30 bg-romantic-cream/90"
          )}
        >
          <span className="hidden sm:block px-3 font-display text-base text-romantic-ink/80">
            {coupleNames}
          </span>
          
          <div className="hidden sm:block h-4 w-px bg-romantic-blush/40" />
          
          {navItems.map((item) => (
            <button
              key={item.page}
              onClick={() => onNavigate(item.page)}
              className={cn(
                "relative rounded-full px-4 py-2 text-base font-medium transition-all duration-200 min-w-[70px]",
                currentPage === item.page
                  ? "text-romantic-cream"
                  : "text-romantic-ink/85 hover:text-romantic-ink hover:bg-romantic-blush/20"
              )}
            >
              {currentPage === item.page && (
                <motion.div
                  layoutId="active-nav"
                  className="absolute inset-0 rounded-full bg-romantic-ink transition-colors duration-300"
                  transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                />
              )}
              <span className="relative z-10">{item.name}</span>
            </button>
          ))}
        </div>
      </motion.nav>
    </AnimatePresence>
  );
}
