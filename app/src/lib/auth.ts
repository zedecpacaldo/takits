import {
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  onAuthStateChanged,
  EmailAuthProvider,
  reauthenticateWithCredential,
  updatePassword,
  User,
} from "firebase/auth";
import { collection, query, where, limit, getDocs, doc, getDoc } from "firebase/firestore";
import { getFirebaseServices } from "./firebase";
import { WEDDING_SLUG } from "./site";
import type { Wedding } from "./types";

export async function signIn(
  email: string,
  password: string
): Promise<{ user: User | null; error: string | null }> {
  const { auth } = getFirebaseServices();

  try {
    const result = await signInWithEmailAndPassword(auth, email, password);
    return { user: result.user, error: null };
  } catch (error: unknown) {
    console.error("Sign in error:", error);
    const errorMessage =
      error instanceof Error ? error.message : "Failed to sign in";

    if (errorMessage.includes("user-not-found")) {
      return { user: null, error: "No account found with this email" };
    }
    if (errorMessage.includes("wrong-password")) {
      return { user: null, error: "Incorrect password" };
    }
    if (errorMessage.includes("invalid-email")) {
      return { user: null, error: "Invalid email address" };
    }
    if (errorMessage.includes("too-many-requests")) {
      return { user: null, error: "Too many failed attempts. Please try again later." };
    }

    return { user: null, error: "Failed to sign in. Please try again." };
  }
}

export async function signOut(): Promise<void> {
  const { auth } = getFirebaseServices();
  await firebaseSignOut(auth);
}

/** Firebase only lets a recent sign-in change the password, so this re-checks the current one first. */
export async function changePassword(
  currentPassword: string,
  newPassword: string
): Promise<{ error: string | null }> {
  const { auth } = getFirebaseServices();
  const user = auth.currentUser;
  if (!user?.email) return { error: "You're signed out. Sign in again and retry." };

  try {
    await reauthenticateWithCredential(
      user,
      EmailAuthProvider.credential(user.email, currentPassword)
    );
    await updatePassword(user, newPassword);
    return { error: null };
  } catch (error: unknown) {
    console.error("Change password error:", error);
    const errorMessage = error instanceof Error ? error.message : "";

    if (errorMessage.includes("wrong-password") || errorMessage.includes("invalid-credential")) {
      return { error: "Current password is incorrect" };
    }
    if (errorMessage.includes("weak-password") || errorMessage.includes("password-does-not-meet-requirements")) {
      return { error: "New password is too weak. Use at least 8 characters." };
    }
    if (errorMessage.includes("too-many-requests")) {
      return { error: "Too many failed attempts. Please try again later." };
    }

    return { error: "Failed to change password. Please try again." };
  }
}

export function subscribeToAuthState(
  callback: (user: User | null) => void
): () => void {
  const { auth } = getFirebaseServices();
  return onAuthStateChanged(auth, callback);
}

export async function checkIsSuperAdmin(userId: string): Promise<boolean> {
  const { db } = getFirebaseServices();
  try {
    const adminRef = doc(db, "admins", userId);
    const adminDoc = await getDoc(adminRef);
    return adminDoc.exists();
  } catch (error) {
    console.error("Error checking super admin status:", error);
    return false;
  }
}

/** The couple's wedding, if `userId` may manage it (an owner, or a super admin). */
export async function getManagedWedding(
  userId: string,
  isSuperAdmin: boolean
): Promise<Wedding | null> {
  const { db } = getFirebaseServices();
  const q = query(collection(db, "weddings"), where("slug", "==", WEDDING_SLUG), limit(1));
  const snapshot = await getDocs(q);
  if (snapshot.empty) return null;

  const weddingDoc = snapshot.docs[0];
  const data = weddingDoc.data();
  const ownerUids: string[] = data.ownerUids || [];
  if (!isSuperAdmin && !ownerUids.includes(userId)) return null;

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
    ownerUids,
    ownerEmails: data.ownerEmails || [],
    createdAt: data.createdAt?.toMillis() || null,
    updatedAt: data.updatedAt?.toMillis() || null,
  };
}
