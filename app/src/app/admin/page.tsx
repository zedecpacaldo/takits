"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/AuthProvider";
import { signIn, signOut, getManagedWedding } from "@/lib/auth";
import {
  getRsvpsForWedding,
  updateWeddingDetails,
  getInvitesForWedding,
  addInvite,
  updateInvite,
  deleteInvite,
  getInviteRsvpStatus,
  registerAdmin,
} from "@/lib/wedding-service";
import type { Wedding, Invite, InviteRole, InviteRsvp } from "@/lib/types";
import { StatefulButton } from "@/components/ui/stateful-button";
import { InviteQrDialog } from "@/components/admin/InviteQrDialog";
import { ChangePasswordDialog } from "@/components/admin/ChangePasswordDialog";
import { cn, formatRsvpDeadline } from "@/lib/utils";

function LoginForm() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);

    const result = await signIn(email, password);
    if (result.error) {
      setError(result.error);
    }
    setLoading(false);
  };

  return (
    <div className="flex items-center justify-center min-h-[60vh]">
      <div className="w-full max-w-md bg-white border border-admin-border shadow-sm rounded-2xl p-8">
        <h2 className="text-2xl font-semibold text-admin-fg text-center mb-6">
          Admin Login
        </h2>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-admin-fg mb-1.5">
              Email
            </label>
            <input
              type="email"
              id="email"
              className="w-full px-4 py-2.5 rounded-lg border border-admin-border bg-white text-admin-fg placeholder:text-admin-muted focus:outline-none focus:ring-2 focus:ring-admin-accent focus:border-transparent transition-all"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={loading}
              required
              placeholder="you@example.com"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-sm font-medium text-admin-fg mb-1.5">
              Password
            </label>
            <input
              type="password"
              id="password"
              className="w-full px-4 py-2.5 rounded-lg border border-admin-border bg-white text-admin-fg placeholder:text-admin-muted focus:outline-none focus:ring-2 focus:ring-admin-accent focus:border-transparent transition-all"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={loading}
              required
              placeholder="Enter your password"
            />
          </div>

          {error && (
            <p className="text-red-600 text-sm bg-red-50 px-4 py-2 rounded-lg">
              {error}
            </p>
          )}

          <StatefulButton
            type="submit"
            disabled={loading}
            className="w-full bg-admin-accent hover:ring-admin-accent"
          >
            {loading ? "Signing in..." : "Sign In"}
          </StatefulButton>
        </form>
      </div>
    </div>
  );
}

function StatCard({ value, label, color }: { value: number | string; label: string; color: string }) {
  return (
    <div className="bg-white border border-admin-border rounded-xl p-4 text-center shadow-sm hover:shadow-md transition-shadow">
      <div className={cn("text-3xl font-bold", color)}>
        {value}
      </div>
      <div className="text-sm text-admin-muted mt-1">{label}</div>
    </div>
  );
}

function RoleBadge({ role }: { role: InviteRole }) {
  return (
    <span
      className={cn(
        "px-2.5 py-1 rounded-full text-xs font-medium",
        role === "sponsor" ? "bg-amber-100 text-amber-800" : "bg-gray-100 text-gray-600"
      )}
    >
      {role === "sponsor" ? "Sponsor" : "Guest"}
    </span>
  );
}

