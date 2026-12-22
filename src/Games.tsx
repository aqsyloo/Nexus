import { playtime, summary, Cover, TotalsPanel, thumbnail } from "./Shelf";
import { Week } from "./Gaming";
import { langText as l } from "./Extras";
import { t } from "./locale";
import { read as loadPref, write as storePref } from "./persist";
import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Gamepad2,
  Plus,
  Play,
  Trash2,
  RefreshCw,
  Clock,
  Star,
} from "lucide-react";
type Game = {
  name: string;
  path: string;
  id?: number;
  epic?: string;
  store?: string;
  storeId?: string;
  size?: number;
};
type Row = { pid?: number; path: string; name: string; app: boolean };
type Session = { start: number; game: string; duration: string; key?: string };
interface Props {
  capture: (pid: number) => void;
  captureKey: string;
  profiles: Record<string, string>;
  configure: (p: Record<string, string>) => void;
  now: number;
  rows: Row[];
  sessions: Session[];
  start: number;
  game: string;
  paused: boolean;
  visible: boolean;
  begin: (name: string, key: string) => void;
  finish: () => void;
  open: () => void;
}
function local<T>(key: string, initial: T) {
  const [value, set] = useState<T>(() => loadPref(key, initial));
  useEffect(() => {
    storePref(key, value);
  }, [key, value]);
  return [value, set] as const;
}
const normalize = (p: string) => p.replaceAll("/", "\\").toLowerCase();
const keyOf = (g: Game) =>
  g.store
    ? g.store + ":" + g.storeId
    : g.id
      ? "steam:" + g.id
      : g.epic
        ? "epic:" + g.epic
        : normalize(g.path);
