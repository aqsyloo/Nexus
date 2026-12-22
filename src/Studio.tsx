import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { langText as l } from "./Extras";
import { utility } from "./Network";
import { localDay, period } from "./stats";
import { read, write } from "./persist";
import { Clips } from "./Clips";
import { Activity, Sparkles, Gamepad2, Timer } from "lucide-react";
import { stability } from "./analysis99";
import { download } from "./Designer";
import logo from "./nexus.png";
export function useValue<T>(key: string, initial: T) {
  const [x, set] = useState<T>(() => read(key, initial));
  useEffect(() => {
    write(key, x);
  }, [key, x]);
  return [x, set] as const;
}
export function useActivity(
  enabled: boolean,
  remind: number,
  signal: (s: string) => void,
) {
  const [log, save] = useValue<Record<string, Record<string, number>>>(
    "focus-history",
    {},
  );
  useEffect(() => {
    if (!enabled) return;
    let elapsed = 0,
      dead = false,
      busy = false;
    const timer = setInterval(async () => {
      if (busy) return;
      busy = true;
      try {
        const name = await invoke<string | null>("foreground");
        if (dead) return;
        if (!name) {
          elapsed = 0;
          return;
        }
        elapsed += 15;
        if (remind && elapsed >= remind * 60) {
          signal(l("Время сделать перерыв", "Time for a break"));
          elapsed = 0;
        }
        const day = localDay(new Date());
        save((old) => {
          const entry = old[day] || {};
          return Object.fromEntries(
            Object.entries({
              ...old,
              [day]: { ...entry, [name]: (entry[name] || 0) + 15 },
            })
              .sort(([a], [b]) => a.localeCompare(b))
              .slice(-366),
          );
        });
      } finally {
        busy = false;
      }
    }, 15000);
    return () => {
      dead = true;
      clearInterval(timer);
    };
  }, [enabled, remind]);
  return { log, save };
}
const duration = (ms: number) =>
  Math.floor(ms / 3600000) +
  l(" ч ", " h ") +
  Math.floor((ms / 60000) % 60) +
  l(" мин", " min");
