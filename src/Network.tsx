import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { langText as l } from "./Extras";
import { read, write } from "./persist";
import { network } from "./stats";
import { Activity, Radio, ArrowDown, ArrowUp } from "lucide-react";
export const utility = (action: string) => invoke<any>("utility", { action });
export function useLink() {
  const [host, set] = useState(() => read("probe-host", "1.1.1.1")),
    [running, run] = useState(false),
    [values, save] = useState<(number | null)[]>([]),
    [fail, error] = useState(false),
    [outages, log] = useState<string[]>(() => read<string[]>("outages", []));
  useEffect(() => {
    if (!running) return;
    let done = false,
      t = 0,
      lost = 0;
    const step = async () => {
      try {
        const value = await invoke<number | null>("probe", { host });
        if (done) return;
        save((old) => [...old.slice(-119), value]);
        lost = value === null ? lost + 1 : 0;
        if (lost === 3)
          log((old) =>
            [new Date().toLocaleString() + " · " + host, ...old].slice(0, 30),
          );
        t = window.setTimeout(step, 1500);
      } catch {
        if (!done) {
          error(true);
          run(false);
        }
      }
    };
    step();
    return () => {
      done = true;
      clearTimeout(t);
    };
  }, [host, running]);
  useEffect(() => {
    write("outages", outages);
  }, [outages]);
  const last = values.at(-1),
    bad =
      running &&
      ((values.length >= 3 && values.slice(-3).every((n) => n == null)) ||
        (last != null && last > 150));
  return {
    host,
    running,
    values,
    bad,
    fail,
    outages,
    clear: () => log([]),
    last: running ? last : null,
    toggle: (v: string) => {
      if (!running) {
        set(v.trim());
        write("probe-host", v.trim());
        save([]);
        error(false);
      }
      run(!running);
    },
  };
}
const num = (n: number | null) =>
  n == null ? "—" : String(Math.round(n * 10) / 10);
export function Network({ link, data, size }: any) {
  const [host, set] = useState(link.host),
    [tab, show] = useState(""),
    [rows, list] = useState<any[]>([]),
    [busy, wait] = useState(false);
  const { avg, jitter, loss } = network(link.values),
    ms = l(" мс", " ms");
  const max = Math.max(50, ...link.values.map((n: any) => n || 0));
  const test = async (k: string) => {
    show(k);
    list([]);
    wait(true);
    try {
      list(await utility(k));
    } catch {
      show("error");
    } finally {
      wait(false);
    }
  };
  return (
    <div className="inner nx">
      <div className="nxhero">
        <h2>
          <Radio /> {l("Стабильность соединения", "Connection stability")}
        </h2>
        <div className="bar">
          <input
            aria-label="IPv4 / DNS"
            value={host}
            disabled={link.running}
            onChange={(e) => set(e.target.value)}
            maxLength={253}
          />
          <button
            className="on"
            disabled={!host.trim()}
            onClick={() => link.toggle(host)}
          >
            {link.running
              ? l("Остановить", "Stop")
              : l("Начать проверку", "Start test")}
          </button>
        </div>
        <small>
          {link.fail
            ? l(
                "Проверьте адрес IPv4 или имя узла",
                "Check the IPv4 address or host name",
              )
            : l(
                "ICMP · до 120 последних запросов. Проверка продолжится в трее до остановки.",
                "ICMP · last 120 probes. Continues in the tray until stopped.",
              )}
        </small>
        <div className="nxgrid">
          {[
            [l("Задержка", "Latency"), num(link.values.at(-1)) + ms],
            [l("Средняя", "Average"), num(avg) + ms],
            [l("Джиттер", "Jitter"), num(jitter) + ms],
            [l("Потери", "Loss"), num(loss) + " %"],
          ].map(([k, v]) => (
            <div key={k}>
              {k}
              <strong>{v}</strong>
            </div>
          ))}
        </div>
        <div className="nxplot">
          {!link.values.length && (
            <small style={{ margin: "auto" }}>
              {link.running
                ? l("Ожидание ответа…", "Waiting for reply…")
                : l(
                    "Запустите проверку, чтобы увидеть график задержки",
                    "Start a test to plot latency",
                  )}
            </small>
          )}
          {link.values.map((v: any, i: number) => (
            <i
              key={i}
              title={v == null ? "×" : v + ms}
              style={{
                height: v == null ? "100%" : Math.max(3, (95 * v) / max) + "%",
                background: v == null ? "#fe7992" : undefined,
              }}
            />
          ))}
        </div>
        <div className="bar">
          <ArrowDown />
          {size(data?.down || 0)}
          {l("/с", "/s")} <ArrowUp />
          {size(data?.up || 0)}
          {l("/с", "/s")}
        </div>
      </div>
      <h2>
        <Activity /> {l("Диагностика", "Diagnostics")}
      </h2>
      <div className="bar">
        <button disabled={busy} onClick={() => test("dns")}>
          {l("Сравнить DNS", "Compare DNS")}
        </button>
        <button disabled={busy} onClick={() => test("traffic")}>
          {l("TCP по приложениям", "TCP by app")}
        </button>
        <button onClick={() => utility("usage")}>
          {l("Трафик Windows", "Windows data usage")} ↗
        </button>
        <button onClick={() => utility("resources")}>
          {l("Монитор ресурсов", "Resource Monitor")} ↗
        </button>
      </div>
      <p>
        {tab === "dns"
          ? l(
              "Время запуска nslookup и запроса example.com через каждый сервер",
              "Elapsed time including nslookup startup and example.com lookup",
            )
          : tab === "traffic"
            ? l("Открытые TCP-соединения", "Established TCP connections")
            : tab === "error"
              ? l("Недоступно", "Unavailable")
              : ""}
      </p>
      {busy
        ? "…"
        : rows.map((r, i) => (
            <div className="setting" key={i}>
              {r.name || r[0]}
              <b>{r.Count ?? num(r[1]) + ms}</b>
            </div>
          ))}
      <h2>{l("Три пропуска подряд", "Three consecutive timeouts")}</h2>
      <p>
        {l(
          "Узел может блокировать ICMP даже при работающей сети.",
          "A host can block ICMP even on a working network.",
        )}
      </p>
      {link.outages.map((s: string) => (
        <p key={s}>{s}</p>
      ))}
      {link.outages.length > 0 && (
        <button onClick={link.clear}>{l("Очистить", "Clear")}</button>
      )}
    </div>
  );
}
