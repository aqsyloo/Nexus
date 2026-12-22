import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { langText as l } from "./Extras";
import { locale, t } from "./locale";
import "./gaming.css";

export function useGaming(
  profile: string,
  show: boolean,
  report: (s: string) => void,
  values: string[],
) {
  const [bus] = useState(() => new BroadcastChannel("nexus-hud"));
  useEffect(() => {
    invoke("economy", { enabled: profile === "eco" }).catch((e) =>
      report(String(e)),
    );
  }, [profile]);
  const queue = React.useRef(Promise.resolve());
  useEffect(() => {
    queue.current = queue.current
      .then(() => invoke<void>("overlay", { show }))
      .catch((e) => report(String(e)));
  }, [show]);
  useEffect(() => {
    if (!show) return;
    const send = () => bus.postMessage(values);
    bus.onmessage = send;
    send();
    return () => {
      bus.onmessage = null;
    };
  }, [show, ...values]);
}

export function Hud() {
  const [values, set] = useState<string[]>([]);
  useEffect(() => {
    const bus = new BroadcastChannel("nexus-hud");
    bus.onmessage = (e) => set(e.data);
    bus.postMessage("ready");
    return () => bus.close();
  }, []);
  return (
    <div className="nexusHud">
      {["CPU", "GPU", "RAM", "FPS"].map((k, i) => (
        <div key={k}>
          {k}
          <b>{values[i] ?? "—"}</b>
        </div>
      ))}
    </div>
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
