"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

/*
 * Floral artwork extracted from the invitation PDF (public/images/floral):
 * four vector leaf sprigs and the white peony.
 *
 * The sprigs are drawn as CSS masks filled with `romantic-leaf`, so they turn
 * sage on the white pages and gold on the olive pages, like the invitation.
 */

/* -------------------------------------------------------------------------- */
/* Fade-in on load                                                            */
/* -------------------------------------------------------------------------- */

/** Artwork files that have finished loading, so later mounts show at once. */
const loadedArt = new Set<string>();

/**
 * Whether the image at `src` has loaded. CSS masks have no load event, so the
 * file is fetched through an Image() (the browser then reuses it for the mask).
 */
export function useArtLoaded(src: string) {
  const [loaded, setLoaded] = useState(() => loadedArt.has(src));

  useEffect(() => {
    if (loadedArt.has(src)) {
      setLoaded(true);
      return;
    }
    let cancelled = false;
    const img = new window.Image();
    const done = () => {
      loadedArt.add(src);
      if (!cancelled) setLoaded(true);
    };
    img.onload = done;
    // Show it anyway rather than leave a gap if the preload fails.
    img.onerror = done;
    img.src = src;
    return () => {
      cancelled = true;
    };
  }, [src]);

  return loaded;
}

/** Hidden until `loaded`, then fades in. */
const fadeClass = (loaded: boolean) =>
  cn("transition-opacity duration-700 ease-out", loaded ? "opacity-100" : "opacity-0");

const PEONY_SRC = "/images/floral/peony.svg";

export type SprigVariant = "sprig" | "branch" | "drape" | "spray";

interface SprigAsset {
  src: string;
  /** width / height of the artwork. */
  aspect: number;
  /** Corner of the invitation page the artwork was drawn for. */
  native: { h: "left" | "right"; v: "top" | "bottom" };
}

const SPRIGS: Record<SprigVariant, SprigAsset> = {
  // Three-leaf sprig entering from the left (invitation page 1, top-left).
  sprig: {
    src: "/images/floral/sprig-top-left.svg",
    aspect: 86.1 / 84,
    native: { h: "left", v: "top" },
  },
  // Tall sprig with paired leaves (invitation page 1, bottom-right).
  branch: {
    src: "/images/floral/sprig-bottom-right.svg",
    aspect: 57.9 / 108.3,
    native: { h: "right", v: "bottom" },
  },
  // Long drooping leaves (invitation page 2, top-left).
  drape: {
    src: "/images/floral/sprig-small.svg",
    aspect: 50.2 / 68.2,
    native: { h: "left", v: "top" },
  },
  // Large two-stem spray (invitation pages 3 and 4, top-right).
  spray: {
    src: "/images/floral/sprig-large.svg",
    aspect: 75.1 / 129.1,
    native: { h: "right", v: "top" },
  },
};

export type FloralPosition = "top-left" | "top-right" | "bottom-left" | "bottom-right";

export interface FloralSpec {
  position: FloralPosition;
  variant?: SprigVariant;
  /** Tuck a cluster of peonies into the corner. */
  bloom?: boolean;
}

const CORNER_CLASSES: Record<FloralPosition, string> = {
  "top-left": "top-0 left-0",
  "top-right": "top-0 right-0",
  "bottom-left": "bottom-0 left-0",
  "bottom-right": "bottom-0 right-0",
};

/** Peony placement per corner: [anchor classes, size classes, rotation in degrees]. */
const BLOOMS: Record<FloralPosition, [string, string, number][]> = {
  "bottom-right": [
    ["-bottom-3 -right-4", "w-20 sm:w-28", 8],
    ["-bottom-4 right-[4.25rem] sm:right-24", "w-14 sm:w-20", -14],
  ],
  "bottom-left": [
    ["-bottom-3 -left-4", "w-20 sm:w-28", -8],
    ["-bottom-4 left-[4.25rem] sm:left-24", "w-14 sm:w-20", 14],
  ],
  "top-right": [
    ["-top-3 -right-4", "w-20 sm:w-28", 188],
    ["-top-4 right-[4.25rem] sm:right-24", "w-14 sm:w-20", 166],
  ],
  "top-left": [
    ["-top-3 -left-4", "w-20 sm:w-28", -172],
    ["-top-4 left-[4.25rem] sm:left-24", "w-14 sm:w-20", 194],
  ],
};