function ActivityPage({ activity, enabled, enable, remind, reminder }: any) {
  const [days, range] = useState(7),
    [tags, tag] = useValue<Record<string, string>>("categories", {});
  const calendar = Array.from({ length: 364 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - 363 + i);
    return localDay(d);
  });
  const totals = (end: number) => {
    const apps: Record<string, number> = Object.create(null);
    for (const d of calendar.slice(364 - end - days, 364 - end))
      for (const [k, v] of Object.entries(activity.log[d] || {}))
        apps[k] = (apps[k] || 0) + Number(v);
    return Object.entries(apps).sort((a, b) => b[1] - a[1]);
  };
  const current = totals(0),
    sum = (list: [string, number][]) => list.reduce((n, [, v]) => n + v, 0);
  const categories = [
    l("Прочее", "Other"),
    l("Игры", "Games"),
    l("Работа", "Work"),
    l("Развлечения", "Entertainment"),
  ];
  return (
    <>
      <h2>
        <Activity />
        {l("Активность на ПК", "PC activity")}
      </h2>
      <label className="setting">
        {l(
          "Считать время активных приложений",
          "Track foreground applications",
        )}
        <input
          type="checkbox"
          checked={enabled}
          onChange={() => enable(!enabled)}
        />
      </label>
      <p>
        {l(
          "Локальная выборка каждые 15 с. Минута без ввода приостанавливает учёт. Хранятся имена процессов и время по дням.",
          "Local samples every 15 s. Pauses after one minute without input. Only process names and daily totals are stored.",
        )}
      </p>
      <label className="setting">
        {l("Перерыв, мин", "Break reminder, min")}
        <select
          disabled={!enabled}
          value={remind}
          onChange={(e) => reminder(+e.target.value)}
        >
          {[0, 20, 30, 45, 60, 90].map((n) => (
            <option key={n} value={n}>
              {n || l("Выкл.", "Off")}
            </option>
          ))}
        </select>
      </label>
      <div className="nxcalendar">
        {calendar.map((day) => {
          const seconds = Object.values<number>(activity.log[day] || {}).reduce(
            (a, b) => a + b,
            0,
          );
          return (
            <i
              key={day}
              title={day + " · " + duration(seconds * 1000)}
              style={{
                opacity: seconds ? Math.min(1, 0.28 + seconds / 21600) : 0.07,
              }}
            />
          );
        })}
      </div>
      <div className="bar">
        {[1, 7, 30].map((n) => (
          <button
            key={n}
            className={days === n ? "on" : ""}
            onClick={() => range(n)}
          >
            {n} {l("дн.", "days")}
          </button>
        ))}
        <button
          onClick={() => {
            if (
              confirm(
                l(
                  "Стереть статистику приложений?",
                  "Clear application history?",
                ),
              )
            ) {
              activity.save({});
              tag({});
            }
          }}
        >
          {l("Очистить", "Clear")}
        </button>
      </div>
      <h2>
        {duration(sum(current) * 1000)} ·{" "}
        {l("прошлый период", "previous period")}{" "}
        {duration(sum(totals(days)) * 1000)}
      </h2>
      <div className="nxgrid">
        {categories.map((s, i) => (
          <div key={s}>
            {s}
            <strong>
              {duration(
                sum(current.filter(([name]) => +(tags[name] || 0) === i)) *
                  1000,
              )}
            </strong>
          </div>
        ))}
      </div>
      {current.map(([name, v]) => (
        <div className="setting" key={name}>
          {name} · {duration(v * 1000)}
          <select
            value={tags[name] || "0"}
            onChange={(e) => tag({ ...tags, [name]: e.target.value })}
          >
            {categories.map((s, i) => (
              <option key={i} value={i}>
                {s}
              </option>
            ))}
          </select>
        </div>
      ))}
    </>
  );
}
function Weekly({ sessions }: { sessions: any[] }) {
  const now = Date.now(),
    start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - 6);
  const previous = +start - 1;
  const rows = period(sessions, 7, now),
    prior = period(sessions, 7, previous);
  const scores = (a: number, b: number) =>
    sessions
      .filter((s) => s.start >= a && s.start < b)
      .map((s) => stability(s.stats))
      .filter((n): n is number => n != null);
  const values = scores(+start, now + 1),
    before = new Date(start);
  before.setDate(before.getDate() - 7);
  const old = scores(+before, +start),
    mean = (list: number[]) =>
      list.length
        ? Math.round(list.reduce((a, b) => a + b) / list.length)
        : null;
  const sum = (r: [string, number][]) => r.reduce((n, [, ms]) => n + ms, 0);
  const weekly = {
    generated: new Date(now).toISOString(),
    from: start.toISOString(),
    games: rows.map(([game, ms]) => ({ game, ms })),
    previousWeekMs: sum(prior),
    measuredSessions: values.length,
    stability: mean(values),
    previousStability: mean(old),
  };
  return (
    <div>
      <h2>{l("Отчёт за неделю", "Weekly report")}</h2>
      <p>
        {l(
          "Последние 7 дней / предыдущие 7 дней",
          "Last 7 days / previous 7 days",
        )}{" "}
        · {duration(sum(rows))} / {duration(sum(prior))}
      </p>
      <p>
        {l("Стабильность", "Stability")} · {mean(values) ?? "—"} /{" "}
        {mean(old) ?? "—"}　{l("Сессий с замерами", "Measured sessions")} ·{" "}
        {values.length} / {old.length}
      </p>
      <button
        disabled={!rows.length}
        onClick={() => download("Nexus-week.json", weekly)}
      >
        {l("Скачать отчёт", "Download report")} ↓ JSON
      </button>
    </div>
  );
}
function Wrapped({ sessions, game }: any) {
  const [days, range] = useState(7),
    [idx, pick] = useState(0),
    [chosen, select] = useState(""),
    [notes, save] = useValue<Record<string, string>>("companions", {});
  const ranking = period(sessions, days, Date.now()),
    total = duration(ranking.reduce((a, [, v]) => a + v, 0)),
    s = sessions[idx] || sessions[0],
    stats = s?.stats;
  const names = Array.from(
      new Set<string>(
        [game, ...sessions.map((s: any) => s.game)].filter(Boolean),
      ),
    ),
    name = chosen || names[0] || "";
  const share = async () => {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1080;
    const c = canvas.getContext("2d")!,
      g = c.createLinearGradient(0, 0, 1080, 1080);
    g.addColorStop(0, "#102d44");
    g.addColorStop(0.58, "#11182f");
    g.addColorStop(1, "#52215d");
    c.fillStyle = g;
    c.fillRect(0, 0, 1080, 1080);
    const img = new Image();
    img.src = logo;
    await img.decode();
    c.drawImage(img, 72, 72, 86, 86);
    c.fillStyle = "#86ece1";
    c.font = "bold 36px Segoe UI";
    c.fillText("NEXUS   /   GAMING WRAPPED", 190, 130);
    c.font = "bold 96px Segoe UI";
    c.fillStyle = "white";
    c.fillText(total, 72, 324, 900);
    c.font = "34px Segoe UI";
    c.fillText(
      days + l(" дней · история сессий", " days · session history"),
      72,
      393,
    );
    ranking.slice(0, 5).forEach(([title, n], i) => {
      const y = 506 + i * 100;
      c.fillStyle = "#ffffff";
      c.fillText(title || l("Без названия", "Untitled"), 72, y, 660);
      c.fillText(duration(n), 788, y, 224);
      c.fillStyle = "#76f1d6";
      c.fillRect(72, y + 25, (935 * n) / ranking[0][1], 7);
    });
    const a = document.createElement("a");
    a.href = canvas.toDataURL();
    a.download = "Nexus-Wrapped.png";
    a.click();
  };
  return (
    <>
      <div className="nxhero">
        <h2>
          <Sparkles />
          Gaming Wrapped
        </h2>
        <div className="bar">
          {[7, 30, 365].map((n) => (
            <button
              key={n}
              className={days === n ? "on" : ""}
              onClick={() => range(n)}
            >
              {n} {l("дн.", "days")}
            </button>
          ))}
          <button onClick={share} disabled={!ranking.length}>
            Nexus Share ↓ PNG
          </button>
        </div>
        <h1>{total}</h1>
        <small>
          {l("По последним 100 сессиям", "Based on the last 100 sessions")}
        </small>
        {ranking.slice(0, 5).map(([k, v]) => (
          <div className="setting" key={k}>
            {k || "—"}
            <b>{duration(v)}</b>
          </div>
        ))}
      </div>
      <Weekly sessions={sessions} />
      <h2>Game Insights</h2>
      {s ? (
        <>
          <select value={idx} onChange={(e) => pick(+e.target.value)}>
            {sessions.map((x: any, i: number) => (
              <option key={x.start} value={i}>
                {x.game} · {new Date(x.start).toLocaleString()} · {x.duration}
              </option>
            ))}
          </select>
          <div className="nxgrid">
            {[
              ["FPS", "avg"],
              ["1% Low", "low"],
              ["0.1% Low", "rare"],
              ["CPU %", "cpu"],
              ["GPU %", "gpu"],
              [l("Пик °C", "Peak °C"), "peak"],
              [l("Кадры > 50 мс", "Frames > 50 ms"), "long"],
            ].map(([label, key]) => (
              <div key={key}>
                {label}
                <strong>
                  {stats?.[key] == null ? "—" : Math.round(stats[key])}
                </strong>
              </div>
            ))}
          </div>
          <p>
            {!stats?.avg
              ? l(
                  "Для анализа FPS включите захват во время игры.",
                  "Enable capture during play for FPS analysis.",
                )
              : stats.low != null && stats.low < stats.avg * 0.65
                ? l(
                    "1% Low ниже 65% среднего FPS. Проверьте график времени кадра и фоновые процессы.",
                    "1% low is below 65% of average FPS. Check frame times and background tasks.",
                  )
                : l(
                    "Сравните с предыдущей сессией в разделе игры.",
                    "Compare with your previous run on the session page.",
                  )}
          </p>
          {stats?.gpu >= 95 && (
            <p>
              {l(
                "Средняя загрузка GPU от 95%. Попробуйте уменьшить масштаб рендера.",
                "Average GPU load reached 95%. Try lowering render scale.",
              )}
            </p>
          )}
          {stats?.cpu >= 90 && (
            <p>
              {l(
                "Высокая загрузка CPU. Проверьте фоновые задачи.",
                "High CPU load. Check background tasks.",
              )}
            </p>
          )}
        </>
      ) : (
        <p>{l("Завершите первую сессию", "Finish your first session")}</p>
      )}
      <h2>
        <Gamepad2 />
        Game Companion
      </h2>
      <select value={name} onChange={(e) => select(e.target.value)}>
        {names.map((n) => (
          <option key={n}>{n}</option>
        ))}
      </select>
      <textarea
        disabled={!name}
        placeholder={l(
          "Заметки, ссылки, тактики для игры",
          "Game notes, links and strategies",
        )}
        value={notes["game:" + name] || ""}
        maxLength={8192}
        onChange={(e) => save({ ...notes, ["game:" + name]: e.target.value })}
      />
    </>
  );
}
function SystemPanel() {
  const [tab, set] = useState(""),
    [rows, list] = useState<any[]>([]),
    [busy, wait] = useState(false),
    [previous, remember] = useValue("prior-plan", "");
  async function load(k: string) {
    wait(true);
    set(k);
    list([]);
    try {
      const r =
        k === "health" ? await invoke<any>("equipment") : await utility(k);
      list(k === "health" ? r.disks || [] : k === "sleep" ? [r] : r);
    } catch {
      set("error");
    } finally {
      wait(false);
    }
  }
  async function power(id: string) {
    const old = rows.find((x) => x.active);
    if (
      !old ||
      !confirm(
        l("Изменить схему питания Windows?", "Change Windows power plan?"),
      )
    )
      return;
    try {
      await invoke("power_plan", { id });
      remember(id === previous ? "" : old.id);
      load("plans");
    } catch {
      set("error");
      list([]);
    }
  }
  return (
    <>
      <h2>{l("Обслуживание Windows", "Windows maintenance")}</h2>
      <div className="bar">
        {[
          ["health", l("Здоровье дисков", "Drive health")],
          ["startup", l("Автозагрузка", "Startup")],
          ["sleep", l("Что мешает сну", "Sleep blockers")],
          ["plans", l("Электропитание", "Power plans")],
        ].map(([k, n]) => (
          <button
            key={k}
            className={tab === k ? "on" : ""}
            disabled={busy}
            onClick={() => load(k)}
          >
            {n}
          </button>
        ))}
      </div>
      {tab === "startup" && (
        <button onClick={() => utility("startup-settings")}>
          {l("Управление автозагрузкой", "Manage startup apps")} ↗
        </button>
      )}
      {tab === "plans" && previous && (
        <button onClick={() => power(previous)}>
          {l("Вернуть прежнюю схему", "Restore previous plan")}
        </button>
      )}
      {busy ? (
        "…"
      ) : tab === "error" ? (
        l("Нет доступа к данным Windows", "Windows information unavailable")
      ) : tab && !rows.length ? (
        <p>—</p>
      ) : (
        rows.map((r, i) =>
          tab === "sleep" ? (
            <pre key={i}>{r}</pre>
          ) : (
            <div className="setting" key={i}>
              {r.name || r.Name}
              {tab === "health" ? (
                <b>
                  {r.health} · {r.temp ?? "—"}°C · {l("Износ", "Wear")}{" "}
                  {r.wear ?? "—"}%
                </b>
              ) : tab === "plans" ? (
                <button disabled={r.active} onClick={() => power(r.id)}>
                  {r.active ? "✓" : l("Применить", "Apply")}
                </button>
              ) : (
                <small>{r.Location}</small>
              )}
            </div>
          ),
        )
      )}
      <Duplicates />
    </>
  );
}
function Duplicates() {
  const [results, set] = useState<string[][]>([]),
    [status, info] = useState(""),
    [busy, wait] = useState(false);
  async function scan(files: File[]) {
    wait(true);
    set([]);
    try {
      const map = new Map<number, File[]>(),
        groups = new Map<string, string[]>();
      for (const f of files) {
        if (f.size > 0 && f.size <= 64 * 1024 * 1024)
          map.set(f.size, [...(map.get(f.size) || []), f]);
      }
      const possible = Array.from(map.values())
        .filter((g) => g.length > 1)
        .flat();
      let count = 0;
      for (const f of possible) {
        info(++count + " / " + possible.length);
        const digest = await crypto.subtle.digest(
          "SHA-256",
          await f.arrayBuffer(),
        );
        const hash = Array.from(new Uint8Array(digest)).join("-");
        groups.set(hash, [
          ...(groups.get(hash) || []),
          f.webkitRelativePath || f.name,
        ]);
      }
      const hits = Array.from(groups.values()).filter((g) => g.length > 1);
      set(hits);
      info(l("Групп совпадений", "Matching groups") + " · " + hits.length);
    } catch {
      info(l("Ошибка чтения", "Read error"));
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <h2>{l("Дубликаты", "Duplicates")}</h2>
      <p>
        {l(
          "Сравнение непустых файлов до 64 МБ по SHA-256 в выбранной папке. Только чтение.",
          "Read-only SHA-256 comparison of nonempty files up to 64 MiB in a chosen folder.",
        )}
      </p>
      <input
        type="file"
        multiple
        {...{ webkitdirectory: "" }}
        disabled={busy}
        onChange={(e) => {
          const files = Array.from(e.target.files || []);
          if (files.length) scan(files);
          e.target.value = "";
        }}
      />
      <p>{status}</p>
      {results.map((group, i) => (
        <pre key={i}>{group.join("\n")}</pre>
      ))}
    </>
  );
}
export function Studio(p: any) {
  const [tab, set] = useState(0);
  return (
    <div hidden={!p.visible} className="inner nx">
      <div className="bar nxtabs">
        {[
          "Game Boost",
          l("Отчёты", "Insights"),
          l("Активность", "Activity"),
          l("Клипы", "Clips"),
          "Windows",
        ].map((v, i) => (
          <button
            key={v}
            className={tab === i ? "on" : ""}
            onClick={() => set(i)}
          >
            {v}
          </button>
        ))}
      </div>
      {p.visible && tab === 0 && p.boost}
      {p.visible && tab === 1 && <Wrapped {...p} />}
      {p.visible && tab === 2 && <ActivityPage {...p} />}
      <Clips visible={p.visible && tab === 3} report={p.report} />
      {p.visible && tab === 4 && <SystemPanel />}
    </div>
  );
}
