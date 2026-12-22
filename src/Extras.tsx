import { validSession } from "./persist";
import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Camera, Video, Archive, Save, Undo2 } from "lucide-react";
import { locale } from "./locale";
export const langText = (ru: string, en: string) => (locale === "en" ? en : ru);
const l = langText;
function summary(stats: any) {
  if (!stats) return undefined;
  return Object.fromEntries(
    ["avg", "low", "rare", "long", "cpu", "gpu", "peak"].map((key) => [
      key,
      Number.isFinite(stats[key]) ? stats[key] : null,
    ]),
  );
}
export function backup(history: any[]) {
  return invoke("save_history", {
    history: history.map(({ game, key, start, duration, stats }) => ({
      key,
      game,
      stats: summary(stats),
      start,
      duration,
    })),
  });
}
export function Tools({ sessions, restore, auto, toggle, running }: any) {
  const [ids, show] = useState<number[]>([]),
    [selected, select] = useState(0),
    [confirm, ask] = useState(false),
    [msg, info] = useState("");
  const fail = (e: unknown) => info(String(e));
  const read = () =>
    invoke<number[]>("backups")
      .then((values) => {
        show(values);
        select(values[0] ?? 0);
      })
      .catch(fail);
  useEffect(() => {
    read();
  }, [sessions]);
  async function recover() {
    try {
      const history = await invoke<any[]>("load_history", { id: selected });
      if (
        !Array.isArray(history) ||
        history.length > 100 ||
        history.some((s) => !validSession(s))
      )
        throw Error(l("Неверный формат", "Invalid backup"));
      if (sessions.length) await backup(sessions);
      restore(
        history.map(({ game, key, start, duration, stats }) => ({
          key,
          game,
          start,
          duration,
          stats: summary(stats),
        })),
      );
      ask(false);
      info(l("История восстановлена", "History restored"));
    } catch (e) {
      fail(e);
    }
  }
  return (
    <div className="inner toolkit">
      <h2>{l("Захват экрана", "Screen capture")}</h2>
      <p>
        {l(
          "Откройте системный инструмент Windows и выберите область или начните запись. Для клипов требуется Xbox Game Bar.",
          "Open a Windows capture tool to select an area or start recording. Clips require Xbox Game Bar.",
        )}
      </p>
      <div className="bar">
        {[false, true].map((video) => (
          <button
            key={String(video)}
            onClick={() => invoke("capture", { video }).catch(fail)}
          >
            {video ? <Video /> : <Camera />}
            {video ? "Xbox Game Bar" : l("Снимок экрана", "Snipping Tool")}
          </button>
        ))}
      </div>
      <h2>
        <Archive />
        {l("Копии истории сессий", "Session history backups")}
      </h2>
      <p>
        {l(
          "В локальных копиях JSON хранятся названия и идентификаторы игр, время и статистика сессий. Для игр, добавленных вручную, сохраняется путь к файлу. Игровые сохранения не копируются.",
          "Local JSON backups include game titles, IDs, session times and statistics. Manually added games include the executable path. Game saves are excluded.",
        )}
      </p>
      <label className="setting">
        {l("Создавать копию после сессии", "Back up after each session")}
        <input type="checkbox" checked={auto} onChange={() => toggle(!auto)} />
      </label>
      <div className="bar">
        <button
          disabled={!sessions.length}
          onClick={() =>
            backup(sessions)
              .then(() => {
                info(l("Копия создана", "Backup saved"));
                ask(false);
                read();
              })
              .catch(fail)
          }
        >
          <Save />
          {l("Создать копию", "Back up now")}
        </button>
        {ids.length > 0 && (
          <>
            <select
              value={selected}
              onChange={(e) => {
                ask(false);
                select(+e.target.value);
              }}
            >
              {ids.map((id) => (
                <option key={id} value={id}>
                  {new Date(id).toLocaleString(locale)}
                </option>
              ))}
            </select>
            <button disabled={running} onClick={() => ask(true)}>
              <Undo2 />
              {l("Восстановить", "Restore")}
            </button>
          </>
        )}
      </div>
      {confirm && !running && (
        <div className="setting">
          {l(
            "Заменить историю? Перед заменой текущая история будет сохранена.",
            "Replace history? Current entries will be backed up first.",
          )}
          <button onClick={recover}>{l("Подтвердить", "Confirm")}</button>
          <button onClick={() => ask(false)}>{l("Отмена", "Cancel")}</button>
        </div>
      )}
      <p role="status">{msg}</p>
    </div>
  );
}