/**
 * A sprig (and optionally peonies) tucked into a corner of the nearest
 * `relative overflow-hidden` ancestor. Resize it with an `h-*` class.
 */
export function FloralCorner({
  position,
  variant = "sprig",
  bloom = false,
  className,
}: FloralSpec & { className?: string }) {
  const asset = SPRIGS[variant];
  const [v, h] = position.split("-") as ["top" | "bottom", "left" | "right"];
  const flipX = h !== asset.native.h;
  const flipY = v !== asset.native.v;
  const mask = `url(${asset.src})`;
  const sprigLoaded = useArtLoaded(asset.src);
  const peonyLoaded = useArtLoaded(PEONY_SRC);

  return (
    // Zero-size anchor in the corner: scaling it enlarges the sprig and the peonies together.
    <div
      aria-hidden
      className={cn(
        "pointer-events-none absolute z-0 h-0 w-0 scale-[1.4] sm:scale-[1.8]",
        CORNER_CLASSES[position]
      )}
    >
      <div
        className={cn(
          "absolute z-0 h-24 sm:h-44",
          CORNER_CLASSES[position],
          className
        )}
        style={{ aspectRatio: asset.aspect }}
      >
        <span
          className={cn("block h-full w-full bg-romantic-leaf", fadeClass(sprigLoaded))}
          style={{
            WebkitMaskImage: mask,
            maskImage: mask,
            WebkitMaskRepeat: "no-repeat",
            maskRepeat: "no-repeat",
            WebkitMaskSize: "contain",
            maskSize: "contain",
            WebkitMaskPosition: "center",
            maskPosition: "center",
            transform: `scale(${flipX ? -1 : 1}, ${flipY ? -1 : 1})`,
          }}
        />
      </div>

      {bloom &&
        BLOOMS[position].map(([anchor, size, rotate]) => (
          <Image
            key={anchor}
            src={PEONY_SRC}
            alt=""
            width={700}
            height={636}
            className={cn("absolute z-0 h-auto", anchor, size, fadeClass(peonyLoaded))}
            style={{ transform: `rotate(${rotate}deg)` }}
          />
        ))}
    </div>
  );
}

/** Renders several corners from a list of specs. */
export function FloralCorners({ specs, className }: { specs: FloralSpec[]; className?: string }) {
  return (
    <>
      {specs.map((spec) => (
        <FloralCorner key={spec.position} {...spec} className={className} />
      ))}
    </>
  );
}

/* -------------------------------------------------------------------------- */
/* Divider                                                                    */
/* -------------------------------------------------------------------------- */

const MONOGRAM_SRC = "/images/brand/monogram.svg";
const MONOGRAM_MASK = `url(${MONOGRAM_SRC})`;

/** A thin rule with the A & J monogram in the middle. */
export function FloralDivider({ className }: { className?: string }) {
  const monogramLoaded = useArtLoaded(MONOGRAM_SRC);

  return (
    <div aria-hidden className={cn("flex items-center gap-3", className)}>
      <div className="h-px flex-1 bg-gradient-to-r from-transparent to-romantic-leaf/70" />
      <span
        className={cn("block h-6 shrink-0 bg-romantic-leaf", fadeClass(monogramLoaded))}
        style={{
          aspectRatio: "427.75 / 400.75",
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
      <div className="h-px flex-1 bg-gradient-to-l from-transparent to-romantic-leaf/70" />
    </div>
  );
}
