"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { FloralCorners, FloralDivider, type FloralSpec } from "./Floral";

interface DetailSectionProps {
  id: string;
  number: string;
  title: string;
  subtitle?: string;
  /** `light` = white invitation page, `olive` = olive invitation page. */
  tone?: "light" | "olive";
  florals?: FloralSpec[];
  children: ReactNode;
}

/**
 * Single layout used by every section on the details page: a full-width band
 * in one of the invitation's page colours holding a numbered eyebrow, centered
 * title, optional subtitle, then one card.
 */
export function DetailSection({
  id,
  number,
  title,
  subtitle,
  tone = "light",
  florals = [],
  children,
}: DetailSectionProps) {
  // On phones the corner florals would sit on top of the text, so leave
  // room for them above/below the card instead.
  const hasTop = florals.some((f) => f.position.startsWith("top"));
  const hasBottom = florals.some((f) => f.position.startsWith("bottom"));

  return (
    <section
      id={id}
      data-tone={tone}
      className={cn(
        "relative overflow-hidden px-4 py-14",
        hasTop && "pt-28 sm:pt-14",
        hasBottom && "pb-32 sm:pb-14",
        tone === "olive" && "theme-olive"
      )}
    >
      <FloralCorners specs={florals} />

      <motion.div
        initial={{ opacity: 0, y: 24 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-60px" }}
        transition={{ duration: 0.5, ease: "easeOut" }}
        className="relative z-10 mx-auto max-w-2xl"
      >
        <header className="text-center mb-6">
          <p className="text-romantic-gold font-bold uppercase tracking-[0.3em] text-sm mb-2 pl-[0.3em]">
            {number}
          </p>
          <h2 className="font-display text-3xl font-semibold uppercase tracking-[0.08em] text-romantic-ink">
            {title}
          </h2>
          {subtitle && (
            <p className="mt-2 text-romantic-ink/75 text-balance">{subtitle}</p>
          )}
        </header>
        <div className="bg-romantic-surface/60 backdrop-blur-sm rounded-2xl p-6 sm:p-8 border border-romantic-blush/30 shadow-sm">
          {children}
        </div>
      </motion.div>
    </section>
  );
}

/** Small uppercase label used to title a block inside a section card. */
export function SubHeading({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        "text-romantic-gold font-bold uppercase tracking-[0.3em] text-sm text-center mb-4 pl-[0.3em]",
        className
      )}
    >
      {children}
    </p>
  );
}

/** Thin rule used to separate blocks inside a section card. */
export function Divider() {
  return <FloralDivider className="my-8" />;
}
