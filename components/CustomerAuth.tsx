"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import {
  clearCustomerSession,
  customerToken,
  fetchCustomerMe,
  logoutCustomer,
  saveCustomerSession,
  type Customer,
  type CustomerSession,
} from "@/lib/api";

interface CustomerAuthValue {
  user: Customer | null;
  loading: boolean;
  setSession: (session: CustomerSession) => void;
  refresh: () => Promise<Customer | null>;
  signOut: () => Promise<void>;
  clearLocal: () => void;
}

const CustomerAuthContext = createContext<CustomerAuthValue | null>(null);

export function CustomerAuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    if (!customerToken()) {
      setUser(null);
      setLoading(false);
      return null;
    }
    try {
      const me = await fetchCustomerMe();
      setUser(me);
      return me;
    } catch {
      clearCustomerSession();
      setUser(null);
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const setSession = useCallback((session: CustomerSession) => {
    saveCustomerSession({ token: session.token, refreshToken: session.refreshToken });
    setUser(session.customer);
    setLoading(false);
  }, []);

  const clearLocal = useCallback(() => {
    clearCustomerSession();
    setUser(null);
  }, []);

  const signOut = useCallback(async () => {
    await logoutCustomer();
    if (user) {
      try {
        window.sessionStorage.removeItem(`lumticket-skip-password-${user.id}`);
      } catch {
        /* storage unavailable */
      }
    }
    clearLocal();
  }, [clearLocal, user]);

  const value = useMemo(
    () => ({ user, loading, setSession, refresh, signOut, clearLocal }),
    [user, loading, setSession, refresh, signOut, clearLocal],
  );

  return <CustomerAuthContext.Provider value={value}>{children}</CustomerAuthContext.Provider>;
}

export function useCustomerAuth() {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) throw new Error("useCustomerAuth must be used inside CustomerAuthProvider");
  return ctx;
}
