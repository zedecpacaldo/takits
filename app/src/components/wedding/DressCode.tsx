"use client";

import Image from "next/image";
import { Divider, SubHeading } from "./DetailSection";

interface Swatch {
  hex: string;
  name: string;
}

const PRINCIPAL_SPONSOR_COLORS: Swatch[] = [
  { hex: "#F7E7CE", name: "Champagne" },
  { hex: "#FDFBD4", name: "Cream" },
  { hex: "#E1CFA9", name: "Sand" },
  { hex: "#CEB4A1", name: "Taupe" },
];

const GUEST_COLORS: Swatch[] = [
  { hex: "#898989", name: "Gray" },
  { hex: "#CF7958", name: "Terracotta" },
  { hex: "#61243E", name: "Burgundy" },
  { hex: "#9DBE90", name: "Sage green" },
  { hex: "#E9DAC3", name: "Sand" },
];

function Swatches({ colors }: { colors: Swatch[] }) {
  return (
    <ul className="flex flex-wrap justify-center gap-4 my-5">
      {colors.map((color) => (
        <li key={color.hex} className="flex flex-col items-center gap-1.5">
          <span
            className="block w-10 h-10 rounded-full border border-romantic-ink/10 shadow-sm"
            style={{ backgroundColor: color.hex }}
          />
          <span className="text-[0.85rem] text-romantic-ink/65">{color.name}</span>
        </li>
      ))}
    </ul>
  );
}

interface DressCodeProps {
  /** Show only one block (e.g. for the RSVP summary); `all` shows both. */
  audience?: "all" | "guests" | "sponsors";
}

export function DressCode({ audience = "all" }: DressCodeProps) {
  return (
    <div className="text-center">
      {audience !== "guests" && (
        <>
          <SubHeading>Principal Sponsors</SubHeading>
          <p className="text-romantic-ink/85 leading-relaxed">
            <span className="font-medium italic text-romantic-ink">Gentlemen:</span>{" "}
            Barong Tagalog with Black Trousers
          </p>
          <p className="text-romantic-ink/85 leading-relaxed">
            <span className="font-medium italic text-romantic-ink">Ladies:</span>{" "}
            Long Gown in any of the following solid colours
          </p>
          <Swatches colors={PRINCIPAL_SPONSOR_COLORS} />
          <div className="flex justify-center">
            <Image
              src="/images/dress-code/dress-code-sponsors.svg"
              alt="Illustration of a gentleman in a cream Barong Tagalog with black trousers and a lady in a champagne long gown"
              width={864}
              height={1152}
              className="block h-auto w-full max-w-xs"
            />
          </div>

          {audience === "all" && <Divider />}
        </>
      )}

      {audience !== "sponsors" && (
        <>
          <SubHeading>Guests</SubHeading>
          <p className="text-romantic-ink/85 leading-relaxed">
            We kindly encourage our guests to wear{" "}
            <strong className="text-romantic-ink">semi-formal</strong> attire in the
            following colour palette.
          </p>
          <Swatches colors={GUEST_COLORS} />
          <div className="flex justify-center">
            <Image
              src="/images/dress-code/dress-code-guests.svg"
              alt="Illustration of guests in semi-formal attire in gray, terracotta, burgundy, sage green and sand"
              width={1219}
              height={626}
              className="block h-auto w-full max-w-xl"
            />
          </div>
          <p className="text-romantic-ink/85 italic leading-relaxed mt-5">
            To maintain the elegance of our celebration, we kindly request that
            guests refrain from wearing casual wear. Strictly no shorts, denim/jeans,
            tshirts, sneakers or slippers.
          </p>
        </>
      )}
    </div>
  );
}
