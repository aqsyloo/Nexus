import { Week } from "./Gaming";
import { langText as l } from "./Extras";
import { t } from "./locale";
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
  size?: number;
};
type Row = { path: string; name: string; app: boolean };
type Session = { start: number; game: string; duration: string; key?: string };
interface Props {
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
  const [value, set] = useState<T>(
    () => JSON.parse(localStorage.getItem(key) ?? "null") ?? initial,
  );
  useEffect(
    () => localStorage.setItem(key, JSON.stringify(value)),
    [key, value],
  );
  return [value, set] as const;
}
const normalize = (p: string) => p.replaceAll("/", "\\").toLowerCase();
const keyOf = (g: Game) =>
  g.id ? "steam:" + g.id : g.epic ? "epic:" + g.epic : normalize(g.path);
export function Games({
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
  const paths = new Set(
    rows.filter((r) => r.path).map((r) => normalize(r.path)),
  );
  const games = [...steam, ...manual].sort(
    (a, b) =>
      Number(stars.includes(keyOf(b))) - Number(stars.includes(keyOf(a))) ||
      a.name.localeCompare(b.name),
  );
  const active = (g: Game) =>
    g.id || g.epic
      ? [...paths].some((p) => p.startsWith(normalize(g.path) + "\\"))
      : paths.has(normalize(g.path));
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
      localStorage.setItem("auto-game", keyOf(next));
      begin(next.name, keyOf(next));
    }
  }, [rows, start, loading, track, paused]);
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
  return (
    <div className="inner games">
      <Week sessions={sessions} now={now} />
      <div className="bar">
        <input
          placeholder={t("Поиск по библиотеке")}
          value={query}
          onChange={(e) => search(e.target.value)}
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
      <h2>{t("Добавить из запущенных приложений")}</h2>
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
          "Профиль действует во время сессии из библиотеки. Эко снижает приоритет Nexus и обновляет данные раз в 5 с. Точный режим обновляет их каждую секунду.",
          "Profiles apply during library sessions. Eco lowers the priority of Nexus and samples every 5 s. Live samples every second.",
        )}
      </p>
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
      {filtered.map((g) => {
        const k = keyOf(g),
          on = active(g),
          fav = stars.includes(k),
          auto = track.includes(k);
        const seconds = sessions
          .filter((s) => s.key === k || (!s.key && s.game === g.name))
          .reduce(
            (acc, s) =>
              acc +
              s.duration.split(":").reduce((v, n) => 60 * v + Number(n), 0),
            0,
          );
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
                {g.id ? "Steam" : g.epic ? "Epic Games" : "Windows"} ·{" "}
                {Math.floor(seconds / 3600)} {t("ч")}{" "}
                {Math.floor(seconds / 60) % 60} {t("мин")}{" "}
                {g.size ? " · " + (g.size / 2 ** 30).toFixed(1) + t(" ГБ") : ""}
                {on ? t(" · запущена") : ""}
              </small>
            </div>
            <select
              aria-label={l("Профиль", "Profile") + " · " + g.name}
              value={profiles[k] || "default"}
              onChange={(e) => configure({ ...profiles, [k]: e.target.value })}
            >
              <option value="default">{l("Обычный", "Default")}</option>
              <option value="eco">{l("Эко", "Eco")}</option>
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
            {(g.id || g.epic) && !on ? (
              <button
                onClick={() =>
                  (g.epic
                    ? invoke("launch_epic", { appId: g.epic })
                    : invoke("launch_steam", { id: g.id })
                  )
                    .then(() =>
                      info(
                        g.epic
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
            {!g.id && !g.epic && (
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
