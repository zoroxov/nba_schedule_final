import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Ban,
  CircleAlert,
  CircleCheck,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import {
  adminClearCache,
  adminDeleteUser,
  adminGetStats,
  adminGetUsers,
  adminUpdateUser,
  getTeams,
  type AdminStats,
  type Team,
  type User,
} from "../services/api";
import { useAuth } from "../context/AuthContext";

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : "Неизвестная ошибка";
}

export default function AdminPage() {
  const { user: me } = useAuth();

  const [stats, setStats] = useState<AdminStats | null>(null);
  const [users, setUsers] = useState<User[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadStats = useCallback(() => {
    adminGetStats().then(setStats).catch((err) => setError(errorText(err)));
  }, []);

  useEffect(() => {
    loadStats();
    getTeams().then(setTeams).catch(() => {});
  }, [loadStats]);

  // поиск пользователей с небольшой задержкой после ввода
  useEffect(() => {
    const timer = setTimeout(() => {
      adminGetUsers(search.trim())
        .then(setUsers)
        .catch((err) => setError(errorText(err)))
        .finally(() => setLoading(false));
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const teamNames = useMemo(() => {
    const map = new Map<number, string>();
    teams.forEach((team) => map.set(team.id, team.full_name));
    return map;
  }, [teams]);

  async function update(target: User, changes: { role?: "user" | "admin"; is_active?: boolean }) {
    setError("");
    setNotice("");
    setBusyId(target.id);
    try {
      const updated = await adminUpdateUser(target.id, changes);
      setUsers((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      loadStats();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(target: User) {
    if (!window.confirm(`Удалить пользователя «${target.username}» вместе с его избранным?`)) return;

    setError("");
    setNotice("");
    setBusyId(target.id);
    try {
      await adminDeleteUser(target.id);
      setUsers((prev) => prev.filter((u) => u.id !== target.id));
      loadStats();
      setNotice(`Пользователь «${target.username}» удалён.`);
    } catch (err) {
      setError(errorText(err));
    } finally {
      setBusyId(null);
    }
  }

  async function clearCache() {
    setError("");
    setNotice("");
    try {
      await adminClearCache();
      setNotice("Кэш матчей, команд и таблицы очищен. Данные загрузятся заново при следующем открытии страниц.");
    } catch (err) {
      setError(errorText(err));
    }
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div className="eyebrow">УПРАВЛЕНИЕ</div>
        <h1>Админ-<span>панель</span></h1>
        <p>Пользователи, статистика и обслуживание сервиса.</p>
      </div>

      {error && <div className="message-card error-message"><CircleAlert size={20} /> {error}</div>}
      {notice && <div className="message-card notice-message"><CircleCheck size={20} /> {notice}</div>}

      <div className="admin-stats">
        <div className="stat-card">
          <div className="stat-label">ПОЛЬЗОВАТЕЛЕЙ</div>
          <div className="stat-value">{stats?.users_total ?? "…"}</div>
          <div className="stat-note">Активных: {stats?.users_active ?? "…"}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">АДМИНИСТРАТОРОВ</div>
          <div className="stat-value">{stats?.admins ?? "…"}</div>
          <div className="stat-note">С правами управления</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">НОВЫХ ЗА 7 ДНЕЙ</div>
          <div className="stat-value">{stats?.new_users_7d ?? "…"}</div>
          <div className="stat-note">Регистрации</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">ИЗБРАННЫХ КОМАНД</div>
          <div className="stat-value">{stats?.favorites_total ?? "…"}</div>
          <div className="stat-note">Всего у всех пользователей</div>
        </div>
      </div>

      <div className="admin-grid">
        <section className="admin-panel">
          <h2>Популярные команды</h2>
          {stats && stats.top_teams.length === 0 && (
            <p className="admin-muted">Пока никто не добавлял команды в избранное.</p>
          )}
          <ol className="top-teams">
            {stats?.top_teams.map((item) => (
              <li key={item.team_id}>
                <span>{teamNames.get(item.team_id) ?? `Команда #${item.team_id}`}</span>
                <strong>{item.count}</strong>
              </li>
            ))}
          </ol>
        </section>

        <section className="admin-panel">
          <h2>Обслуживание</h2>
          <p className="admin-muted">
            Сброс кэша заставит сервис заново запросить матчи и команды у внешнего API.
            Используйте, если данные на сайте выглядят устаревшими.
          </p>
          <button className="header-button" onClick={clearCache}>
            <RefreshCw size={16} /> <span>Очистить кэш</span>
          </button>
        </section>
      </div>

      <section className="section">
        <div className="section-heading">
          <h2><ShieldCheck size={22} /> Пользователи</h2>
          <span className="count-pill">{users.length}</span>
        </div>

        <label className="search-field">
          <Search size={19} />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по имени или email..."
          />
        </label>

        {loading && <div className="message-card">Загружаем пользователей…</div>}

        {!loading && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Пользователь</th>
                  <th>Email</th>
                  <th>Роль</th>
                  <th>Статус</th>
                  <th>Регистрация</th>
                  <th>Действия</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const isMe = u.id === me?.id;
                  const busy = busyId === u.id;

                  return (
                    <tr key={u.id} className={u.is_active ? "" : "blocked"}>
                      <td>
                        <strong>{u.username}</strong>
                        {isMe && <em className="me-tag">ВЫ</em>}
                      </td>
                      <td>{u.email}</td>
                      <td>
                        <select
                          className="role-select"
                          value={u.role}
                          disabled={isMe || busy}
                          onChange={(e) => update(u, { role: e.target.value as "user" | "admin" })}
                        >
                          <option value="user">user</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td>
                        <span className={u.is_active ? "status-ok" : "status-blocked"}>
                          {u.is_active ? "Активен" : "Заблокирован"}
                        </span>
                      </td>
                      <td>{new Date(u.created_at).toLocaleDateString("ru-RU")}</td>
                      <td>
                        <div className="row-actions">
                          <button
                            className="icon-action"
                            disabled={isMe || busy}
                            onClick={() => update(u, { is_active: !u.is_active })}
                            title={u.is_active ? "Заблокировать" : "Разблокировать"}
                          >
                            {u.is_active ? <Ban size={16} /> : <CircleCheck size={16} />}
                          </button>
                          <button
                            className="icon-action danger"
                            disabled={isMe || busy}
                            onClick={() => remove(u)}
                            title="Удалить"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {users.length === 0 && (
                  <tr>
                    <td colSpan={6} className="admin-muted">Пользователи не найдены.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
