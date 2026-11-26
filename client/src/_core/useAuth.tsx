import { createContext, useContext, useMemo, type ReactNode } from "react";
import { trpc } from "./trpc";
import { requestStorageAccessIfEmbedded } from "./storage-access";

// Frontend auth seam. DAYGRID signs in with a username and password only — the
// server maps the username to an internal identity, so the browser never sees
// or sends an email address. Pages consume `useAuth()` and never touch the
// session mechanism itself.
export interface DaygridUser {
  id: string;
  username: string;
  fullName: string;
  role: string;
}

interface AuthContextValue {
  user: DaygridUser | null;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const utils = trpc.useUtils();
  const me = trpc.auth.me.useQuery();
  const loginM = trpc.auth.login.useMutation();
  const logoutM = trpc.auth.logout.useMutation();

  const value = useMemo<AuthContextValue>(
    () => ({
      user: (me.data as DaygridUser | null) ?? null,
      isLoading: me.isLoading,
      login: async (username, password) => {
        await requestStorageAccessIfEmbedded();
        await loginM.mutateAsync({ username, password });
        await utils.auth.me.invalidate();
      },
      logout: async () => {
        await requestStorageAccessIfEmbedded();
        await logoutM.mutateAsync();
        await utils.auth.me.invalidate();
      },
      refresh: async () => {
        await utils.auth.me.invalidate();
      },
    }),
    [me.data, me.isLoading, loginM, logoutM, utils],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within <AuthProvider>");
  return ctx;
}