function RsvpList({ rsvps, invites }: { rsvps: InviteRsvp[]; invites: Invite[] }) {
  const reservedSeatsByInvite = new Map(invites.map((inv) => [inv.id, inv.reservedSeats]));
  const roleByInvite = new Map(invites.map((inv) => [inv.id, inv.role]));

  const attending = rsvps.filter((r) => r.primaryAttending);
  const notAttending = rsvps.filter((r) => !r.primaryAttending);
  const totalGuests = attending.reduce(
    (sum, r) => sum + 1 + r.additionalGuests.filter((g) => g.attending).length,
    0
  );

  return (
    <div>
      <div className="grid grid-cols-3 gap-4 mb-6">
        <StatCard value={attending.length} label="Attending" color="text-emerald-600" />
        <StatCard value={totalGuests} label="Total Guests" color="text-admin-accent" />
        <StatCard value={notAttending.length} label="Not Attending" color="text-red-600" />
      </div>

      {rsvps.length === 0 ? (
        <p className="text-center text-admin-muted py-8">
          No RSVPs yet. They&apos;ll show up here as guests respond.
        </p>
      ) : (
        <>
        <div className="grid grid-cols-1 gap-4 md:hidden">
          {rsvps.map((rsvp) => {
            const reserved = reservedSeatsByInvite.get(rsvp.inviteId);
            const attendingCount = rsvp.primaryAttending
              ? 1 + rsvp.additionalGuests.filter((g) => g.attending).length
              : 0;
            return (
              <article
                key={rsvp.id}
                className={cn(
                  "bg-white border border-admin-border border-l-4 rounded-xl p-4 shadow-sm hover:shadow-md transition-shadow",
                  rsvp.primaryAttending ? "border-l-emerald-500" : "border-l-red-400"
                )}
              >
                <header className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h4 className="text-base font-semibold text-admin-fg break-words">
                      {rsvp.primaryName}
                    </h4>
                    <div className="mt-1">
                      <RoleBadge role={roleByInvite.get(rsvp.inviteId) ?? "guest"} />
                    </div>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap",
                      rsvp.primaryAttending
                        ? "bg-emerald-100 text-emerald-700"
                        : "bg-red-100 text-red-700"
                    )}
                  >
                    {rsvp.primaryAttending ? "Attending" : "Not Attending"}
                  </span>
                </header>

                <dl className="mt-3 space-y-1 text-sm">
                  <div className="flex gap-2">
                    <dt className="w-14 shrink-0 text-admin-muted">Email</dt>
                    <dd className="min-w-0 break-all text-admin-fg">{rsvp.email || "-"}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-14 shrink-0 text-admin-muted">Phone</dt>
                    <dd className="min-w-0 break-all text-admin-fg">{rsvp.phone || "-"}</dd>
                  </div>
                </dl>

                <div className="mt-3 border-t border-admin-border pt-3">
                  <div className="text-xs uppercase tracking-wide text-admin-muted">
                    Reserved
                  </div>
                  <div className="text-lg font-semibold text-admin-fg">
                    {attendingCount}
                    <span className="text-sm font-normal text-admin-muted">
                      {" "}of {reserved ?? "-"}
                    </span>
                  </div>
                </div>

                {rsvp.additionalGuests.length > 0 && (
                  <div className="mt-3 border-t border-admin-border pt-3">
                    <div className="text-xs uppercase tracking-wide text-admin-muted mb-2">
                      Additional guests
                    </div>
                    <ul className="flex flex-wrap gap-2">
                      {rsvp.additionalGuests.map((guest, idx) => (
                        <li
                          key={idx}
                          className={cn(
                            "px-2.5 py-1 rounded-full text-xs border",
                            guest.attending
                              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                              : "bg-gray-50 border-gray-200 text-gray-500 line-through"
                          )}
                          title={guest.attending ? "Attending" : "Not attending"}
                        >
                          {guest.name || `Guest ${idx + 2}`}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </article>
            );
          })}
        </div>

        <div className="hidden md:block rounded-lg border border-admin-border">
          <table className="w-full table-fixed">
            <thead className="bg-gray-50">
              <tr>
                <th className="w-[22%] text-left px-3 py-3 text-sm font-semibold text-admin-fg">Name</th>
                <th className="w-[28%] text-left px-3 py-3 text-sm font-semibold text-admin-fg">Contact</th>
                <th className="w-[15%] text-center px-3 py-3 text-sm font-semibold text-admin-fg">Status</th>
                <th className="w-[10%] text-center px-3 py-3 text-sm font-semibold text-admin-fg">Reserved</th>
                <th className="w-[25%] text-left px-3 py-3 text-sm font-semibold text-admin-fg">Additional Guests</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-admin-border">
              {rsvps.map((rsvp) => {
                const attendingGuests = rsvp.additionalGuests.filter((g) => g.attending);
                const totalAttendingCount = rsvp.primaryAttending ? 1 + attendingGuests.length : 0;
                const reserved = reservedSeatsByInvite.get(rsvp.inviteId);
                return (
                  <tr key={rsvp.id} className="hover:bg-gray-50 transition-colors align-top">
                    <td className="px-3 py-3 text-admin-fg break-words">
                      <div>{rsvp.primaryName}</div>
                      <div className="mt-1">
                        <RoleBadge role={roleByInvite.get(rsvp.inviteId) ?? "guest"} />
                      </div>
                    </td>
                    <td className="px-3 py-3 text-admin-muted text-sm break-all">
                      <div>{rsvp.email || "-"}</div>
                      <div className="mt-0.5">{rsvp.phone || "-"}</div>
                    </td>
                    <td className="px-3 py-3 text-center">
                      <span
                        className={cn(
                          "inline-block px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap",
                          rsvp.primaryAttending
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-red-100 text-red-700"
                        )}
                      >
                        {rsvp.primaryAttending ? "Attending" : "Not Attending"}
                      </span>
                    </td>
                    <td className="px-3 py-3 text-center text-admin-fg whitespace-nowrap">
                      {totalAttendingCount}
                      <span className="text-admin-muted"> of {reserved ?? "-"}</span>
                    </td>
                    <td className="px-3 py-3 text-admin-muted text-sm">
                      {rsvp.additionalGuests.length > 0 ? (
                        <ul className="list-disc list-inside">
                          {rsvp.additionalGuests.map((guest, idx) => (
                            <li key={idx} className={guest.attending ? "" : "line-through opacity-60"}>
                              {guest.name || `Guest ${idx + 2}`}
                              {!guest.attending && " (not attending)"}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        "-"
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}
    </div>
  );
}

/** Admin inputs take named guests comma-separated. */
function parseGuestNames(value: string): string[] {
  return value.split(",").map((n) => n.trim()).filter(Boolean);
}

function guestNamesError(names: string[], reservedSeats: number): string | null {
  return names.length > reservedSeats - 1
    ? `Only ${reservedSeats - 1} named ${reservedSeats - 1 === 1 ? "guest fits" : "guests fit"} in ${reservedSeats} ${reservedSeats === 1 ? "seat" : "seats"}`
    : null;
}

type InviteSortKey = "name" | "role" | "reservedSeats" | "status";
type InviteSort = { key: InviteSortKey; dir: "asc" | "desc" };

function SortableHeader({
  label,
  sortKey,
  sort,
  onSort,
  className,
}: {
  label: string;
  sortKey: InviteSortKey;
  sort: InviteSort | null;
  onSort: (key: InviteSortKey) => void;
  className?: string;
}) {
  const active = sort?.key === sortKey;
  return (
    <th
      className={cn("px-4 py-3 text-sm font-semibold text-admin-fg", className)}
      aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}
    >
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className="inline-flex items-center gap-1 hover:text-admin-accent"
      >
        {label}
        <span className={cn("text-xs", active ? "text-admin-accent" : "text-gray-300")} aria-hidden>
          {active && sort.dir === "desc" ? "▼" : "▲"}
        </span>
      </button>
    </th>
  );
}

function InviteStatusBadge({
  status,
  reservedSeats,
}: {
  status?: { primaryAttending: boolean; totalAttending: number };
  reservedSeats: number;
}) {
  if (!status) {
    return (
      <span className="shrink-0 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap bg-gray-100 text-gray-600">
        Pending
      </span>
    );
  }
  return (
    <span
      className={cn(
        "shrink-0 px-2.5 py-1 rounded-full text-xs font-medium whitespace-nowrap",
        status.primaryAttending ? "bg-emerald-100 text-emerald-700" : "bg-red-100 text-red-700"
      )}
    >
      {status.primaryAttending ? `Attending (${status.totalAttending}/${reservedSeats})` : "Not Attending"}
    </span>
  );
}

function InviteManager({ wedding }: { wedding: Wedding }) {
  const [invites, setInvites] = useState<Invite[]>([]);
  const [rsvpStatus, setRsvpStatus] = useState<Record<string, { primaryAttending: boolean; totalAttending: number; rsvpId: string }>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newSeats, setNewSeats] = useState(1);
  const [newRole, setNewRole] = useState<InviteRole>("guest");
  const [newGuestNames, setNewGuestNames] = useState("");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editSeats, setEditSeats] = useState(1);
  const [editRole, setEditRole] = useState<InviteRole>("guest");
  const [editGuestNames, setEditGuestNames] = useState("");
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [qrInvite, setQrInvite] = useState<Invite | null>(null);

  const [sort, setSort] = useState<InviteSort | null>(null);

  const handleSort = (key: InviteSortKey) => {
    setSort((prev) =>
      prev?.key === key ? { key, dir: prev.dir === "asc" ? "desc" : "asc" } : { key, dir: "asc" }
    );
  };

  // Ascending status order: Attending, Not Attending, Pending.
  const statusRank = (invite: Invite) => {
    const status = rsvpStatus[invite.id];
    if (!status) return 2;
    return status.primaryAttending ? 0 : 1;
  };

  const sortedInvites = sort
    ? [...invites].sort((a, b) => {
        let diff = 0;
        if (sort.key === "name") diff = a.name.localeCompare(b.name);
        else if (sort.key === "role") diff = a.role.localeCompare(b.role);
        else if (sort.key === "reservedSeats") diff = a.reservedSeats - b.reservedSeats;
        else diff = statusRank(a) - statusRank(b);
        if (sort.dir === "desc") diff = -diff;
        return diff || a.name.localeCompare(b.name);
      })
    : invites;

  const totalReservedSeats = invites.reduce((sum, inv) => sum + inv.reservedSeats, 0);
  const sponsorCount = invites.filter((inv) => inv.role === "sponsor").length;

  useEffect(() => {
    fetchData();
  }, [wedding.id]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [invitesData, statusData] = await Promise.all([
        getInvitesForWedding(wedding.id),
        getInviteRsvpStatus(wedding.id),
      ]);
      setInvites(invitesData);
      setRsvpStatus(statusData);
      setError(null);
    } catch (err) {
      console.error("Error fetching invites:", err);
      setError("Failed to load invites");
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async () => {
    if (!newName.trim()) {
      setAddError("Name is required");
      return;
    }
    const guestNames = parseGuestNames(newGuestNames);
    const namesError = guestNamesError(guestNames, newSeats);
    if (namesError) {
      setAddError(namesError);
      return;
    }
    setAdding(true);
    setAddError(null);
    const result = await addInvite(wedding.id, newName.trim(), newSeats, newRole, guestNames);
    if (result.success) {
      setNewName("");
      setNewSeats(1);
      setNewRole("guest");
      setNewGuestNames("");
      setShowAddForm(false);
      await fetchData();
    } else {
      setAddError(result.error || "Failed to add invite");
    }
    setAdding(false);
  };

  const handleStartEdit = (invite: Invite) => {
    setEditingId(invite.id);
    setEditName(invite.name);
    setEditSeats(invite.reservedSeats);
    setEditRole(invite.role);
    setEditGuestNames((invite.guestNames ?? []).join(", "));
    setEditError(null);
  };

  const handleSaveEdit = async () => {
    if (!editingId) return;
    if (!editName.trim()) {
      setEditError("Name is required");
      return;
    }
    const guestNames = parseGuestNames(editGuestNames);
    const namesError = guestNamesError(guestNames, editSeats);
    if (namesError) {
      setEditError(namesError);
      return;
    }
    setSaving(true);
    setEditError(null);
    const result = await updateInvite(wedding.id, editingId, {
      name: editName.trim(),
      reservedSeats: editSeats,
      role: editRole,
      guestNames,
    });
    if (result.success) {
      // Re-read the invite: an out-of-date server ignores `role` without erroring.
      const fresh = await getInvitesForWedding(wedding.id);
      const saved = fresh.find((i) => i.id === editingId);
      if (saved && saved.role !== editRole) {
        setInvites(fresh);
        setEditError("Type wasn't saved. The server may be out of date; redeploy the Cloud Functions.");
      } else {
        setEditingId(null);
        await fetchData();
      }
    } else {
      setEditError(result.error || "Failed to update invite");
    }
    setSaving(false);
  };

  const handleDelete = async (inviteId: string) => {
    const invite = invites.find((i) => i.id === inviteId);
    const hasRsvp = rsvpStatus[inviteId];
    const confirmMsg = hasRsvp
      ? `Delete "${invite?.name}"? This will also delete their RSVP response.`
      : `Delete "${invite?.name}"?`;
    
    if (!window.confirm(confirmMsg)) return;

    setDeletingId(inviteId);
    const result = await deleteInvite(wedding.id, inviteId);
    if (result.success) {
      await fetchData();
    } else {
      alert(result.error || "Failed to delete invite");
    }
    setDeletingId(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <div className="h-6 w-6 border-2 border-admin-accent border-t-transparent rounded-full animate-spin"></div>
        <span className="ml-3 text-admin-muted">Loading invites...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-8">
        <p className="text-red-600 mb-4">{error}</p>
        <AdminButton variant="secondary" onClick={fetchData}>
          Try Again
        </AdminButton>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center gap-3 mb-4">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold text-admin-fg">Invite List</h3>
          <p className="text-sm text-admin-muted">
            {invites.length} {invites.length === 1 ? "invite" : "invites"} ({sponsorCount} {sponsorCount === 1 ? "sponsor" : "sponsors"}, {invites.length - sponsorCount} {invites.length - sponsorCount === 1 ? "guest" : "guests"}) • {totalReservedSeats} reserved seats
          </p>
        </div>
        {!showAddForm && (
          <AdminButton variant="primary" onClick={() => setShowAddForm(true)} className="shrink-0 whitespace-nowrap">
            Add Invite
          </AdminButton>
        )}
      </div>

      {showAddForm && (
        <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-admin-border">
          <h4 className="font-medium text-admin-fg mb-3">Add New Invite</h4>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-admin-fg mb-1">Name *</label>
              <input
                type="text"
                className="w-full px-3 py-2 rounded-lg border border-admin-border bg-white text-admin-fg placeholder:text-admin-muted focus:outline-none focus:ring-2 focus:ring-admin-accent"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Guest name"
                disabled={adding}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-admin-fg mb-1">Reserved Seats</label>
              <input
                type="number"
                className="w-full px-3 py-2 rounded-lg border border-admin-border bg-white text-admin-fg focus:outline-none focus:ring-2 focus:ring-admin-accent"
                value={newSeats}
                onChange={(e) => setNewSeats(Math.max(1, Math.min(20, parseInt(e.target.value) || 1)))}
                min={1}
                max={20}
                disabled={adding}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-admin-fg mb-1">Type</label>
              <select
                className="w-full px-3 py-2 rounded-lg border border-admin-border bg-white text-admin-fg focus:outline-none focus:ring-2 focus:ring-admin-accent"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value as InviteRole)}
                disabled={adding}
              >
                <option value="guest">Guest</option>
                <option value="sponsor">Principal Sponsor</option>
              </select>
            </div>
            <div className="md:col-span-4">
              <label className="block text-sm font-medium text-admin-fg mb-1">Named Guests</label>
              <input
                type="text"
                className="w-full px-3 py-2 rounded-lg border border-admin-border bg-white text-admin-fg placeholder:text-admin-muted focus:outline-none focus:ring-2 focus:ring-admin-accent"
                value={newGuestNames}
                onChange={(e) => setNewGuestNames(e.target.value)}
                placeholder="Optional, comma-separated. Pre-filled as their guests and findable in search."
                disabled={adding}
              />
            </div>
          </div>
          {addError && (
            <p className="text-red-600 text-sm mt-2">{addError}</p>
          )}
          <div className="flex gap-2 mt-4">
            <AdminButton variant="primary" onClick={handleAdd} disabled={adding}>
              {adding ? "Adding..." : "Add"}
            </AdminButton>
            <AdminButton variant="secondary" onClick={() => { setShowAddForm(false); setAddError(null); }} disabled={adding}>
              Cancel
            </AdminButton>
          </div>
        </div>
      )}

      {invites.length === 0 ? (
        <p className="text-center text-admin-muted py-8">
          No invites yet. Add invites to allow guests to RSVP.
        </p>
      ) : (
        <>
        <div className="md:hidden">
          <div className="flex items-center gap-2 mb-3">
            <label htmlFor="invite-sort" className="text-sm text-admin-muted shrink-0">Sort by</label>
            <select
              id="invite-sort"
              className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-admin-border bg-white text-sm text-admin-fg focus:outline-none focus:ring-2 focus:ring-admin-accent"
              value={sort?.key ?? ""}
              onChange={(e) =>
                setSort(e.target.value ? { key: e.target.value as InviteSortKey, dir: sort?.dir ?? "asc" } : null)
              }
            >
              <option value="">Date added</option>
              <option value="name">Name</option>
              <option value="role">Type</option>
              <option value="reservedSeats">Reserved seats</option>
              <option value="status">RSVP status</option>
            </select>
            <button
              type="button"
              onClick={() => sort && handleSort(sort.key)}
              disabled={!sort}
              className="shrink-0 h-9 w-9 rounded-lg border border-admin-border bg-white text-admin-fg disabled:opacity-40"
              aria-label={sort?.dir === "desc" ? "Sorted descending" : "Sorted ascending"}
            >
              {sort?.dir === "desc" ? "↓" : "↑"}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3">
            {sortedInvites.map((invite) => {
              const status = rsvpStatus[invite.id];
              const isEditing = editingId === invite.id;

              if (isEditing) {
                return (
                  <article
                    key={invite.id}
                    className="bg-white border border-admin-accent rounded-xl p-4 shadow-sm space-y-3"
                  >
                    <div>
                      <label className="block text-xs font-medium text-admin-muted mb-1">Name</label>
                      <input
                        type="text"
                        className="w-full px-3 py-2 rounded-lg border border-admin-border bg-white text-admin-fg focus:outline-none focus:ring-2 focus:ring-admin-accent"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        disabled={saving}
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-admin-muted mb-1">Type</label>
                        <select
                          className="w-full px-3 py-2 rounded-lg border border-admin-border bg-white text-admin-fg focus:outline-none focus:ring-2 focus:ring-admin-accent"
                          value={editRole}
                          onChange={(e) => setEditRole(e.target.value as InviteRole)}
                          disabled={saving}
                        >
                          <option value="guest">Guest</option>
                          <option value="sponsor">Principal Sponsor</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-admin-muted mb-1">Reserved Seats</label>
                        <input
                          type="number"
                          className="w-full px-3 py-2 rounded-lg border border-admin-border bg-white text-admin-fg focus:outline-none focus:ring-2 focus:ring-admin-accent"
                          value={editSeats}
                          onChange={(e) => setEditSeats(Math.max(1, Math.min(20, parseInt(e.target.value) || 1)))}
                          min={1}
                          max={20}
                          disabled={saving}
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-admin-muted mb-1">Named Guests</label>
                      <input
                        type="text"
                        className="w-full px-3 py-2 rounded-lg border border-admin-border bg-white text-admin-fg placeholder:text-admin-muted focus:outline-none focus:ring-2 focus:ring-admin-accent"
                        value={editGuestNames}
                        onChange={(e) => setEditGuestNames(e.target.value)}
                        placeholder="Comma-separated"
                        disabled={saving}
                      />
                    </div>
                    {editError && <p className="text-red-600 text-sm">{editError}</p>}
                    <div className="flex gap-2">
                      <AdminButton variant="primary" onClick={handleSaveEdit} disabled={saving} className="flex-1">
                        {saving ? "Saving..." : "Save"}
                      </AdminButton>
                      <AdminButton variant="secondary" onClick={() => setEditingId(null)} disabled={saving} className="flex-1">
                        Cancel
                      </AdminButton>
                    </div>
                  </article>
                );
              }

              return (
                <article
                  key={invite.id}
                  className={cn(
                    "bg-white border border-admin-border border-l-4 rounded-xl shadow-sm overflow-hidden",
                    !status ? "border-l-gray-300" : status.primaryAttending ? "border-l-emerald-500" : "border-l-red-400"
                  )}
                >
                  <div className="p-4">
                    <header className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <h4 className="text-base font-semibold text-admin-fg break-words">{invite.name}</h4>
                        {invite.guestNames && invite.guestNames.length > 0 && (
                          <p className="text-sm text-admin-muted break-words">with {invite.guestNames.join(", ")}</p>
                        )}
                      </div>
                      <InviteStatusBadge status={status} reservedSeats={invite.reservedSeats} />
                    </header>
                    <div className="mt-3 flex items-center gap-2 text-sm text-admin-muted">
                      <RoleBadge role={invite.role} />
                      <span aria-hidden>•</span>
                      <span>
                        <span className="font-semibold text-admin-fg">{invite.reservedSeats}</span>{" "}
                        {invite.reservedSeats === 1 ? "seat" : "seats"}
                      </span>
                    </div>
                  </div>
                  <div className="grid grid-cols-3 border-t border-admin-border divide-x divide-admin-border text-sm font-medium">
                    <button onClick={() => setQrInvite(invite)} className="py-2.5 text-admin-accent active:bg-gray-50">
                      QR Code
                    </button>
                    <button onClick={() => handleStartEdit(invite)} className="py-2.5 text-admin-accent active:bg-gray-50">
                      Edit
                    </button>
                    <button
                      onClick={() => handleDelete(invite.id)}
                      disabled={deletingId === invite.id}
                      className="py-2.5 text-red-600 active:bg-red-50 disabled:opacity-50"
                    >
                      {deletingId === invite.id ? "Deleting..." : "Delete"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        <div className="hidden md:block overflow-x-auto rounded-lg border border-admin-border">
          <table className="w-full">
            <thead className="bg-gray-50">
              <tr>
                <SortableHeader label="Name" sortKey="name" sort={sort} onSort={handleSort} className="text-left" />
                <SortableHeader label="Type" sortKey="role" sort={sort} onSort={handleSort} className="text-center" />
                <SortableHeader label="Reserved Seats" sortKey="reservedSeats" sort={sort} onSort={handleSort} className="text-center" />
                <SortableHeader label="RSVP Status" sortKey="status" sort={sort} onSort={handleSort} className="text-center" />
                <th className="text-right px-4 py-3 text-sm font-semibold text-admin-fg">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-admin-border">
              {sortedInvites.map((invite) => {
                const status = rsvpStatus[invite.id];
                const isEditing = editingId === invite.id;

                return (
                  <tr key={invite.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 text-admin-fg">
                      {isEditing ? (
                        <input
                          type="text"
                          className="w-full px-2 py-1 rounded border border-admin-border bg-white text-admin-fg focus:outline-none focus:ring-2 focus:ring-admin-accent"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          disabled={saving}
                        />
                      ) : (
                        invite.name
                      )}
                      {isEditing ? (
                        <input
                          type="text"
                          className="mt-2 w-full px-2 py-1 rounded border border-admin-border bg-white text-sm text-admin-fg placeholder:text-admin-muted focus:outline-none focus:ring-2 focus:ring-admin-accent"
                          value={editGuestNames}
                          onChange={(e) => setEditGuestNames(e.target.value)}
                          placeholder="Named guests, comma-separated"
                          disabled={saving}
                        />
                      ) : (
                        invite.guestNames && invite.guestNames.length > 0 && (
                          <div className="text-sm text-admin-muted">with {invite.guestNames.join(", ")}</div>
                        )
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      {isEditing ? (
                        <select
                          className="px-2 py-1 rounded border border-admin-border bg-white text-admin-fg focus:outline-none focus:ring-2 focus:ring-admin-accent"
                          value={editRole}
                          onChange={(e) => setEditRole(e.target.value as InviteRole)}
                          disabled={saving}
                        >
                          <option value="guest">Guest</option>
                          <option value="sponsor">Principal Sponsor</option>
                        </select>
                      ) : (
                        <RoleBadge role={invite.role} />
                      )}
                    </td>
                    <td className="px-4 py-3 text-center text-admin-fg">
                      {isEditing ? (
                        <input
                          type="number"
                          className="w-20 px-2 py-1 rounded border border-admin-border bg-white text-admin-fg text-center focus:outline-none focus:ring-2 focus:ring-admin-accent"
                          value={editSeats}
                          onChange={(e) => setEditSeats(Math.max(1, Math.min(20, parseInt(e.target.value) || 1)))}
                          min={1}
                          max={20}
                          disabled={saving}
                        />
                      ) : (
                        invite.reservedSeats
                      )}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <InviteStatusBadge status={status} reservedSeats={invite.reservedSeats} />
                    </td>
                    <td className="px-4 py-3 text-right">
                      {isEditing ? (
                        <div className="flex justify-end gap-2">
                          {editError && (
                            <span className="text-red-600 text-xs self-center mr-2">{editError}</span>
                          )}
                          <button
                            onClick={handleSaveEdit}
                            disabled={saving}
                            className="text-sm text-admin-accent hover:underline disabled:opacity-50"
                          >
                            {saving ? "Saving..." : "Save"}
                          </button>
                          <button
                            onClick={() => setEditingId(null)}
                            disabled={saving}
                            className="text-sm text-admin-muted hover:text-admin-fg"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setQrInvite(invite)}
                            className="text-sm text-admin-accent hover:underline"
                          >
                            QR
                          </button>
                          <button
                            onClick={() => handleStartEdit(invite)}
                            className="text-sm text-admin-accent hover:underline"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => handleDelete(invite.id)}
                            disabled={deletingId === invite.id}
                            className="text-sm text-red-600 hover:underline disabled:opacity-50"
                          >
                            {deletingId === invite.id ? "Deleting..." : "Delete"}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        </>
      )}

      {qrInvite &&<InviteQrDialog invite={qrInvite} onClose={() => setQrInvite(null)} />}
    </div>
  );
}

function AdminInput({
  label,
  helper,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; helper?: string }) {
  return (
    <div>
      <label className="block text-sm font-medium text-admin-fg mb-1.5">
        {label}
      </label>
      <input
        {...props}
        className="w-full px-4 py-2.5 rounded-lg border border-admin-border bg-white text-admin-fg placeholder:text-admin-muted focus:outline-none focus:ring-2 focus:ring-admin-accent focus:border-transparent transition-all disabled:bg-gray-100 disabled:cursor-not-allowed"
      />
      {helper && <p className="text-xs text-admin-muted mt-1">{helper}</p>}
    </div>
  );
}

function AdminButton({
  variant = "primary",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "danger" }) {
  return (
    <button
      {...props}
      className={cn(
        "px-4 py-2 rounded-lg font-medium transition-all disabled:opacity-50 disabled:cursor-not-allowed",
        variant === "primary" && "bg-admin-accent text-white hover:bg-teal-800",
        variant === "secondary" && "bg-white border border-admin-border text-admin-fg hover:bg-gray-50",
        variant === "danger" && "bg-red-600 text-white hover:bg-red-700",
        className
      )}
    />
  );
}

function WeddingEditor({
  wedding,
  onSave,
}: {
  wedding: Wedding;
  onSave: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [formData, setFormData] = useState({
    coupleNames: wedding.coupleNames,
    ceremonyVenue: wedding.ceremonyVenue ?? "",
    ceremonyAddress: wedding.ceremonyAddress ?? "",
    venue: wedding.venue,
    venueAddress: wedding.venueAddress,
    rsvpDeadline: wedding.rsvpDeadline ?? "",
  });
  const [ownerEmailsText, setOwnerEmailsText] = useState(
    (wedding.ownerEmails ?? []).join(", ")
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setError(null);

    const ownerEmails = ownerEmailsText
      .split(/[,;\s]+/)
      .map((e) => e.trim())
      .filter((e) => e.length > 0);
    const invalid = ownerEmails.find((e) => !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(e));
    if (invalid) {
      setError(`"${invalid}" is not a valid email address.`);
      setSaving(false);
      return;
    }

    try {
      await updateWeddingDetails(wedding.id, { ...formData, ownerEmails });
      setEditing(false);
      onSave();
    } catch (err) {
      console.error("Save error:", err);
      setError("Failed to save changes. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (!editing) {
    return (
      <div>
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-lg font-semibold text-admin-fg">Wedding Details</h3>
          <AdminButton variant="secondary" onClick={() => setEditing(true)}>
            Edit
          </AdminButton>
        </div>
        <dl className="space-y-3">
          <div>
            <dt className="text-sm font-medium text-admin-muted">Couple Names</dt>
            <dd className="text-admin-fg">{wedding.coupleNames}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-admin-muted">Ceremony Venue</dt>
            <dd className="text-admin-fg">{wedding.ceremonyVenue || "Not set"}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-admin-muted">Ceremony Address</dt>
            <dd className="text-admin-fg">{wedding.ceremonyAddress || "Not set"}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-admin-muted">Reception Venue</dt>
            <dd className="text-admin-fg">{wedding.venue || "Not set"}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-admin-muted">Reception Address</dt>
            <dd className="text-admin-fg">{wedding.venueAddress || "Not set"}</dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-admin-muted">RSVP Deadline</dt>
            <dd className="text-admin-fg">
              {formatRsvpDeadline(wedding.rsvpDeadline) || "Not set"}
            </dd>
          </div>
          <div>
            <dt className="text-sm font-medium text-admin-muted">Owner Emails</dt>
            <dd className="text-admin-fg">{wedding.ownerEmails?.join(", ") || "None"}</dd>
          </div>
        </dl>
      </div>
    );
  }

  return (
    <div>
      <h3 className="text-lg font-semibold text-admin-fg mb-4">Edit Wedding Details</h3>

      <div className="space-y-4">
        <AdminInput
          label="Couple Names"
          type="text"
          value={formData.coupleNames}
          onChange={(e) => setFormData({ ...formData, coupleNames: e.target.value })}
          disabled={saving}
        />

        <AdminInput
          label="Ceremony Venue"
          type="text"
          value={formData.ceremonyVenue}
          onChange={(e) => setFormData({ ...formData, ceremonyVenue: e.target.value })}
          disabled={saving}
        />

        <AdminInput
          label="Ceremony Address"
          type="text"
          value={formData.ceremonyAddress}
          onChange={(e) => setFormData({ ...formData, ceremonyAddress: e.target.value })}
          disabled={saving}
        />

        <AdminInput
          label="Reception Venue"
          type="text"
          value={formData.venue}
          onChange={(e) => setFormData({ ...formData, venue: e.target.value })}
          disabled={saving}
        />

        <AdminInput
          label="Reception Address"
          type="text"
          value={formData.venueAddress}
          onChange={(e) => setFormData({ ...formData, venueAddress: e.target.value })}
          disabled={saving}
        />

        <AdminInput
          label="RSVP Deadline"
          type="date"
          value={formData.rsvpDeadline}
          onChange={(e) => setFormData({ ...formData, rsvpDeadline: e.target.value })}
          disabled={saving}
        />

        <AdminInput
          label="Owner Emails"
          type="text"
          value={ownerEmailsText}
          onChange={(e) => setOwnerEmailsText(e.target.value)}
          placeholder="alex@example.com, jamie@example.com"
          helper="Comma-separated. Each address gets an email for every new or updated RSVP, and guests' replies go to these addresses."
          disabled={saving}
        />

        {error && (
          <p className="text-red-600 text-sm bg-red-50 px-4 py-2 rounded-lg">
            {error}
          </p>
        )}

        <div className="flex gap-3 pt-2">
          <AdminButton variant="primary" onClick={handleSave} disabled={saving}>
            {saving ? "Saving..." : "Save Changes"}
          </AdminButton>
          <AdminButton variant="secondary" onClick={() => setEditing(false)} disabled={saving}>
            Cancel
          </AdminButton>
        </div>
      </div>
    </div>
  );
}

function AdminRegistration({ wedding }: { wedding: Wedding }) {
  const [email, setEmail] = useState("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ text: string; error?: boolean } | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    setSaving(true);
    const registered = email.trim().toLowerCase();
    const result = await registerAdmin(wedding.id, registered);
    setSaving(false);

    if (!result.success) {
      setNotice({ text: result.error || "Failed to register admin", error: true });
    } else if (result.alreadyAdmin) {
      setNotice({ text: `${registered} is already an admin.` });
    } else if (result.created) {
      setNotice({
        text: `${registered} is now an admin. They can sign in with the initial password configured for new admins and should change it right away.`,
      });
      setEmail("");
    } else {
      setNotice({ text: `${registered} already had an account and is now an admin. Their password is unchanged.` });
      setEmail("");
    }
  };

  return (
    <div className="max-w-md">
      <h3 className="text-lg font-semibold text-admin-fg mb-1">Register an admin</h3>
      <p className="text-sm text-admin-muted mb-4">
        Gives this email access to the dashboard. New accounts start with the initial password configured for new admins.
      </p>
      <form onSubmit={handleSubmit} className="space-y-4">
        <AdminInput
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          disabled={saving}
          required
          placeholder="someone@example.com"
        />
        <AdminButton type="submit" disabled={saving}>
          {saving ? "Registering..." : "Register admin"}
        </AdminButton>
      </form>
      {notice && (
        <p
          className={cn(
            "text-sm mt-4 px-4 py-2 rounded-lg",
            notice.error ? "text-red-600 bg-red-50" : "text-emerald-700 bg-emerald-50"
          )}
        >
          {notice.text}
        </p>
      )}
    </div>
  );
}

function Dashboard() {
  const { user, isSuperAdmin, superAdminLoading } = useAuth();
  const router = useRouter();
  const [wedding, setWedding] = useState<Wedding | null>(null);
  const [rsvps, setRsvps] = useState<InviteRsvp[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingRsvps, setLoadingRsvps] = useState(false);
  const [activeTab, setActiveTab] = useState<"rsvps" | "invites" | "details" | "admins">("rsvps");

  useEffect(() => {
    async function fetchWedding() {
      if (!user || superAdminLoading) return;

      try {
        setWedding(await getManagedWedding(user.uid, isSuperAdmin));
      } catch (error) {
        console.error("Error fetching wedding:", error);
      } finally {
        setLoading(false);
      }
    }

    fetchWedding();
  }, [user, isSuperAdmin, superAdminLoading]);

  const weddingId = wedding?.id;
  useEffect(() => {
    async function fetchRsvps() {
      if (!weddingId) return;

      setLoadingRsvps(true);
      try {
        const [weddingRsvps, weddingInvites] = await Promise.all([
          getRsvpsForWedding(weddingId),
          getInvitesForWedding(weddingId).catch((error) => {
            console.error("Error fetching invites:", error);
            return [] as Invite[];
          }),
        ]);
        setRsvps(weddingRsvps);
        setInvites(weddingInvites);
      } catch (error) {
        console.error("Error fetching RSVPs:", error);
      } finally {
        setLoadingRsvps(false);
      }
    }

    fetchRsvps();
  }, [weddingId]);

  const handleSignOut = async () => {
    await signOut();
    router.push("/admin");
  };

  const refreshWedding = async () => {
    if (!user) return;
    setWedding(await getManagedWedding(user.uid, isSuperAdmin));
  };

  if (loading || superAdminLoading) {
    return (
      <div className="bg-white border border-admin-border rounded-xl p-8 text-center shadow-sm">
        <div className="animate-pulse flex flex-col items-center">
          <div className="h-8 w-8 border-2 border-admin-accent border-t-transparent rounded-full animate-spin mb-4"></div>
          <p className="text-admin-muted">Loading...</p>
        </div>
      </div>
    );
  }

  if (!wedding) {
    return (
      <div className="bg-white border border-admin-border rounded-xl p-8 text-center shadow-sm">
        <h2 className="text-xl font-semibold text-admin-fg mb-2">No access</h2>
        <p className="text-admin-muted mb-6">
          This account isn&apos;t an owner of the wedding.
        </p>
        <AdminButton variant="secondary" onClick={handleSignOut}>
          Sign Out
        </AdminButton>
      </div>
    );
  }

  const tabs = [
    { id: "rsvps", label: "RSVPs" },
    { id: "invites", label: "Invites" },
    { id: "details", label: "Edit Details" },
    ...(isSuperAdmin ? [{ id: "admins" as const, label: "Admins" }] : []),
  ] as const;

  return (
    <div>
      <DashboardHeader
        title={wedding.coupleNames}
        email={user?.email}
        onSignOut={handleSignOut}
      />

      <div className="flex gap-2 mb-6 flex-wrap">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            className={cn(
              "px-4 py-2 rounded-lg font-medium transition-all",
              activeTab === tab.id
                ? "bg-admin-accent text-white"
                : "bg-white border border-admin-border text-admin-fg hover:bg-gray-50"
            )}
            onClick={() => setActiveTab(tab.id)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-admin-border rounded-xl p-6 shadow-sm">
        {activeTab === "rsvps" ? (
          loadingRsvps ? (
            <div className="flex items-center justify-center py-8">
              <div className="h-6 w-6 border-2 border-admin-accent border-t-transparent rounded-full animate-spin"></div>
              <span className="ml-3 text-admin-muted">Loading RSVPs...</span>
            </div>
          ) : (
            <RsvpList rsvps={rsvps} invites={invites} />
          )
        ) : activeTab === "invites" ? (
          <InviteManager wedding={wedding} />
        ) : activeTab === "admins" ? (
          <AdminRegistration wedding={wedding} />
        ) : (
          <WeddingEditor wedding={wedding} onSave={refreshWedding} />
        )}
      </div>
    </div>
  );
}

function DashboardHeader({
  title,
  email,
  onSignOut,
}: {
  title: string;
  email?: string | null;
  onSignOut: () => void;
}) {
  const [changingPassword, setChangingPassword] = useState(false);

  return (
    <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
      <div>
        <h2 className="text-2xl font-semibold text-admin-fg">{title}</h2>
        {email && <p className="text-admin-muted text-sm">{email}</p>}
      </div>
      <div className="flex gap-2">
        <AdminButton variant="secondary" onClick={() => setChangingPassword(true)}>
          Change Password
        </AdminButton>
        <AdminButton variant="secondary" onClick={onSignOut}>
          Sign Out
        </AdminButton>
      </div>
      {changingPassword && <ChangePasswordDialog onClose={() => setChangingPassword(false)} />}
    </div>
  );
}

export default function AdminPage() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="bg-white border border-admin-border rounded-xl p-8 text-center shadow-sm">
          <div className="h-8 w-8 border-2 border-admin-accent border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-admin-muted">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-admin-fg">Wedding Admin</h1>
      </div>

      {user ? <Dashboard /> : <LoginForm />}
    </div>
  );
}
