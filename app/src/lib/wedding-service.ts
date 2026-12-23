import {
  collection,
  query,
  where,
  getDocs,
  orderBy,
  limit,
  doc,
  updateDoc,
  Timestamp,
} from "firebase/firestore";
import { httpsCallable } from "firebase/functions";
import { getFirebaseServices } from "./firebase";
import type { Wedding, Invite, InviteRole, InviteRsvp, InviteSearchResult, AdditionalGuest } from "./types";

export async function getWeddingBySlug(slug: string): Promise<Wedding | null> {
  const { db } = getFirebaseServices();
  const normalizedSlug = slug.toLowerCase().replace(/[^a-z0-9]/g, "");

  const weddingsRef = collection(db, "weddings");
  const q = query(weddingsRef, where("slug", "==", normalizedSlug), limit(1));
  const snapshot = await getDocs(q);

  if (snapshot.empty) {
    return null;
  }

  const weddingDoc = snapshot.docs[0];
  const data = weddingDoc.data();

  return {
    id: weddingDoc.id,
    slug: data.slug,
    coupleNames: data.coupleNames,
    date: data.date?.toMillis() || null,
    venue: data.venue,
    venueAddress: data.venueAddress,
    ceremonyVenue: data.ceremonyVenue ?? undefined,
    ceremonyAddress: data.ceremonyAddress ?? undefined,
    rsvpDeadline: data.rsvpDeadline,
  };
}

export async function updateWeddingDetails(
  weddingId: string,
  updates: Partial<{
    coupleNames: string;
    date: Date | null;
    venue: string;
    venueAddress: string;
    ceremonyVenue: string;
    ceremonyAddress: string;
    rsvpDeadline: string;
    ownerEmails: string[];
  }>
): Promise<void> {
  const { db } = getFirebaseServices();
  const weddingRef = doc(db, "weddings", weddingId);

  const updateData: Record<string, unknown> = {
    updatedAt: Timestamp.now(),
  };

  if (updates.coupleNames !== undefined)
    updateData.coupleNames = updates.coupleNames;
  if (updates.date !== undefined)
    updateData.date = updates.date ? Timestamp.fromDate(updates.date) : null;
  if (updates.venue !== undefined) updateData.venue = updates.venue;
  if (updates.venueAddress !== undefined)
    updateData.venueAddress = updates.venueAddress;
  if (updates.ceremonyVenue !== undefined)
    updateData.ceremonyVenue = updates.ceremonyVenue;
  if (updates.ceremonyAddress !== undefined)
    updateData.ceremonyAddress = updates.ceremonyAddress;
  if (updates.rsvpDeadline !== undefined) updateData.rsvpDeadline = updates.rsvpDeadline;
  if (updates.ownerEmails !== undefined) updateData.ownerEmails = updates.ownerEmails;

  await updateDoc(weddingRef, updateData);
}

export async function searchInvites(
  weddingSlug: string,
  searchQuery: string
): Promise<{ invites: InviteSearchResult[] }> {
  const { functions } = getFirebaseServices();

  const searchInvitesFn = httpsCallable<
    { weddingSlug: string; query: string },
    { invites: InviteSearchResult[] }
  >(functions, "searchInvites");

  const result = await searchInvitesFn({ weddingSlug, query: searchQuery });
  return result.data;
}

