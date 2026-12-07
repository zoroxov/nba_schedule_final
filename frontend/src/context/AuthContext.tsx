import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  getMe,
  getToken,
  loginUser,
  registerUser,
  setToken,
  type User,
} from "../services/api";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  login: (login: string, password: string) => Promise<void>;
  register: (username: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // при загрузке сайта восстанавливаем вход по сохранённому токену
  useEffect(() => {
    if (!getToken()) {
      setLoading(false);
      return;
    }

    getMe()
      .then(setUser)
      .catch(() => setToken(null))
      .finally(() => setLoading(false));
  }, []);

  const login = useCallback(async (loginValue: string, password: string) => {
    const result = await loginUser({ login: loginValue, password });
    setToken(result.access_token);
    setUser(result.user);
  }, []);

  const register = useCallback(
    async (username: string, email: string, password: string) => {
      const result = await registerUser({ username, email, password });
      setToken(result.access_token);
      setUser(result.user);
    },
    []
  );

  const logout = useCallback(() => {
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({ user, loading, login, register, logout }),
    [user, loading, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth нужно использовать внутри AuthProvider");
  }
  return context;
}
