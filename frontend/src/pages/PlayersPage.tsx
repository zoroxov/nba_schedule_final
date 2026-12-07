import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { CircleAlert, Search, UserRound } from "lucide-react";
import {
  getPlayers,
  getRoster,
  getTeams,
  type Player,
  type RosterPlayer,
  type Team,
} from "../services/api";

const PAGE_SIZE = 100;

type Position = "all" | "G" | "F" | "C";
type SortMode = "number" | "name" | "age" | "height" | "draft";

const POSITIONS: { id: Position; label: string }[] = [
  { id: "all", label: "Все позиции" },
  { id: "G", label: "Защитники (G)" },
  { id: "F", label: "Форварды (F)" },
  { id: "C", label: "Центровые (C)" },
];

const SORT_LABELS: Record<SortMode, string> = {
  number: "По номеру",
  name: "По фамилии",
  age: "По возрасту (младшие сверху)",
  height: "По росту (высокие сверху)",
  draft: "По году драфта (новые сверху)",
};

interface PlayerView {
  key: string;
  name: string;
  sortName: string;
  jersey: string | null;
  position: string | null;
  team: string | null;
  details: string[];
  headshot: string | null;
  injury: string | null;
  age: number | null;
  heightCm: number | null;
  draftYear: number | null;
}

function plural(n: number, forms: [string, string, string]): string {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return forms[0];
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return forms[1];
  return forms[2];
}

function bdlHeightCm(value: string | null): number | null {
  const match = value?.match(/^(\d+)-(\d+)$/);
  if (!match) return null;
  return Math.round((Number(match[1]) * 12 + Number(match[2])) * 2.54);
}

function fromBdl(p: Player): PlayerView {
  const cm = bdlHeightCm(p.height);
  const lb = Number(p.weight);

  const draft = p.draft_year
    ? [`Драфт ${p.draft_year}`, p.draft_round ? `раунд ${p.draft_round}` : "", p.draft_number ? `№${p.draft_number}` : ""]
        .filter(Boolean)
        .join(", ")
    : null;

  return {
    key: `b${p.id}`,
    name: `${p.first_name} ${p.last_name}`,
    sortName: `${p.last_name} ${p.first_name}`,
    jersey: p.jersey_number,
    position: p.position,
    team: p.team?.full_name ?? null,
    details: [
      cm ? `${cm} см` : null,
      Number.isFinite(lb) && lb > 0 ? `${Math.round(lb * 0.4536)} кг` : null,
      p.country,
      p.college,
      draft,
    ].filter((x): x is string => Boolean(x)),
    headshot: null,
    injury: null,
    age: null,
    heightCm: cm,
    draftYear: p.draft_year,
  };
}

function fromRoster(r: RosterPlayer, teamName: string): PlayerView {
  const years = r.experience_years;
  const experience =
    years === null || years === undefined
      ? null
      : years === 0
        ? "Новичок"
        : `${years} ${plural(years, ["сезон", "сезона", "сезонов"])} в NBA`;

  return {
    key: `r${r.id}`,
    name: r.full_name,
    sortName: `${r.last_name} ${r.first_name}`,
    jersey: r.jersey,
    position: r.position,
    team: teamName,
    details: [
      r.height_cm ? `${r.height_cm} см` : null,
      r.weight_kg ? `${r.weight_kg} кг` : null,
      r.age ? `${r.age} ${plural(r.age, ["год", "года", "лет"])}` : null,
      experience,
      r.birth_country,
      r.college,
    ].filter((x): x is string => Boolean(x)),
    headshot: r.headshot,
    injury: r.injury,
    age: r.age,
    heightCm: r.height_cm,
    draftYear: null,
  };
}

function jerseyValue(view: PlayerView): number {
  const n = Number(view.jersey);
  return view.jersey && Number.isFinite(n) ? n : 999;
}

function PlayerCard({ view }: { view: PlayerView }) {
  const [photoFailed, setPhotoFailed] = useState(false);
  const showPhoto = view.headshot && !photoFailed;

  return (
    <article className="player-card">
      {showPhoto ? (
        <img
          className="player-photo"
          src={view.headshot ?? ""}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setPhotoFailed(true)}
        />
      ) : (
        <div className="player-number">{view.jersey ? `#${view.jersey}` : "—"}</div>
      )}

      <div className="player-info">
        <h3>{view.name}</h3>
        <div className="player-tags">
          {showPhoto && view.jersey && <span className="jersey-chip">#{view.jersey}</span>}
          {view.position && <span className="conference-tag">{view.position}</span>}
          {view.team && <span className="player-team">{view.team}</span>}
          {view.injury && <span className="injury-tag">{view.injury}</span>}
        </div>
        {view.details.length > 0 && <p>{view.details.join(" · ")}</p>}
      </div>
    </article>
  );
}

