"use client";

import { ReactNode } from "react";
import { AuthProvider } from "@/components/AuthProvider";
import { AdminShell } from "@/components/shells/AdminShell";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <AdminShell>{children}</AdminShell>
    </AuthProvider>
  );
}
