import React, { useEffect, useState } from "react";
import { read, write, valid } from "./persist";
import { locale } from "./locale";
import { langText as l } from "./Extras";
import { download } from "./Designer";
import { media } from "./Scenes";
import { decodeTheme, validSidebar } from "./glassPrefs";
import { Tile, tags, tile, shortcuts } from "./analysis99";
import { invoke } from "@tauri-apps/api/core";
import { Box, Plus, Download, Trash2 } from "lucide-react";
const key = "extensions";
export function useExtensions() {
  const [tiles, set] = useState<Tile[]>(() => {
    try {
      return read(key, { tiles: [] as Tile[] }).tiles.map(tile);
    } catch {
      return [];
    }
  });
  useEffect(() => {
    write(key, { tiles });
  }, [tiles]);
  return { tiles, set };
}
export function TileBody({
  item: v,
  data,
  time,
}: {
  item: Tile;
  data: any;
  time: number;
}) {
  const value =
    v.metric === "Clock"
      ? new Date(time).toLocaleTimeString(locale)
      : v.metric === "Note"
        ? v.text
        : !data
          ? "—"
          : v.metric === "Download" || v.metric === "Upload"
            ? (data[v.metric === "Download" ? "down" : "up"] / 1048576).toFixed(
                1,
              ) + " MB/s"
            : v.metric === "RAM"
              ? (data.metrics[1] / 1073741824).toFixed(1) + " GB"
              : data.metrics[v.metric === "GPU" ? 4 : 0] == null
                ? "—"
                : Math.round(data.metrics[v.metric === "GPU" ? 4 : 0]) + "%";
  return (
    <div
      className="liveTile99"
      style={{ "--tint": v.color } as React.CSSProperties}
    >
      <small>
        <Box /> {v.title}
      </small>
      <b>{value}</b>
    </div>
  );
}
export function Extensions({
  lib,
  settings,
  apply,
  data,
}: {
  lib: ReturnType<typeof useExtensions>;
  settings: any;
  apply: (v: ReturnType<typeof decodeTheme>) => void;
  data: any;
}) {
  const [draft, edit] = useState<Tile>({
      title: "CPU",
      metric: "CPU",
      color: "#77e7c2",
      text: "",
    }),
    [error, fail] = useState(false);
  const { tiles, set } = lib;
  function add(v: Tile[]) {
    const list = [...tiles, ...v.map(tile)];
    if (
      list.length > 16 ||
      new Set(list.map((x) => x.title)).size !== list.length
    )
      throw Error();
    set(list);
    fail(false);
  }
  async function load(f: File) {
    try {
      if (f.size > 65536) throw Error();
      const x = JSON.parse(await f.text());
      if (x.version !== 1 || !Array.isArray(x.widgets)) throw Error();
      const theme = x.theme ? decodeTheme(JSON.stringify(x.theme)) : null;
      if (
        !confirm(
          l(
            "Добавить виджеты и применить оформление пакета?",
            "Add widgets and apply the included appearance?",
          ),
        )
      )
        return;
      add(x.widgets);
      if (theme) apply(theme);
    } catch {
      fail(true);
    }
  }
  return (
    <div className="nx">
      <h2>
        <Box /> Nexus Extensions
      </h2>
      <p>
        {l(
          "Создайте до 16 карточек для обзора. Пакеты хранят только данные и оформление.",
          "Build up to 16 Overview cards. Packs contain data and appearance settings only.",
        )}
      </p>
      <h3>{l("Галерея расширений", "Extension gallery")}</h3>
      <div className="b2grid">
        {[
          {
            name: "Game Lab",
            metrics: ["GPU", "CPU", "RAM"],
            color: "#70dfc2",
          },
          {
            name: "Traffic",
            metrics: ["Download", "Upload"],
            color: "#72caff",
          },
          { name: "Focus", metrics: ["Clock", "Note"], color: "#c5a1ff" },
        ].map(({ name, metrics, color }) => {
          const pack = metrics.map((metric) => ({
            title: name + " · " + metric,
            metric,
            color,
            text:
              metric === "Note"
                ? l("Перерыв каждые 45 минут", "Take a break every 45 minutes")
                : "",
          }));
          const missing = pack.filter(
            (v) => !tiles.some((t) => t.title === v.title),
          );
          return (
            <section key={name}>
              <strong
                style={{ borderLeft: "3px solid " + color, paddingLeft: 9 }}
              >
                {name}
              </strong>
              <small>{metrics.join(" · ")}</small>
              <button
                disabled={!missing.length || tiles.length + missing.length > 16}
                onClick={() => add(missing)}
              >
                {!missing.length
                  ? l("Добавлено", "Added")
                  : tiles.length + missing.length > 16
                    ? l("Нет места", "Full")
                    : l("Добавить набор", "Add pack") + " +" + missing.length}
              </button>
            </section>
          );
        })}
      </div>
      <h3>{l("Свой виджет", "Custom widget")}</h3>
      <div className="tool99">
        <input
          aria-label={l("Название", "Name")}
          value={draft.title}
          maxLength={48}
          onChange={(e) => edit({ ...draft, title: e.target.value })}
        />
        <select
          value={draft.metric}
          onChange={(e) => edit({ ...draft, metric: e.target.value })}
        >
          {tags.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </select>
        <input
          type="color"
          value={draft.color}
          onChange={(e) => edit({ ...draft, color: e.target.value })}
        />
        {draft.metric === "Note" && (
          <input
            maxLength={200}
            value={draft.text}
            placeholder={l("Текст", "Text")}
            onChange={(e) => edit({ ...draft, text: e.target.value })}
          />
        )}
        <button
          onClick={() => {
            try {
              add([draft]);
            } catch {
              fail(true);
            }
          }}
        >
          <Plus />
          {l("В обзор", "Add to Overview")}
        </button>
      </div>
      <TileBody item={draft} data={data} time={Date.now()} />
      <h2>
        {l("Локальная библиотека", "Local library")} · {tiles.length}
      </h2>
      {tiles.map((v, i) => (
        <div className="setting" key={v.title}>
          {v.title} · {v.metric}
          <div>
            <button
              onClick={() =>
                download("Widget.nexuspack", { version: 1, widgets: [v] })
              }
            >
              <Download />
            </button>
            <button onClick={() => set(tiles.filter((_, k) => k !== i))}>
              <Trash2 />
            </button>
          </div>
        </div>
      ))}
      <div className="tool99">
        <button
          onClick={() =>
            download("Nexus.nexuspack", {
              version: 1,
              theme: settings,
              widgets: tiles,
            })
          }
        >
          {l("Экспорт с темой", "Export with theme")}
        </button>
        <label className="fileButton">
          {l("Импорт", "Import")} .nexuspack
          <input
            hidden
            type="file"
            accept=".nexuspack"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) load(f);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      {error && (
        <p role="alert">
          {l(
            "Проверьте формат пакета и уникальность названий.",
            "Check the package format and use unique names.",
          )}
        </p>
      )}
    </div>
  );
}
const logKey = "events99";
type Entry = { time: number; topic: string };
export function eventLog(topic: string) {
  const log = read(logKey, { items: [] as Entry[] });
  write(logKey, {
    items: [
      { time: Date.now(), topic },
      ...(Array.isArray(log.items) ? log.items : []),
    ].slice(0, 100),
  });
}
export function useLog(
  message: string,
  wall: boolean,
  rec: boolean,
  heat: boolean,
) {
  useEffect(() => {
    eventLog("Nexus 1.0.0-beta.2");
    const error = () => eventLog("UI error");
    window.addEventListener("error", error);
    window.addEventListener("unhandledrejection", error);
    return () => {
      window.removeEventListener("error", error);
      window.removeEventListener("unhandledrejection", error);
    };
  }, []);
  useEffect(() => {
    if (message) eventLog(message.slice(0, 150));
  }, [message]);
  useEffect(() => {
    if (wall)
      eventLog(l("Проверка подключения обоев", "Wallpaper connection check"));
  }, [wall]);
  useEffect(() => {
    if (rec) eventLog("Nexus Capture · REC");
  }, [rec]);
  useEffect(() => {
    if (heat) eventLog(l("Температурный порог", "Temperature alert"));
  }, [heat]);
}
export function useShortcut() {
  const [combo, bind] = useState(() => read("quick-key", "Ctrl+Space")),
    [ok, check] = useState(true);
  useEffect(() => {
    let stale = false;
    write("quick-key", combo);
    invoke<boolean>("quick_key", { combo })
      .then((v) => {
        if (!stale) check(v);
      })
      .catch(() => check(false));
    return () => {
      stale = true;
    };
  }, [combo]);
  return { combo, bind, ok };
}
const keys =
  "lang mini panel dense interval color motion favorites tip gaming-profiles auto-boost auto-frames boost-hud boost-level activity break parallax beep dynamic eco-tray sample-periods home-widgets glass sidebar engine theme wallpaper light acrylic gradient chime auto-save-history manual-games track-games fav-games steam-covers custom-covers accessories hud-prefs probe-host wide categories lhm heat-limit update-check setup-updates minutes wall-studio wall-last audio-slot-0 audio-slot-1 audio-slot-2 audio-slot-3 boost-output quick-key extensions nav-location99 match-wall99".split(
    " ",
  );
