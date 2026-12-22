/// <reference types="vite/client" />
import React, { useEffect as effect, useState as state } from "react";
import { createRoot } from "react-dom/client";
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import {
  PanelsTopLeft,
  Activity,
  Volume2,
  Gamepad2,
  Folder,
  Settings,
  Info,
  Pin,
  Minus,
  Square,
  X,
  Menu,
  Search,
  PanelRight,
  Star,
  ChevronRight,
  Monitor,
  Cpu,
  MemoryStick,
  HardDrive,
  Wifi,
  AppWindow,
  Boxes,
  Pause,
  Play,
  Copy,
  Clock,
  RefreshCw,
  File,
  Rows3,
  List,
  ArrowDown,
  ArrowUp,
  Lightbulb,
  Check,
  ChartNoAxesCombined,
  Timer,
  History,
  AudioLines,
} from "lucide-react";
import { Ridge } from "./Ridge";
import {
  LayoutDashboard,
  SlidersHorizontal,
  ArrowUpRight,
  CircuitBoard,
  NotebookPen,
  Plus,
  ChevronDown,
  PencilLine,
} from "lucide-react";
import { Games } from "./Games";
import logo from "./nexus.png";
import { Library } from "lucide-react";
import "./style.css";
import "./nexus.css";

const pages = [
  "Процессы",
  "Мониторинг",
  "Игровая сессия",
  "Звук",
  "Файлы",
  "Параметры",
  "О программе",
  "Обзор",
  "Библиотека",
];
const icons = [
  PanelsTopLeft,
  Activity,
  Gamepad2,
  Volume2,
  Folder,
  Settings,
  Info,
  LayoutDashboard,
  Library,
];
const names = ["CPU", "Память", "Диск", "Сеть", "GPU"],
  colors = ["#50d6ff", "#ae97ff", "#f9bd56", "#55db9b", "#ff83b3"];
const fmt = (n: number, d = 1) =>
  n.toLocaleString("ru", { maximumFractionDigits: d });
const size = (n: number) =>
  n >= 2 ** 30
    ? fmt(n / 2 ** 30) + " ГБ"
    : n >= 2 ** 20
      ? fmt(n / 2 ** 20) + " МБ"
      : fmt(n / 1024) + " КБ";
