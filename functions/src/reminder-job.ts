import * as admin from "firebase-admin";
import { renderReminderEmail } from "./email/templates";
import { isReminderDue, selectReminderRecipients, selectSmsReminderRecipients } from "./email/reminders";
import type { ReminderCandidate, SmsReminderCandidate } from "./email/reminders";
import { resolveInviteRole, toEmailWedding } from "./email/mappers";
import type { WeddingLike } from "./email/mappers";
import { isEmailConfigured, sendEmail } from "./email/send";
import type { EmailContext, InviteRole } from "./email/types";
import { isSmsConfigured, sendSms } from "./sms/send";
import { renderReminderSms } from "./sms/templates";

interface RsvpCandidate extends ReminderCandidate, SmsReminderCandidate {
  ref: admin.firestore.DocumentReference;
  inviteId: string | undefined;
  inviteName: string;
  additionalGuests: string[];
}

interface Channels {
  email: boolean;
  sms: boolean;
}

function toDate(value: unknown): Date | null {
  return value instanceof admin.firestore.Timestamp ? value.toDate() : null;
}

async function remindWedding(
  db: admin.firestore.Firestore,
  weddingDoc: admin.firestore.QueryDocumentSnapshot,
  now: Date,
  siteUrl: string,
  channels: Channels
): Promise<number> {
  const data = weddingDoc.data();
  const wedding = toEmailWedding(data as WeddingLike);
  if (!isReminderDue(wedding.date, now)) return 0;

  const [rsvpsSnapshot, invitesSnapshot] = await Promise.all([
    db.collection(`weddings/${weddingDoc.id}/rsvps`).get(),
    db.collection(`weddings/${weddingDoc.id}/invites`).get(),
  ]);

  const inviteById = new Map<string, { role: InviteRole; reservedSeats: number }>();
  invitesSnapshot.forEach((doc) => {
    const invite = doc.data();
    inviteById.set(doc.id, {
      role: resolveInviteRole(invite.role),
      reservedSeats: invite.reservedSeats,
    });
  });

  const candidates: RsvpCandidate[] = rsvpsSnapshot.docs.map((doc) => {
    const rsvp = doc.data();
    const guests: Array<{ name?: string; attending?: boolean }> = rsvp.additionalGuests || [];
    return {
      id: doc.id,
      ref: doc.ref,
      primaryAttending: rsvp.primaryAttending === true,
      email: typeof rsvp.email === "string" ? rsvp.email : undefined,
      phone: typeof rsvp.phone === "string" ? rsvp.phone : undefined,
      reminderSentAt: toDate(rsvp.reminderSentAt),
      smsReminderSentAt: toDate(rsvp.smsReminderSentAt),
      lastActivityAt: toDate(rsvp.updatedAt) ?? toDate(rsvp.createdAt) ?? new Date(0),
      inviteId: typeof rsvp.inviteId === "string" ? rsvp.inviteId : undefined,
      inviteName: rsvp.primaryName || "Guest",
      additionalGuests: guests.filter((g) => g.attending).map((g) => g.name ?? ""),
    };
  });

  const replyTo: string[] = data.ownerEmails || [];
  let sent = 0;

  const contextFor = (candidate: RsvpCandidate): EmailContext => {
    const invite = candidate.inviteId ? inviteById.get(candidate.inviteId) : undefined;
    return {
      wedding,
      party: {
        inviteName: candidate.inviteName,
        role: invite?.role ?? "guest",
        reservedSeats: invite?.reservedSeats ?? 1 + candidate.additionalGuests.length,
        attending: true,
        additionalGuests: candidate.additionalGuests,
      },
      siteUrl,
    };
  };

  const markSent = async (candidate: RsvpCandidate, field: "reminderSentAt" | "smsReminderSentAt") => {
    try {
      await candidate.ref.update({ [field]: admin.firestore.Timestamp.now() });
    } catch (error) {
      console.error(`Reminder sent but ${field} write failed`, {
        weddingId: weddingDoc.id,
        rsvpId: candidate.id,
        error,
      });
    }
  };

  if (channels.email) {
    for (const candidate of selectReminderRecipients(candidates, now)) {
      if (!candidate.email) continue;
      try {
        const delivered = await sendEmail({
          to: candidate.email,
          ...renderReminderEmail(contextFor(candidate)),
          fromName: wedding.coupleNames,
          replyTo,
        });
        if (delivered) {
          sent += 1;
          await markSent(candidate, "reminderSentAt");
        }
      } catch (error) {
        console.error("Reminder failed for RSVP:", { weddingId: weddingDoc.id, rsvpId: candidate.id, error });
      }
    }
  }

  if (channels.sms) {
    for (const candidate of selectSmsReminderRecipients(candidates, now)) {
      if (!candidate.phone) continue;
      try {
        if (await sendSms(candidate.phone, renderReminderSms(contextFor(candidate)))) {
          sent += 1;
          await markSent(candidate, "smsReminderSentAt");
        }
      } catch (error) {
        console.error("SMS reminder failed for RSVP:", { weddingId: weddingDoc.id, rsvpId: candidate.id, error });
      }
    }
  }

  return sent;
}

/** Sends the 7-day reminder (email and SMS) for every upcoming wedding that is inside its window. */
export async function runReminders(
  db: admin.firestore.Firestore,
  now: Date,
  siteUrl: string
): Promise<number> {
  const channels: Channels = { email: isEmailConfigured(), sms: isSmsConfigured() };
  if (!channels.email) console.log("Gmail not configured, skipping reminder emails");
  if (!channels.sms) console.log("SMS not configured, skipping reminder texts");
  if (!channels.email && !channels.sms) return 0;

  const weddingsSnapshot = await db
    .collection("weddings")
    .where("date", ">", admin.firestore.Timestamp.fromDate(now))
    .get();

  let total = 0;
  for (const weddingDoc of weddingsSnapshot.docs) {
    try {
      total += await remindWedding(db, weddingDoc, now, siteUrl, channels);
    } catch (error) {
      console.error("Reminder run failed for wedding:", weddingDoc.id, error);
    }
  }

  console.log(`Wedding reminders sent: ${total}`);
  return total;
}
