import { Assistant, Delta } from "./Assistant";
import { Update } from "./Update";
import { read as loadPref, write as storePref } from "./persist";
import { newerVersion } from "./versions";
import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  Download,
  RefreshCw,
  ArrowUpRight,
  Activity,
  TriangleAlert,
} from "lucide-react";
import { langText as l } from "./Extras";
import { locale, t } from "./locale";

type Sample = (number | null)[];
type Frames = {
  pid: number;
  running: boolean;
  count: number;
  long?: number;
  avg: number | null;
  low: number | null;
  rare: number | null;
  fps: number | null;
  frames: number[];
  status: string;
};
const empty: Frames = {
  pid: 0,
  running: false,
  count: 0,
  avg: null,
  low: null,
  rare: null,
  fps: null,
  frames: [],
  status: "",
};
const f = (n: number | null | undefined, unit = "", digits = 1) =>
  n == null || !Number.isFinite(n)
    ? "—"
    : n.toLocaleString(locale, { maximumFractionDigits: digits }) + unit;
const bytes = (n: number) =>
  n == null
    ? "—"
    : n >= 2 ** 30
      ? f(n / 2 ** 30, t(" ГБ"))
      : n >= 2 ** 20
        ? f(n / 2 ** 20, t(" МБ"))
        : f(n / 1024, t(" КБ"));
const value = (n: any, i: number) =>
  n == null
    ? "—"
    : i === 2
      ? bytes(n)
      : [3, 4, 6, 7].includes(i)
        ? bytes(n) + t("/с")
        : f(n, i === 8 || i === 9 ? " °C" : i === 11 ? " FPS" : "%");
const average = (a: number[]) =>
  a.length ? a.reduce((x, y) => x + y, 0) / a.length : null;
