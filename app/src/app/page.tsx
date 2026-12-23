"use client";

import { Suspense, useState, useEffect, useRef } from "react";
import { useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import { getWeddingBySlug } from "@/lib/wedding-service";
import { MUSIC_SRC, WEDDING_SLUG } from "@/lib/site";
import type { Wedding } from "@/lib/types";
import type { RsvpPrefill } from "@/components/wedding/WeddingRsvp";
import { GuestShell } from "@/components/shells/GuestShell";
import {
  WeddingNav,
  WeddingHero,
  WeddingSplash,
  PrenupGallery,
  MusicToggle,
  WeddingDetails,
  WeddingGift,
  WeddingRsvp,
  WeddingThankYou,
} from "@/components/wedding";

function LoadingState() {
  return (
    <div className="min-h-dvh flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="text-center"
      >
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
          className="w-12 h-12 border-3 border-romantic-blush border-t-romantic-gold rounded-full mx-auto mb-4"
          style={{ borderWidth: "3px" }}
        />
        <p className="text-romantic-ink/75 font-display">Loading wedding details...</p>
      </motion.div>
    </div>
  );
}

function ErrorState() {
  return (
    <div className="min-h-dvh flex items-center justify-center px-4">
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="text-center max-w-md mx-auto bg-romantic-surface/60 backdrop-blur-sm rounded-2xl p-8 border border-romantic-blush/30 shadow-lg"
      >
        <div className="text-5xl mb-6">💔</div>
        <h1 className="font-display text-3xl text-romantic-ink mb-4">Something went wrong</h1>
        <p className="text-romantic-ink/75 mb-8">
          We couldn&apos;t load the wedding details. Please try again in a moment.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-block px-6 py-3 rounded-full bg-romantic-ink text-romantic-cream shadow-lg hover:shadow-xl transition-all duration-200"
        >
          Try again
        </button>
      </motion.div>
    </div>
  );
}

function WeddingContent() {
  const searchParams = useSearchParams();
  const pageParam = searchParams.get("page") || "home";

  const [wedding, setWedding] = useState<Wedding | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentPage, setCurrentPage] = useState(pageParam);
  // Read once from an invite's QR link (?invite=...&name=...); dropped from the URL on navigation.
  const [rsvpPrefill] = useState<RsvpPrefill | null>(() => {
    const name = searchParams.get("name");
    return name ? { name, inviteId: searchParams.get("invite") } : null;
  });
  // The cover shows on every full page load; in-site navigation doesn't reset it.
  const [splashOpen, setSplashOpen] = useState(true);
  // The prenup gallery sits between the cover and the invitation.
  const [galleryOpen, setGalleryOpen] = useState(false);
  // Only reopening from Our Story fades the gallery in; from the cover it's revealed.
  const [galleryFadeIn, setGalleryFadeIn] = useState(false);
  // Lives here (not in a page) so the music keeps playing across in-site navigation.
  const audioRef = useRef<HTMLAudioElement>(null);
  const [muted, setMuted] = useState(false);

  const handleOpenInvitation = () => {
    setSplashOpen(false);
    setGalleryOpen(true);
    // Must start inside the click handler, or browsers block autoplay.
    audioRef.current?.play().catch(() => {});
  };

  useEffect(() => {
    async function fetchWedding() {
      try {
        setLoading(true);
        const result = await getWeddingBySlug(WEDDING_SLUG);
        if (!result) {
          setError("Wedding not found");
        } else {
          setWedding(result);
        }
      } catch (err) {
        console.error("Error fetching wedding:", err);
        setError("Failed to load wedding details");
      } finally {
        setLoading(false);
      }
    }

    fetchWedding();
  }, []);

  // The monogram is the favicon for a couple's page only. It's added once their
  // wedding loads and removed on leaving, so the rest of the domain is unaffected.
  useEffect(() => {
    if (!wedding) return;

    const link = document.createElement("link");
    link.rel = "icon";
    link.type = "image/svg+xml";
    // Bold olive monogram on a cream tile, so it reads on both light and dark tab bars.
    link.href = "/images/brand/favicon.svg";
    document.head.appendChild(link);

    return () => {
      link.remove();
    };
  }, [wedding]);

  const handleNavigate = (page: string) => {
    setCurrentPage(page);
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      url.searchParams.set("page", page);
      url.searchParams.delete("invite");
      url.searchParams.delete("name");
      window.history.pushState({}, "", url.toString());
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  if (loading) {
    return <LoadingState />;
  }

  if (error || !wedding) {
    return <ErrorState />;
  }

  return (
    <>
      <WeddingSplash
        coupleNames={wedding.coupleNames}
        open={splashOpen}
        onOpen={handleOpenInvitation}
      />
      <PrenupGallery
        open={galleryOpen}
        fadeIn={galleryFadeIn}
        onContinue={() => setGalleryOpen(false)}
      />
      {MUSIC_SRC && <audio ref={audioRef} src={MUSIC_SRC} loop preload="auto" muted={muted} />}
      {MUSIC_SRC && !splashOpen && (
        <MusicToggle
          muted={muted}
          onToggle={() => setMuted((m) => !m)}
          currentPage={galleryOpen ? `${currentPage}:gallery` : currentPage}
          tone={galleryOpen ? "light" : undefined}
        />
      )}
      {!splashOpen && !galleryOpen && (
        <WeddingNav
          coupleNames={wedding.coupleNames}
          currentPage={currentPage}
          onNavigate={handleNavigate}
        />
      )}

      <motion.main
        key={currentPage}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.3 }}
      >
        {currentPage === "home" && (
          <WeddingHero
            wedding={wedding}
            onNavigate={handleNavigate}
            onOpenGallery={() => {
              setGalleryFadeIn(true);
              setGalleryOpen(true);
            }}
          />
        )}
        {currentPage === "details" && (
          <WeddingDetails wedding={wedding} onNavigate={handleNavigate} />
        )}
        {currentPage === "gift" && <WeddingGift onNavigate={handleNavigate} />}
        {currentPage === "rsvp" && (
          <WeddingRsvp wedding={wedding} onNavigate={handleNavigate} prefill={rsvpPrefill} />
        )}
        {currentPage === "thank-you" && (
          <WeddingThankYou wedding={wedding} onNavigate={handleNavigate} />
        )}
      </motion.main>
    </>
  );
}

export default function HomePage() {
  return (
    <GuestShell>
      <Suspense fallback={<LoadingState />}>
        <WeddingContent />
      </Suspense>
    </GuestShell>
  );
}
