/**
 * Admin scripts: wedding owners, super admins and invite roles.
 *
 * Prerequisites:
 * 1. Firebase Admin SDK service account key (download from Firebase Console)
 * 2. Set GOOGLE_APPLICATION_CREDENTIALS env var to the key file path
 * 3. Create Firebase Auth users first (via Firebase Console or Auth API)
 *
 * Usage:
 *   npx ts-node scripts/seed-pilot.ts add-owner <slug> <uid> <email>    # Add wedding owner
 *   npx ts-node scripts/seed-pilot.ts add-super-admin <email>           # Add super admin by email
 *   npx ts-node scripts/seed-pilot.ts add-super-admin-uid <uid> <email> # Add super admin by UID
 *   npx ts-node scripts/seed-pilot.ts remove-super-admin <uid>          # Remove super admin
 *   npx ts-node scripts/seed-pilot.ts list-super-admins                 # List all super admins
 *   npx ts-node scripts/seed-pilot.ts backfill-invite-roles <slug> [--apply]  # Map every invite to guest/sponsor
 *
 * Or with explicit credentials:
 *   GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json npx ts-node scripts/seed-pilot.ts <command>
 */

import * as admin from "firebase-admin";
import { matchPrincipalSponsors, PRINCIPAL_SPONSOR_NAMES } from "../app/src/lib/sponsors";

admin.initializeApp({
  projectId: process.env.FIREBASE_PROJECT_ID || "your-firebase-project-id",
});

const db = admin.firestore();
const auth = admin.auth();

interface SuperAdminData {
  email: string;
  createdAt: admin.firestore.Timestamp;
}

async function addOwnerToWedding(weddingSlug: string, ownerUid: string, ownerEmail: string) {
  const query = await db
    .collection("weddings")
    .where("slug", "==", weddingSlug)
    .limit(1)
    .get();

  if (query.empty) {
    console.log(`❌ Wedding with slug "${weddingSlug}" not found.`);
    return;
  }

  const doc = query.docs[0];
  await doc.ref.update({
    ownerUids: admin.firestore.FieldValue.arrayUnion(ownerUid),
    ownerEmails: admin.firestore.FieldValue.arrayUnion(ownerEmail),
    updatedAt: admin.firestore.Timestamp.now(),
  });

  console.log(`✅ Added owner ${ownerEmail} (${ownerUid}) to wedding #${weddingSlug}`);
}

async function addSuperAdminByEmail(email: string) {
  console.log(`🔍 Looking up user by email: ${email}...\n`);

  try {
    const userRecord = await auth.getUserByEmail(email);
    await addSuperAdminByUid(userRecord.uid, email);
  } catch (error: unknown) {
    if ((error as { code?: string }).code === "auth/user-not-found") {
      console.log(`❌ No Firebase Auth user found with email: ${email}`);
      console.log("\n📝 To add a super admin:");
      console.log("   1. First create a Firebase Auth user with this email");
      console.log("   2. Then run this command again, or use:");
      console.log(`      npx ts-node scripts/seed-pilot.ts add-super-admin-uid <uid> ${email}`);
    } else {
      throw error;
    }
  }
}

async function addSuperAdminByUid(uid: string, email: string) {
  console.log(`👑 Adding super admin...\n`);

  const existingDoc = await db.collection("admins").doc(uid).get();
  if (existingDoc.exists) {
    console.log(`⚠️  User ${email} (${uid}) is already a super admin.`);
    return;
  }

  const adminData: SuperAdminData = {
    email: email,
    createdAt: admin.firestore.Timestamp.now(),
  };

  await db.collection("admins").doc(uid).set(adminData);

  console.log("✅ Super admin added successfully!");
  console.log(`   UID: ${uid}`);
  console.log(`   Email: ${email}`);
  console.log("\n   This user can now:");
  console.log("   - Log into /admin and see all weddings");
  console.log("   - Create new weddings");
  console.log("   - Edit any wedding");
  console.log("   - Delete any wedding (with cascade delete of RSVPs)");
}

async function removeSuperAdmin(uid: string) {
  console.log(`🗑️  Removing super admin...\n`);

  const existingDoc = await db.collection("admins").doc(uid).get();
  if (!existingDoc.exists) {
    console.log(`❌ No super admin found with UID: ${uid}`);
    return;
  }

  const data = existingDoc.data() as SuperAdminData;
  await db.collection("admins").doc(uid).delete();

  console.log("✅ Super admin removed successfully!");
  console.log(`   UID: ${uid}`);
  console.log(`   Email: ${data.email}`);
}

async function listSuperAdmins() {
  console.log("👑 Super Admins:\n");

  const snapshot = await db.collection("admins").get();

  if (snapshot.empty) {
    console.log("   No super admins found.");
    console.log("\n📝 To add the first super admin:");
    console.log("   npx ts-node scripts/seed-pilot.ts add-super-admin <email>");
    return;
  }

  snapshot.docs.forEach((doc) => {
    const data = doc.data() as SuperAdminData;
    console.log(`   - ${data.email} (UID: ${doc.id})`);
    console.log(`     Added: ${data.createdAt.toDate().toISOString()}`);
  });

  console.log(`\n   Total: ${snapshot.size} super admin(s)`);
}

