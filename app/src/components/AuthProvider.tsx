"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from "react";
import { User } from "firebase/auth";
import { subscribeToAuthState, checkIsSuperAdmin } from "@/lib/auth";

interface AuthContextType {
  user: User | null;
  loading: boolean;
  isSuperAdmin: boolean;
  superAdminLoading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  isSuperAdmin: false,
  superAdminLoading: true,
});

export function useAuth() {
  return useContext(AuthContext);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [superAdminLoading, setSuperAdminLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = subscribeToAuthState(async (newUser) => {
      setUser(newUser);
      setLoading(false);
      
      if (newUser) {
        setSuperAdminLoading(true);
        const adminStatus = await checkIsSuperAdmin(newUser.uid);
        setIsSuperAdmin(adminStatus);
        setSuperAdminLoading(false);
      } else {
        setIsSuperAdmin(false);
        setSuperAdminLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, isSuperAdmin, superAdminLoading }}>
      {children}
    </AuthContext.Provider>
  );
}
