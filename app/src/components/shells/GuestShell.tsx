"use client";

export function GuestShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative min-h-dvh overflow-x-hidden bg-romantic-cream font-display text-[1.25rem] font-medium text-romantic-ink">
      <div className="relative z-10">{children}</div>
    </div>
  );
}
