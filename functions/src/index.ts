import { randomBytes } from "node:crypto";
import * as admin from "firebase-admin";
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { onSchedule } from "firebase-functions/v2/scheduler";
import { guestNameProblem, parseInviteGuestNames } from "./guest-name";
import { maskEmail, maskPhone } from "./contact-mask";
import { renderConfirmationEmail, renderCoupleNotificationEmail } from "./email/templates";
import { toEmailWedding, resolveInviteRole } from "./email/mappers";
import { sendEmail } from "./email/send";
import { isValidEmail } from "./email/validate";
import { shouldSendGuestEmail, rsvpEditWaitMs } from "./email/throttle";
import { gmailAppPassword, siteUrl } from "./email/config";
import type { EmailContext, InviteRole } from "./email/types";
import { semaphoreApiKey, twilioAuthToken } from "./sms/config";
import { sendSms } from "./sms/send";
import { renderConfirmationSms } from "./sms/templates";
import { runReminders } from "./reminder-job";

admin.initializeApp();
const db = admin.firestore();

interface Wedding {
  slug: string;
  coupleNames: string;
  date: admin.firestore.Timestamp | null;
  venue: string;
  venueAddress: string;
  ceremonyVenue?: string;
  ceremonyAddress?: string;
  rsvpDeadline: string;
  story: string;
  ownerUids: string[];
  ownerEmails: string[];
  createdAt: admin.firestore.Timestamp;
  updatedAt: admin.firestore.Timestamp;
}

async function isSuperAdmin(uid: string): Promise<boolean> {
  const adminDoc = await db.collection("admins").doc(uid).get();
  return adminDoc.exists;
}

export const checkSuperAdmin = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be authenticated");
  }

  const isAdmin = await isSuperAdmin(request.auth.uid);

  return { isSuperAdmin: isAdmin };
});

/**
 * Initial password for newly registered admin accounts; they're told to change it after signing in.
 * Set INITIAL_ADMIN_PASSWORD (for example in functions/.env.<project-id>, which is gitignored).
 * If it isn't set, a random password is generated and nobody can sign in with it until the
 * account owner resets it.
 */
function initialAdminPassword(): string {
  const configured = process.env.INITIAL_ADMIN_PASSWORD?.trim();
  if (configured && configured.length >= 8) return configured;
  return randomBytes(18).toString("base64url");
}

interface RegisterAdminRequest {
  weddingId: string;
  email: string;
}

/**
 * Gives an email access to the wedding's admin dashboard. A new email gets a sign-in
 * account with the default password; an existing account keeps its password.
 */
export const registerAdmin = onCall<RegisterAdminRequest>(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be authenticated");
  }

  if (!(await isSuperAdmin(request.auth.uid))) {
    throw new HttpsError("permission-denied", "Only super admins can register admins");
  }

  const weddingId = request.data.weddingId;
  const email = (request.data.email || "").trim().toLowerCase();
  if (!weddingId || !isValidEmail(email)) {
    throw new HttpsError("invalid-argument", "Please enter a valid email address");
  }

  const weddingRef = db.collection("weddings").doc(weddingId);
  const weddingDoc = await weddingRef.get();
  if (!weddingDoc.exists) {
    throw new HttpsError("not-found", "Wedding not found");
  }

  let user: admin.auth.UserRecord;
  let created = false;
  try {
    user = await admin.auth().getUserByEmail(email);
  } catch (error: unknown) {
    if ((error as { code?: string }).code !== "auth/user-not-found") throw error;
    user = await admin.auth().createUser({ email, password: initialAdminPassword() });
    created = true;
  }

  const alreadyAdmin = ((weddingDoc.data() as Wedding).ownerUids || []).includes(user.uid);
  if (!alreadyAdmin) {
    await weddingRef.update({
      ownerUids: admin.firestore.FieldValue.arrayUnion(user.uid),
      updatedAt: admin.firestore.Timestamp.now(),
    });
  }

  return { success: true, created, alreadyAdmin };
});

function parseInviteRole(role: unknown): InviteRole {
  if (role === "guest" || role === "sponsor") return role;
  throw new HttpsError("invalid-argument", "Role must be either 'guest' or 'sponsor'");
}

