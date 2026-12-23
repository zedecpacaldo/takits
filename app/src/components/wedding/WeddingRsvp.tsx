"use client";

import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { cn, formatRsvpDeadline } from "@/lib/utils";
import { guestNameProblem } from "@/lib/guest-name";
import { searchInvites, submitInviteRsvp } from "@/lib/wedding-service";
import type { Wedding, AdditionalGuest, InviteSearchResult } from "@/lib/types";
import {
  DEFAULT_COUNTRY_CODE,
  buildInternationalPhone,
  parseMaskedPhone,
  parsePhoneInput,
} from "@/lib/country-codes";
import { maskEmail, maskPhone } from "@/lib/contact-mask";
import { SMS_ENABLED } from "@/lib/site";
import { CountryCodeSelect } from "./CountryCodeSelect";
import { WhenAndWhere } from "./WhenAndWhere";
import { DressCode } from "./DressCode";
import { GoodToKnow } from "./GoodToKnow";
import { Divider, SubHeading } from "./DetailSection";
import { FloralCorners, FloralDivider } from "./Floral";

/** From an invite's QR link: the name fills the search field, the id picks the exact invite. */
export interface RsvpPrefill {
  inviteId: string | null;
  name: string;
}

interface WeddingRsvpProps {
  wedding: Wedding;
  onNavigate: (page: string) => void;
  prefill?: RsvpPrefill | null;
}

type RsvpStep = "search" | "found" | "confirmed" | "attending" | "seats" | "email" | "done";

type SelectedInvite = InviteSearchResult;

function CardTitle({ children }: { children: React.ReactNode }) {
  return (
    <h3 className="font-display text-2xl font-semibold uppercase tracking-[0.08em] text-romantic-ink text-center mb-6">
      {children}
    </h3>
  );
}

/**
 * One slot per extra seat. The first slots are filled with any saved guests,
 * or, before the first RSVP, with the guests named on the invite.
 */
function buildGuestSlots(invite: SelectedInvite): AdditionalGuest[] {
  const filled = invite.rsvp
    ? invite.rsvp.additionalGuests.map((g) => g.name)
    : invite.guestNames ?? [];
  return Array.from({ length: Math.max(invite.reservedSeats - 1, 0) }, (_, i) =>
    filled[i] !== undefined ? { name: filled[i], attending: true } : { name: "", attending: false }
  );
}

interface RsvpState {
  selectedInvite: SelectedInvite | null;
  primaryAttending: boolean | null;
  additionalGuests: AdditionalGuest[];
  email: string;
  phone: string;
  phoneCountry: string;
}