/**
 * Gives every invite an explicit role. Invites whose name matches a principal
 * sponsor become "sponsor"; everyone else becomes "guest". Invites that already
 * have a role are left alone. Prints a plan and only writes with --apply.
 */
async function backfillInviteRoles(weddingSlug: string, apply: boolean) {
  const weddingQuery = await db
    .collection("weddings")
    .where("slug", "==", weddingSlug)
    .limit(1)
    .get();

  if (weddingQuery.empty) {
    console.log(`❌ Wedding with slug "${weddingSlug}" not found.`);
    return;
  }

  const invitesSnap = await weddingQuery.docs[0].ref.collection("invites").get();
  if (invitesSnap.empty) {
    console.log("No invites found.");
    return;
  }

  const plan = invitesSnap.docs.map((doc) => {
    const data = doc.data() as { name: string; role?: string };
    const matches = matchPrincipalSponsors(data.name);
    return {
      ref: doc.ref,
      name: data.name,
      existing: data.role,
      role: matches.length > 0 ? "sponsor" : "guest",
      matches,
    };
  });

  const toWrite = plan.filter((p) => p.existing !== "guest" && p.existing !== "sponsor");
  const sponsors = toWrite.filter((p) => p.role === "sponsor");

  console.log(`📋 ${plan.length} invites, ${plan.length - toWrite.length} already have a role.\n`);
  console.log(`Sponsors (${sponsors.length}):`);
  sponsors.forEach((p) => console.log(`   ★ ${p.name}   ← ${p.matches.join(", ")}`));
  console.log(`\nGuests (${toWrite.length - sponsors.length}):`);
  toWrite
    .filter((p) => p.role === "guest")
    .forEach((p) => console.log(`   • ${p.name}`));

  const matchedSponsors = new Set(sponsors.flatMap((p) => p.matches));
  const unmatched = PRINCIPAL_SPONSOR_NAMES.filter((n) => !matchedSponsors.has(n));
  if (unmatched.length > 0) {
    console.log(`\n⚠️  Principal sponsors with no matching invite (check spelling or add an invite):`);
    unmatched.forEach((n) => console.log(`   - ${n}`));
  }

  if (!apply) {
    console.log("\nDry run only. Re-run with --apply to save these roles.");
    return;
  }

  const batch = db.batch();
  toWrite.forEach((p) => batch.update(p.ref, { role: p.role, updatedAt: admin.firestore.Timestamp.now() }));
  await batch.commit();
  console.log(`\n✅ Saved roles for ${toWrite.length} invites.`);
}

function printUsage() {
  console.log("Wedding RSVP Site - Admin Scripts\n");
  console.log("Usage:");
  console.log("  npx ts-node scripts/seed-pilot.ts add-owner <slug> <uid> <email>    # Add wedding owner");
  console.log("  npx ts-node scripts/seed-pilot.ts add-super-admin <email>           # Add super admin by email");
  console.log("  npx ts-node scripts/seed-pilot.ts add-super-admin-uid <uid> <email> # Add super admin by UID");
  console.log("  npx ts-node scripts/seed-pilot.ts remove-super-admin <uid>          # Remove super admin");
  console.log("  npx ts-node scripts/seed-pilot.ts list-super-admins                 # List all super admins");
  console.log("  npx ts-node scripts/seed-pilot.ts backfill-invite-roles <slug> [--apply]  # Map every invite to guest/sponsor");
  console.log("\nEnvironment:");
  console.log("  GOOGLE_APPLICATION_CREDENTIALS=./serviceAccountKey.json");
}

const args = process.argv.slice(2);

async function main() {
  if (args[0] === "add-owner" && args[1] && args[2] && args[3]) {
    await addOwnerToWedding(args[1], args[2], args[3]);
  } else if (args[0] === "add-super-admin" && args[1]) {
    await addSuperAdminByEmail(args[1]);
  } else if (args[0] === "add-super-admin-uid" && args[1] && args[2]) {
    await addSuperAdminByUid(args[1], args[2]);
  } else if (args[0] === "remove-super-admin" && args[1]) {
    await removeSuperAdmin(args[1]);
  } else if (args[0] === "list-super-admins") {
    await listSuperAdmins();
  } else if (args[0] === "backfill-invite-roles" && args[1]) {
    await backfillInviteRoles(args[1], args.includes("--apply"));
  } else if (args[0] === "help" || args[0] === "--help" || args[0] === "-h") {
    printUsage();
  } else if (args.length === 0) {
    printUsage();
  } else {
    console.log("❌ Invalid command\n");
    printUsage();
    process.exit(1);
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Error:", err);
    process.exit(1);
  });
