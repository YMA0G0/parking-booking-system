import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, tokenStore } from "../../shared/api";
import type { SessionUser } from "../../shared/types";

interface AuthState {
  user: SessionUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<SessionUser>;
  register: (name: string, email: string, password: string) => Promise<SessionUser>;
  logout: () => void;
}
const Ctx = createContext<AuthState | null>(null);
export const useAuth = () => {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth outside AuthProvider");
  return c;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!tokenStore.get()) { setLoading(false); return; }
    api<{ user: SessionUser }>("/auth/me")
      .then((r) => setUser(r.user))
      .catch(() => tokenStore.clear())
      .finally(() => setLoading(false));
  }, []);

  const finish = async (r: { token: string; user: SessionUser }) => {
    tokenStore.set(r.token);
    const me = await api<{ user: SessionUser }>("/auth/me");
    setUser(me.user);
    return me.user;
  };

  const value: AuthState = {
    user, loading,
    login: async (email, password) => finish(await api("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) })),
    register: async (name, email, password) => finish(await api("/auth/register", { method: "POST", body: JSON.stringify({ name, email, password }) })),
    logout: () => { tokenStore.clear(); setUser(null); },
  };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