interface Invite {
  name: string;
  reservedSeats: number;
  role?: InviteRole;
  /** People expected with the invitee, pre-filled as their additional guests. */
  guestNames?: string[];
  createdAt: admin.firestore.Timestamp;
  updatedAt: admin.firestore.Timestamp;
}

interface AdditionalGuest {
  name: string;
  attending: boolean;
}

interface InviteRsvpData {
  inviteId: string;
  primaryName: string;
  primaryAttending: boolean;
  additionalGuests: AdditionalGuest[];
  email?: string;
  phone?: string;
  createdAt: admin.firestore.Timestamp;
  updatedAt: admin.firestore.Timestamp;
}

async function isWeddingOwner(uid: string, weddingId: string): Promise<boolean> {
  const weddingDoc = await db.collection("weddings").doc(weddingId).get();
  if (!weddingDoc.exists) return false;
  const wedding = weddingDoc.data() as Wedding;
  return wedding.ownerUids.includes(uid);
}

async function canManageWedding(uid: string, weddingId: string): Promise<boolean> {
  return (await isSuperAdmin(uid)) || (await isWeddingOwner(uid, weddingId));
}

interface SearchInvitesRequest {
  weddingSlug: string;
  query: string;
}

export const searchInvites = onCall<SearchInvitesRequest>(async (request) => {
  const { weddingSlug, query } = request.data;

  if (!weddingSlug || !query) {
    throw new HttpsError("invalid-argument", "Wedding slug and search query are required");
  }

  const trimmedQuery = query.trim().toLowerCase();
  if (trimmedQuery.length < 2) {
    throw new HttpsError("invalid-argument", "Search query must be at least 2 characters");
  }

  const normalizedSlug = weddingSlug.toLowerCase().replace(/[^a-z0-9]/g, "");

  const weddingsSnapshot = await db
    .collection("weddings")
    .where("slug", "==", normalizedSlug)
    .limit(1)
    .get();

  if (weddingsSnapshot.empty) {
    throw new HttpsError("not-found", "Wedding not found");
  }

  const weddingId = weddingsSnapshot.docs[0].id;

  const [invitesSnapshot, rsvpsSnapshot] = await Promise.all([
    db.collection(`weddings/${weddingId}/invites`).get(),
    db.collection(`weddings/${weddingId}/rsvps`).get(),
  ]);

  // Only confirmed attendees are surfaced, and their email or phone only masked.
  interface ConfirmedRsvp {
    primaryAttending: true;
    additionalGuests: AdditionalGuest[];
    emailMasked?: string;
    phoneMasked?: string;
  }
  const confirmedByInvite = new Map<string, ConfirmedRsvp>();
  rsvpsSnapshot.forEach((doc) => {
    const data = doc.data() as Partial<InviteRsvpData>;
    if (data.inviteId && data.primaryAttending === true) {
      const emailMasked = typeof data.email === "string" ? maskEmail(data.email) : "";
      const phoneMasked = typeof data.phone === "string" ? maskPhone(data.phone) : "";
      confirmedByInvite.set(data.inviteId, {
        primaryAttending: true,
        additionalGuests: (data.additionalGuests || [])
          .filter((g) => g.attending)
          .map((g) => ({ name: g.name, attending: true })),
        ...(emailMasked ? { emailMasked } : {}),
        ...(phoneMasked ? { phoneMasked } : {}),
      });
    }
  });

  const matches: Array<{
    id: string;
    name: string;
    reservedSeats: number;
    role: InviteRole;
    guestNames?: string[];
    rsvp?: ConfirmedRsvp;
  }> = [];

  invitesSnapshot.forEach((doc) => {
    const data = doc.data() as Invite;
    const guestNames = data.guestNames ?? [];
    // Named guests can find the invite under their own name too.
    if ([data.name, ...guestNames].some((n) => n.toLowerCase().includes(trimmedQuery))) {
      const rsvp = confirmedByInvite.get(doc.id);
      matches.push({
        id: doc.id,
        name: data.name,
        reservedSeats: data.reservedSeats,
        role: resolveInviteRole(data.role),
        ...(guestNames.length > 0 ? { guestNames } : {}),
        ...(rsvp ? { rsvp } : {}),
      });
    }
  });

  return { invites: matches };
});

