import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { addFavorite, getFavorites, removeFavorite } from "../services/api";
import { useAuth } from "./AuthContext";

interface FavoritesContextValue {
  ids: number[];
  isFavorite: (teamId: number) => boolean;
  toggle: (teamId: number) => Promise<void>;
}

const FavoritesContext = createContext<FavoritesContextValue | null>(null);

export function FavoritesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [ids, setIds] = useState<number[]>([]);

  // при входе загружаем избранное, при выходе очищаем
  useEffect(() => {
    if (!user) {
      setIds([]);
      return;
    }

    let cancelled = false;
    getFavorites()
      .then((list) => {
        if (!cancelled) setIds(list);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [user]);

  const toggle = useCallback(
    async (teamId: number) => {
      const had = ids.includes(teamId);

      // сразу обновляем интерфейс, при ошибке откатываем
      setIds((prev) => (had ? prev.filter((id) => id !== teamId) : [...prev, teamId]));

      try {
        if (had) await removeFavorite(teamId);
        else await addFavorite(teamId);
      } catch {
        setIds((prev) =>
          had ? [...prev.filter((id) => id !== teamId), teamId] : prev.filter((id) => id !== teamId)
        );
      }
    },
    [ids]
  );

  const value = useMemo(
    () => ({ ids, isFavorite: (teamId: number) => ids.includes(teamId), toggle }),
    [ids, toggle]
  );

  return <FavoritesContext.Provider value={value}>{children}</FavoritesContext.Provider>;
}

export function useFavorites(): FavoritesContextValue {
  const context = useContext(FavoritesContext);
  if (!context) {
    throw new Error("useFavorites нужно использовать внутри FavoritesProvider");
  }
  return context;
}
