import { createContext, useContext, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { hasSession, login, logout, startAutoRefresh } from "@/lib/backend/session";

type IContextType = {
  isAuthenticated: boolean;
  signIn: (identifier: string, password: string) => Promise<void>;
  signOut: () => void;
};

const AuthContext = createContext<IContextType>({
  isAuthenticated: false,
  signIn: async () => {},
  signOut: () => {},
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [isAuthenticated, setIsAuthenticated] = useState(hasSession());

  // Private pages need a session; the token itself is checked by each API call.
  useEffect(() => {
    if (!isAuthenticated && location.pathname !== "/sign-in") navigate("/sign-in");
  }, [isAuthenticated, location.pathname, navigate]);

  useEffect(() => (isAuthenticated ? startAutoRefresh() : undefined), [isAuthenticated]);

  const value = {
    isAuthenticated,
    signIn: async (identifier: string, password: string) => {
      await login(identifier, password);
      setIsAuthenticated(true);
    },
    signOut: () => {
      setIsAuthenticated(false);
      logout();
    },
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useUserContext = () => useContext(AuthContext);