interface SubmitInviteRsvpRequest {
  weddingSlug: string;
  inviteId: string;
  primaryAttending: boolean;
  additionalGuests: AdditionalGuest[];
  email?: string;
  phone?: string;
  /** The guest left the masked saved value untouched: use the stored one. */
  keepEmail?: boolean;
  /** The guest left the masked saved value untouched: use the stored one. */
  keepPhone?: boolean;
}

export const submitInviteRsvp = onCall<SubmitInviteRsvpRequest>(
  { secrets: [gmailAppPassword, semaphoreApiKey, twilioAuthToken] },
  async (request) => {
  const { weddingSlug, inviteId, primaryAttending, additionalGuests } = request.data;
  let email = typeof request.data.email === "string" && request.data.email.trim()
    ? request.data.email.trim()
    : undefined;
  if (email && !isValidEmail(email)) {
    throw new HttpsError("invalid-argument", "Please enter a valid email address");
  }

  let phone: string | undefined;
  if (typeof request.data.phone === "string" && request.data.phone.trim()) {
    const hasPlus = request.data.phone.trim().startsWith("+");
    const digits = request.data.phone.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) {
      throw new HttpsError("invalid-argument", "Please enter a valid contact number");
    }
    phone = (hasPlus ? "+" : "") + digits;
  }

  if (!weddingSlug || !inviteId || primaryAttending === undefined) {
    throw new HttpsError("invalid-argument", "Missing required fields");
  }

  const normalizedSlug = weddingSlug.toLowerCase().replace(/[^a-z0-9]/g, "");

  const weddingsSnapshot = await db
    .collection("weddings")
    .where("slug", "==", normalizedSlug)
    .limit(1)
    .get();

  if (weddingsSnapshot.empty) {
    throw new HttpsError("not-found", "Wedding not found");
  }

  const weddingDoc = weddingsSnapshot.docs[0];
  const wedding = weddingDoc.data() as Wedding;
  const weddingId = weddingDoc.id;

  const inviteRef = db.collection(`weddings/${weddingId}/invites`).doc(inviteId);
  const inviteDoc = await inviteRef.get();

  if (!inviteDoc.exists) {
    throw new HttpsError("not-found", "Invite not found");
  }

  const invite = inviteDoc.data() as Invite;

  const validGuests = primaryAttending ? (additionalGuests || []) : [];
  if (validGuests.length > invite.reservedSeats - 1) {
    throw new HttpsError(
      "invalid-argument",
      `Cannot have more than ${invite.reservedSeats - 1} additional guests`
    );
  }

  for (const guest of validGuests) {
    // Name is optional: a guest may be brought along without being named.
    if (typeof guest.name !== "string") {
      throw new HttpsError("invalid-argument", "Each additional guest name must be a string");
    }
    if (guest.name.trim().length > 100) {
      throw new HttpsError("invalid-argument", "Guest names must be 100 characters or fewer");
    }
    const nameProblem = guestNameProblem(guest.name);
    if (nameProblem) {
      throw new HttpsError("invalid-argument", nameProblem);
    }
    if (typeof guest.attending !== "boolean") {
      throw new HttpsError("invalid-argument", "Each additional guest must have an attending status");
    }
  }

  const now = admin.firestore.Timestamp.now();

  const rsvpData: Omit<InviteRsvpData, "email" | "phone"> & { email?: string; phone?: string } = {
    inviteId,
    primaryName: invite.name,
    primaryAttending,
    additionalGuests: validGuests.map((g) => ({
      name: g.name.trim(),
      attending: g.attending,
    })),
    createdAt: now,
    updatedAt: now,
  };

  const existingRsvpSnapshot = await db
    .collection(`weddings/${weddingId}/rsvps`)
    .where("inviteId", "==", inviteId)
    .limit(1)
    .get();
  const isUpdate = !existingRsvpSnapshot.empty;

  // The form only ever sees masked contact details, so a guest who leaves them
  // untouched is asking for the stored ones.
  if (isUpdate) {
    const stored = existingRsvpSnapshot.docs[0].data();
    if (!email && request.data.keepEmail === true && typeof stored.email === "string") {
      email = stored.email;
    }
    if (!phone && request.data.keepPhone === true && typeof stored.phone === "string") {
      phone = stored.phone;
    }
  }

  if (email) {
    rsvpData.email = email.toLowerCase();
  }

  if (phone) {
    rsvpData.phone = phone;
  }

  // One change per invite every 10 minutes, same window as the guest email limit.
  if (!existingRsvpSnapshot.empty) {
    const lastChanged = existingRsvpSnapshot.docs[0].data().updatedAt;
    const waitMs = rsvpEditWaitMs(
      lastChanged instanceof admin.firestore.Timestamp ? lastChanged.toDate() : null,
      now.toDate()
    );
    if (waitMs > 0) {
      const minutes = Math.ceil(waitMs / 60000);
      throw new HttpsError(
        "resource-exhausted",
        `You've just updated your RSVP. Please wait ${minutes} more minute${minutes === 1 ? "" : "s"} before changing it again.`
      );
    }
  }

  let rsvpRef: admin.firestore.DocumentReference;
  let lastGuestEmailAt: Date | null = null;
  let lastGuestSmsAt: Date | null = null;
  if (existingRsvpSnapshot.empty) {
    rsvpRef = await db.collection(`weddings/${weddingId}/rsvps`).add(rsvpData);
  } else {
    const existingDoc = existingRsvpSnapshot.docs[0];
    rsvpRef = existingDoc.ref;
    const previous = existingDoc.data().lastGuestEmailAt;
    lastGuestEmailAt = previous instanceof admin.firestore.Timestamp ? previous.toDate() : null;
    const previousSms = existingDoc.data().lastGuestSmsAt;
    lastGuestSmsAt = previousSms instanceof admin.firestore.Timestamp ? previousSms.toDate() : null;
    await existingDoc.ref.update({
      ...rsvpData,
      createdAt: existingDoc.data().createdAt,
    });
  }
  const rsvpId = rsvpRef.id;

  const attendingGuests = primaryAttending ? validGuests.filter((g) => g.attending) : [];

  // Every send is independent and sendEmail/sendSms never throw, so run them
  // together: the callable waits for one slow send instead of several in series.
  const sends: Array<Promise<unknown>> = [];
  const guestContext: EmailContext = {
    wedding: toEmailWedding(wedding),
    party: {
      inviteName: invite.name,
      role: resolveInviteRole(invite.role),
      reservedSeats: invite.reservedSeats,
      attending: primaryAttending,
      additionalGuests: attendingGuests.map((g) => g.name.trim()),
    },
    siteUrl: siteUrl.value(),
  };

  if (email && !shouldSendGuestEmail(lastGuestEmailAt, now.toDate())) {
    console.log("Guest email throttled", { inviteId });
  } else if (email) {
    const rendered = renderConfirmationEmail(guestContext, isUpdate ? "updated" : "new");
    sends.push(
      (async () => {
        const delivered = await sendEmail({
          to: email,
          ...rendered,
          fromName: wedding.coupleNames,
          replyTo: wedding.ownerEmails || [],
        });
        if (!delivered) return;
        try {
          await rsvpRef.update({ lastGuestEmailAt: now });
        } catch (error) {
          console.error("Guest email sent but lastGuestEmailAt write failed", { inviteId, error });
        }
      })()
    );
  }

  if (phone && !shouldSendGuestEmail(lastGuestSmsAt, now.toDate())) {
    console.log("Guest SMS throttled", { inviteId });
  } else if (phone) {
    const message = renderConfirmationSms(guestContext, isUpdate ? "updated" : "new");
    const to = phone;
    sends.push(
      (async () => {
        if (!(await sendSms(to, message))) return;
        try {
          await rsvpRef.update({ lastGuestSmsAt: now });
        } catch (error) {
          console.error("Guest SMS sent but lastGuestSmsAt write failed", { inviteId, error });
        }
      })()
    );
  }

  const coupleNotice = renderCoupleNotificationEmail({
    inviteName: invite.name,
    attending: primaryAttending,
    role: resolveInviteRole(invite.role),
    additionalAttending: attendingGuests.length,
    additionalNames: attendingGuests.map((g) => g.name.trim()),
    email,
    phone,
    isUpdate,
    siteUrl: siteUrl.value(),
    couple: wedding.coupleNames,
  });
  for (const ownerEmail of wedding.ownerEmails || []) {
    sends.push(
      sendEmail({
        to: ownerEmail,
        ...coupleNotice,
        fromName: wedding.coupleNames,
      })
    );
  }

  await Promise.all(sends);

  return { success: true, rsvpId };
}
);

