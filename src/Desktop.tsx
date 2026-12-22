import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { langText as l } from "./Extras";
import { read, write } from "./persist";
import { mix } from "./Audio";
import { ProcessIcon } from "./Personalize";
import { locale, setLocale } from "./locale";
import {
  GripHorizontal,
  Play,
  SkipBack,
  SkipForward,
  Pin,
  PinOff,
} from "lucide-react";
const names = () => [
  l("Часы и календарь", "Clock and calendar"),
  l("Мониторинг", "Performance"),
  l("Сеть", "Network"),
  l("Музыка", "Music"),
  l("Заметка", "Note"),
  l("Визуализатор", "Visualizer"),
  l("Погода", "Weather"),
];
const defaults = {
  dock: false,
  widgets: false,
  edge: "bottom",
  hide: false,
  alpha: 84,
  visible: [true, true, true, true, true, true, false],
  coords: "",
};
type Options = typeof defaults;
type Row = { path: string; pid: number; name: string; app: boolean };
type Payload = {
  cfg: Options;
  items: Row[];
  lang: string;
  metrics: string[];
  pins: string[];
  note: string;
  title: string;
};
const busName = "nexus-accessories";
function panel(label: string, show: boolean, edge: string, hidden = false) {
  return invoke("panel", { label, show, edge, hidden });
}
export function useDesktopOptions() {
  const [cfg, save] = useState(() => {
    const v = read("accessories", defaults);
    return Array.isArray(v.visible) &&
      v.visible.length === 7 &&
      typeof v.coords === "string"
      ? v
      : defaults;
  });
  useEffect(() => {
    write("accessories", cfg);
  }, [cfg]);
  return { cfg, save };
}
export function usePanels(
  options: ReturnType<typeof useDesktopOptions>,
  data: any,
  heat: any,
  title: string,
  note: string,
  lang: string,
  notify: (s: string) => void,
) {
  const { cfg, save } = options;
  const [pins, set] = useState<string[]>([]);
  const error = () => notify(l("Панель недоступна", "Panel unavailable"));
  const sync = (action: string, pid?: number, target?: string) =>
    invoke<string[]>("shortcuts", { action, pid, target })
      .then(set)
      .catch(error);
  useEffect(() => {
    sync("list");
  }, []);
  useEffect(() => {
    panel("widgets", cfg.widgets, cfg.edge).catch(error);
  }, [cfg.widgets]);
  useEffect(() => {
    panel("dock", cfg.dock, cfg.edge, cfg.hide).catch(error);
  }, [cfg.dock, cfg.edge, cfg.hide]);
  const items: Row[] = Array.from(
    new Map<string, Row>(
      (data?.rows || [])
        .filter((r: Row) => r.app && r.path && !/^nexus\.exe$/i.test(r.name))
        .map((r: Row) => [r.path, r]),
    ).values(),
  ).sort((a, b) => a.name.localeCompare(b.name));
  useEffect(() => {
    if (!cfg.widgets && !cfg.dock) return;
    const b = new BroadcastChannel(busName);
    const pct = (n: number) => (Number.isFinite(n) ? Math.round(n) + "%" : "—");
    const metrics = data
      ? [
          pct(data.metrics[0]),
          pct(data.metrics[4]),
          pct((100 * data.metrics[1]) / data.total),
          ...["cpu", "gpu"].map((k) =>
            heat[k] != null ? Math.round(heat[k]) + "°" : "—",
          ),
          ...[data.down, data.up].map((n) => (n / 1048576).toFixed(2)),
        ]
      : [];
    const send = () =>
      b.postMessage({
        cfg,
        items: cfg.dock ? items : [],
        lang,
        metrics,
        pins,
        note: cfg.visible[4] ? note : "",
        title,
      });
    b.onmessage = (e) => {
      if (e.data === "ready") send();
    };
    send();
    return () => b.close();
  }, [cfg, data, heat, title, note, lang, pins]);
  return { cfg, save, items, pins, sync };
}
export function DesktopSettings({
  desktop: d,
}: {
  desktop: ReturnType<typeof usePanels>;
}) {
  const { cfg, save, items, pins, sync } = d;
  const [coords, type] = useState(cfg.coords);
  const valid =
    /^-?\d{1,2}(\.\d+)?\s*,\s*-?\d{1,3}(\.\d+)?$/.test(coords) &&
    coords.split(",").every((s, i) => Math.abs(+s) <= (i ? 180 : 90));
  const toggle = (k: "dock" | "hide" | "widgets", name: string) => (
    <label className="setting">
      {name}
      <input
        type="checkbox"
        checked={cfg[k]}
        onChange={() => save({ ...cfg, [k]: !cfg[k] })}
      />
    </label>
  );
  return (
    <div className="nx deskSettings">
      {toggle("widgets", l("Виджеты рабочего стола", "Desktop widgets"))}
      <div className="widgetChoices">
        {names().map((name, i) => (
          <button
            className={cfg.visible[i] ? "on" : ""}
            key={i}
            onClick={() =>
              save({
                ...cfg,
                visible: cfg.visible.map((v, j) => (j === i ? !v : v)),
              })
            }
          >
            {name}
          </button>
        ))}
      </div>
      {cfg.visible[6] && (
        <label className="setting">
          Open-Meteo · {l("Широта, долгота", "Latitude, longitude")}
          <input
            placeholder="55.76, 37.62"
            value={coords}
            onChange={(e) => type(e.target.value)}
          />
          <button
            disabled={!valid && !!coords}
            onClick={() => save({ ...cfg, coords })}
          >
            {l("Применить", "Apply")}
          </button>
        </label>
      )}
      <p>
        {l(
          "Панель можно перемещать за верхний край. Заметка берётся из обзора. Координаты погоды отправляются в Open-Meteo только при включённом виджете.",
          "Drag the panel by its top edge. The note comes from Overview. Weather coordinates are sent to Open-Meteo only while its widget is enabled.",
        )}
      </p>
      {toggle("dock", "Nexus Dock")}
      <label className="setting">
        {l("Размещение", "Position")}
        <select
          value={cfg.edge}
          onChange={(e) => save({ ...cfg, edge: e.target.value })}
        >
          {["bottom", "top", "left", "right"].map((k, i) => (
            <option key={k} value={k}>
              {
                [
                  l("Снизу", "Bottom"),
                  l("Сверху", "Top"),
                  l("Слева", "Left"),
                  l("Справа", "Right"),
                ][i]
              }
            </option>
          ))}
        </select>
      </label>
      {toggle("hide", l("Скрывать Dock автоматически", "Auto-hide Dock"))}
      <label className="setting">
        {l("Непрозрачность панелей", "Panel opacity")} · {cfg.alpha}%
        <input
          type="range"
          min="35"
          max="100"
          value={cfg.alpha}
          onChange={(e) => save({ ...cfg, alpha: +e.target.value })}
        />
      </label>
      <h2>{l("Закрепить в Dock", "Pin to Dock")}</h2>
      {pins.map((path) => (
        <button
          className="setting"
          key={path}
          title={path}
          onClick={() => sync("remove", undefined, path)}
        >
          {path.split("\\").pop()}
          <PinOff />
        </button>
      ))}
      {items
        .filter((v) => !pins.includes(v.path))
        .map((r) => (
          <button
            className="setting"
            title={r.path}
            key={r.path}
            onClick={() => sync("pin", r.pid)}
          >
            <ProcessIcon row={r} />
            {r.name}
            <Pin />
          </button>
        ))}
    </div>
  );
}
function Meter() {
  const [bars, draw] = useState<number[]>([]);
  useEffect(() => {
    let dead = false,
      id = 0;
    async function tick() {
      const peak = await mix({ meter: true }).catch(() => 0);
      if (dead) return;
      draw((old) => [...old.slice(-33), peak]);
      id = window.setTimeout(tick, 85);
    }
    tick();
    return () => {
      dead = true;
      clearTimeout(id);
    };
  }, []);
  return (
    <div className="bars98">
      {bars.map((n, i) => (
        <i key={i} style={{ height: Math.max(3, 100 * Math.sqrt(n)) + "%" }} />
      ))}
    </div>
  );
}
function Weather({ coords }: { coords: string }) {
  const [value, set] = useState<number[]>();
  useEffect(() => {
    if (!coords) return;
    const [lat, lon] = coords.split(",").map(Number);
    let dead = false;
    const load = () =>
      invoke<number[]>("forecast", { lat, lon })
        .then((v) => {
          if (!dead) set(v);
        })
        .catch(() => {
          if (!dead) set([]);
        });
    load();
    const id = setInterval(load, 1800000);
    return () => {
      dead = true;
      clearInterval(id);
    };
  }, [coords]);
  return (
    <p>
      {!coords
        ? l("Задайте координаты", "Set coordinates")
        : !value
          ? "…"
          : value.length
            ? value[0] + " °C · " + value[1] + l(" км/ч", " km/h")
            : "—"}{" "}
      <small>Open-Meteo</small>
    </p>
  );
}
function Calendar() {
  const [now, set] = useState(new Date());
  useEffect(() => {
    const i = setInterval(() => set(new Date()), 1000);
    return () => clearInterval(i);
  }, []);
  return (
    <section>
      <strong>
        {now.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit" })}
      </strong>{" "}
      {now.toLocaleDateString(locale, {
        weekday: "short",
        day: "numeric",
        month: "short",
      })}
      <div className="week98">
        {Array.from({ length: 7 }, (_, i) => {
          const d = new Date(now);
          d.setDate(d.getDate() - ((now.getDay() + 6) % 7) + i);
          return (
            <span
              key={i}
              className={d.getDate() === now.getDate() ? "today" : ""}
            >
              {d.getDate()}
            </span>
          );
        })}
      </div>
    </section>
  );
}
export function Accessory({ dock }: { dock: boolean }) {
  const [p, set] = useState<Payload>(),
    [failed, fail] = useState(false);
  useEffect(() => {
    const bus = new BroadcastChannel(busName);
    bus.onmessage = (e) => {
      if (!e.data.cfg) return;
      setLocale(e.data.lang);
      set(e.data);
    };
    bus.postMessage("ready");
    return () => bus.close();
  }, []);
  const cfg = p?.cfg;
  useEffect(() => {
    if (!dock || !cfg?.hide) return;
    let id = 0;
    const reveal = () => {
        clearTimeout(id);
        panel("dock", true, cfg.edge).catch(() => {});
      },
      hide = () => {
        clearTimeout(id);
        id = window.setTimeout(
          () => panel("dock", true, cfg.edge, true).catch(() => {}),
          450,
        );
      };
    document.addEventListener("mouseenter", reveal);
    document.addEventListener("mouseleave", hide);
    return () => {
      clearTimeout(id);
      document.removeEventListener("mouseenter", reveal);
      document.removeEventListener("mouseleave", hide);
    };
  }, [dock, cfg?.edge, cfg?.hide]);
  if (!p || !cfg) return null;
  const { items, pins, metrics: m } = p,
    style = { backgroundColor: "rgb(12 21 41 / " + cfg.alpha + "%)" };
  if (dock)
    return (
      <div className={"dock98 " + cfg.edge}>
        <div style={style}>
          {[...new Set([...pins, ...items.map((r) => r.path)])].map((path) => {
            const row = items.find((r) => r.path === path),
              name = path.split("\\").pop() || "";
            return (
              <button
                key={path}
                title={name}
                className={row ? "running" : ""}
                onClick={() => {
                  fail(false);
                  (row
                    ? invoke("focus_app", { pid: row.pid })
                    : invoke("shortcuts", { action: "launch", target: path })
                  ).catch(() => fail(true));
                }}
              >
                {row ? (
                  <ProcessIcon row={row} />
                ) : (
                  name.slice(0, 2).toUpperCase()
                )}
              </button>
            );
          })}
          {!items.length && !pins.length && "Nexus Dock"}
          {failed && "!"}
        </div>
      </div>
    );
  const v = cfg.visible;
  return (
    <div className="widgets98" style={style}>
      <div
        className="grip98"
        onMouseDown={() => getCurrentWindow().startDragging()}
      >
        <GripHorizontal />
      </div>
      {v[0] && <Calendar />}
      {v[6] && <Weather key={cfg.coords} coords={cfg.coords} />}
      {v[1] && (
        <div className="meters98">
          {["CPU", "GPU", "RAM"].map((k, i) => (
            <div key={k}>
              <small>{k}</small>
              <b>{m[i]}</b>
              {i < 2 && <small>{m[i + 3]}</small>}
            </div>
          ))}
        </div>
      )}
      {v[2] && (
        <p>
          ↓ {m[5]}　 ↑ {m[6]} MB/s
        </p>
      )}
      {v[3] && (
        <section>
          {p.title || l("Нет музыки", "No playback")}
          <div className="player98">
            {[SkipBack, Play, SkipForward].map((Icon, i) => (
              <button
                key={i}
                onClick={() =>
                  invoke("music", {
                    action: ["prev", "play", "next"][i],
                  }).catch(() => {})
                }
              >
                <Icon />
              </button>
            ))}
          </div>
        </section>
      )}
      {v[5] && <Meter />}
      {v[4] && (
        <section>{p.note || l("Заметка из обзора", "Overview note")}</section>
      )}
    </div>
  );
}
