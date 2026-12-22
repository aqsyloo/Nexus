import { read as loadPref, write as storePref } from "./persist";
import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { langText as l } from "./Extras";
import { locale, t } from "./locale";
import "./gaming.css";

const labels = [
  "CPU",
  "GPU",
  "RAM",
  "FPS",
  "CPU °C",
  "GPU °C",
  "1% Low",
  "0.1% Low",
  "VRAM MB",
  "GPU MHz",
  "GPU W",
  "CPU W",
  "Ping ms",
  "Loss %",
  "Time",
  "Session",
  "Music",
  "Frame ms",
];
const initial = {
  alpha: 94,
  scale: 100,
  fields: [0, 1, 2, 3],
  tone: "#6fe6db",
  font: "Segoe UI",
};
type Prefs = typeof initial;
export function useGaming(
  profile: string,
  show: boolean,
  report: (s: string) => void,
  toggle: () => void,
  restore: () => void,
  recording: boolean,
  values: string[],
) {
  const [bus] = useState(() => new BroadcastChannel("nexus-hud"));
  const [prefs, save] = useState<Prefs>(() => loadPref("hud-prefs", initial));
  const columns = Math.min(
    prefs.fields.length,
    Math.floor(900 / ((90 * prefs.scale) / 100)),
  );
  const [edit, move] = useState(false),
    [shortcut, registered] = useState(false),
    [reset, resetPosition] = useState(0);
  useEffect(() => {
    invoke<boolean>("hud_shortcut")
      .then(registered)
      .catch(() => registered(false));
    const on = listen("hud-toggle", toggle),
      tray = listen("tray-restore", restore);
    return () => {
      on.then((f) => f());
      tray.then((f) => f());
      bus.close();
    };
  }, []);
  useEffect(() => {
    invoke("economy", { enabled: profile === "eco" }).catch((e) =>
      report(String(e)),
    );
  }, [profile]);
  const queue = React.useRef(Promise.resolve());
  const priorReset = React.useRef(0);
  useEffect(() => {
    if (!show) move(false);
    const reposition = priorReset.current !== reset;
    priorReset.current = reset;
    queue.current = queue.current
      .then(() =>
        invoke<void>("overlay", {
          show,
          edit,
          width: Math.round(
            (Math.max(edit && recording ? 288 : 0, 90 * columns) *
              prefs.scale) /
              100,
          ),
          height: Math.round(
            ((66 * Math.ceil(prefs.fields.length / columns) +
              (edit && recording ? 42 : 0)) *
              prefs.scale) /
              100,
          ),
          reset: reposition,
        }),
      )
      .catch((e) => report(String(e)));
  }, [show, edit, recording, prefs.fields.length, prefs.scale, reset]);
  useEffect(() => {
    storePref("hud-prefs", prefs);
  }, [prefs]);
  useEffect(() => {
    if (!show) return;
    const send = () => bus.postMessage({ values, prefs, edit, recording });
    bus.onmessage = (e) => {
      if (e.data === "lock" && edit) move(false);
      if (e.data === "ready") send();
    };
    send();
    return () => {
      bus.onmessage = null;
    };
  }, [show, edit, recording, prefs, ...values]);
  return (
    <section className="hudSetup">
      <h2>{l("Оверлей", "Overlay")} · Ctrl + Shift + F10</h2>
      {!shortcut && (
        <p>
          {l("Сочетание клавиш недоступно", "Keyboard shortcut unavailable")}
        </p>
      )}
      <div className="bar">
        <button className={show ? "on" : ""} onClick={toggle}>
          {show ? l("Скрыть", "Hide") : l("Показать", "Show")}
        </button>
        <button
          disabled={!show}
          className={edit ? "on" : ""}
          onClick={() => move(!edit)}
        >
          {edit
            ? l("Закрепить", "Lock position")
            : l("Переместить", "Move overlay")}
        </button>
        <button disabled={!show} onClick={() => resetPosition((x) => x + 1)}>
          {l("В левый верхний угол", "Top left")}
        </button>
      </div>
      {edit && (
        <p>
          {l(
            "Перетащите оверлей и закрепите его. Во время записи здесь доступны кнопки захвата.",
            "Drag the overlay and lock it for click-through. Capture controls appear while recording.",
          )}
        </p>
      )}
      {(["alpha", "scale"] as const).map((key) => (
        <label key={key} className="setting">
          {key === "alpha"
            ? l("Непрозрачность", "Opacity")
            : l("Масштаб", "Scale")}{" "}
          · {prefs[key]}%
          <input
            type="range"
            min={key === "alpha" ? 30 : 75}
            max={key === "alpha" ? 100 : 150}
            value={prefs[key]}
            onChange={(e) => save({ ...prefs, [key]: +e.target.value })}
          />
        </label>
      ))}
      <div className="bar">
        <input
          type="color"
          aria-label="HUD"
          value={prefs.tone || initial.tone}
          onChange={(e) => save({ ...prefs, tone: e.target.value })}
        />
        <select
          value={prefs.font || initial.font}
          onChange={(e) => save({ ...prefs, font: e.target.value })}
        >
          {["Segoe UI", "Consolas", "Arial"].map((f) => (
            <option key={f}>{f}</option>
          ))}
        </select>
        {[
          ["Minimal", [0, 2, 3]],
          ["Pro", [3, 6, 7, 17, 0, 1, 2, 12]],
          ["Thermal", [4, 5, 8, 9, 10, 11]],
        ].map(([n, a]) => (
          <button
            key={String(n)}
            onClick={() => save({ ...prefs, fields: a as number[] })}
          >
            {String(n)}
          </button>
        ))}
      </div>
      <div className="bar" style={{ flexWrap: "wrap", height: "auto" }}>
        {prefs.fields.map((id, i) => (
          <button
            key={id}
            disabled={!i}
            title={l("Сдвинуть влево", "Move left")}
            onClick={() => {
              const fields = prefs.fields.slice();
              fields.splice(i, 1);
              fields.splice(i - 1, 0, id);
              save({ ...prefs, fields });
            }}
          >
            {i ? "← " : ""}
            {labels[id]}
          </button>
        ))}{" "}
      </div>
      <div className="bar" style={{ flexWrap: "wrap", height: "auto" }}>
        {labels.map((n, i) => {
          const enabled = prefs.fields.includes(i);
          return (
            <button
              key={i}
              aria-pressed={enabled}
              disabled={enabled && prefs.fields.length === 1}
              className={enabled ? "on" : ""}
              onClick={() =>
                save({
                  ...prefs,
                  fields: enabled
                    ? prefs.fields.filter((x) => x !== i)
                    : [...prefs.fields, i],
                })
              }
            >
              {[
                l("Время", "Time"),
                l("Сессия", "Session"),
                l("Музыка", "Music"),
                l("Кадр мс", "Frame ms"),
              ][i - 14] || n}
            </button>
          );
        })}
      </div>
    </section>
  );
}
export function Hud() {
  const [packet, set] = useState<{
    prefs: Prefs;
    edit: boolean;
    values: string[];
    recording: boolean;
  }>({ prefs: initial, values: [], edit: false, recording: false });
  useEffect(() => {
    const bus = new BroadcastChannel("nexus-hud");
    bus.onmessage = (e) => {
      if (e.data?.prefs) set(e.data);
    };
    bus.postMessage("ready");
    return () => bus.close();
  }, []);
  const { prefs, edit, values } = packet;
  const columns = Math.min(
    prefs.fields.length,
    Math.floor(900 / ((90 * prefs.scale) / 100)),
  );
  return (
    <div
      onMouseDown={(e) => {
        if (edit && e.button === 0) getCurrentWindow().startDragging();
      }}
      className="nexusHud"
      style={{
        zoom: prefs.scale / 100,
        opacity: prefs.alpha / 100,
        height:
          64 * Math.ceil(prefs.fields.length / columns) +
          (edit && packet.recording ? 42 : 0),
        color: prefs.tone || initial.tone,
        fontFamily: prefs.font || initial.font,
        gridTemplateColumns: "repeat(" + columns + ",1fr)",
        borderColor: edit ? "#71ffdb" : undefined,
        cursor: edit ? "move" : "default",
      }}
    >
      {prefs.fields.map((i) => (
        <div key={i} style={{ minWidth: 0, position: "relative" }}>
          {[
            l("Время", "Time"),
            l("Сессия", "Session"),
            l("Музыка", "Music"),
            l("Кадр мс", "Frame ms"),
          ][i - 14] || labels[i]}
          <b
            style={{
              overflow: "hidden",
              whiteSpace: "nowrap",
              textOverflow: "ellipsis",
              fontSize: i >= 15 ? 13 : 16,
            }}
          >
            {values[i] ?? "—"}
          </b>
          {i === 17 && values[18] && (
            <svg width="78" height="14" viewBox="0 0 78 14">
              <polyline stroke="currentColor" fill="none" points={values[18]} />
            </svg>
          )}
        </div>
      ))}
      {edit && packet.recording && <CaptureBar />}
    </div>
  );
}
function CaptureBar() {
  const [bus] = useState(() => new BroadcastChannel("nexus-capture"));
  const [mode, update] = useState<{
    rolling: boolean;
    busy: boolean;
    result?: string;
  }>();
  useEffect(() => {
    bus.onmessage = (e) => update(e.data);
    bus.postMessage("ready");
    return () => bus.close();
  }, []);
  return (
    <section className="b2capture" onMouseDown={(e) => e.stopPropagation()}>
      <span style={{ color: "#ff899e" }}>{mode?.result || "● REC"}</span>
      <button
        disabled={!mode || mode.busy}
        onClick={() => bus.postMessage("photo")}
      >
        {l("Снимок", "Photo")}
      </button>
      {mode?.rolling && (
        <button disabled={mode.busy} onClick={() => bus.postMessage("clip")}>
          {l("Клип", "Clip")}
        </button>
      )}
      <button
        disabled={!mode || mode.busy}
        onClick={() => bus.postMessage("end")}
      >
        {l("Стоп", "Stop")}
      </button>
      <button
        title={l("Закрепить", "Lock")}
        onClick={() => {
          const b = new BroadcastChannel("nexus-hud");
          b.postMessage("lock");
          b.close();
        }}
      >
        ✓
      </button>
    </section>
  );
}