interface AddInviteRequest {
  weddingId: string;
  name: string;
  reservedSeats: number;
  role?: InviteRole;
  guestNames?: string[];
}

export const addInvite = onCall<AddInviteRequest>(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be authenticated");
  }

  const { weddingId, name, reservedSeats } = request.data;
  const role = request.data.role === undefined ? "guest" : parseInviteRole(request.data.role);

  if (!weddingId || !name || !reservedSeats) {
    throw new HttpsError("invalid-argument", "Wedding ID, name, and reserved seats are required");
  }

  if (reservedSeats < 1 || reservedSeats > 20) {
    throw new HttpsError("invalid-argument", "Reserved seats must be between 1 and 20");
  }

  const parsedNames = parseInviteGuestNames(request.data.guestNames ?? [], reservedSeats);
  if ("error" in parsedNames) {
    throw new HttpsError("invalid-argument", parsedNames.error);
  }
  const guestNames = parsedNames.names;

  const canManage = await canManageWedding(request.auth.uid, weddingId);
  if (!canManage) {
    throw new HttpsError("permission-denied", "You do not have permission to manage this wedding");
  }

  const weddingRef = db.collection("weddings").doc(weddingId);
  const weddingDoc = await weddingRef.get();

  if (!weddingDoc.exists) {
    throw new HttpsError("not-found", "Wedding not found");
  }

  const now = admin.firestore.Timestamp.now();
  const inviteData: Invite = {
    name: name.trim(),
    reservedSeats,
    role,
    ...(guestNames.length > 0 ? { guestNames } : {}),
    createdAt: now,
    updatedAt: now,
  };

  const docRef = await db.collection(`weddings/${weddingId}/invites`).add(inviteData);

  return {
    success: true,
    inviteId: docRef.id,
    invite: {
      id: docRef.id,
      name: inviteData.name,
      reservedSeats: inviteData.reservedSeats,
      role,
      guestNames,
      createdAt: now.toMillis(),
      updatedAt: now.toMillis(),
    },
  };
});

