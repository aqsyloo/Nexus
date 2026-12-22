import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { langText as l } from "./Extras";
import { locale } from "./locale";
import { Bell, X, ClipboardList } from "lucide-react";
export function Center({
  event,
  warning,
  release,
}: {
  event: string;
  warning: boolean;
  release: string;
}) {
  const [open, show] = useState(false),
    [items, set] = useState<{ at: number; text: string }[]>([]),
    [unread, mark] = useState(false);
  const record = (text: string) => {
    if (text) {
      set((prev) => [{ text, at: Date.now() }, ...prev].slice(0, 40));
      if (!open) mark(true);
    }
  };
  useEffect(() => record(event), [event]);
  useEffect(() => {
    if (warning)
      record(l("Температура достигла порога", "Temperature threshold reached"));
  }, [warning]);
  useEffect(() => {
    if (release) record(l("Доступна версия ", "Update available ") + release);
  }, [release]);
  useEffect(() => {
    if (!open) return;
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") show(false);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);
  return (
    <>
      <button
        className="bell98"
        title={l("Центр уведомлений", "Notification center")}
        onClick={() => {
          show(!open);
          mark(false);
        }}
      >
        <Bell />
        {unread && <i />}
      </button>
      {open && (
        <section className="center98">
          <button onClick={() => show(false)}>
            <X />
          </button>
          <h2>{l("Уведомления", "Notifications")}</h2>
          {items.length ? (
            items.map((item, i) => (
              <p key={i}>
                <small>{new Date(item.at).toLocaleTimeString(locale)}</small>　
                {item.text}
              </p>
            ))
          ) : (
            <p>{l("Новых уведомлений нет", "No notifications")}</p>
          )}
          <button onClick={() => set([])}>{l("Очистить", "Clear")}</button>
          <Clipboard />
        </section>
      )}
    </>
  );
}
function Clipboard() {
  const [items, set] = useState<string[]>(),
    [msg, status] = useState("");
  return (
    <>
      <h2>
        <ClipboardList />
        {l("Буфер обмена", "Clipboard history")}
      </h2>
      <p>
        {l(
          "Текст из Win + V виден до закрытия панели. Nexus его не сохраняет.",
          "Text from Win + V is visible until this panel closes. Nexus does not store it.",
        )}
      </p>
      <button
        onClick={() => {
          status("");
          if (items) set(undefined);
          else
            invoke<string[]>("clipboard_history")
              .then(set)
              .catch(() =>
                status(
                  l(
                    "Проверьте Win + V и доступ к истории",
                    "Check Win + V and history access",
                  ),
                ),
              );
        }}
      >
        {items ? l("Скрыть", "Hide") : l("Показать текст", "Show text")}
      </button>
      {items?.map((text, i) => (
        <button
          key={i}
          className="clip98"
          onClick={() =>
            navigator.clipboard
              .writeText(text)
              .then(() => status(l("Скопировано", "Copied")))
              .catch(() => status("×"))
          }
        >
          {text.slice(0, 160)}
        </button>
      ))}
      <p>
        {items?.length === 0 ? l("История пуста", "History is empty") : msg}
      </p>
    </>
  );
}
export function SessionDetails({ s, previous }: { s: any; previous: any }) {
  const a = s.stats;
  if (!a) return null;
  const value = (n: any) => (Number.isFinite(n) ? Math.round(n) : "—");
  const diff =
    previous?.stats?.avg != null && a.avg != null
      ? a.avg - previous.stats.avg
      : null;
  const dips = (a.avg && a.low != null && a.low < a.avg * 0.65) || a.long > 0;
  return (
    <details className="diagnosis">
      <summary>
        {s.game || l("Игра", "Game")} ·{" "}
        {new Date(s.start).toLocaleDateString(locale)} · {value(a.avg)} FPS ·{" "}
        {value(a.peak)} °C
      </summary>
      <p>
        1% low　{value(a.low)} FPS　·　CPU {value(a.cpu)}%　·　GPU{" "}
        {value(a.gpu)}%　·　&gt;50 ms　{value(a.long)}
      </p>
      {diff !== null && (
        <p>
          {l("К прошлой сессии", "Compared with last session")}　
          {diff > 0 ? "+" : ""}
          {value(diff)} FPS
        </p>
      )}
      {dips ? (
        <p>
          {l(
            "Есть длинные кадры или просадки. ",
            "Long frames or dips detected. ",
          )}
          {a.peak >= 90
            ? l(
                "Проверьте охлаждение и частоты под нагрузкой.",
                "Check cooling and clocks under load.",
              )
            : a.gpu >= 95
              ? l(
                  "GPU близок к пределу. Снизьте масштаб рендера и повторите тест.",
                  "GPU near capacity. Lower render scale and retest.",
                )
              : a.cpu >= 90
                ? l(
                    "Высокая загрузка CPU. Проверьте фоновые задачи.",
                    "High CPU load. Check background tasks.",
                  )
                : l(
                    "Сравните повторный прогон без фоновых загрузок. Причина по этим данным не определена.",
                    "Retest without background downloads. These samples do not establish a cause.",
                  )}
        </p>
      ) : a.avg == null ? (
        <p>
          {l(
            "Для анализа просадок включите захват FPS.",
            "Enable FPS capture to analyze dips.",
          )}
        </p>
      ) : null}
    </details>
  );
}
