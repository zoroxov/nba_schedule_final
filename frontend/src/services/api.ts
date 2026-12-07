const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";
const TOKEN_KEY = "nba_token";

/* ---------- Токен ---------- */
export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* localStorage недоступен — игнорируем */
  }
}

/* ---------- Типы ---------- */
export interface Team {
  id: number;
  conference: string;
  division: string;
  city: string;
  name: string;
  full_name: string;
  abbreviation: string;
}

export interface Game {
  id: number;
  date: string;
  datetime?: string | null;
  season?: number;
  status: string;
  status_state?: string | null;
  postseason?: boolean;
  home_team: Team;
  visitor_team: Team;
  home_team_score: number;
  visitor_team_score: number;
}

export interface GamesParams {
  start_date?: string; // YYYY-MM-DD
  end_date?: string; // YYYY-MM-DD
  per_page?: number;
}

export interface User {
  id: number;
  username: string;
  email: string;
  role: string;
  is_active: boolean;
  created_at: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
  user: User;
}

/* ---------- Запросы ---------- */
export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function errorMessage(response: Response): Promise<string> {
  try {
    const body = await response.json();
    const detail = body?.detail;

    if (typeof detail === "string") return detail;

    if (Array.isArray(detail) && detail.length > 0) {
      const msg = String(detail[0]?.msg ?? "");
      return msg.replace(/^Value error,\s*/, "") || "Некорректные данные";
    }
  } catch {
    /* тело не JSON */
  }
  return `Ошибка API: ${response.status}`;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const token = getToken();

  if (token) headers.set("Authorization", `Bearer ${token}`);
  if (options.body) headers.set("Content-Type", "application/json");

  const response = await fetch(`${API_URL}${path}`, { ...options, headers });

  if (!response.ok) {
    throw new ApiError(await errorMessage(response), response.status);
  }

  return response.json() as Promise<T>;
}

/* ---------- Команды и матчи ---------- */
export async function getTeams(): Promise<Team[]> {
  const result = await request<{ data: Team[] }>("/api/teams");
  // API отдаёт и расформированные клубы (без конференции) — оставляем действующие
  return result.data.filter((team) => team.conference.trim() !== "");
}

export async function getGames(params: GamesParams = {}): Promise<Game[]> {
  const query = new URLSearchParams();
  if (params.start_date) query.set("start_date", params.start_date);
  if (params.end_date) query.set("end_date", params.end_date);
  query.set("per_page", String(params.per_page ?? 100));

  const result = await request<{ data: Game[] }>(`/api/games?${query.toString()}`);
  return result.data;
}

/* ---------- Авторизация ---------- */
export function registerUser(data: {
  username: string;
  email: string;
  password: string;
}): Promise<TokenResponse> {
  return request<TokenResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function loginUser(data: {
  login: string;
  password: string;
}): Promise<TokenResponse> {
  return request<TokenResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(data),
  });
}

export function getMe(): Promise<User> {
  return request<User>("/api/auth/me");
}

/* ---------- Избранное ---------- */
export async function getFavorites(): Promise<number[]> {
  const result = await request<{ data: number[] }>("/api/favorites");
  return result.data;
}

export function addFavorite(teamId: number): Promise<unknown> {
  return request(`/api/favorites/${teamId}`, { method: "POST" });
}

export function removeFavorite(teamId: number): Promise<unknown> {
  return request(`/api/favorites/${teamId}`, { method: "DELETE" });
}

/* ---------- Турнирная таблица ---------- */
export interface StandingRow {
  rank: number;
  team: Team;
  wins: number;
  losses: number;
  pct: number;
  gb: number;
  last10: string;
}

export interface Standings {
  season: number;
  updated_at: string;
  games_counted: number;
  conferences: Record<"East" | "West", StandingRow[]>;
}

export function getStandings(): Promise<Standings> {
  return request<Standings>("/api/standings");
}

/* ---------- Админ-панель ---------- */
export interface AdminStats {
  users_total: number;
  users_active: number;
  admins: number;
  new_users_7d: number;
  favorites_total: number;
  top_teams: { team_id: number; count: number }[];
}

export function adminGetStats(): Promise<AdminStats> {
  return request<AdminStats>("/api/admin/stats");
}

export async function adminGetUsers(search = ""): Promise<User[]> {
  const result = await request<{ data: User[] }>(
    `/api/admin/users?search=${encodeURIComponent(search)}`
  );
  return result.data;
}

export function adminUpdateUser(
  id: number,
  changes: { role?: "user" | "admin"; is_active?: boolean }
): Promise<User> {
  return request<User>(`/api/admin/users/${id}`, {
    method: "PATCH",
    body: JSON.stringify(changes),
  });
}

export function adminDeleteUser(id: number): Promise<unknown> {
  return request(`/api/admin/users/${id}`, { method: "DELETE" });
}

export function adminClearCache(): Promise<unknown> {
  return request("/api/admin/cache/clear", { method: "POST" });
}

/* ---------- Игроки ---------- */
export interface Player {
  id: number;
  first_name: string;
  last_name: string;
  position: string | null;
  height: string | null;
  weight: string | null;
  jersey_number: string | null;
  college: string | null;
  country: string | null;
  draft_year: number | null;
  draft_round: number | null;
  draft_number: number | null;
  team: Team | null;
}

export interface PlayersParams {
  search?: string;
  team_id?: number;
  cursor?: number;
  per_page?: number;
}

export interface PlayersResponse {
  data: Player[];
  meta?: { next_cursor?: number | null; per_page?: number };
}

export function getPlayers(params: PlayersParams = {}): Promise<PlayersResponse> {
  const query = new URLSearchParams();
  if (params.search) query.set("search", params.search);
  if (params.team_id !== undefined) query.set("team_id", String(params.team_id));
  if (params.cursor !== undefined) query.set("cursor", String(params.cursor));
  query.set("per_page", String(params.per_page ?? 50));

  return request<PlayersResponse>(`/api/players?${query.toString()}`);
}

export interface RosterPlayer {
  id: string;
  full_name: string;
  first_name: string;
  last_name: string;
  jersey: string | null;
  position: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  age: number | null;
  birth_country: string | null;
  college: string | null;
  experience_years: number | null;
  headshot: string | null;
  injury: string | null;
}

export interface RosterResponse {
  team: Team;
  source: string;
  fetched_at: string;
  data: RosterPlayer[];
}

export function getRoster(teamId: number): Promise<RosterResponse> {
  return request<RosterResponse>(`/api/players/roster/${teamId}`);
}
