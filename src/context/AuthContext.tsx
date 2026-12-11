import { doc, onSnapshot } from "firebase/firestore";
import { createContext, ReactNode, useContext, useEffect, useMemo, useState } from "react";
import type { User } from "firebase/auth";
import {
  sendPasswordReset,
  signInWithEmail,
  signOutUser,
  subscribeToAuthState
} from "../lib/auth";
import { firestoreDb, isFirebaseConfigured } from "../lib/firebase";
import type { SystemUser } from "../types";

type AuthContextValue = {
  authUser: User | null;
  profile: SystemUser | null;
  role: SystemUser["role"] | null;
  loading: boolean;
  isAuthenticated: boolean;
  isDemo: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  demoLogin: () => void;
  resetPassword: (email: string) => Promise<void>;
};

const demoProfile: SystemUser = {
  uid: "demo-admin",
  nombre: "Richard",
  email: "demo@nextglass.com",
  role: "admin",
  active: true,
  assignedWorkIds: [],
  createdAt: "2026-06-01T00:00:00.000Z",
  createdBy: "demo"
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<SystemUser | null>(null);
  const [loading, setLoading] = useState(true);
  const firebaseReady = isFirebaseConfigured();
  const demoAllowed = !import.meta.env.PROD || !firebaseReady;

  useEffect(() => {
    let stopProfile: (() => void) | undefined;
    const stopAuth = subscribeToAuthState(user => {
      stopProfile?.();
      stopProfile = undefined;
      setAuthUser(user);

      if (!user || !firestoreDb) {
        const demoSession = localStorage.getItem("next-control-demo-session") === "true";
        setProfile(demoSession && demoAllowed ? demoProfile : null);
        setLoading(false);
        return;
      }

      setProfile(null);
      setLoading(true);
      let hadProfile = false;
      stopProfile = onSnapshot(doc(firestoreDb, "users", user.uid), snapshot => {
        const current = snapshot.exists() ? { ...snapshot.data(), uid: snapshot.id } as SystemUser : null;
        if (current?.active === false || (!current && hadProfile && !snapshot.metadata.fromCache)) {
          setProfile(null);
          setLoading(false);
          void signOutUser().catch(console.error);
          return;
        }
        hadProfile ||= Boolean(current);
        setProfile(current);
        setLoading(false);
      }, error => {
        console.error("No se pudo cargar el perfil del usuario autenticado.", error);
        setProfile(null);
        setLoading(false);
      });
    });

    return () => {
      stopAuth();
      stopProfile?.();
    };
  }, [demoAllowed]);

  const value = useMemo<AuthContextValue>(() => ({
    authUser,
    profile,
    role: profile?.role ?? null,
    loading,
    isAuthenticated: Boolean(authUser || profile),
    isDemo: profile?.uid === "demo-admin",
    login: async (email, password) => {
      localStorage.removeItem("next-control-demo-session");
      await signInWithEmail(email, password);
    },
    logout: async () => {
      localStorage.removeItem("next-control-demo-session");
      setProfile(null);
      await signOutUser();
    },
    demoLogin: () => {
      if (!demoAllowed) return;
      localStorage.setItem("next-control-demo-session", "true");
      setProfile(demoProfile);
    },
    resetPassword: sendPasswordReset
  }), [authUser, demoAllowed, loading, profile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth debe usarse dentro de AuthProvider.");
  }
  return context;
}
