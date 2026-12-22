import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { Scene, scenes, media } from "./Scenes";
import { langText as l } from "./Extras";
import { read, write } from "./persist";
import { mix } from "./Audio";
type Screen = {
  x: number;
  y: number;
  w: number;
  h: number;
  width: number;
  height: number;
  scale: number;
};
import { fxDefault, effectConfig } from "./analysis99";
const config = {
  fx: fxDefault,
  schedule: {} as Record<string, Scene>,
  favorites: [] as Scene[],
  playlist: [] as Scene[],
  screens: {} as Record<number, Scene>,
  minutes: 0,
  mouse: false,
  music: false,
};
export type Config = typeof config;
export function useGallery(
  active: Scene | null,
  apply: (s: Scene) => Promise<void>,
  hide: () => void,
) {
  const [cfg, save] = useState(() => {
    const v = read("wall-studio", config);
    return Array.isArray(v.favorites) &&
      Array.isArray(v.playlist) &&
      v.screens &&
      [0, 1, 5, 15, 30, 60].includes(v.minutes)
      ? {
          ...config,
          ...v,
          fx: (() => {
            try {
              return effectConfig(v.fx);
            } catch {
              return fxDefault;
            }
          })(),
        }
      : config;
  });
  const [monitors, list] = useState<Screen[]>([]),
    [startup, enable] = useState(false),
    [error, fail] = useState(false);
  useEffect(() => {
    write("wall-studio", cfg);
  }, [cfg]);
  useEffect(() => {
    if (active) write("wall-last", active);
  }, [active]);
  useEffect(() => {
    const refresh = () =>
      invoke<Screen[]>("screens")
        .then((v) =>
          list((old) => (JSON.stringify(old) === JSON.stringify(v) ? old : v)),
        )
        .catch(() => {});
    refresh();
    const id = setInterval(refresh, 30000);
    invoke<any>("desktop_start", { enable: null })
      .then(async (v) => {
        enable(v.enabled);
        if (v.launch) {
          const s = read<string>("wall-last", "Aurora");
          await apply(
            s === "Local" && (await media("wall"))
              ? "Local"
              : scenes.find((n) => n === s) || "Aurora",
          );
          await getCurrentWindow().hide();
          hide();
        }
      })
      .catch(() => fail(true));
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!active) return;
    let last = "";
    const check = () => {
      const now = new Date();
      const key = now.toTimeString().slice(0, 5);
      if (last !== key && cfg.schedule[key] && active !== cfg.schedule[key])
        apply(cfg.schedule[key]);
      last = key;
    };
    const timer = setInterval(check, 12000);
    return () => clearInterval(timer);
  }, [active, cfg.schedule]);
  useEffect(() => {
    if (!active || !cfg.minutes || !cfg.playlist.length) return;
    const i = setInterval(() => {
      const queue = cfg.playlist;
      apply(queue[(queue.indexOf(active) + 1) % queue.length]);
    }, 60000 * cfg.minutes);
    return () => clearInterval(i);
  }, [active, cfg.minutes, cfg.playlist]);
  return {
    cfg,
    save,
    monitors,
    startup,
    error,
    toggle: () =>
      invoke<any>("desktop_start", { enable: !startup })
        .then((v) => {
          fail(false);
          enable(v.enabled);
        })
        .catch(() => fail(true)),
  };
}
export function GallerySettings({
  gallery: a,
  choice,
}: {
  gallery: ReturnType<typeof useGallery>;
  choice: Scene;
}) {
  const [time, at] = useState("08:00");
  const { cfg, save } = a;
  return (
    <>
      <label className="setting">
        {l("Менять обои по плейлисту", "Rotate playlist")}
        <select
          value={cfg.minutes}
          onChange={(e) => save({ ...cfg, minutes: +e.target.value })}
        >
          {[0, 1, 5, 15, 30, 60].map((n) => (
            <option key={n} value={n}>
              {n ? n + l(" мин", " min") : l("Выкл.", "Off")}
            </option>
          ))}
        </select>
      </label>
      {cfg.playlist.length > 0 && <p>{cfg.playlist.join(" → ")}</p>}
      <div className="setting">
        {l("По расписанию", "Schedule")}
        <input
          type="time"
          value={time}
          onChange={(ev) => at(ev.target.value)}
        />
        <button
          disabled={!time || choice === "Local"}
          onClick={() =>
            save({ ...cfg, schedule: { ...cfg.schedule, [time]: choice } })
          }
        >
          + {choice}
        </button>
      </div>
      {Object.keys(cfg.schedule)
        .sort()
        .map((key) => (
          <button
            key={key}
            className="setting"
            onClick={() => {
              const schedule = { ...cfg.schedule };
              delete schedule[key];
              save({ ...cfg, schedule });
            }}
          >
            {key} · {cfg.schedule[key]}　×
          </button>
        ))}
      {a.monitors.map((m, i) => (
        <label className="setting" key={i}>
          {l("Монитор", "Monitor")} {i + 1} · {m.width} × {m.height} ·{" "}
          {Math.round(100 * m.scale)}%
          <select
            value={cfg.screens[i] || ""}
            onChange={(e) =>
              save({
                ...cfg,
                screens: { ...cfg.screens, [i]: e.target.value as Scene },
              })
            }
          >
            <option value="">{l("Текущая сцена", "Current scene")}</option>
            {scenes.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
      ))}
      {(["music", "mouse"] as const).map((k, i) => (
        <label className="setting" key={k}>
          {i
            ? l("Параллакс от курсора", "Cursor parallax")
            : l(
                "Реакция на громкость воспроизведения",
                "React to playback level",
              )}
          <input
            type="checkbox"
            checked={cfg[k]}
            onChange={() => save({ ...cfg, [k]: !cfg[k] })}
          />
        </label>
      ))}
      <label className="setting">
        {l(
          "Запускать последние обои при входе в Windows",
          "Start last wallpaper at Windows sign-in",
        )}
        <input type="checkbox" checked={a.startup} onChange={a.toggle} />
      </label>
      {a.error && (
        <p role="alert">{l("Автозапуск недоступен", "Startup unavailable")}</p>
      )}
    </>
  );
}
export function useReactive(
  cfg: Config | undefined,
  paused: boolean,
  selector: string,
) {
  const glow = cfg?.fx.layers.some((a) => a.visible && a.kind === "Glow");
  const bars = cfg?.fx.layers.some((a) => a.visible && a.kind === "Meter");
  useEffect(() => {
    if (!cfg || paused || (!cfg.mouse && !cfg.music && !glow && !bars)) return;
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) return;
    let dead = false,
      id = 0;
    const levels = new Array<number>(36).fill(0);
    const preview = selector === ".cinema";
    const cursor = (e: PointerEvent) => {
      const rect = el.getBoundingClientRect();
      el.style.setProperty("--cursorX", e.clientX - rect.left + "px");
      el.style.setProperty("--cursorY", e.clientY - rect.top + "px");
    };
    if (glow && preview) el.addEventListener("pointermove", cursor);
    const tick = async () => {
      const [pos, level] = await Promise.all([
        cfg.mouse || (glow && !preview)
          ? invoke<number[]>("pointer").catch(() => null)
          : null,
        cfg.music || bars ? mix({ meter: true }).catch(() => 0) : 0,
      ]);
      if (dead) return;
      if (bars) {
        levels.shift();
        levels.push(
          Math.round(2 + 98 * Math.sqrt(Math.min(1, Math.max(0, level)))),
        );
        el.querySelectorAll<HTMLElement>(".b2Meter").forEach((m) =>
          levels.forEach((v, i) => m.style.setProperty("--beat" + i, v + "%")),
        );
      }
      if (glow && !preview && pos) {
        const rect = el.getBoundingClientRect();
        el.querySelectorAll<HTMLElement>(".layers99").forEach((m) => {
          const r = m.getBoundingClientRect();
          m.style.setProperty(
            "--cursorX",
            pos[0] * rect.width + rect.left - r.left + "px",
          );
          m.style.setProperty(
            "--cursorY",
            pos[1] * rect.height + rect.top - r.top + "px",
          );
        });
      }
      if (pos && cfg.mouse)
        el.style.setProperty(
          "--pan",
          "translate(" +
            (pos[0] - 0.5) * 4 +
            "%, " +
            (pos[1] - 0.5) * 4 +
            "%) scale(1.05)",
        );
      if (cfg.music)
        el.style.setProperty(
          "--pulse",
          "brightness(" + (1 + level * 0.55) + ")",
        );
      id = window.setTimeout(tick, 67);
    };
    tick();
    return () => {
      dead = true;
      clearTimeout(id);
      el.removeEventListener("pointermove", cursor);
      el.style.removeProperty("--pan");
      el.style.removeProperty("--pulse");
    };
  }, [cfg?.mouse, cfg?.music, paused, selector, glow, bars]);
}