interface UpdateInviteRequest {
  weddingId: string;
  inviteId: string;
  name?: string;
  reservedSeats?: number;
  role?: InviteRole;
  guestNames?: string[];
}

export const updateInvite = onCall<UpdateInviteRequest>(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be authenticated");
  }

  const { weddingId, inviteId, name, reservedSeats } = request.data;
  const role = request.data.role === undefined ? undefined : parseInviteRole(request.data.role);

  if (!weddingId || !inviteId) {
    throw new HttpsError("invalid-argument", "Wedding ID and invite ID are required");
  }

  if (reservedSeats !== undefined && (reservedSeats < 1 || reservedSeats > 20)) {
    throw new HttpsError("invalid-argument", "Reserved seats must be between 1 and 20");
  }

  const canManage = await canManageWedding(request.auth.uid, weddingId);
  if (!canManage) {
    throw new HttpsError("permission-denied", "You do not have permission to manage this wedding");
  }

  const weddingRef = db.collection("weddings").doc(weddingId);
  const weddingDoc = await weddingRef.get();

  if (!weddingDoc.exists) {
    throw new HttpsError("not-found", "Wedding not found");
  }

  const inviteRef = db.collection(`weddings/${weddingId}/invites`).doc(inviteId);
  const inviteDoc = await inviteRef.get();

  if (!inviteDoc.exists) {
    throw new HttpsError("not-found", "Invite not found");
  }

  const updateData: Partial<Invite> & { updatedAt: admin.firestore.Timestamp } = {
    updatedAt: admin.firestore.Timestamp.now(),
  };

  if (name !== undefined) {
    updateData.name = name.trim();
  }
  if (reservedSeats !== undefined) {
    updateData.reservedSeats = reservedSeats;
  }
  if (role !== undefined) {
    updateData.role = role;
  }

  // Named guests must still fit when either the names or the seat count change.
  const current = inviteDoc.data() as Invite;
  const guestNamesChanged = request.data.guestNames !== undefined;
  if (guestNamesChanged || reservedSeats !== undefined) {
    const parsedNames = parseInviteGuestNames(
      guestNamesChanged ? request.data.guestNames : current.guestNames ?? [],
      reservedSeats ?? current.reservedSeats
    );
    if ("error" in parsedNames) {
      throw new HttpsError("invalid-argument", parsedNames.error);
    }
    if (guestNamesChanged) {
      updateData.guestNames = parsedNames.names;
    }
  }

  await inviteRef.update(updateData);

  return { success: true };
});