export async function submitInviteRsvp(
  weddingSlug: string,
  inviteId: string,
  primaryAttending: boolean,
  additionalGuests: AdditionalGuest[],
  email?: string,
  phone?: string,
  keep: { email?: boolean; phone?: boolean } = {}
): Promise<{ success: boolean; rsvpId?: string; error?: string }> {
  const { functions } = getFirebaseServices();

  try {
    const submitInviteRsvpFn = httpsCallable<
      {
        weddingSlug: string;
        inviteId: string;
        primaryAttending: boolean;
        additionalGuests: AdditionalGuest[];
        email?: string;
        phone?: string;
        keepEmail?: boolean;
        keepPhone?: boolean;
      },
      { success: boolean; rsvpId: string }
    >(functions, "submitInviteRsvp");

    const payload: {
      weddingSlug: string;
      inviteId: string;
      primaryAttending: boolean;
      additionalGuests: AdditionalGuest[];
      email?: string;
      phone?: string;
      keepEmail?: boolean;
      keepPhone?: boolean;
    } = {
      weddingSlug,
      inviteId,
      primaryAttending,
      additionalGuests,
    };

    if (keep.email) payload.keepEmail = true;
    if (keep.phone) payload.keepPhone = true;

    if (email) {
      payload.email = email;
    }

    if (phone) {
      payload.phone = phone;
    }

    const result = await submitInviteRsvpFn(payload);

    return { success: true, rsvpId: result.data.rsvpId };
  } catch (error: unknown) {
    console.error("Invite RSVP submission error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Failed to submit RSVP";
    return { success: false, error: errorMessage };
  }
}

export async function getInvitesForWedding(weddingId: string): Promise<Invite[]> {
  const { functions } = getFirebaseServices();

  const getInvitesFn = httpsCallable<
    { weddingId: string },
    { invites: Invite[] }
  >(functions, "getInvites");

  const result = await getInvitesFn({ weddingId });
  return result.data.invites;
}

export async function addInvite(
  weddingId: string,
  name: string,
  reservedSeats: number,
  role: InviteRole = "guest",
  guestNames: string[] = []
): Promise<{ success: boolean; invite?: Invite; error?: string }> {
  const { functions } = getFirebaseServices();

  try {
    const addInviteFn = httpsCallable<
      { weddingId: string; name: string; reservedSeats: number; role: InviteRole; guestNames: string[] },
      { success: boolean; inviteId: string; invite: Invite }
    >(functions, "addInvite");

    const result = await addInviteFn({ weddingId, name, reservedSeats, role, guestNames });
    return { success: true, invite: result.data.invite };
  } catch (error: unknown) {
    console.error("Add invite error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Failed to add invite";
    return { success: false, error: errorMessage };
  }
}

/** Super admins only. `created` is false when the email already had a sign-in account. */
export async function registerAdmin(
  weddingId: string,
  email: string
): Promise<{ success: boolean; created?: boolean; alreadyAdmin?: boolean; error?: string }> {
  const { functions } = getFirebaseServices();

  try {
    const registerAdminFn = httpsCallable<
      { weddingId: string; email: string },
      { success: boolean; created: boolean; alreadyAdmin: boolean }
    >(functions, "registerAdmin");

    const result = await registerAdminFn({ weddingId, email });
    return { success: true, created: result.data.created, alreadyAdmin: result.data.alreadyAdmin };
  } catch (error: unknown) {
    console.error("Register admin error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Failed to register admin";
    return { success: false, error: errorMessage };
  }
}

export async function updateInvite(
  weddingId: string,
  inviteId: string,
  updates: { name?: string; reservedSeats?: number; role?: InviteRole; guestNames?: string[] }
): Promise<{ success: boolean; error?: string }> {
  const { functions } = getFirebaseServices();

  try {
    const updateInviteFn = httpsCallable<
      { weddingId: string; inviteId: string; name?: string; reservedSeats?: number; role?: InviteRole; guestNames?: string[] },
      { success: boolean }
    >(functions, "updateInvite");

    await updateInviteFn({ weddingId, inviteId, ...updates });
    return { success: true };
  } catch (error: unknown) {
    console.error("Update invite error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Failed to update invite";
    return { success: false, error: errorMessage };
  }
}

export async function deleteInvite(
  weddingId: string,
  inviteId: string
): Promise<{ success: boolean; deletedRsvpCount?: number; error?: string }> {
  const { functions } = getFirebaseServices();

  try {
    const deleteInviteFn = httpsCallable<
      { weddingId: string; inviteId: string },
      { success: boolean; deletedRsvpCount: number }
    >(functions, "deleteInvite");

    const result = await deleteInviteFn({ weddingId, inviteId });
    return { success: true, deletedRsvpCount: result.data.deletedRsvpCount };
  } catch (error: unknown) {
    console.error("Delete invite error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Failed to delete invite";
    return { success: false, error: errorMessage };
  }
}

export async function getInviteRsvpStatus(
  weddingId: string
): Promise<Record<string, { primaryAttending: boolean; totalAttending: number; rsvpId: string }>> {
  const { functions } = getFirebaseServices();

  const getStatusFn = httpsCallable<
    { weddingId: string },
    { rsvpStatus: Record<string, { primaryAttending: boolean; totalAttending: number; rsvpId: string }> }
  >(functions, "getInviteRsvpStatus");

  const result = await getStatusFn({ weddingId });
  return result.data.rsvpStatus;
}

export async function getRsvpsForWedding(weddingId: string): Promise<InviteRsvp[]> {
  const { db } = getFirebaseServices();
  const rsvpsRef = collection(db, `weddings/${weddingId}/rsvps`);
  const q = query(rsvpsRef, orderBy("createdAt", "desc"));
  const snapshot = await getDocs(q);

  return snapshot.docs.map((docSnap) => {
    const data = docSnap.data();
    return {
      id: docSnap.id,
      inviteId: data.inviteId,
      primaryName: data.primaryName,
      primaryAttending: data.primaryAttending,
      additionalGuests: data.additionalGuests || [],
      email: data.email,
      phone: data.phone,
      createdAt: data.createdAt?.toMillis() || Date.now(),
      updatedAt: data.updatedAt?.toMillis() || Date.now(),
    };
  });
}