const snapshot = () =>
  Object.fromEntries(keys.map((k) => [k, localStorage.getItem(k)]));
function restore(data: Record<string, string | null>) {
  for (const k of keys) if (data[k] == null) localStorage.removeItem(k);
  for (const k of keys) if (data[k] != null) localStorage.setItem(k, data[k]!);
}
const transferable =
  "lang mini panel dense interval color motion auto-boost glass sidebar engine theme light gradient nav-location99".split(
    " ",
  );
function profile() {
  return {
    format: "nexus.profile.1",
    settings: Object.fromEntries(
      transferable.map((k) => [
        k,
        JSON.parse(localStorage.getItem(k) || "null"),
      ]),
    ),
  };
}
function verifyProfile(raw: string) {
  const { format, settings: v } = JSON.parse(raw);
  if (
    format !== "nexus.profile.1" ||
    !validSidebar(v.sidebar) ||
    !valid("engine", v.engine, {}) ||
    !valid("lang", v.lang, "") ||
    !valid("interval", v.interval, 0) ||
    !["side", "bottom"].includes(v["nav-location99"])
  )
    throw Error();
  const theme = decodeTheme(
    JSON.stringify({
      version: 1,
      glass: v.glass,
      theme: v.theme,
      accent: v.color,
    }),
  );
  v.glass = theme.glass;
  for (const k of [
    "light",
    "gradient",
    "auto-boost",
    "motion",
    "mini",
    "panel",
    "dense",
  ])
    if (typeof v[k] !== "boolean") throw Error();
  return Object.fromEntries(transferable.map((k) => [k, JSON.stringify(v[k])]));
}
export function Recovery({ busy }: { busy: boolean }) {
  const [stamp, set] = useState(0),
    [msg, say] = useState(""),
    [log, list] = useState(() => read(logKey, { items: [] as Entry[] }).items);
  const error = () =>
    say(l("Не удалось обработать копию", "Could not process backup"));
  useEffect(() => {
    media("prefs99")
      .then((f) => set(f?.lastModified || 0))
      .catch(error);
  }, []);
  async function save() {
    try {
      const f = new File([JSON.stringify(snapshot())], "local.json");
      await media("prefs99", f);
      set(f.lastModified);
      say(l("Готово", "Saved"));
    } catch {
      error();
    }
  }
  async function load(file?: File) {
    if (
      !confirm(
        l(
          "Восстановить настройки и перезапустить интерфейс?",
          "Restore settings and reload the interface?",
        ),
      )
    )
      return;
    const before = snapshot();
    try {
      const f = file || (await media("prefs99"));
      if (!f) throw Error();
      if (file && file.size > 65536) throw Error();
      const raw = await f.text();
      restore(file ? { ...before, ...verifyProfile(raw) } : JSON.parse(raw));
      location.reload();
    } catch {
      restore(before);
      error();
    }
  }
  return (
    <div className="recovery99">
      <h2>{l("Резервная копия настроек", "Settings backup")}</h2>
      <p>
        {l(
          "Одна локальная копия параметров Nexus. История, медиа, ярлыки Dock и автозагрузка Windows остаются без изменений.",
          "One local snapshot of Nexus settings. History, media, Dock shortcuts and Windows sign-in settings stay unchanged.",
        )}
      </p>
      <div className="tool99">
        <button onClick={save}>
          {stamp
            ? l("Обновить копию", "Replace snapshot")
            : l("Создать копию", "Back up")}
        </button>
        <button disabled={busy || !stamp} onClick={() => load()}>
          {l("Восстановить", "Restore")}
        </button>
        <button
          onClick={() => {
            try {
              const p = profile();
              verifyProfile(JSON.stringify(p));
              download("Nexus.nexusprofile", p);
            } catch {
              error();
            }
          }}
        >
          {l("Экспорт профиля", "Export profile")}
        </button>
        <label className="fileButton">
          {l("Импорт профиля", "Import profile")}
          <input
            type="file"
            hidden
            accept=".nexusprofile"
            disabled={busy}
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f && !busy) load(f);
            }}
          />
        </label>
        {!!stamp && new Date(stamp).toLocaleString(locale)}
        {msg}
      </div>
      {busy && (
        <p>
          {l(
            "Перед восстановлением завершите сессию, остановите обои, запись и плавающие панели.",
            "End the session, wallpaper, recording and floating panels before restoring.",
          )}
        </p>
      )}
      <h2>{l("Журнал событий", "Event log")}</h2>
      <div className="tool99">
        <button onClick={() => download("Nexus-events.json", log)}>
          {l("Экспорт", "Export")}
        </button>
        <button
          onClick={() => {
            write(logKey, { items: [] });
            list([]);
          }}
        >
          {l("Очистить", "Clear")}
        </button>
      </div>
      {Array.isArray(log) &&
        log.map((v, i) => (
          <p key={i}>
            {new Date(v.time).toLocaleString(locale)}　{v.topic}
          </p>
        ))}
    </div>
  );
}
export function Hotkeys({ keys: k }: { keys: ReturnType<typeof useShortcut> }) {
  return (
    <>
      <label className="setting">
        Nexus Quick Panel
        <select value={k.combo} onChange={(e) => k.bind(e.target.value)}>
          {shortcuts.map((x) => (
            <option value={x} key={x}>
              {x || l("Только стандартные", "Default shortcuts only")}
            </option>
          ))}
        </select>
      </label>
      <p>
        {k.ok
          ? l(
              "Также доступны Ctrl + K и глобальное Ctrl + Shift + K. Поиск по меню «Пуск», рабочему столу, документам и загрузкам.",
              "Also available with Ctrl + K and global Ctrl + Shift + K. Search Start menu, Desktop, Documents and Downloads.",
            )
          : l(
              "Сочетание занято. Выберите другое.",
              "Shortcut unavailable. Choose another.",
            )}
      </p>
    </>
  );
}