interface DeleteInviteRequest {
  weddingId: string;
  inviteId: string;
}

export const deleteInvite = onCall<DeleteInviteRequest>(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be authenticated");
  }

  const { weddingId, inviteId } = request.data;

  if (!weddingId || !inviteId) {
    throw new HttpsError("invalid-argument", "Wedding ID and invite ID are required");
  }

  const canManage = await canManageWedding(request.auth.uid, weddingId);
  if (!canManage) {
    throw new HttpsError("permission-denied", "You do not have permission to manage this wedding");
  }

  const inviteRef = db.collection(`weddings/${weddingId}/invites`).doc(inviteId);
  const inviteDoc = await inviteRef.get();

  if (!inviteDoc.exists) {
    throw new HttpsError("not-found", "Invite not found");
  }

  const rsvpSnapshot = await db
    .collection(`weddings/${weddingId}/rsvps`)
    .where("inviteId", "==", inviteId)
    .get();

  const batch = db.batch();

  rsvpSnapshot.docs.forEach((rsvpDoc) => {
    batch.delete(rsvpDoc.ref);
  });

  batch.delete(inviteRef);

  await batch.commit();

  return {
    success: true,
    deletedRsvpCount: rsvpSnapshot.size,
  };
});

interface GetInvitesRequest {
  weddingId: string;
}

export const getInvites = onCall<GetInvitesRequest>(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be authenticated");
  }

  const { weddingId } = request.data;

  if (!weddingId) {
    throw new HttpsError("invalid-argument", "Wedding ID is required");
  }

  const canManage = await canManageWedding(request.auth.uid, weddingId);
  if (!canManage) {
    throw new HttpsError("permission-denied", "You do not have permission to view this wedding's invites");
  }

  const invitesSnapshot = await db
    .collection(`weddings/${weddingId}/invites`)
    .orderBy("createdAt", "desc")
    .get();

  const invites = invitesSnapshot.docs.map((doc) => {
    const data = doc.data() as Invite;
    return {
      id: doc.id,
      name: data.name,
      reservedSeats: data.reservedSeats,
      role: resolveInviteRole(data.role),
      guestNames: data.guestNames ?? [],
      createdAt: data.createdAt?.toMillis() || Date.now(),
      updatedAt: data.updatedAt?.toMillis() || Date.now(),
    };
  });

  return { invites };
});

interface GetInviteRsvpStatusRequest {
  weddingId: string;
}

export const getInviteRsvpStatus = onCall<GetInviteRsvpStatusRequest>(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Must be authenticated");
  }

  const { weddingId } = request.data;

  if (!weddingId) {
    throw new HttpsError("invalid-argument", "Wedding ID is required");
  }

  const canManage = await canManageWedding(request.auth.uid, weddingId);
  if (!canManage) {
    throw new HttpsError("permission-denied", "You do not have permission to view this wedding");
  }

  const rsvpsSnapshot = await db.collection(`weddings/${weddingId}/rsvps`).get();

  const rsvpStatusByInviteId: Record<
    string,
    {
      primaryAttending: boolean;
      totalAttending: number;
      rsvpId: string;
    }
  > = {};

  rsvpsSnapshot.forEach((doc) => {
    const data = doc.data();
    if (data.inviteId) {
      const additionalGuests = data.additionalGuests || [];
      const attendingAdditional = additionalGuests.filter(
        (g: AdditionalGuest) => g.attending
      ).length;

      rsvpStatusByInviteId[data.inviteId] = {
        primaryAttending: data.primaryAttending,
        totalAttending: data.primaryAttending ? 1 + attendingAdditional : 0,
        rsvpId: doc.id,
      };
    }
  });

  return { rsvpStatus: rsvpStatusByInviteId };
});

export const sendWeddingReminders = onSchedule(
  {
    schedule: "0 9 * * *",
    timeZone: "Asia/Manila",
    timeoutSeconds: 540,
    retryCount: 0,
    secrets: [gmailAppPassword, semaphoreApiKey, twilioAuthToken],
  },
  async () => {
    await runReminders(db, new Date(), siteUrl.value());
  }
);
