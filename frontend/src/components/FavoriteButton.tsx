import { Heart } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useFavorites } from "../context/FavoritesContext";

export default function FavoriteButton({ teamId }: { teamId: number }) {
  const { user } = useAuth();
  const { isFavorite, toggle } = useFavorites();
  const navigate = useNavigate();
  const location = useLocation();

  const active = isFavorite(teamId);

  function handleClick() {
    if (!user) {
      navigate("/login", { state: { from: location.pathname } });
      return;
    }
    toggle(teamId);
  }

  return (
    <button
      className={`favorite-button ${active ? "active" : ""}`}
      onClick={handleClick}
      aria-label={active ? "Убрать из избранного" : "Добавить в избранное"}
      title={user ? (active ? "Убрать из избранного" : "В избранное") : "Войдите, чтобы добавить"}
    >
      <Heart size={18} fill={active ? "currentColor" : "none"} />
    </button>
  );
}