export default function PlayersPage() {
  const [params, setParams] = useSearchParams();
  const teamId = params.get("team") ?? "";

  const [teams, setTeams] = useState<Team[]>([]);
  const [query, setQuery] = useState("");
  const [applied, setApplied] = useState("");

  const [views, setViews] = useState<PlayerView[]>([]);
  const [nextCursor, setNextCursor] = useState<number | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");

  const [localText, setLocalText] = useState("");
  const [position, setPosition] = useState<Position>("all");
  const [draftFrom, setDraftFrom] = useState("");
  const [sort, setSort] = useState<SortMode>("number");

  const requestId = useRef(0);

  // команда выбрана -> текущий состав; иначе, если есть запрос, -> поиск по всем игрокам
  const mode: "roster" | "search" | "idle" = teamId ? "roster" : applied ? "search" : "idle";

  useEffect(() => {
    getTeams().then(setTeams).catch(() => {});
  }, []);

  function changeTeam(value: string) {
    setParams(value ? { team: value } : {}, { replace: true });
    if (value) {
      setApplied("");
      setQuery("");
    }
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const value = query.trim();
    setApplied(value);
    if (value && teamId) setParams({}, { replace: true });
  }

  const loadRoster = useCallback(async (team: string) => {
    const id = ++requestId.current;
    setLoading(true);
    setError("");
    setViews([]);
    setNextCursor(null);

    try {
      const result = await getRoster(Number(team));
      if (id !== requestId.current) return;
      setViews(result.data.map((r) => fromRoster(r, result.team.full_name)));
    } catch {
      if (id === requestId.current) {
        setError("Не удалось загрузить состав команды. Попробуйте обновить страницу через минуту.");
      }
    } finally {
      if (id === requestId.current) setLoading(false);
    }
  }, []);

  const loadSearch = useCallback(async (search: string, cursor?: number) => {
    const id = ++requestId.current;

    if (cursor === undefined) {
      setLoading(true);
      setViews([]);
      setNextCursor(null);
    } else {
      setLoadingMore(true);
    }
    setError("");

    try {
      const result = await getPlayers({ search, cursor, per_page: PAGE_SIZE });
      if (id !== requestId.current) return;

      const mapped = result.data.map(fromBdl);
      setViews((prev) => (cursor === undefined ? mapped : [...prev, ...mapped]));
      setNextCursor(result.meta?.next_cursor ?? null);
    } catch {
      if (id === requestId.current) {
        setError("Не удалось выполнить поиск. Если ошибка повторяется, подождите минуту: у внешнего API ограничение 5 запросов в минуту.");
      }
    } finally {
      if (id === requestId.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  }, []);

  useEffect(() => {
    setLocalText("");
    setPosition("all");
    setDraftFrom("");

    if (teamId) {
      loadRoster(teamId);
    } else if (applied) {
      loadSearch(applied);
    } else {
      requestId.current++;
      setViews([]);
      setNextCursor(null);
      setLoading(false);
      setError("");
    }
  }, [teamId, applied, loadRoster, loadSearch]);

  const sortOptions: SortMode[] =
    mode === "roster" ? ["number", "name", "age", "height"] : ["name", "draft", "height"];
  const activeSort = sortOptions.includes(sort) ? sort : sortOptions[0];

  const { visible, hiddenByDraft } = useMemo(() => {
    const term = localText.trim().toLowerCase();
    const minDraft = draftFrom ? Number(draftFrom) : null;
    let hidden = 0;

    const list = views.filter((v) => {
      if (position !== "all" && !(v.position ?? "").includes(position)) return false;

      if (minDraft !== null && v.draftYear !== null && v.draftYear < minDraft) {
        hidden++;
        return false;
      }

      if (term && !`${v.name} ${v.team ?? ""} ${v.details.join(" ")}`.toLowerCase().includes(term)) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      switch (activeSort) {
        case "name":
          return a.sortName.localeCompare(b.sortName);
        case "age":
          return (a.age ?? 999) - (b.age ?? 999);
        case "height":
          return (b.heightCm ?? 0) - (a.heightCm ?? 0);
        case "draft":
          return (b.draftYear ?? -1) - (a.draftYear ?? -1);
        default:
          return jerseyValue(a) - jerseyValue(b);
      }
    });

    return { visible: list, hiddenByDraft: hidden };
  }, [views, localText, position, draftFrom, activeSort]);

  const filtersActive = localText !== "" || position !== "all" || draftFrom !== "";
  const selectedTeam = teams.find((t) => String(t.id) === teamId);

  function resetLocalFilters() {
    setLocalText("");
    setPosition("all");
    setDraftFrom("");
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div className="eyebrow">КАТАЛОГ</div>
        <h1>Игроки <span>NBA</span></h1>
        <p>Выберите команду, чтобы увидеть её текущий состав, или найдите любого игрока по имени. Статистика недоступна на бесплатном тарифе API, поэтому показываем только профиль.</p>
      </div>

      <div className="players-filters">
        <label className="filter-field">
          <span>Текущий состав команды</span>
          <select value={teamId} onChange={(e) => changeTeam(e.target.value)}>
            <option value="">Выберите команду…</option>
            {[...teams]
              .sort((a, b) => a.full_name.localeCompare(b.full_name))
              .map((team) => (
                <option key={team.id} value={team.id}>{team.full_name}</option>
              ))}
          </select>
        </label>

        <form className="filter-field players-search" onSubmit={handleSubmit}>
          <span>Поиск среди всех игроков (латиницей)</span>
          <div className="search-row">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Например: Curry"
              maxLength={50}
            />
            <button className="primary-button search-submit" type="submit">
              <Search size={16} /> Найти
            </button>
          </div>
        </form>
      </div>

      {mode === "idle" && (
        <div className="placeholder-panel">
          <div className="placeholder-icon"><UserRound size={26} /></div>
          <h2>Выберите команду или введите имя</h2>
          <p>Выбор команды показывает действующий состав. Поиск по имени ищет по всем игрокам за историю лиги, включая бывших. Состав также открывается кнопкой «Состав» на странице «Команды».</p>
        </div>
      )}

      {loading && <div className="message-card">Загружаем…</div>}
      {error && <div className="message-card error-message"><CircleAlert size={20} /> {error}</div>}

      {mode !== "idle" && !loading && !error && views.length > 0 && (
        <div className="local-filters">
          <label className="filter-field">
            <span>Фильтр по загруженным</span>
            <input
              value={localText}
              onChange={(e) => setLocalText(e.target.value)}
              placeholder="Имя, страна, колледж..."
            />
          </label>

          {mode === "search" ? (
            <label className="filter-field">
              <span>Драфт не раньше</span>
              <select value={draftFrom} onChange={(e) => setDraftFrom(e.target.value)}>
                <option value="">Любой год</option>
                <option value="2000">2000</option>
                <option value="2005">2005</option>
                <option value="2010">2010</option>
                <option value="2015">2015</option>
                <option value="2020">2020</option>
              </select>
            </label>
          ) : (
            <div />
          )}

          <label className="filter-field">
            <span>Сортировка</span>
            <select value={activeSort} onChange={(e) => setSort(e.target.value as SortMode)}>
              {sortOptions.map((id) => (
                <option key={id} value={id}>{SORT_LABELS[id]}</option>
              ))}
            </select>
          </label>

          <div className="tabs position-tabs">
            {POSITIONS.map(({ id, label }) => (
              <button
                key={id}
                className={`tab ${position === id ? "active" : ""}`}
                onClick={() => setPosition(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      {mode !== "idle" && !loading && !error && (
        <>
          <div className="section-heading">
            <h2>
              <UserRound size={22} />
              {mode === "roster" ? `Состав: ${selectedTeam?.full_name ?? ""}` : `Результаты поиска: ${applied}`}
            </h2>
            <span className="count-pill">
              {filtersActive ? `${visible.length} из ${views.length}` : views.length}
              {nextCursor ? "+" : ""}
            </span>
          </div>

          {mode === "roster" && (
            <div className="source-note">Текущий состав по данным ESPN, обновляется несколько раз в день.</div>
          )}

          {hiddenByDraft > 0 && (
            <div className="filter-note">
              Скрыто {hiddenByDraft} игроков, задрафтованных раньше {draftFrom}. Игроки без драфта не скрываются.
            </div>
          )}

          {views.length === 0 ? (
            <div className="message-card">Игроки не найдены.</div>
          ) : visible.length === 0 ? (
            <div className="message-card">
              Под выбранные фильтры никто не подходит.{" "}
              <button className="inline-link" onClick={resetLocalFilters}>Сбросить фильтры</button>
            </div>
          ) : (
            <div className="players-grid">
              {visible.map((view) => <PlayerCard key={view.key} view={view} />)}
            </div>
          )}

          {nextCursor !== null && (
            <button
              className="header-button load-more"
              disabled={loadingMore}
              onClick={() => loadSearch(applied, nextCursor)}
            >
              {loadingMore ? "Загружаем…" : "Показать ещё"}
            </button>
          )}
        </>
      )}
    </div>
  );
}