export function WeddingRsvp({ wedding, onNavigate, prefill }: WeddingRsvpProps) {
  const [step, setStep] = useState<RsvpStep>("search");
  const [searchQuery, setSearchQuery] = useState(prefill?.name ?? "");
  const [searchResults, setSearchResults] = useState<SelectedInvite[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const [rsvpState, setRsvpState] = useState<RsvpState>({
    selectedInvite: null,
    primaryAttending: null,
    additionalGuests: [],
    email: "",
    phone: "",
    phoneCountry: DEFAULT_COUNTRY_CODE,
  });

  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    if (rsvpState.selectedInvite && rsvpState.selectedInvite.reservedSeats > 1) {
      const guests = buildGuestSlots(rsvpState.selectedInvite);
      setRsvpState((prev) => ({ ...prev, additionalGuests: guests }));
    }
  }, [rsvpState.selectedInvite]);

  // Show a guest their saved RSVP, discarding any unsaved edits.
  const showConfirmed = (invite: SelectedInvite) => {
    const savedPhone = invite.rsvp?.phoneMasked
      ? parseMaskedPhone(invite.rsvp.phoneMasked)
      : null;
    setIsEditing(false);
    setSubmitError(null);
    setRsvpState((prev) => ({
      ...prev,
      selectedInvite: invite,
      primaryAttending: true,
      additionalGuests: buildGuestSlots(invite),
      // Saved contact details come back masked; show them so an edit starts from them.
      email: invite.rsvp?.emailMasked ?? "",
      phone: savedPhone?.national ?? "",
      phoneCountry: savedPhone?.countryCode ?? DEFAULT_COUNTRY_CODE,
    }));
    setStep("confirmed");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const runSearch = async (query: string, inviteId?: string | null) => {
    setSearching(true);
    setSearchError(null);
    setSearchResults([]);

    try {
      const result = await searchInvites(wedding.slug, query);
      const linked = inviteId ? result.invites.find((i) => i.id === inviteId) : undefined;
      if (linked) {
        setSearchResults(result.invites);
        handleSelectInvite(linked);
      } else if (result.invites.length === 0) {
        setSearchError(
          "We couldn't find your name. Please check your invitation or contact the couple."
        );
      } else if (result.invites.length === 1 && result.invites[0].rsvp) {
        setSearchResults(result.invites);
        showConfirmed(result.invites[0]);
      } else {
        setSearchResults(result.invites);
        setStep("found");
      }
    } catch (error) {
      console.error("Search error:", error);
      setSearchError("An error occurred while searching. Please try again.");
    } finally {
      setSearching(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim() || searchQuery.trim().length < 2) {
      setSearchError("Please enter at least 2 characters");
      return;
    }
    await runSearch(searchQuery.trim());
  };

  // A QR link opens straight to the guest's invite; if it can't be matched, they see the search results.
  const prefillRan = useRef(false);
  useEffect(() => {
    if (prefillRan.current || !prefill || prefill.name.trim().length < 2) return;
    prefillRan.current = true;
    runSearch(prefill.name.trim(), prefill.inviteId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectInvite = (invite: SelectedInvite) => {
    if (invite.rsvp) {
      showConfirmed(invite);
      return;
    }
    setIsEditing(false);
    setRsvpState((prev) => ({ ...prev, selectedInvite: invite }));
    setStep("attending");
  };

  const handleEditRsvp = () => {
    setIsEditing(true);
    setSubmitError(null);
    setStep("attending");
  };

  // Leave the edit flow without saving.
  const handleCancelEdit = () => {
    if (rsvpState.selectedInvite) showConfirmed(rsvpState.selectedInvite);
  };

  const handleAttendanceChoice = (attending: boolean) => {
    setRsvpState((prev) => ({ ...prev, primaryAttending: attending }));

    if (!attending) {
      setStep("email");
    } else if (rsvpState.selectedInvite && rsvpState.selectedInvite.reservedSeats > 1) {
      setStep("seats");
    } else {
      setStep("email");
    }
  };

  const handleAdditionalGuestChange = (
    index: number,
    field: keyof AdditionalGuest,
    value: string | boolean
  ) => {
    setRsvpState((prev) => {
      const newGuests = [...prev.additionalGuests];
      newGuests[index] = { ...newGuests[index], [field]: value };
      return { ...prev, additionalGuests: newGuests };
    });
  };

  const nextOpenGuestIndex = rsvpState.additionalGuests.findIndex((g) => !g.attending);

  // Display numbering (Guest 2, Guest 3, ...) based on order among added guests
  const addedGuestPositions = new Map<number, number>();
  rsvpState.additionalGuests.forEach((g, i) => {
    if (g.attending) addedGuestPositions.set(i, addedGuestPositions.size + 2);
  });

  const handleAddGuest = () => {
    if (nextOpenGuestIndex === -1) return;
    handleAdditionalGuestChange(nextOpenGuestIndex, "attending", true);
  };

  const handleRemoveGuest = (index: number) => {
    setRsvpState((prev) => {
      const newGuests = [...prev.additionalGuests];
      newGuests[index] = { ...newGuests[index], attending: false, name: "" };
      return { ...prev, additionalGuests: newGuests };
    });
  };

  const guestNameProblems = rsvpState.additionalGuests.map((g) =>
    g.attending ? guestNameProblem(g.name) : null
  );
  const hasGuestNameProblem = guestNameProblems.some(Boolean);

  const handleSeatsConfirm = () => {
    if (hasGuestNameProblem) return;
    setStep("email");
  };

  const handleEmailSubmit = async (skipContact: boolean) => {
    if (!rsvpState.selectedInvite || rsvpState.primaryAttending === null) return;

    const savedRsvp = rsvpState.selectedInvite.rsvp;
    const savedPhone = savedRsvp?.phoneMasked ? parseMaskedPhone(savedRsvp.phoneMasked) : null;
    const typedEmail = rsvpState.email.trim();
    // Untouched masked values mean "keep what we have saved".
    const keepEmail = !skipContact && !!savedRsvp?.emailMasked && typedEmail === savedRsvp.emailMasked;
    const keepPhone =
      !skipContact &&
      !!savedPhone &&
      rsvpState.phone === savedPhone.national &&
      rsvpState.phoneCountry === savedPhone.countryCode;

    let phone = "";
    const parsedPhone = parsePhoneInput(rsvpState.phone, rsvpState.phoneCountry);
    const nationalDigits =
      skipContact || keepPhone
        ? ""
        : parsedPhone.national.replace(/\D/g, "").replace(/^0+/, "");
    if (nationalDigits) {
      phone = buildInternationalPhone(parsedPhone.countryCode, nationalDigits);
      const totalDigits = phone.length - 1;
      if (nationalDigits.length < 6 || totalDigits > 15) {
        setSubmitError("Please enter a valid contact number, or leave it blank.");
        return;
      }
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      const result = await submitInviteRsvp(
        wedding.slug,
        rsvpState.selectedInvite.id,
        rsvpState.primaryAttending,
        rsvpState.primaryAttending
          ? rsvpState.additionalGuests.filter((g) => g.attending)
          : [],
        skipContact || keepEmail ? undefined : typedEmail || undefined,
        phone || undefined,
        { email: keepEmail, phone: keepPhone }
      );

      if (result.success) {
        if (rsvpState.primaryAttending) {
          // Same summary a returning guest sees, built from what was just saved.
          showConfirmed({
            ...rsvpState.selectedInvite,
            rsvp: {
              primaryAttending: true,
              additionalGuests: rsvpState.additionalGuests
                .filter((g) => g.attending)
                .map((g) => ({ name: g.name.trim(), attending: true })),
              emailMasked:
                (!skipContact && !keepEmail && typedEmail ? maskEmail(typedEmail) : savedRsvp?.emailMasked) ||
                undefined,
              phoneMasked: (phone ? maskPhone(phone) : savedRsvp?.phoneMasked) || undefined,
            },
          });
        } else {
          setStep("done");
        }
      } else {
        setSubmitError(result.error || "Failed to submit RSVP. Please try again.");
      }
    } catch (error) {
      console.error("Submit error:", error);
      setSubmitError("An unexpected error occurred. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleStartOver = () => {
    setIsEditing(false);
    setStep("search");
    setSearchQuery("");
    setSearchResults([]);
    setSearchError(null);
    setSubmitError(null);
    setRsvpState({
      selectedInvite: null,
      primaryAttending: null,
      additionalGuests: [],
      email: "",
      phone: "",
      phoneCountry: DEFAULT_COUNTRY_CODE,
    });
  };

  const formatDate = (timestamp: number | null) => {
    if (!timestamp) return "the wedding day";
    return new Date(timestamp).toLocaleDateString("en-US", {
      month: "long",
      day: "numeric",
      year: "numeric",
    });
  };

  const inputClasses = cn(
    "w-full px-4 py-3 rounded-xl",
    "bg-romantic-surface/80 border border-romantic-blush/30",
    "text-romantic-ink placeholder:text-romantic-ink/40",
    "focus:outline-none focus:ring-2 focus:ring-romantic-gold/50 focus:border-romantic-gold/50",
    "transition-all duration-200",
    "disabled:opacity-60 disabled:cursor-not-allowed"
  );

  const buttonPrimaryClasses = cn(
    "w-full py-4 px-6 rounded-xl font-medium text-xl",
    "bg-romantic-ink text-romantic-cream",
    "shadow-lg hover:shadow-xl",
    "transition-all duration-200",
    "disabled:opacity-60 disabled:cursor-not-allowed"
  );

  const buttonSecondaryClasses = cn(
    "w-full py-3 px-6 rounded-xl font-medium",
    "border-2 border-romantic-ink/20 text-romantic-ink",
    "hover:bg-romantic-ink/5",
    "transition-all duration-200"
  );

  const cardClasses = cn(
    "bg-romantic-surface/60 backdrop-blur-sm rounded-2xl p-6 sm:p-8",
    "border border-romantic-blush/30 shadow-lg"
  );

  return (
    <div data-tone="olive" className="theme-olive relative min-h-dvh overflow-hidden flex flex-col justify-center pt-32 pb-40 sm:pt-8 sm:pb-28 px-4">
      <FloralCorners
        specs={[
          { position: "top-left", variant: "drape" },
          { position: "bottom-right", variant: "sprig", bloom: true },
        ]}
      />
      <div
        className={cn(
          "relative z-10 w-full mx-auto",
          step === "confirmed" ? "max-w-2xl" : "max-w-lg"
        )}
      >
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-12"
        >
          <h1 className="font-display text-4xl sm:text-5xl font-medium uppercase tracking-[0.06em] text-romantic-ink mb-4">RSVP</h1>
          <FloralDivider className="max-w-xs mx-auto mb-4" />
          <p className="text-romantic-ink/75">Please let us know if you can celebrate with us</p>
        </motion.div>

        <AnimatePresence mode="wait">
          {step === "search" && (
            <motion.div
              key="search"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className={cardClasses}
            >
              <h2 className="font-display text-3xl text-romantic-ink text-center mb-2">
                Search your name to RSVP
              </h2>
              <p className="text-romantic-ink/75 text-center mb-6">
                Enter your name as it appears on your invitation
              </p>

              <form onSubmit={handleSearch} className="space-y-4">
                <input
                  type="text"
                  className={inputClasses}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Your name"
                  disabled={searching}
                  autoFocus
                />

                {searchError && (
                  <motion.p
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="text-base text-red-200 text-center"
                  >
                    {searchError}
                  </motion.p>
                )}

                <motion.button
                  type="submit"
                  disabled={searching || !searchQuery.trim()}
                  whileHover={{ scale: searching ? 1 : 1.02 }}
                  whileTap={{ scale: searching ? 1 : 0.98 }}
                  className={buttonPrimaryClasses}
                >
                  {searching ? (
                    <span className="flex items-center justify-center gap-2">
                      <motion.span
                        animate={{ rotate: 360 }}
                        transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                        className="inline-block w-5 h-5 border-2 border-romantic-cream/30 border-t-romantic-cream rounded-full"
                      />
                      Searching...
                    </span>
                  ) : (
                    "Find My Invitation"
                  )}
                </motion.button>
              </form>
            </motion.div>
          )}

          {step === "found" && (
            <motion.div
              key="found"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className={cardClasses}
            >
              <div className="text-center mb-6">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200 }}
                  className="text-4xl mb-4"
                >
                  🎉
                </motion.div>
                <h2 className="font-display text-3xl text-romantic-ink">We found you!</h2>
                <p className="text-romantic-ink/75 mt-2">Select your invitation below</p>
              </div>

              <div className="space-y-3">
                {searchResults.map((invite) => (
                  <motion.button
                    key={invite.id}
                    onClick={() => handleSelectInvite(invite)}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    className={cn(
                      "w-full p-4 rounded-xl text-left",
                      "bg-romantic-surface/80 border border-romantic-blush/30",
                      "hover:border-romantic-gold/50 hover:shadow-md",
                      "transition-all duration-200"
                    )}
                  >
                    <div className="flex justify-between items-center">
                      <span className="font-medium text-romantic-ink">{invite.name}</span>
                      <span className="text-base text-romantic-ink/75">
                        {invite.reservedSeats} {invite.reservedSeats === 1 ? "seat" : "seats"} reserved
                      </span>
                    </div>
                    {invite.guestNames && invite.guestNames.length > 0 && (
                      <p className="mt-1 text-sm text-romantic-ink/65">
                        with {invite.guestNames.join(", ")}
                      </p>
                    )}
                  </motion.button>
                ))}
              </div>

              <button
                onClick={handleStartOver}
                className="w-full mt-4 text-base text-romantic-ink/75 hover:text-romantic-ink transition-colors"
              >
                ← Search again
              </button>
            </motion.div>
          )}

          {step === "confirmed" && rsvpState.selectedInvite && (
            <motion.div
              key="confirmed"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="space-y-6"
            >
              {(() => {
                const invite = rsvpState.selectedInvite;
                const guests = rsvpState.additionalGuests.filter((g) => g.attending);
                const openSeats = rsvpState.additionalGuests.length - guests.length;
                const partySize = 1 + guests.length;
                const deadline = formatRsvpDeadline(wedding.rsvpDeadline);
                const isSponsor = invite.role === "sponsor";

                return (
                  <>
                    <div className={cardClasses}>
                      <div className="text-center">
                        <div className="w-16 h-16 mx-auto mb-6 bg-romantic-gold/20 rounded-full flex items-center justify-center">
                          <svg
                            className="w-8 h-8 text-romantic-gold"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                          >
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                          </svg>
                        </div>

                        <h2 className="font-display text-3xl text-romantic-ink mb-2">
                          You&apos;re all set, {invite.name}!
                        </h2>
                        <p className="text-romantic-ink/85">
                          We&apos;ve got your RSVP for {formatDate(wedding.date)}.
                        </p>
                      </div>

                      <Divider />

                      <SubHeading>Your Party</SubHeading>
                      <ul className="space-y-2 text-center text-romantic-ink font-display text-2xl">
                        <li>{invite.name}</li>
                        {guests.map((g, i) => (
                          <li key={i}>{g.name.trim() || `Guest ${i + 2}`}</li>
                        ))}
                      </ul>
                      <p className="mt-3 text-center text-romantic-ink/75">
                        {partySize} of {invite.reservedSeats}{" "}
                        {invite.reservedSeats === 1 ? "seat" : "seats"} reserved
                        {openSeats > 0 &&
                          ` · ${openSeats} open ${openSeats === 1 ? "seat" : "seats"} if you'd like to bring someone`}
                      </p>
                    </div>

                    <div className={cardClasses}>
                      <CardTitle>When &amp; Where</CardTitle>
                      <WhenAndWhere wedding={wedding} />
                    </div>

                    <div className={cardClasses}>
                      <CardTitle>Dress Code</CardTitle>
                      <DressCode audience={isSponsor ? "sponsors" : "guests"} />
                    </div>

                    <div className={cardClasses}>
                      <CardTitle>Kind Reminders</CardTitle>
                      <div className="text-center space-y-6">
                        <div>
                          <SubHeading>Arrival</SubHeading>
                          <p className="text-romantic-ink/85 leading-relaxed">
                            The ceremony begins promptly at{" "}
                            <span className="font-medium text-romantic-ink">3:00 pm</span>. Please
                            arrive by{" "}
                            <span className="font-medium text-romantic-ink">2:00 pm</span> so you
                            have time to settle in.
                          </p>
                        </div>
                        <GoodToKnow rsvpDeadline={null} />
                      </div>
                    </div>

                    <div className={cardClasses}>
                      <div className="text-center">
                        <h3 className="font-display text-2xl text-romantic-ink mb-2">
                          Plans changed?
                        </h3>
                        <p className="text-romantic-ink/75 mb-5">
                          {deadline
                            ? `If anything changes, please update your RSVP by ${deadline}.`
                            : "If anything changes, you can update your RSVP here."}
                        </p>
                      </div>
                      <div className="space-y-3">
                        <p className="text-sm text-romantic-ink/65 text-center">
                          After you save a change, you&apos;ll need to wait 10 minutes before editing again.
                        </p>
                        <motion.button
                          onClick={handleEditRsvp}
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.98 }}
                          className={buttonPrimaryClasses}
                        >
                          Edit my RSVP
                        </motion.button>
                        <button
                          onClick={handleStartOver}
                          className="w-full text-base text-romantic-ink/75 hover:text-romantic-ink transition-colors py-2"
                        >
                          Not {invite.name}? Search again
                        </button>
                      </div>
                    </div>
                  </>
                );
              })()}
            </motion.div>
          )}

          {step === "attending" && rsvpState.selectedInvite && (
            <motion.div
              key="attending"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className={cardClasses}
            >
              <div className="text-center mb-6">
                <h2 className="font-display text-3xl text-romantic-ink mb-2">
                  See you on {formatDate(wedding.date)}?
                </h2>
                <p className="text-romantic-ink/75">
                  Hi <span className="font-medium">{rsvpState.selectedInvite.name}</span>!
                </p>
              </div>

              <div className="space-y-3">
                <motion.button
                  onClick={() => handleAttendanceChoice(true)}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={cn(
                    "w-full p-4 rounded-xl",
                    "bg-romantic-ink text-romantic-cream",
                    "shadow-lg hover:shadow-xl",
                    "transition-all duration-200",
                    "flex items-center justify-center gap-2"
                  )}
                >
                  <span className="text-3xl">✨</span>
                  <span>See you there!</span>
                </motion.button>

                <motion.button
                  onClick={() => handleAttendanceChoice(false)}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={cn(buttonSecondaryClasses, "flex items-center justify-center gap-2")}
                >
                  <span className="text-2xl">💭</span>
                  <span>I&apos;ll be there in spirit</span>
                </motion.button>
              </div>

              <button
                onClick={isEditing ? handleCancelEdit : handleStartOver}
                className="w-full mt-4 text-base text-romantic-ink/75 hover:text-romantic-ink transition-colors"
              >
                {isEditing ? "← Cancel" : "← Start over"}
              </button>
            </motion.div>
          )}

          {step === "seats" && rsvpState.selectedInvite && (
            <motion.div
              key="seats"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className={cardClasses}
            >
              <div className="text-center mb-6">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200 }}
                  className="text-4xl mb-4"
                >
                  🪑
                </motion.div>
                <h2 className="font-display text-3xl text-romantic-ink mb-2">
                  Let&apos;s get the seats sorted!
                </h2>
                <p className="text-romantic-ink/75">
                  We&apos;ve reserved {rsvpState.selectedInvite.reservedSeats} seats for you.
                  <br />
                  Tap a seat below to bring a guest along with you.
                </p>
              </div>

              <div className="space-y-3">
                <AnimatePresence initial={false}>
                  {rsvpState.additionalGuests.map((guest, index) =>
                    guest.attending ? (
                      <motion.div
                        key={`guest-${index}`}
                        layout
                        initial={{ opacity: 0, scale: 0.97 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.97 }}
                        transition={{ duration: 0.15 }}
                        className="p-4 rounded-xl bg-romantic-surface/80 border border-romantic-gold/50"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <label
                            htmlFor={`guest-name-${index}`}
                            className="text-base font-medium text-romantic-ink/80"
                          >
                            Guest {addedGuestPositions.get(index)} (optional name)
                          </label>
                          <button
                            type="button"
                            onClick={() => handleRemoveGuest(index)}
                            className="text-sm text-romantic-ink/75 hover:text-romantic-ink transition-colors"
                          >
                            Remove
                          </button>
                        </div>
                        <input
                          id={`guest-name-${index}`}
                          type="text"
                          className={inputClasses}
                          value={guest.name}
                          onChange={(e) =>
                            handleAdditionalGuestChange(index, "name", e.target.value)
                          }
                          placeholder="Guest name"
                          autoFocus
                          aria-invalid={guestNameProblems[index] ? true : undefined}
                          aria-describedby={
                            guestNameProblems[index] ? `guest-name-error-${index}` : undefined
                          }
                        />
                        {guestNameProblems[index] && (
                          <p
                            id={`guest-name-error-${index}`}
                            role="alert"
                            className="mt-2 text-sm text-red-700"
                          >
                            {guestNameProblems[index]}
                          </p>
                        )}
                      </motion.div>
                    ) : null
                  )}
                </AnimatePresence>

                {nextOpenGuestIndex !== -1 && (
                  <motion.button
                    layout
                    type="button"
                    onClick={handleAddGuest}
                    className={cn(
                      "w-full p-4 rounded-xl",
                      "flex items-center justify-center gap-2",
                      "border-2 border-dashed border-romantic-ink/20",
                      "text-romantic-ink/85 hover:text-romantic-ink",
                      "hover:border-romantic-gold/60 hover:bg-romantic-surface/60",
                      "transition-all duration-200"
                    )}
                  >
                    <span className="text-2xl leading-none">+</span>
                    <span className="text-base font-medium">Bring a guest</span>
                  </motion.button>
                )}
              </div>

              <motion.button
                onClick={handleSeatsConfirm}
                disabled={hasGuestNameProblem}
                whileHover={hasGuestNameProblem ? undefined : { scale: 1.02 }}
                whileTap={hasGuestNameProblem ? undefined : { scale: 0.98 }}
                className={cn(buttonPrimaryClasses, "mt-6")}
              >
                Continue
              </motion.button>

              <button
                onClick={() => setStep("attending")}
                className="w-full mt-4 text-base text-romantic-ink/75 hover:text-romantic-ink transition-colors"
              >
                ← Go back
              </button>
            </motion.div>
          )}

          {step === "email" && rsvpState.selectedInvite && (
            <motion.div
              key="email"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className={cardClasses}
            >
              <div className="text-center mb-6">
                <h2 className="font-display text-3xl text-romantic-ink mb-2">One last thing</h2>
                <p className="text-romantic-ink/75">
                  Leave your email and we&apos;ll send you a confirmation of your RSVP.
                  {isEditing &&
                    (SMS_ENABLED
                      ? rsvpState.selectedInvite.rsvp?.emailMasked || rsvpState.selectedInvite.rsvp?.phoneMasked
                        ? " Your saved details are shown below; change them or leave them as they are."
                        : " Leave both blank to keep the contact details we already have."
                      : rsvpState.selectedInvite.rsvp?.emailMasked
                        ? " Your saved email is shown below; change it or leave it as it is."
                        : " Leave it blank to keep the email we already have.")}
                </p>
              </div>

              <div className="mb-4 p-3 rounded-lg bg-romantic-blush/10 text-center">
                <span className="text-romantic-ink/80">{rsvpState.selectedInvite.name}</span>
              </div>

              <div className="space-y-4">
                <input
                  type="email"
                  className={inputClasses}
                  value={rsvpState.email}
                  onChange={(e) => setRsvpState((prev) => ({ ...prev, email: e.target.value }))}
                  placeholder="your@email.com (optional)"
                  disabled={submitting}
                />

                {SMS_ENABLED && (
                  <div>
                    <div className="flex gap-2">
                      <CountryCodeSelect
                        value={rsvpState.phoneCountry}
                        onChange={(code) => setRsvpState((prev) => ({ ...prev, phoneCountry: code }))}
                        disabled={submitting}
                      />
                      <input
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel-national"
                        className={cn(inputClasses, "min-w-0 flex-1")}
                        value={rsvpState.phone}
                        onChange={(e) =>
                          setRsvpState((prev) => {
                            const parsed = parsePhoneInput(e.target.value, prev.phoneCountry);
                            return { ...prev, phone: parsed.national, phoneCountry: parsed.countryCode };
                          })
                        }
                        placeholder="917 123 4567 (optional)"
                        disabled={submitting}
                      />
                    </div>
                    <p className="mt-1.5 text-sm text-romantic-ink/65 text-left">
                      Mobile number, in case we need to reach you
                    </p>
                  </div>
                )}

                {submitError && (
                  <motion.div
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="p-4 rounded-xl bg-red-50 border border-red-200"
                  >
                    <p className="text-base text-red-600">{submitError}</p>
                  </motion.div>
                )}

                <div className="p-3 rounded-xl bg-romantic-gold/10 border border-romantic-gold/40">
                  <p className="text-base text-romantic-ink/85">
                    <span className="font-medium">Please double-check your details.</span>{" "}
                    Once you confirm, you can&apos;t change your RSVP again for 10 minutes.
                  </p>
                </div>

                <motion.button
                  onClick={() => handleEmailSubmit(false)}
                  disabled={submitting}
                  whileHover={{ scale: submitting ? 1 : 1.02 }}
                  whileTap={{ scale: submitting ? 1 : 0.98 }}
                  className={buttonPrimaryClasses}
                >
                  {submitting ? (
                    <span className="flex items-center justify-center gap-2">
                      <motion.span
                        animate={{ rotate: 360 }}
                        transition={{ repeat: Infinity, duration: 1, ease: "linear" }}
                        className="inline-block w-5 h-5 border-2 border-romantic-cream/30 border-t-romantic-cream rounded-full"
                      />
                      Confirming...
                    </span>
                  ) : (
                    "Confirm RSVP"
                  )}
                </motion.button>

                <button
                  onClick={() => handleEmailSubmit(true)}
                  disabled={submitting}
                  className="w-full text-base text-romantic-ink/75 hover:text-romantic-ink transition-colors py-2"
                >
                  {isEditing
                    ? "Save without sending a confirmation"
                    : "Skip — I don't want a confirmation"}
                </button>
              </div>

              <button
                onClick={() => {
                  if (
                    rsvpState.primaryAttending &&
                    rsvpState.selectedInvite &&
                    rsvpState.selectedInvite.reservedSeats > 1
                  ) {
                    setStep("seats");
                  } else {
                    setStep("attending");
                  }
                }}
                disabled={submitting}
                className="w-full mt-4 text-base text-romantic-ink/75 hover:text-romantic-ink transition-colors disabled:opacity-50"
              >
                ← Go back
              </button>
            </motion.div>
          )}

          {step === "done" && rsvpState.selectedInvite && (
            <motion.div
              key="done"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className={cardClasses}
            >
              <div className="text-center">
                <motion.div
                  initial={{ scale: 0 }}
                  animate={{ scale: 1 }}
                  transition={{ type: "spring", stiffness: 200, delay: 0.2 }}
                  className="w-16 h-16 mx-auto mb-6 bg-romantic-gold/20 rounded-full flex items-center justify-center"
                >
                  <svg
                    className="w-8 h-8 text-romantic-gold"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M5 13l4 4L19 7"
                    />
                  </svg>
                </motion.div>

                {/* Attending guests land on the "confirmed" summary instead. */}
                <h2 className="font-display text-3xl text-romantic-ink mb-2">
                  Thank you, {rsvpState.selectedInvite.name}!
                </h2>
                <p className="text-romantic-ink/85 mb-6">
                  We&apos;ll miss you, but we appreciate you letting us know.
                </p>

                <motion.button
                  onClick={() => onNavigate("home")}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  className={buttonPrimaryClasses}
                >
                  Done
                </motion.button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
