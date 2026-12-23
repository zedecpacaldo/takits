"use client";

import { useEffect, useState } from "react";
import { changePassword } from "@/lib/auth";

const MIN_LENGTH = 8;

const inputClasses =
  "w-full px-4 py-2.5 rounded-lg border border-admin-border bg-white text-admin-fg placeholder:text-admin-muted focus:outline-none focus:ring-2 focus:ring-admin-accent focus:border-transparent transition-all disabled:bg-gray-100 disabled:cursor-not-allowed";

export function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < MIN_LENGTH) {
      setError(`New password must be at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError("New passwords don't match.");
      return;
    }
    if (newPassword === currentPassword) {
      setError("New password must be different from the current one.");
      return;
    }

    setSaving(true);
    const result = await changePassword(currentPassword, newPassword);
    setSaving(false);
    if (result.error) {
      setError(result.error);
    } else {
      setDone(true);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Change password"
    >
      <div
        className="w-full max-w-sm rounded-xl bg-white p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between mb-4">
          <h3 className="text-lg font-semibold text-admin-fg">Change password</h3>
          <button
            onClick={onClose}
            className="text-admin-muted hover:text-admin-fg text-xl leading-none ml-4"
            aria-label="Close"
          >
            ×
          </button>
        </div>

        {done ? (
          <>
            <p className="text-sm text-emerald-700 bg-emerald-50 px-4 py-2 rounded-lg">
              Password changed. Use the new one next time you sign in.
            </p>
            <button
              onClick={onClose}
              className="w-full mt-4 px-4 py-2 rounded-lg font-medium transition-all bg-admin-accent text-white hover:bg-teal-800"
            >
              Done
            </button>
          </>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="current-password" className="block text-sm font-medium text-admin-fg mb-1.5">
                Current password
              </label>
              <input
                type="password"
                id="current-password"
                autoComplete="current-password"
                className={inputClasses}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                disabled={saving}
                required
                autoFocus
              />
            </div>
            <div>
              <label htmlFor="new-password" className="block text-sm font-medium text-admin-fg mb-1.5">
                New password
              </label>
              <input
                type="password"
                id="new-password"
                autoComplete="new-password"
                className={inputClasses}
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                disabled={saving}
                required
                minLength={MIN_LENGTH}
              />
              <p className="text-xs text-admin-muted mt-1">At least {MIN_LENGTH} characters.</p>
            </div>
            <div>
              <label htmlFor="confirm-password" className="block text-sm font-medium text-admin-fg mb-1.5">
                Confirm new password
              </label>
              <input
                type="password"
                id="confirm-password"
                autoComplete="new-password"
                className={inputClasses}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                disabled={saving}
                required
              />
            </div>

            {error && <p className="text-red-600 text-sm bg-red-50 px-4 py-2 rounded-lg">{error}</p>}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={saving}
                className="px-4 py-2 rounded-lg font-medium transition-all bg-white border border-admin-border text-admin-fg hover:bg-gray-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-lg font-medium transition-all bg-admin-accent text-white hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? "Saving..." : "Change password"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