function pref<T>(key: string, initial: T) {
  const [x, set] = useState<T>(() => loadPref(key, initial));
  useEffect(() => {
    storePref(key, x);
  }, [x]);
  return [x, set] as const;
}
export function useTelemetry(
  data: any,
  page: number,
  paused: boolean,
  start: number,
  hud: boolean,
  heatDelay: number,
) {
  const history = useRef<Sample[]>([]);
  const [, redraw] = useState(0);
  const [hardware, hw] = useState<any>({}),
    [heat, setHeat] = useState<any>({}),
    [frame, frames] = useState<Frames>(empty);
  const [lhm, provider] = pref("lhm", false),
    [limit, threshold] = pref("heat-limit", 90),
    [automatic, enable] = pref("update-check", true);
  const [release, tag] = useState(""),
    [checking, check] = useState(false);
  const totals = useRef({ start, points: 0, cpu: 0, gpu: 0, gpus: 0, peak: 0 });
  const source = useRef(0);
  const lastScan = useRef(0);
  const scan = useRef<Promise<unknown> | null>(null);
  const active = !paused && (page === 1 || !!start || hud);
  const [modal, dialog] = useState(false);
  useEffect(() => {
    if (page !== 1 || paused) return;
    let alive = true;
    function refresh() {
      if (!scan.current)
        scan.current = invoke("equipment").finally(() => {
          scan.current = null;
        });
      scan.current
        .then((x) => {
          if (alive) {
            hw(x);
            lastScan.current = Date.now();
          }
        })
        .catch(() => {});
    }
    const initial = window.setTimeout(() => {
      if (Date.now() - lastScan.current > 60000) refresh();
    }, 260);
    const id = setInterval(refresh, 120000);
    return () => {
      alive = false;
      clearInterval(id);
      clearTimeout(initial);
    };
  }, [page === 1, paused]);
  useEffect(() => {
    if (!active) {
      setHeat({});
      return;
    }
    let alive = true,
      id = 0;
    async function sensor() {
      const v = await invoke("thermal", { lhm }).catch(() => ({}));
      if (alive) {
        setHeat(v);
        id = window.setTimeout(sensor, heatDelay * 1000);
      }
    }
    id = window.setTimeout(sensor, start || hud ? 0 : 250);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [active, lhm, heatDelay]);
  useEffect(() => {
    if (!frame.running && (page !== 2 || frame.status === "imported")) return;
    let alive = true;
    const poll = () =>
      invoke<Frames>("frame_stats")
        .then((v) => {
          if (alive) frames(v);
        })
        .catch(() => {});
    poll();
    const id = setInterval(poll, 1000);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [page === 2, frame.running, frame.status]);
  useEffect(() => {
    if (!data) return;
    const now = Date.now(),
      point = [
        now,
        ...data.metrics,
        data.down,
        data.up,
        heat.cpu ?? null,
        heat.gpu ?? null,
        data.battery?.level ?? null,
        frame.fps,
      ];
    const buffer = history.current;
    while (
      buffer.length &&
      (buffer.length >= 1801 || Number(buffer[0][0]) <= now - 1800000)
    )
      buffer.shift();
    buffer.push(point);
    if (page === 1) redraw((n) => n + 1);
    if (start) {
      if (totals.current.start !== start)
        totals.current = { start, points: 0, cpu: 0, gpu: 0, gpus: 0, peak: 0 };
      const a = totals.current;
      a.points++;
      a.cpu += data.metrics[0];
      if (data.metrics[4] != null) {
        a.gpus++;
        a.gpu += data.metrics[4];
      }
      a.peak = Math.max(a.peak, heat.cpu || 0, heat.gpu || 0);
    }
  }, [data]);
  const checkNow = async () => {
    check(true);
    try {
      const version = await invoke<string>("check_release");
      tag(version);
      storePref("rc-release-check", [Date.now(), version]);
    } catch {
      tag("error");
    } finally {
      check(false);
    }
  };
  useEffect(() => {
    if (!automatic) return;
    const run = () => {
      const [stamp, version] = loadPref<[number, string]>("rc-release-check", [
        0,
        "",
      ]);
      if (Date.now() - stamp >= 86400000) checkNow();
      else tag(version);
    };
    run();
    const id = setInterval(run, 86400000);
    return () => clearInterval(id);
  }, [automatic]);
  const current = "1.0.0-rc.1";
  const newer = newerVersion(current, release);
  const [setup, detect] = useState<{ installed: boolean; backup: string }>(),
    [autoInstall, allow] = pref("setup-updates", false),
    [restore, rollback] = useState(false),
    [failed, deny] = useState(false);
  useEffect(() => {
    if ((!autoInstall && page !== 5) || setup) return;
    invoke<any>("update_msi", { action: "installed", version: "" })
      .then(detect)
      .catch(() => deny(true));
  }, [autoInstall, page]);
  useEffect(() => {
    if (!setup?.installed) return;
    invoke("plan_update", {
      action: restore
        ? "restore"
        : automatic && autoInstall && newer
          ? "auto"
          : "",
    })
      .then(() => deny(false))
      .catch(() => deny(true));
  }, [setup, restore, automatic, autoInstall, newer]);
  const updates = (
    <>
      <h2>{l("Обновления", "Updates")} · Beyond RC</h2>
      <p>
        {l(
          "Канал RC 1.0 · Стабильная версия устанавливается отдельно.",
          "RC 1.0 channel · Stable releases install separately.",
        )}
      </p>
      {setup && !setup.installed && (
        <p>
          {l(
            "Для установки обновлений при выходе используйте установщик Beyond RC.",
            "Use Beyond RC Setup for updates on exit.",
          )}
        </p>
      )}
      {setup?.installed && autoInstall && automatic && newer && (
        <p role="status">
          {l("Обновление после выхода", "Update on exit")} · v{release}
        </p>
      )}
      <button
        className="setting"
        role="switch"
        aria-checked={automatic}
        onClick={() => enable(!automatic)}
      >
        {l("Проверять GitHub раз в день", "Check GitHub daily")}
        <span className="toggle" />
      </button>
      {setup?.installed && (
        <>
          <label className="setting">
            {l(
              "Устанавливать проверенные обновления после выхода",
              "Install verified updates after exit",
            )}
            <input
              type="checkbox"
              checked={autoInstall}
              onChange={() => {
                if (!autoInstall) enable(true);
                allow(!autoInstall);
              }}
            />
          </label>
          {setup.backup && (
            <button
              className="setting"
              onClick={() => {
                rollback(!restore);
                allow(false);
              }}
            >
              {restore
                ? l("Отменить откат при выходе", "Cancel rollback on exit")
                : l("Откат при выходе к версии ", "Restore on exit to ") +
                  setup.backup}
            </button>
          )}
        </>
      )}
      {failed && (
        <p>
          {l("План обновления недоступен", "Update scheduling unavailable")}
        </p>
      )}
      <div className="bar update">
        <button disabled={checking} onClick={checkNow}>
          <RefreshCw />
          {l("Проверить", "Check now")}
        </button>
        <button onClick={() => dialog(true)}>
          {l("Что нового", "Release notes")}
        </button>
        <button onClick={() => invoke("release_page")}>
          <ArrowUpRight />
          GitHub Releases
        </button>
        <small>
          {checking
            ? "…"
            : release === "error"
              ? l("GitHub недоступен", "GitHub unavailable")
              : release
                ? l("Последний выпуск", "Latest release") + " · v" + release
                : ""}
        </small>
      </div>
    </>
  );
  const warning =
    active && Math.max(heat.cpu || 0, heat.gpu || 0, heat.hot || 0) >= limit;
  const flags = (
    <>
      {warning && (
        <span className="hotFlag" role="alert">
          <TriangleAlert />
          {l("Высокая температура", "High temperature")} ·{" "}
          {Math.max(heat.cpu || 0, heat.gpu || 0, heat.hot || 0)} °C
        </span>
      )}
      {newer && (
        <button className="on" onClick={() => dialog(true)}>
          <Download />v{release}
        </button>
      )}
    </>
  );
  const options = (
    <>
      <h2>{t("Мониторинг")}</h2>
      <button
        className="setting"
        role="switch"
        aria-checked={lhm}
        onClick={() => provider(!lhm)}
      >
        LibreHardwareMonitor · WMI
        <span className="toggle" />
      </button>
      <label className="setting">
        {l("Порог предупреждения", "Temperature alert")}
        <select value={limit} onChange={(e) => threshold(+e.target.value)}>
          {[70, 75, 80, 85, 90, 95, 100].map((n) => (
            <option key={n} value={n}>
              {n} °C
            </option>
          ))}
        </select>
      </label>
      {updates}
    </>
  );
  async function track(pid: number) {
    await invoke("monitor_frames", { pid });
    if (pid) source.current = Date.now();
    frames(await invoke<Frames>("frame_stats"));
  }
  async function importCsv(file: File) {
    if (file.size > 16777216) throw Error();
    const v = await invoke<Frames>("import_frames", {
      text: await file.text(),
    });
    source.current = Date.now();
    frames(v);
  }
  function finish() {
    const a = totals.current;
    if (frame.running) track(0).catch(() => {});
    const captured = source.current >= start && frame.count > 0;
    return {
      cpu: a.start === start && a.points ? a.cpu / a.points : null,
      gpu: a.start === start && a.gpus ? a.gpu / a.gpus : null,
      peak: a.start === start ? a.peak || null : null,
      avg: captured ? frame.avg : null,
      low: captured ? frame.low : null,
      rare: captured ? frame.rare : null,
      long: captured ? frame.long : null,
    };
  }
  return {
    warning,
    newVersion: newer ? release : "",
    rows: history.current,
    hardware,
    heat,
    frame,
    lhm,
    options,
    flags,
    modal: modal ? (
      <Update current={current} close={() => dialog(false)} />
    ) : null,
    track,
    importCsv,
    finish,
    limit,
  };
}
type Telemetry = ReturnType<typeof useTelemetry>;
function Stat({ name, text }: { name: string; text: string }) {
  return (
    <div className="measure">
      <small>{name}</small>
      <b key={text} title={text}>
        {text}
      </b>
    </div>
  );
}
function Plot({
  compare = [],
  comparison = "",
  points,
  format,
  color,
  cap,
}: {
  compare?: [number, number][];
  comparison?: string;
  points: [number, number][];
  format: (n: number) => string;
  color: string;
  cap?: number;
}) {
  const [cursor, at] = useState<number | null>(null);
  if (!points.length) return <div className="noData">{t("Нет данных")}</div>;
  const max =
    cap ||
    Math.max(1, ...compare.map((p) => p[1]), ...points.map((p) => p[1])) * 1.1;
  const first = points[0][0],
    last = points[points.length - 1][0],
    span = Math.max(1, last - first);
  const path = (points: [number, number][]) =>
    points
      .map(([x, y]) =>
        [((x - first) * 1000) / span, 150 - (146 * y) / max].join(","),
      )
      .join(" ");
  const line = path(points);
  const hovered =
    cursor == null
      ? null
      : points.reduce((best, p) =>
          Math.abs(p[0] - cursor) < Math.abs(best[0] - cursor) ? p : best,
        );
  const second = compare.find((p) => p[0] === hovered?.[0]);
  const stamp = (n: number) =>
    n > 1e10 ? new Date(n).toLocaleTimeString(locale) : "#" + (n + 1);
  const pos = hovered ? ((hovered[0] - first) * 100) / span : 0;
  return (
    <>
      <div
        className="timeline"
        onPointerMove={(e) => {
          const box = e.currentTarget.getBoundingClientRect();
          at(first + ((e.clientX - box.left) * span) / box.width);
        }}
        onPointerLeave={() => at(null)}
      >
        <svg viewBox="0 0 1000 150" preserveAspectRatio="none">
          <defs>
            <linearGradient id="tintGraph" x2="0" y2="1">
              <stop stopColor={color} stopOpacity=".33" />
              <stop offset="1" stopColor={color} stopOpacity=".025" />
            </linearGradient>
          </defs>
          <polygon
            points={
              "0,150 " + line + " " + (points.length > 1 ? 1000 : 0) + ",150"
            }
            fill="url(#tintGraph)"
          />
          <polyline
            points={line}
            fill="none"
            stroke={color}
            strokeWidth="2"
            vectorEffect="non-scaling-stroke"
            strokeLinejoin="round"
          />
          {compare.length > 0 && (
            <polyline
              points={path(compare)}
              stroke="#ffd387"
              fill="none"
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
            />
          )}
        </svg>
        <small>{format(max)}</small>
        {hovered && (
          <div className="cursor" style={{ left: pos + "%" }}>
            <b style={pos > 65 ? { right: 4 } : { left: 4 }}>
              {stamp(hovered[0])} · {format(hovered[1])}
              {second && (
                <em style={{ display: "block", color: "#ffd387" }}>
                  {comparison} · {format(second[1])}
                </em>
              )}
            </b>
          </div>
        )}
      </div>
      <div className="ticks">
        <small>{stamp(first)}</small>
        <small>{stamp(last)}</small>
      </div>
    </>
  );
}
function Gauge({ name, n, limit }: { name: string; n: number; limit: number }) {
  return (
    <div className="temp">
      <div
        style={{
          background:
            "conic-gradient(" +
            (n >= limit ? "#ff8b79" : "var(--accent)") +
            " " +
            Math.min(100, n || 0) +
            "%,#ffffff12 0)",
        }}
      >
        <b>{f(n, "°", 0)}</b>
      </div>
      <small>{name}</small>
    </div>
  );
}
export function Performance({
  info,
  data,
  index,
  names,
  colors,
}: {
  info: Telemetry;
  data: any;
  index: number;
  names: string[];
  colors: string[];
}) {
  const [other, pair] = useState(0),
    [big, expand] = useState(false);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") expand(false);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const [minutes, range] = pref("minutes", 5),
    [status, message] = useState(""),
    [series, pick] = useState(index + 1),
    [ping, reply] = useState<any>(),
    [busy, wait] = useState(false);
  useEffect(() => {
    pick(index + 1);
    message("");
  }, [index]);
  const { hardware: h, heat: g, limit } = info;
  const rows = info.rows.filter(
    (row) => Number(row[0]) >= Date.now() - minutes * 60000,
  );
  const points = rows
    .filter((r) => r[series] != null)
    .map((r) => [r[0], r[series]] as [number, number]);
  const values = points.map((p) => p[1]);
  const format = (n: number) => value(n, series);
  const opts = [[1, 8, 10], [2], [3], [4, 6, 7], [5, 9]][index];
  const labels = [
    "",
    ...names,
    "↓ RX",
    "↑ TX",
    "CPU °C",
    "GPU °C",
    l("Батарея", "Battery"),
    "FPS",
  ];
  const peers = (
    [
      [1, 5, 10],
      [4, 6, 7],
      [8, 9],
    ].find((a) => a.includes(series)) || []
  ).filter((n) => n !== series);
  const comp = peers.includes(other)
    ? rows
        .filter((r) => r[series] != null && r[other] != null)
        .map((r) => [r[0], r[other]] as [number, number])
    : [];
  const ram = h.ram?.[0];
  const types: Record<number, string> = {
    20: "DDR",
    21: "DDR2",
    24: "DDR3",
    26: "DDR4",
    30: "LPDDR4",
    34: "DDR5",
    35: "LPDDR5",
  };
  const scale = [1, 5, 10].includes(series)
    ? 100
    : series === 2
      ? data.total
      : undefined;
  return (
    <div className="inner perf">
      <div className={big ? "plotStage largePlot" : "plotStage"}>
        <div className="bar plotControls">
          {opts.map((n) => (
            <button
              key={n}
              className={series === n ? "on" : ""}
              onClick={() => pick(n)}
            >
              {labels[n]}
            </button>
          ))}
          <span />
          {peers.length > 0 && (
            <select
              aria-label={l("Сравнить", "Compare")}
              value={peers.includes(other) ? other : 0}
              onChange={(e) => pair(+e.target.value)}
            >
              <option value={0}>{l("Сравнить", "Compare")}</option>
              {peers.map((n) => (
                <option value={n} key={n}>
                  + {labels[n]}
                </option>
              ))}
            </select>
          )}
          <button
            title={l("Развернуть или свернуть график", "Toggle expanded chart")}
            onClick={() => expand(!big)}
          >
            {big ? "Esc" : "⛶"}
          </button>
          <select
            aria-label={l("Период", "Time range")}
            value={minutes}
            onChange={(e) => range(+e.target.value)}
          >
            {[1, 5, 15, 30].map((m) => (
              <option key={m} value={m}>
                {m} {t("мин")}
              </option>
            ))}
          </select>
          <button
            disabled={!rows.length}
            onClick={() =>
              invoke<string>("export_csv", { rows })
                .then(message)
                .catch(() => message(l("Ошибка экспорта", "Export failed")))
            }
          >
            <Download />
            CSV
          </button>
        </div>
        {status && <p className="outpath">{status}</p>}
        <div className="measures">
          {[
            l("Текущее", "Current"),
            l("Минимум", "Minimum"),
            l("Среднее", "Average"),
            l("Максимум", "Maximum"),
          ].map((name, i) => (
            <Stat
              key={i}
              name={name}
              text={
                values.length
                  ? value(
                      [
                        rows[rows.length - 1]?.[series],
                        Math.min(...values),
                        average(values),
                        Math.max(...values),
                      ][i],
                      series,
                    )
                  : "—"
              }
            />
          ))}
        </div>
        <div
          onWheel={(e) => {
            if (e.ctrlKey) {
              const list = [1, 5, 15, 30];
              range(
                list[
                  Math.max(
                    0,
                    Math.min(3, list.indexOf(minutes) + Math.sign(e.deltaY)),
                  )
                ],
              );
            }
          }}
        >
          <Plot
            points={points}
            compare={comp}
            comparison={labels[other]}
            format={format}
            color={colors[index]}
            cap={scale}
          />
        </div>
        {peers.includes(other) && !comp.length && (
          <small>{l("Нет общих замеров", "No overlapping samples")}</small>
        )}
      </div>
      {index === 0 && (
        <>
          <div className="bar hardware">
            <Gauge name="CPU" n={g.cpu} limit={limit} />
            <div>
              <h2>{data.brand}</h2>
              <small>
                {f(g.power, " W")} ·{" "}
                {g.cpu != null
                  ? "LibreHardwareMonitor"
                  : l(
                      "Для температуры и мощности запустите LibreHardwareMonitor и включите WMI в параметрах Nexus.",
                      "For temperature and power, run LibreHardwareMonitor and enable WMI in Nexus settings.",
                    )}
              </small>
            </div>
          </div>
          <div className="cores">
            {data.logical.map(([load, mhz]: number[], i: number) => (
              <div key={i}>
                <small>
                  CPU {i + 1} · {f(mhz || null, " MHz", 0)}
                </small>
                <b>{f(load, "%")}</b>
                <progress value={load} max="100" />
              </div>
            ))}
          </div>
          <h2>{l("Аккумулятор", "Battery")}</h2>
          {data.battery ? (
            <div className="measures">
              <Stat
                name={l("Заряд", "Charge")}
                text={f(data.battery.level, "%")}
              />
              <Stat
                name={l("Питание", "Power")}
                text={
                  data.battery.ac ? l("От сети", "AC") : l("Батарея", "Battery")
                }
              />
              <Stat
                name={l("Износ", "Wear")}
                text={f(
                  h.design && h.full
                    ? Math.max(0, 100 - (100 * h.full) / h.design)
                    : null,
                  "%",
                )}
              />
              <Stat
                name={l("Осталось", "Remaining")}
                text={f(
                  data.battery.seconds == null
                    ? null
                    : data.battery.seconds / 60,
                  " " + t("мин"),
                  0,
                )}
              />
            </div>
          ) : (
            <p>{t("Нет данных")}</p>
          )}
        </>
      )}
      {index === 1 && (
        <div className="measures">
          <Stat
            name={l("Тип", "Type")}
            text={types[ram?.SMBIOSMemoryType] || "—"}
          />
          <Stat
            name={l("Скорость", "Speed")}
            text={f(ram?.ConfiguredClockSpeed || null, " MT/s", 0)}
          />
          <Stat
            name={l("Слоты", "Slots")}
            text={(h.ram?.length || "—") + " / " + (h.slots || "—")}
          />
          <Stat name={l("Всего", "Total")} text={bytes(data.total)} />
        </div>
      )}
      {index === 2 && (
        <>
          <h2>{l("Состояние накопителей", "Drive health")}</h2>
          {h.disks?.length ? (
            h.disks.map((d: any, i: number) => (
              <div key={i} className="bar hardware">
                <Gauge name={bytes(d.size)} n={d.temp || null} limit={limit} />
                <Stat
                  name={d.name}
                  text={
                    d.health === "Healthy"
                      ? l("Исправен", "Healthy")
                      : d.health === "Warning"
                        ? l("Внимание", "Warning")
                        : d.health || "—"
                  }
                />
                <Stat
                  name={l("Остаточный ресурс", "Remaining life")}
                  text={f(
                    d.wear >= 0 && d.wear != null && d.wear <= 100
                      ? 100 - d.wear
                      : null,
                    "%",
                  )}
                />
              </div>
            ))
          ) : (
            <p>{t("Нет данных")}</p>
          )}
          <small>
            {l(
              "Источники — Windows Storage и доступные счётчики надёжности.",
              "Source: Windows Storage and available reliability counters.",
            )}
          </small>
        </>
      )}
      {index === 3 && (
        <>
          <div className="bar hardware">
            <button
              disabled={busy}
              onClick={async () => {
                wait(true);
                reply(await invoke("ping_test").catch(() => null));
                wait(false);
              }}
            >
              <Activity />
              {busy ? "…" : l("Проверить пинг", "Test ping")}
            </button>
            <small>1.1.1.1 · 10 × ICMP</small>
          </div>
          {ping && (
            <div className="measures">
              <Stat name="Ping" text={f(average(ping.values), " ms")} />
              <Stat name={l("Потери", "Loss")} text={f(ping.loss, "%")} />
            </div>
          )}
          {ping === null && <p>{t("Нет данных")}</p>}
        </>
      )}
      {index === 4 && (
        <>
          <div className="bar hardware">
            <Gauge name="GPU" n={g.gpu} limit={limit} />
            <Gauge name="Hot Spot" n={g.hot} limit={limit} />
            <div>
              <h2>{g.name || h.gpu?.join(" · ") || "GPU"}</h2>
              <small>
                {l(
                  "Нагрузка отражает самый занятый движок среди всех адаптеров.",
                  "Load shows the busiest engine across all adapters.",
                )}
              </small>
            </div>
          </div>
          <div className="measures">
            <Stat
              name="VRAM"
              text={
                g.used != null ? f(g.used) + " / " + f(g.total, " MiB") : "—"
              }
            />
            <Stat name="GPU" text={f(g.graphics, " MHz")} />
            <Stat name={t("Память")} text={f(g.vclock, " MHz")} />
            <Stat name={l("Мощность", "Power")} text={f(g.watts, " W")} />
          </div>
        </>
      )}
      <p>
        {l(
          "Датчики температуры обновляются каждые 10 с. Прочерк означает, что источник недоступен.",
          "Temperature sensors refresh every 10 s. A dash means no reading is available.",
        )}
      </p>
    </div>
  );
}
export function GamingStats({
  info,
  rows,
  sessions,
  start,
}: {
  info: Telemetry;
  rows: any[];
  sessions: any[];
  start: number;
}) {
  const { frame: r } = info;
  const upload = useRef<HTMLInputElement>(null);
  const [pid, pick] = useState(0),
    [err, error] = useState(""),
    [first, a] = useState(0),
    [second, b] = useState(1);
  const items = sessions.filter((s) => s.stats);
  const apps = rows
    .filter((v) => v.pid > 0 && v.path)
    .sort(
      (a, b) => Number(b.app) - Number(a.app) || a.name.localeCompare(b.name),
    );
  const selected = apps.find((x) => x.pid === pid);
  return (
    <section className="fpsBox">
      <Assistant
        data={r.count ? r : items[0]?.stats || {}}
        info={info}
        live={r.running}
      />
      <h2>PresentMon · FPS</h2>
      <div className="bar">
        <select
          aria-label="FPS process"
          value={r.running ? r.pid : pid}
          disabled={r.running}
          onChange={(e) => pick(+e.target.value)}
        >
          <option value="0">
            {l("Выберите процесс игры", "Select a game process")}
          </option>
          {apps.map((p) => (
            <option key={p.pid} value={p.pid}>
              {p.name} · {p.pid}
            </option>
          ))}
        </select>
        <button
          disabled={!r.running && !selected}
          onClick={() => {
            error("");
            info.track(r.running ? 0 : pid).catch((e) => error(String(e)));
          }}
        >
          {r.running
            ? l("Остановить замер", "Stop capture")
            : l("Измерить FPS", "Capture FPS")}
        </button>
        <input
          hidden
          ref={upload}
          type="file"
          accept=".csv"
          onChange={async (e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (!file) return;
            error("");
            try {
              await info.importCsv(file);
            } catch {
              error("csv");
            }
          }}
        />
        <button disabled={r.running} onClick={() => upload.current?.click()}>
          {l("Импорт CSV", "Import CSV")}
        </button>
        <small>
          {r.status === "imported" ? "CSV · " : ""}
          {r.count} {l("кадров", "frames")}
        </small>
      </div>
      <p>
        {!start
          ? l(
              "Для записи в историю сначала начните сессию.",
              "Start a session first to include FPS in history.",
            )
          : l(
              "В историю попадёт последний замер этой сессии.",
              "The most recent capture in this session is saved to history.",
            )}{" "}
        {l(
          "Один процесс, первая активная цепочка вывода. До 4 часов.",
          "One process, first active swap chain. Up to 4 hours.",
        )}
      </p>
      {(err || r.status === "failed" || r.status === "empty") && (
        <p role="alert">
          {err === "csv"
            ? l(
                "Нужен CSV PresentMon с MsBetweenPresents, до 16 МБ.",
                "Use a PresentMon CSV with MsBetweenPresents, up to 16 MB.",
              )
            : err === "missing"
              ? l(
                  "Не найден PresentMon.exe рядом с Nexus.exe.",
                  "PresentMon.exe is missing from the Nexus folder.",
                )
              : l(
                  "Нет данных. Проверьте доступ к ETW и выбранный процесс.",
                  "No data. Check ETW permissions and the selected process.",
                )}
        </p>
      )}
      <div className="measures">
        {["FPS", "Avg FPS", "1% Low", "0.1% Low"].map((n, i) => (
          <Stat key={i} name={n} text={f([r.fps, r.avg, r.low, r.rare][i])} />
        ))}
      </div>
      {r.frames.length > 0 && (
        <Plot
          points={r.frames.map((v, i) => [i, v])}
          format={(n) => f(n, " ms")}
          color="#86d8ff"
        />
      )}
      {items.length > 0 && (
        <>
          <h2>{l("Сравнение сессий", "Compare sessions")}</h2>
          <Delta a={items[first]} b={items[second]} />
          {[first, second].slice(0, Math.min(2, items.length)).map((n, i) => {
            const s = items[n] || items[0],
              x = s.stats;
            return (
              <div key={i} className="comparison">
                <select
                  aria-label={"Session " + (i + 1)}
                  value={n}
                  onChange={(e) => (i ? b : a)(+e.target.value)}
                >
                  {items.map((item, k) => (
                    <option key={item.start} value={k}>
                      {item.game || t("Игра")} ·{" "}
                      {new Date(item.start).toLocaleString(locale)} ·{" "}
                      {item.duration}
                    </option>
                  ))}
                </select>
                <div className="measures">
                  {[
                    "CPU",
                    "GPU",
                    l("Пик °C", "Peak °C"),
                    "Avg FPS",
                    "1% Low",
                    "0.1% Low",
                  ].map((label, j) => (
                    <Stat
                      key={j}
                      name={label}
                      text={f(
                        [x.cpu, x.gpu, x.peak, x.avg, x.low, x.rare][j],
                        j < 2 ? "%" : "",
                      )}
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </>
      )}
    </section>
  );
}
