"use client";

import { Divider, SubHeading } from "./DetailSection";
import type { Wedding } from "@/lib/types";

function formatDate(timestamp: number | null) {
  if (!timestamp) return "To be announced";
  return new Date(timestamp).toLocaleDateString("en-US", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function formatTime(timestamp: number | null) {
  if (!timestamp) return null;
  return new Date(timestamp).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export function WhenAndWhere({ wedding }: { wedding: Wedding }) {
  // Ceremony only shown when set; `venue` is the reception.
  const places = [
    ...(wedding.ceremonyVenue
      ? [{ label: "Ceremony", name: wedding.ceremonyVenue, address: wedding.ceremonyAddress }]
      : []),
    {
      label: wedding.ceremonyVenue ? "Reception" : "Venue",
      name: wedding.venue,
      address: wedding.venueAddress,
    },
  ];
  const time = formatTime(wedding.date);

  return (
    <div className="text-center">
      <SubHeading>Date &amp; Time</SubHeading>
      <p className="font-display text-3xl text-romantic-ink">{formatDate(wedding.date)}</p>
      {wedding.date && time && <p className="text-romantic-ink/75 mt-1">{time}</p>}

      <Divider />

      <div
        className={`grid gap-8 ${places.length > 1 ? "sm:grid-cols-2 sm:divide-x sm:divide-romantic-gold/30" : ""}`}
      >
        {places.map((place) => (
          <div key={place.label} className="sm:px-4">
            <SubHeading>{place.label}</SubHeading>
            <p className="font-display text-2xl text-romantic-ink">
              {place.name || "To be announced"}
            </p>
            {place.address && (
              <p className="font-address text-romantic-ink/85 mt-1">{place.address}</p>
            )}
            {(place.address || place.name) && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                  [place.name, place.address].filter(Boolean).join(", ")
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-block mt-3 text-base text-romantic-gold underline underline-offset-4 hover:text-romantic-ink transition-colors"
              >
                View on map
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