export function Games({
  capture,
  captureKey,
  profiles,
  configure,
  now,
  rows,
  sessions,
  start,
  paused,
  visible,
  begin,
  finish,
  open,
  game,
}: Props) {
  const [steam, setSteam] = useState<Game[]>([]);
  const [manual, save] = local<Game[]>("manual-games", []);
  const [track, watch] = local<string[]>("track-games", []);
  const [stars, star] = local<string[]>("fav-games", []);
  const [choice, choose] = useState(""),
    [query, search] = useState(""),
    [status, info] = useState("");
  const [loading, busy] = useState(true);
  const refresh = () => {
    busy(true);
    info("");
    invoke<Game[]>("library")
      .then(setSteam)
      .catch((e) => info(t(String(e))))
      .finally(() => busy(false));
  };
  useEffect(() => {
    refresh();
  }, []);
  const paths = React.useMemo(
    () =>
      new Set(
        (visible || track.length ? rows : [])
          .filter((r) => r.path)
          .map((r) => normalize(r.path)),
      ),
    [rows, visible, track.length],
  );
  const games = React.useMemo(
    () =>
      [...steam, ...manual].sort(
        (a, b) =>
          Number(stars.includes(keyOf(b))) - Number(stars.includes(keyOf(a))) ||
          a.name.localeCompare(b.name),
      ),
    [steam, manual, stars],
  );
  const active = (g: Game) =>
    g.id || g.epic || g.store
      ? [...paths].some((p) => p.startsWith(normalize(g.path) + "\\"))
      : paths.has(normalize(g.path));
  useEffect(() => {
    if (!captureKey || paused || !start) return;
    const target = games.find((g) => keyOf(g) === captureKey);
    if (!target) return;
    const path = normalize(target.path);
    const matches = rows.filter(
      (r) =>
        r.pid &&
        r.app &&
        r.path &&
        (target.id || target.epic || target.store
          ? normalize(r.path).startsWith(path + "\\")
          : normalize(r.path) === path),
    );
    if (matches.length === 1) capture(matches[0].pid!);
  }, [start, captureKey, rows, paused, games]);
  const [ignored, ignore] = useState<string[]>([]);
  useEffect(() => {
    if (!rows.length || paused || loading) return;
    const running = games.filter((g) => track.includes(keyOf(g)) && active(g));
    const current = localStorage.getItem("auto-game");
    const keys = running.map(keyOf);
    if (ignored.some((k) => !keys.includes(k)))
      ignore(ignored.filter((k) => keys.includes(k)));
    if (current && !start) {
      localStorage.removeItem("auto-game");
      ignore([...ignored, current]);
      return;
    }
    if (current && start && !keys.includes(current)) {
      localStorage.removeItem("auto-game");
      finish();
      return;
    }
    const next = running.find((g) => !ignored.includes(keyOf(g)));
    if (!start && next) {
      try {
        localStorage.setItem("auto-game", keyOf(next));
      } catch {
        info(l("Недостаточно места для настроек", "Settings storage is full"));
        return;
      }
      begin(next.name, keyOf(next));
    }
  }, [rows, start, loading, track, paused]);
  const [chosen, pick] = useState(""),
    [recent, sortRecent] = useState(false);
  const [covers, enable] = local("steam-covers", true),
    [art, artwork] = local<Record<string, string>>("custom-covers", {});
  const [db, update] = useState<ReturnType<typeof playtime>>({});
  useEffect(() => update(playtime(sessions)), [sessions]);
  const [launches, stamp] = local<Record<string, number>>("game-launches", {});
  useEffect(() => {
    if (start) {
      const item = games.find((g) => g.name === game);
      if (item) stamp((old) => ({ ...old, [keyOf(item)]: start }));
    }
  }, [start, loading]);
  const source = (g: Game) =>
    g.store || (g.id ? "Steam" : g.epic ? "Epic Games" : "Windows");
  if (!visible) return null;
  const options = Array.from(
    new Map(
      rows
        .filter(
          (r) =>
            r.app &&
            r.path &&
            !games.some((g) => normalize(g.path) === normalize(r.path)),
        )
        .map((r) => [r.path, r.name]),
    ).entries(),
  ).sort((a, b) => a[1].localeCompare(b[1]));
  const filtered = games.filter((g) =>
    g.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  const last = (g: Game) =>
    Math.max(launches[keyOf(g)] || 0, summary(db, keyOf(g), g.name).last);
  const shown = recent
    ? filtered.filter((g) => last(g)).sort((a, b) => last(b) - last(a))
    : filtered;
  const selected = filtered.find((g) => keyOf(g) === chosen);
  return (
    <div className="inner games">
      {!selected && <Week sessions={sessions} now={now} />}
      <div className="bar">
        <input
          placeholder={t("Поиск по библиотеке")}
          value={query}
          onChange={(e) => {
            pick("");
            search(e.target.value);
          }}
        />
        <button onClick={refresh}>
          <RefreshCw />
          {t("Обновить игры")}
        </button>
        <button onClick={open}>
          <Clock />
          {t("История")}
        </button>
      </div>
      <details className="manageGames">
        <summary>{t("Добавить из запущенных приложений")}</summary>
        <div className="bar">
          <select value={choice} onChange={(e) => choose(e.target.value)}>
            <option value="">{t("Выберите окно игры")}</option>
            {options.map(([path, name]) => (
              <option key={path} value={path}>
                {name}
              </option>
            ))}
          </select>
          <button
            disabled={!choice || !options.some(([p]) => p === choice)}
            onClick={() => {
              save([
                ...manual,
                {
                  name: options
                    .find(([path]) => path === choice)![1]
                    .replace(/\.exe$/i, ""),
                  path: choice,
                },
              ]);
              choose("");
              search("");
              pick("");
              sortRecent(false);
            }}
          >
            <Plus />
            {t("Добавить")}
          </button>
        </div>
        <p>
          {t(
            "Автоучёт запускает таймер, пока процесс игры открыт и мониторинг активен. Одновременно учитывается одна сессия.",
          )}
        </p>
        <p>
          {l(
            "Профиль действует во время сессии из библиотеки. Эко снижает приоритет Nexus и обновляет данные раз в 5 с. Точный режим обновляет их каждую секунду. Game Boost применяет правила Nexus Studio.",
            "Profiles apply during library sessions. Eco lowers the priority of Nexus and samples every 5 s. Live samples every second. Game Boost uses your Studio rules.",
          )}
        </p>
      </details>
      {start > 0 && (
        <button className="on" onClick={open}>
          {t("Сессия ·")} {game || t("Игра")}
        </button>
      )}
      {status && <p role="alert">{status}</p>}
      {!filtered.length && (
        <div className="empty">
          <Gamepad2 />
          <h2>
            {loading
              ? l("Ищем игры…", "Scanning games…")
              : games.length
                ? t("Совпадений нет")
                : t("Игры не найдены")}
          </h2>
          <p>
            {!games.length && !loading
              ? t("Запустите игру и выберите её окно выше.")
              : ""}
          </p>
        </div>
      )}
      <div className="bar shelfBar">
        <button
          className={!recent ? "on" : ""}
          onClick={() => {
            sortRecent(false);
            pick("");
          }}
        >
          {l("Все игры", "All games")} · {filtered.length}
        </button>
        <button
          className={recent ? "on" : ""}
          onClick={() => {
            sortRecent(true);
            pick("");
          }}
        >
          {l("Недавние", "Recent")}
        </button>
        <button
          aria-pressed={covers}
          className={covers ? "on" : ""}
          onClick={() => enable(!covers)}
        >
          {l("Обложки Steam", "Steam covers")} · {covers ? t("вкл") : t("выкл")}
        </button>
      </div>
      {!selected && (
        <div className="shelf">
          {shown.map((g) => {
            const k = keyOf(g),
              stats = summary(db, k, g.name);
            return (
              <button key={k} className="shelfItem" onClick={() => pick(k)}>
                <Cover
                  id={g.id}
                  name={g.name}
                  enabled={covers}
                  image={art[k]}
                />
                <b>
                  {stars.includes(k) ? "★ " : ""}
                  {g.name}
                </b>
                <small>
                  {source(g)} · {stats.sum()}
                  {active(g) ? t(" · запущена") : ""}
                </small>
              </button>
            );
          })}
        </div>
      )}
      {recent && !shown.length && !selected && (
        <p>{l("Нет недавних игр", "No recent games")}</p>
      )}
      {selected && (
        <div className="gameDetails">
          <div className="bar">
            <button onClick={() => pick("")}>
              ← {l("К играм", "Back to games")}
            </button>
            <b>{selected.name}</b>
            <label className="pickCover">
              {l("Выбрать обложку", "Choose cover")}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                hidden
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  try {
                    const next = {
                      ...art,
                      [keyOf(selected)]: await thumbnail(file),
                    };
                    localStorage.setItem("custom-covers", JSON.stringify(next));
                    artwork(next);
                  } catch {
                    info(
                      l("Ошибка сохранения обложки", "Could not save artwork"),
                    );
                  }
                }}
              />
            </label>
            {art[keyOf(selected)] && (
              <button
                onClick={() => {
                  const next = { ...art };
                  delete next[keyOf(selected)];
                  artwork(next);
                }}
              >
                {l("Сбросить", "Reset")}
              </button>
            )}
          </div>
          <div className="gameFocus">
            <Cover
              name={selected.name}
              id={selected.id}
              enabled={covers}
              image={art[keyOf(selected)]}
            />
            <div>
              <TotalsPanel
                stats={summary(db, keyOf(selected), selected.name)}
              />
            </div>
          </div>
        </div>
      )}
      {selected && (
        <p>
          {l(
            "При выборе «Эко», Game Boost или «Точный» включается автоучёт. Его можно отключить отдельно.",
            "Choosing Eco, Live or Game Boost turns on auto tracking. You can turn it off independently.",
          )}
        </p>
      )}
      {(selected ? [selected] : []).map((g) => {
        const k = keyOf(g),
          on = active(g),
          fav = stars.includes(k),
          auto = track.includes(k);
        return (
          <section className="gameRow" key={k}>
            <button
              title={t("В избранное")}
              className={fav ? "on" : ""}
              onClick={() =>
                star(fav ? stars.filter((x) => x !== k) : [...stars, k])
              }
            >
              <Star />
            </button>
            <div title={g.path}>
              <b>{g.name}</b>
              <small>
                {source(g)} · {summary(db, k, g.name).sum()}{" "}
                {g.size ? " · " + (g.size / 2 ** 30).toFixed(1) + t(" ГБ") : ""}
                {on ? t(" · запущена") : ""}
              </small>
            </div>
            <select
              aria-label={l("Профиль", "Profile") + " · " + g.name}
              value={profiles[k] || "default"}
              onChange={(e) => {
                configure({ ...profiles, [k]: e.target.value });
                if (e.target.value !== "default" && !auto) watch([...track, k]);
              }}
            >
              <option value="default">{l("Обычный", "Default")}</option>
              <option value="eco">{l("Эко", "Eco")}</option>
              <option value="boost">Game Boost</option>
              <option value="live">{l("Точный", "Live")}</option>
            </select>
            <button
              aria-pressed={auto}
              className={auto ? "on" : ""}
              onClick={() =>
                watch(auto ? track.filter((x) => x !== k) : [...track, k])
              }
            >
              {t("Автоучёт")} {auto ? t("вкл") : t("выкл")}
            </button>
            {(g.id || g.epic || g.store) && !on ? (
              <button
                onClick={() =>
                  (g.store
                    ? invoke("launch_store", { store: g.store, id: g.storeId })
                    : g.epic
                      ? invoke("launch_epic", { appId: g.epic })
                      : invoke("launch_steam", { id: g.id })
                  )
                    .then(() => stamp((old) => ({ ...old, [k]: Date.now() })))
                    .then(() =>
                      info(
                        g.store
                          ? l("Запрос отправлен", "Launch requested")
                          : g.epic
                            ? l(
                                "Запрос отправлен в Epic Games",
                                "Requested launch via Epic Games",
                              )
                            : t("Команда отправлена в Steam"),
                      ),
                    )
                    .catch((e) => info(t(String(e))))
                }
              >
                <Play />
                {t("Играть")}
              </button>
            ) : (
              <button
                disabled={!!start}
                onClick={() => {
                  begin(g.name, k);
                  open();
                }}
              >
                {t("Таймер")}
              </button>
            )}
            {!g.id && !g.epic && !g.store && (
              <button
                title={t("Убрать из библиотеки")}
                onClick={() => {
                  save(manual.filter((x) => x.path !== g.path));
                  watch(track.filter((x) => x !== k));
                  star(stars.filter((x) => x !== k));
                }}
              >
                <Trash2 />
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}
