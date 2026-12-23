"use client";

import { Divider, SubHeading } from "./DetailSection";
import { formatRsvpDeadline } from "@/lib/utils";

export function GoodToKnow({ rsvpDeadline }: { rsvpDeadline?: string | null }) {
  const deadline = formatRsvpDeadline(rsvpDeadline);

  return (
    <div>
      <div className="text-center">
        <SubHeading>Unplugged Ceremony</SubHeading>
        <p className="text-romantic-ink/85 leading-relaxed">
          We have invited a team to help us capture this day so please be present
          with us and keep your phones/cameras away just until we say
          &lsquo;I do&rsquo;.
        </p>
      </div>

      {deadline && (
        <>
          <Divider />

          <div className="text-center">
            <SubHeading>RSVP Deadline</SubHeading>
            <p className="text-romantic-ink/85 leading-relaxed">
              Please let us know if you can join us by{" "}
              <span className="font-medium text-romantic-ink">{deadline}</span>{" "}
              so we can plan for you.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
