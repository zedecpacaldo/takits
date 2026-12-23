"use client";

import type { ReactNode } from "react";
import { motion } from "framer-motion";
import { HoverBorderGradient } from "@/components/ui/hover-border-gradient";
import { DetailSection } from "@/components/wedding/DetailSection";
import { DetailsNav, type DetailsNavItem } from "@/components/wedding/DetailsNav";
import { FloralDivider, type FloralSpec } from "@/components/wedding/Floral";
import { WhenAndWhere } from "@/components/wedding/WhenAndWhere";
import { DressCode } from "@/components/wedding/DressCode";
import { GoodToKnow } from "@/components/wedding/GoodToKnow";
import { Entourage } from "@/components/wedding/Entourage";
import type { Wedding } from "@/lib/types";
import { formatRsvpDeadline } from "@/lib/utils";

interface WeddingDetailsProps {
  wedding: Wedding;
  onNavigate: (page: string) => void;
}

interface SectionConfig extends DetailsNavItem {
  subtitle: string;
  /** Which invitation page this section mirrors. */
  tone: "light" | "olive";
  florals: FloralSpec[];
}

export function WeddingDetails({ wedding, onNavigate }: WeddingDetailsProps) {
  const shortDate = wedding.date
    ? new Date(wedding.date).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Date to be announced";
  const venueName = wedding.venue || wedding.ceremonyVenue;

  // Same order and page colours as the printed invitation:
  // invitation (white) → entourage (olive) → finer details (white) → finer details (olive).
  const sections: SectionConfig[] = [
    {
      id: "when-where",
      number: "01",
      title: "When & Where",
      teaser: [shortDate, venueName].filter(Boolean).join(" · "),
      subtitle: "Save the date and plan your journey.",
      tone: "light",
      florals: [
        { position: "top-left", variant: "sprig" },
        { position: "bottom-right", variant: "branch", bloom: true },
      ],
    },
    {
      id: "entourage",
      number: "02",
      title: "The Entourage",
      teaser: "The family and friends standing with us",
      subtitle: "The people standing beside us on our big day.",
      tone: "olive",
      florals: [
        { position: "top-left", variant: "drape" },
        { position: "bottom-right", variant: "spray" },
      ],
    },
    {
      id: "dress-code",
      number: "03",
      title: "Dress Code",
      teaser: "Semi-formal in earthy tones",
      subtitle: "What to wear to help us paint the day.",
      tone: "light",
      florals: [
        // Top-left (not top-right) so it doesn't meet the Entourage's bottom-right spray at the seam.
        { position: "top-left", variant: "drape" },
        { position: "bottom-left", variant: "sprig", bloom: true },
      ],
    },
    {
      id: "good-to-know",
      number: "04",
      title: "Good to Know",
      teaser: wedding.rsvpDeadline
        ? `Unplugged ceremony · RSVP by ${formatRsvpDeadline(wedding.rsvpDeadline)}`
        : "Unplugged ceremony",
      subtitle: "A few things to keep in mind.",
      tone: "olive",
      florals: [
        { position: "top-right", variant: "branch" },
        { position: "bottom-left", variant: "drape" },
      ],
    },
  ];

  const content: Record<string, ReactNode> = {
    "when-where": <WhenAndWhere wedding={wedding} />,
    entourage: <Entourage />,
    "dress-code": <DressCode />,
    "good-to-know": <GoodToKnow rsvpDeadline={wedding.rsvpDeadline} />,
  };

  return (
    <div className="min-h-dvh">
      <div className="pt-24 px-4">
        <div className="max-w-2xl mx-auto">
          <motion.header
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-10"
          >
            <h1 className="mb-4 text-romantic-ink">
              <span className="block font-script text-5xl sm:text-6xl leading-none -mb-1 sm:-mb-2">
                The finer
              </span>
              <span className="block font-display text-4xl sm:text-5xl font-medium uppercase tracking-[0.06em]">
                Details
              </span>
            </h1>
            <FloralDivider className="max-w-xs mx-auto" />
          </motion.header>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
          >
            <DetailsNav items={sections} />
          </motion.div>
        </div>
      </div>

      {sections.map(({ id, number, title, subtitle, tone, florals }) => (
        <DetailSection
          key={id}
          id={id}
          number={number}
          title={title}
          subtitle={subtitle}
          tone={tone}
          florals={florals}
        >
          {content[id]}
        </DetailSection>
      ))}

      <div className="text-center pt-14 pb-28 px-4">
        <p className="text-romantic-ink/75 mb-6 font-display text-xl">Ready to join us?</p>
        <HoverBorderGradient
          containerClassName="rounded-full mx-auto"
          className="bg-romantic-ink text-romantic-cream px-8 py-3 text-lg font-medium"
          onClick={() => onNavigate("rsvp")}
        >
          RSVP Now
        </HoverBorderGradient>
      </div>
    </div>
  );
}