type Entry = { start: number; duration: string; game: string };
export function Week({
  sessions,
  now,
  open,
}: {
  sessions: Entry[];
  now: number;
  open?: () => void;
}) {
  const [game, filter] = useState("");
  const titles = Array.from(
    new Set(sessions.map((s) => s.game).filter(Boolean)),
  ).sort((a, b) => a.localeCompare(b));
  const selected = titles.includes(game) ? game : "";
  const entries = selected
    ? sessions.filter((s) => s.game === selected)
    : sessions;
  const days = Array.from({ length: 8 }, (_, i) => {
    const d = new Date(now);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() + i - 6);
    return d;
  });
  const totals = days.slice(0, 7).map((day, i) =>
    entries.reduce((sum, s) => {
      const end =
        s.start +
        1000 * s.duration.split(":").reduce((v, n) => 60 * v + Number(n), 0);
      return (
        sum + Math.max(0, Math.min(end, +days[i + 1]) - Math.max(s.start, +day))
      );
    }, 0),
  );
  const total = totals.reduce((a, b) => a + b, 0);
  const duration = (ms: number) =>
    Math.floor(ms / 3600000) +
    " " +
    t("ч") +
    " " +
    (Math.floor(ms / 60000) % 60) +
    " " +
    t("мин");
  return (
    <div className="weekly">
      <div>
        <small>{l("За 7 дней", "Last 7 days")}</small>
        <strong>{duration(total)}</strong>
        {open ? (
          <button className="weeklyLink" onClick={open}>
            {l("Библиотека", "Gaming Center")} ↗
          </button>
        ) : (
          <select
            aria-label={l("Статистика игры", "Game statistics")}
            value={selected}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">{l("Все сессии", "All sessions")}</option>
            {titles.map((title) => (
              <option key={title}>{title}</option>
            ))}
          </select>
        )}
      </div>
      <div className="days">
        {totals.map((v, i) => (
          <div
            key={i}
            title={days[i].toLocaleDateString(locale) + " · " + duration(v)}
          >
            <i style={{ height: 3 + (38 * v) / Math.max(1, ...totals) }} />
            {days[i].toLocaleDateString(locale, { weekday: "short" })}
          </div>
        ))}
      </div>
    </div>
  );
}
