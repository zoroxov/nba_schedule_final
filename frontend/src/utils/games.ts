import type { Game } from "../services/api";

/** Дата в формате YYYY-MM-DD по локальному времени (без сдвига UTC). */
export function formatISO(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** Разбор "YYYY-MM-DD" как локальной даты. */
export function parseISODate(value: string): Date {
  const [y, m, d] = value.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function isFinished(game: Game): boolean {
  return game.status_state === "final" || /final/i.test(game.status);
}

/** У несыгранных матчей в status лежит время начала в формате ISO. */
export function isScheduled(game: Game): boolean {
  return !isFinished(game) && /^\d{4}-\d{2}-\d{2}T/.test(game.status);
}

export function statusLabel(game: Game): string {
  if (isFinished(game)) return game.status || "Final";
  if (isScheduled(game)) {
    return new Date(game.status).toLocaleTimeString("ru-RU", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }
  return game.status || "Запланирован";
}

export function sortKey(game: Game): number {
  return new Date(game.datetime ?? game.date).getTime();
}