const time = (t: number) =>
  [Math.floor(t / 3600), Math.floor(t / 60) % 60, Math.floor(t) % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
const metric = (n: number, i: number) =>
  n == null
    ? "—"
    : i === 0 || i === 4
      ? fmt(n) + " %"
      : size(n) + (i === 1 ? "" : "/с");
function saved<T>(key: string, initial: T) {
  const [x, set] = state<T>(
    () => JSON.parse(localStorage.getItem(key) ?? "null") ?? initial,
  );
  effect(() => localStorage.setItem(key, JSON.stringify(x)), [x]);
  return [x, set] as const;
}
function Btn({ i: I, title, click, on = false }: any) {
  return (
    <button
      title={title}
      aria-label={title}
      className={on ? "on" : ""}
      onClick={click}
    >
      <I />
    </button>
  );
}
function Line({ values, i, total, big = false }: any) {
  const max =
    i === 1
      ? total
      : i === 2 || i === 3
        ? Math.max(1024, ...values) * 1.12
        : 100;
  const xy = values.map((v: number, j: number) => [
    300 - ((values.length - 1 - j) * 300) / Math.max(1, values.length - 1),
    98 - (96 * v) / max,
  ]);
  if (!xy.length) return null;
  while (xy.length < 61) xy.unshift(xy[0]);
  const path = "M" + xy.join(" L");
  const id = "fill" + i + big;
  return (
    <svg className="graph" viewBox="0 0 300 100" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={colors[i]} stopOpacity=".32" />
          <stop offset="1" stopColor={colors[i]} stopOpacity=".015" />
        </linearGradient>
      </defs>
      <path d={path + " V100 H" + xy[0][0] + " Z"} fill={"url(#" + id + ")"} />
      <path
        d={path}
        fill="none"
        stroke={colors[i]}
        strokeWidth="1.6"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}
function Detail({ icon: I, title, value, sub, color = 0 }: any) {
  return (
    <div className="detail">
      <span style={{ color: colors[color] }}>
        <I />
      </span>
      <div>
        <small>{title}</small>
        <strong>{value}</strong>
        <small>{sub}</small>
      </div>
    </div>
  );
}
function App() {
  const [page, go] = state(7),
    [q, search] = state(""),
    [data, set] = state<any>(),
    [samples, history] = state<number[][]>([]),
    [err, error] = state("");
  const [small, collapse] = saved("mini", false),
    [panel, show] = saved("panel", true),
    [dense, compact] = saved("dense", false),
    [delay, rate] = saved("interval", 2),
    [accent, tint] = saved("color", "#72e6c1"),
    [motion, animate] = saved("motion", true);
  const [pinned, pin] = state(false),
    [paused, pause] = state(false),
    [pid, select] = state(-1),
    [idx, focus] = state(0),
    [sort, order] = state("ram"),
    [desc, reverse] = state(true);
  const [fav, star] = saved<string[]>("favorites", []),
    [only, filter] = state(false),
    [closed, toggle] = state([false, false]),
    [tip, hint] = saved("tip", true);
  const [vol, volume] = state(-1),
    [folder, change] = state(0),
    [files, list] = state<any[]>([]),
    [message, notify] = state(""),
    [refresh, reload] = state(0);
  const [start, begin] = saved("start", 0),
    [now, tick] = state(Date.now()),
    [sessions, log] = saved<any[]>("sessions", []),
    [game, setGame] = saved("game", "");
  const open = (p: number) => {
    go(p);
    search("");
    select(-1);
    notify("");
  };
  effect(() => {
    let done = false,
      t: number;
    async function read() {
      try {
        const d = await invoke<any>("snapshot");
        if (done) return;
        set(d);
        error("");
        history((old) => [...old.slice(-60), d.metrics]);
      } catch (e) {
        if (!done) error(String(e));
      }
      if (!done) t = window.setTimeout(read, delay * 1000);
    }
    if (!paused) read();
    return () => {
      done = true;
      clearTimeout(t);
    };
  }, [delay, paused]);
  effect(() => {
    let t = setInterval(() => tick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  effect(() => {
    function key(e: KeyboardEvent) {
      if (e.ctrlKey && e.code === "KeyF") {
        e.preventDefault();
        document.querySelector<HTMLInputElement>("input[type=search]")?.focus();
      }
      if (e.key === "Escape") {
        search("");
        select(-1);
      }
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  const audio = (level?: number) =>
    invoke<number>("volume", { level })
      .then((x) => {
        volume(Math.round(x * 100));
        notify("");
      })
      .catch((e) => notify(String(e)));
  effect(() => {
    let live = true;
    if (page === 3 || page === 7) audio();
    if (page === 4) {
      list([]);
      notify("");
      invoke<any[]>("files", { folder })
        .then((f) => live && list(f.sort((a, b) => b.time - a.time)))
        .catch((e) => live && notify(String(e)));
    }
    return () => {
      live = false;
    };
  }, [page, folder, refresh]);
  const match = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase());
  const rows: any[] = (data?.rows ?? [])
    .filter(
      (r: any) =>
        match(r.name + " " + r.pid + " " + (r.path || "")) &&
        (!only || fav.includes(r.name)),
    )
    .sort(
      (a: any, b: any) =>
        (desc ? -1 : 1) *
        (sort === "name" ? a.name.localeCompare(b.name) : a[sort] - b[sort]),
    );
  const current = rows.find((r) => r.pid === pid);
  const copy = (s: string) =>
    navigator.clipboard
      .writeText(s)
      .then(() => {
        notify("Скопировано");
        setTimeout(() => notify(""), 1500);
      })
      .catch(() => notify("Копирование недоступно"));
  const header = (k: string, label: string) => (
    <button
      onClick={() => {
        reverse(k === sort ? !desc : k !== "name");
        order(k);
      }}
    >
      {label}
      {k === sort && (desc ? <ArrowDown /> : <ArrowUp />)}
    </button>
  );
  const chart = (i: number, big = false) => (
    <Line
      i={i}
      values={samples.filter((a) => a[i] != null).map((a) => a[i])}
      total={data.total}
      big={big}
    />
  );

  const [gameKey, setKey] = saved("session-key", "");
  const session = () => {
    if (start) {
      log(
        [
          {
            game: game || "Игра",
            key: gameKey,
            start,
            duration: time((Date.now() - start) / 1000),
          },
          ...sessions,
        ].slice(0, 100),
      );
      begin(0);
      setKey("");
    } else {
      tick(Date.now());
      begin(Date.now());
    }
  };
  const [widgets, configure] = saved("home-widgets", [
    "Система",
    "Звук",
    "Накопители",
  ]);
  const [note, write] = saved("quick-note", "");
  const [editing, edit] = state(false);
  const [naming, rename] = state(false);
  const w = () => getCurrentWindow();

  return (
    <div
      id="shell"
      className={
        (small ? "mini " : "") +
        (dense ? "dense " : "") +
        (motion ? "" : "still")
      }
      style={{ "--accent": accent } as React.CSSProperties}
    >
      <header data-tauri-drag-region>
        <b data-tauri-drag-region>
          <img className="brand" src={logo} alt="" />
          Nexus
        </b>
        {(page === 0 || page === 4) && (
          <label className="search">
            <Search />
            <input
              type="search"
              value={q}
              placeholder={
                page ? "Поиск файлов" : "Поиск по имени, PID или пути"
              }
              onChange={(e) => search(e.target.value)}
            />
            <kbd>Ctrl F</kbd>
          </label>
        )}
        <div>
          <Btn
            i={Pin}
            title="Поверх окон"
            on={pinned}
            click={() =>
              w()
                .setAlwaysOnTop(!pinned)
                .then(() => pin(!pinned))
            }
          />
          <Btn i={Minus} title="Свернуть" click={() => w().minimize()} />
          <Btn
            i={Square}
            title="Развернуть"
            click={() => w().toggleMaximize()}
          />
          <Btn i={X} title="Закрыть" click={() => w().close()} />
        </div>
      </header>
      <nav>
        <Btn i={Menu} title="Меню" click={() => collapse(!small)} />
        {[7, 8, 2, 1, 0, 3, 4, 5, 6].map((i) => {
          const name = pages[i];
          const I = icons[i];
          return (
            <button
              key={i}
              className={page === i ? "active" : ""}
              onClick={() => open(i)}
              title={name}
            >
              <I />
              <span>{name}</span>
            </button>
          );
        })}
      </nav>
      <main>
        <section className="bar">
          <h1>{pages[page]}</h1>
          {page === 7 && (
            <>
              <span className="day">
                {new Date(now).toLocaleDateString("ru", {
                  weekday: "long",
                  day: "numeric",
                  month: "long",
                })}
              </span>
              <button
                className={editing ? "on" : ""}
                onClick={() => edit(!editing)}
              >
                <SlidersHorizontal />
                {editing ? "Готово" : "Виджеты"}
              </button>
            </>
          )}
          {page === 0 && (
            <>
              <div className="group">
                <Btn
                  i={Rows3}
                  title="Обычные строки"
                  on={!dense}
                  click={() => compact(false)}
                />
                <Btn
                  i={List}
                  title="Компактные строки"
                  on={dense}
                  click={() => compact(true)}
                />
              </div>
              <Btn
                i={Star}
                title="Только избранные"
                on={only}
                click={() => filter(!only)}
              />
              <Btn
                i={PanelRight}
                title="Сведения"
                on={panel}
                click={() => show(!panel)}
              />
            </>
          )}
          {page < 2 && (
            <Btn
              i={paused ? Play : Pause}
              title={paused ? "Продолжить" : "Приостановить"}
              click={() => pause(!paused)}
            />
          )}
          {[3, 4].includes(page) && (
            <Btn
              i={RefreshCw}
              title="Обновить"
              click={() => reload(refresh + 1)}
            />
          )}
        </section>
        {page === 1 && data && (
          <div className="cards">
            {names.map((n, i) => {
              const v = data.metrics[i],
                str = metric(v, i).split(" ");
              return (
                <button
                  key={n}
                  style={{ "--c": colors[i] } as any}
                  className={page === 1 && idx === i ? "chosen" : ""}
                  onClick={() => {
                    focus(i);
                    open(1);
                  }}
                >
                  <div>
                    <em />
                    {n}
                    <small>
                      {
                        [
                          data.cores + " потоков",
                          size(data.total),
                          "Чтение + запись",
                          "Приём + отдача",
                          "100 %",
                        ][i]
                      }
                    </small>
                  </div>
                  <div className="number">
                    {str[0]} <small>{str[1]}</small>
                  </div>
                  <small>
                    {
                      [
                        data.brand?.replace(/\(R\)|\(TM\)/g, ""),
                        fmt((100 * v) / data.total, 0) + "% занято",
                        data.drives.length + " тома",
                        "↓ " + size(data.down) + " ↑ " + size(data.up),
                        v == null ? "Нет данных" : "Пиковый движок",
                      ][i]
                    }
                  </small>
                  {chart(i)}
                </button>
              );
            })}
          </div>
        )}
        <article className={page === 7 ? "dashboard" : ""}>
          <Games
            rows={data?.rows ?? []}
            sessions={sessions}
            start={start}
            game={game}
            paused={paused}
            visible={page === 8}
            begin={(name, key) => {
              setKey(key);
              setGame(name);
              tick(Date.now());
              begin(Date.now());
            }}
            finish={session}
            open={() => open(2)}
          />
          {page === 7 && (
            <div className="home">
              {editing && (
                <div className="choices">
                  {["Система", "Звук", "Накопители", "Заметка"].map((n) => (
                    <button
                      key={n}
                      className={widgets.includes(n) ? "on" : ""}
                      onClick={() =>
                        configure(
                          widgets.includes(n)
                            ? widgets.filter((w) => w !== n)
                            : [...widgets, n],
                        )
                      }
                    >
                      {widgets.includes(n) ? <Check /> : <Plus />}
                      {n}
                    </button>
                  ))}
                </div>
              )}
              <section className="hero">
                <Ridge />
                <div className="session">
                  <div className="eyebrow">
                    <Gamepad2 />
                    {start ? "Сессия идёт" : "Игровая сессия"}
                  </div>
                  <strong>
                    {time(start ? Math.max(0, now - start) / 1000 : 0)}
                  </strong>
                  {naming && !start ? (
                    <input
                      maxLength={70}
                      autoFocus
                      placeholder="Введите название игры"
                      value={game}
                      onBlur={() => rename(false)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === "Escape")
                          rename(false);
                      }}
                      onChange={(e) => setGame(e.target.value)}
                    />
                  ) : (
                    <button
                      className="titlegame"
                      disabled={!!start}
                      onClick={() => rename(true)}
                    >
                      <span>
                        {game || (start ? "Игра" : "Указать название игры")}
                      </span>
                      {!start && <PencilLine />}
                    </button>
                  )}
                  <div className="controls">
                    <button
                      className="launch"
                      onClick={() => {
                        rename(false);
                        session();
                      }}
                    >
                      {start ? <Square /> : <Play />}
                      {start ? "Завершить" : "Начать сессию"}
                    </button>
                    <button onClick={() => open(2)}>
                      <History />
                      История
                    </button>
                  </div>
                </div>
              </section>
              <div className="widgets">
                {widgets.includes("Система") && (
                  <section className="system tile">
                    <button className="tilehead" onClick={() => open(0)}>
                      <Monitor />
                      Система
                      <small>Процессы · {data?.rows.length ?? "…"}</small>
                      <ArrowUpRight />
                    </button>
                    {!data && <p>{err || "Чтение данных…"}</p>}
                    {data &&
                      [0, 4, 1, 2, 3].map((i) => {
                        const I = [
                          Cpu,
                          MemoryStick,
                          HardDrive,
                          Wifi,
                          CircuitBoard,
                        ][i];
                        return (
                          <button
                            key={i}
                            className="reading"
                            onClick={() => {
                              focus(i);
                              open(1);
                            }}
                          >
                            <I style={{ color: colors[i] }} />
                            {
                              [
                                "Процессор",
                                "Память",
                                "Диск",
                                "Сеть",
                                "Видеокарта",
                              ][i]
                            }
                            <div>{chart(i)}</div>
                            <b>{metric(data.metrics[i], i)}</b>
                          </button>
                        );
                      })}
                  </section>
                )}
                <div className="stack">
                  {widgets.includes("Звук") && (
                    <section className="tile sound">
                      <button onClick={() => open(3)} className="tilehead">
                        <Volume2 />
                        Громкость<small>{vol >= 0 ? vol + " %" : "—"}</small>
                        <ArrowUpRight />
                      </button>
                      {vol >= 0 ? (
                        <input
                          aria-label="Громкость Windows"
                          type="range"
                          min="0"
                          max="100"
                          value={vol}
                          onChange={(e) => {
                            const n = +e.target.value;
                            volume(n);
                            audio(n);
                          }}
                        />
                      ) : (
                        <button onClick={() => audio()}>
                          Проверить устройство
                        </button>
                      )}
                    </section>
                  )}
                  {widgets.includes("Накопители") && (
                    <section className="tile drives">
                      <button className="tilehead" onClick={() => open(4)}>
                        <HardDrive />
                        Накопители
                        <ArrowUpRight />
                      </button>
                      {data?.drives.map((d: any) => (
                        <div key={d.name}>
                          <div className="disk">
                            <b>{d.name}</b>
                            <small>
                              {size(d.free)} свободно из {size(d.size)}
                            </small>
                          </div>
                          <progress max={d.size || 1} value={d.size - d.free} />
                        </div>
                      ))}
                    </section>
                  )}
                  {widgets.includes("Заметка") && (
                    <section className="tile">
                      <h2>
                        <NotebookPen />
                        Заметка
                      </h2>
                      <textarea
                        placeholder="Записать мысль…"
                        value={note}
                        onChange={(e) => write(e.target.value)}
                      />
                    </section>
                  )}
                </div>
              </div>
            </div>
          )}
          {page < 2 && !data && <p>{err || "Чтение показателей Windows…"}</p>}
          {page === 0 && data && (
            <>
              <div className="table">
                <div className="thead">
                  <strong>Процессы · {rows.length}</strong>
                  <div className="row">
                    {header("name", "Имя")}
                    {header("pid", "PID")}
                    {header("cpu", "CPU")}
                    {header("ram", "Память")}
                  </div>
                </div>
                {[true, false].map((app, g) => {
                  const items = rows.filter((r) => r.app === app);
                  if (!items.length) return null;
                  return (
                    <React.Fragment key={g}>
                      <button
                        className="category"
                        style={{ "--c": colors[g ? 4 : 0] } as any}
                        onClick={() =>
                          toggle(closed.map((v, i) => (i === g ? !v : v)))
                        }
                      >
                        <ChevronRight
                          style={{
                            transform: closed[g] ? "" : "rotate(90deg)",
                          }}
                        />
                        <em />
                        {app ? "Приложения" : "Фоновые процессы"}
                        <b>{items.length}</b>
                        <hr />
                      </button>
                      {!closed[g] &&
                        items.map((r) => (
                          <div
                            key={r.pid}
                            className={
                              "row proc " + (pid === r.pid ? "selected" : "")
                            }
                            onClick={() => {
                              select(pid === r.pid ? -1 : r.pid);
                              show(true);
                            }}
                            title={r.path || r.name}
                          >
                            <div>
                              <button
                                title="Избранное"
                                className={
                                  fav.includes(r.name) ? "marked" : "mark"
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  star(
                                    fav.includes(r.name)
                                      ? fav.filter((x) => x !== r.name)
                                      : [...fav, r.name],
                                  );
                                }}
                              >
                                <Star />
                              </button>
                              {app ? <AppWindow /> : <Boxes />}
                              <span>{r.name.replace(/\.exe$/i, "")}</span>
                            </div>
                            <small>{r.pid}</small>
                            <span>{fmt(r.cpu)} %</span>
                            <span>{size(r.ram)}</span>
                          </div>
                        ))}
                    </React.Fragment>
                  );
                })}
                {!rows.length && (
                  <p>
                    {only
                      ? "Нет избранных процессов по этому фильтру"
                      : "Ничего не найдено"}
                  </p>
                )}
              </div>
              {panel && (
                <aside key={pid}>
                  <div className="bar">
                    <Monitor />
                    <h2>{current?.name || "Этот компьютер"}</h2>
                    <Btn
                      i={Copy}
                      title="Копировать сведения"
                      click={() =>
                        copy(
                          current
                            ? JSON.stringify(current, null, 2)
                            : [
                                data.host,
                                data.os,
                                data.brand,
                                size(data.total),
                              ].join("\n"),
                        )
                      }
                    />
                  </div>
                  {current ? (
                    <>
                      <Detail
                        icon={AppWindow}
                        title="Идентификатор"
                        value={pid}
                      />
                      <Detail
                        icon={Cpu}
                        title="Процессор"
                        value={metric(current.cpu, 0)}
                      />
                      <Detail
                        icon={MemoryStick}
                        title="Память"
                        value={size(current.ram)}
                        color={1}
                      />
                      <Detail
                        icon={Clock}
                        title="Время работы"
                        value={
                          current.pid === 0
                            ? time(data.uptime)
                            : time(current.age)
                        }
                        color={3}
                      />
                      <Detail
                        icon={Folder}
                        title="Путь"
                        value={current.path || "Недоступен"}
                        color={2}
                      />
                    </>
                  ) : (
                    <>
                      {tip && (
                        <div className="tip">
                          <div>
                            <Lightbulb />
                            Подсказка
                            <Btn
                              i={X}
                              title="Скрыть"
                              click={() => hint(false)}
                            />
                          </div>
                          Выберите процесс, чтобы увидеть его путь и нагрузку.
                          Нажмите на звезду для добавления в избранное.
                        </div>
                      )}
                      <Detail
                        icon={Cpu}
                        title="Процессор"
                        value={data.brand}
                        sub={data.cores + " логических процессоров"}
                      />
                      <Detail
                        icon={MemoryStick}
                        title="Память"
                        value={size(data.total)}
                        sub={"Доступно " + size(data.total - data.metrics[1])}
                        color={1}
                      />
                      {data.drives.map((d: any) => (
                        <Detail
                          key={d.name}
                          icon={HardDrive}
                          title={"Накопитель " + d.name}
                          value={size(d.size)}
                          sub={"Свободно " + size(d.free)}
                          color={2}
                        />
                      ))}
                      <Detail
                        icon={Monitor}
                        title={data.host}
                        value={data.os}
                        sub={"В работе " + time(data.uptime)}
                        color={3}
                      />
                    </>
                  )}
                </aside>
              )}
            </>
          )}
          {page === 1 && data && (
            <div className="inner">
              <h2>
                {names[idx]} · {metric(data.metrics[idx], idx)}
              </h2>
              <p>Последние {samples.length} замеров</p>
              <div className="plot">{chart(idx, true)}</div>
              <p>
                {
                  [
                    "Загрузка всех логических процессоров",
                    "Занятая физическая память",
                    "Суммарная скорость чтения и записи",
                    "Входящий и исходящий трафик",
                    "Максимальная загрузка одного движка GPU",
                  ][idx]
                }
              </p>
            </div>
          )}
          {page === 2 && (
            <div className="inner">
              <h2>
                <Timer /> Таймер игры
              </h2>
              <input
                placeholder="Название игры"
                value={game}
                disabled={!!start}
                onChange={(e) => setGame(e.target.value)}
              />
              <h1>{time(start ? (now - start) / 1000 : 0)}</h1>
              <button className="primary" onClick={session}>
                {start ? "Завершить сессию" : "Начать сессию"}
              </button>
              <h2>
                <History /> История
              </h2>
              {!sessions.length && <p>Здесь появятся завершённые сессии.</p>}
              {sessions.map((s) => (
                <div className="setting" key={s.start}>
                  {s.game}
                  <small>{new Date(s.start).toLocaleString("ru")}</small>
                  {s.duration}
                </div>
              ))}
            </div>
          )}
          {page === 3 && (
            <div className="inner">
              <h2>
                <AudioLines /> Громкость Windows
              </h2>
              {vol >= 0 && (
                <div className="setting">
                  <Volume2 />
                  <input
                    aria-label="Громкость"
                    type="range"
                    min="0"
                    max="100"
                    value={vol}
                    onChange={(e) => {
                      const n = +e.target.value;
                      volume(n);
                      audio(n);
                    }}
                  />
                  {vol}%
                </div>
              )}
              <p>Устройство воспроизведения по умолчанию</p>
            </div>
          )}
          {page === 4 && (
            <div className="inner">
              <div className="bar">
                {["Загрузки", "Документы", "Рабочий стол"].map((s, i) => (
                  <button
                    className={i === folder ? "on" : ""}
                    key={s}
                    onClick={() => {
                      change(i);
                      search("");
                    }}
                  >
                    {s}
                  </button>
                ))}
              </div>
              <p>По дате изменения · Нажмите, чтобы скопировать путь</p>
              {files
                .filter((f) => match(f.name))
                .map((f) => (
                  <button
                    className="setting"
                    key={f.path}
                    title={f.path}
                    onClick={() => copy(f.path)}
                  >
                    {f.dir ? <Folder /> : <File />}
                    <span>{f.name}</span>
                    <small>
                      {new Date(f.time * 1000).toLocaleDateString("ru")}
                    </small>
                    {f.dir ? "Папка" : size(f.size)}
                  </button>
                ))}
              {!files.some((f) => match(f.name)) && <p>Нет элементов</p>}
            </div>
          )}
          {page === 5 && (
            <div className="inner">
              <h2>Интерфейс</h2>
              <div className="setting">
                Акцентный цвет
                <div>
                  {["#72e6c1", "#ddaaff", ...colors].map((c) => (
                    <button
                      key={c}
                      aria-label={c}
                      style={{ background: c, color: "#222", borderRadius: 30 }}
                      onClick={() => tint(c)}
                    >
                      {accent === c && <Check />}
                    </button>
                  ))}
                </div>
              </div>
              {(
                [
                  ["Анимации", motion, animate],
                  ["Компактные строки", dense, compact],
                  ["Подсказка о процессах", tip, hint],
                ] as const
              ).map(([label, v, fn]) => (
                <button className="setting" key={label} onClick={() => fn(!v)}>
                  {label}
                  <b className={v ? "on" : ""}>{v ? "Вкл" : "Выкл"}</b>
                </button>
              ))}
              <div className="setting">
                Интервал обновления
                <select value={delay} onChange={(e) => rate(+e.target.value)}>
                  {[1, 2, 5, 10].map((n) => (
                    <option key={n} value={n}>
                      {n} с
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
          {page === 6 && (
            <div className="inner">
              <h2>
                <img className="brand" src={logo} alt="" />
                Nexus · 0.3.0
              </h2>
              <button
                onClick={() =>
                  invoke("telegram").catch((e) => notify(String(e)))
                }
              >
                Telegram · @nexusaq <ArrowUpRight />
              </button>
              <p>Системный монитор и игровые инструменты для Windows</p>
              <p>Rust · Tauri · React</p>
              <p>
                Настройки, избранное и история сессий хранятся на этом
                компьютере.
              </p>
            </div>
          )}
        </article>
        <footer>
          <span>v0.3.0</span>
          {message || err || (
            <>
              {data?.host}
              <span>{data && "В работе " + time(data.uptime)}</span>
            </>
          )}
          <button onClick={() => pause(!paused)}>
            <em />
            {paused ? "Пауза" : "Обновление каждые " + delay + " с"}
            {paused ? <Play /> : <Pause />}
          </button>
        </footer>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
