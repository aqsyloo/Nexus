/// <reference types="vite/client" />
import { locale, t, setLocale } from "./locale";

import {
  recoverSession,
  storageWarning,
  read as loadPref,
  write as storePref,
} from "./persist";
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
import { Hud, Week, useGaming } from "./Gaming";
import { Games } from "./Games";
import { Welcome } from "./Beyond";
import logo from "./nexus.png";
import { Library } from "lucide-react";
import { Tools, backup, langText as l } from "./Extras";
import { Wrench, PictureInPicture2, Maximize2 } from "lucide-react";
import { LogicalSize } from "@tauri-apps/api/dpi";
import { useTelemetry, Performance, GamingStats } from "./Telemetry";
import "./style.css";
import "./nexus.css";
import "./themes.css";
import "./studio.css";
import { Care } from "./Care";
import { ArrowDownToLine, HardDriveDownload } from "lucide-react";
import "./telemetry.css";
import { Appearance, Board, ProcessIcon } from "./Personalize";

import { Network, useLink } from "./Network";
import { network } from "./stats";
import { Radio, Sparkles, Command as CommandIcon } from "lucide-react";
import { Studio, useActivity } from "./Studio";
import { Audio, Devices, useMusic } from "./Audio";
import { Island, useIsland, Command, Boost } from "./Quick";
import "./next.css";
import "./glass.css";
import "./desktop.css";
import "./next99.css";
import {
  TileBody,
  useExtensions,
  Extensions,
  useShortcut,
  Hotkeys,
  useLog,
  Recovery,
} from "./Options99";
import {
  Accessory,
  DesktopSettings,
  useDesktopOptions,
  usePanels,
} from "./Desktop";
import { Center, SessionDetails } from "./Center";
import { Wallpaper } from "lucide-react";
import { glass, sidebar, validGlass, validSidebar } from "./glassPrefs";
import { GlassSettings, Sidebar } from "./Glass";
import { SceneView, useMedia, Scene } from "./Scenes";
import {
  useWallpaper,
  DesktopScene,
  WallpaperPage,
  defaults,
} from "./Wallpaper";
const pageLabels = [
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
  Wrench,
  HardDriveDownload,
  Radio,
  Sparkles,
  Wallpaper,
];
const metricLabels = ["CPU", "Память", "Диск", "Сеть", "GPU"],
  colors = ["#50d6ff", "#ae97ff", "#f9bd56", "#55db9b", "#ff83b3"];
const fmt = (n: number, d = 1) =>
  n.toLocaleString(locale, { maximumFractionDigits: d });
const size = (n: number) =>
  n >= 2 ** 30
    ? fmt(n / 2 ** 30) + t(" ГБ")
    : n >= 2 ** 20
      ? fmt(n / 2 ** 20) + t(" МБ")
      : fmt(n / 1024) + t(" КБ");
const time = (t: number) =>
  [Math.floor(t / 3600), Math.floor(t / 60) % 60, Math.floor(t) % 60]
    .map((x) => String(x).padStart(2, "0"))
    .join(":");
const metric = (n: number, i: number) =>
  n == null
    ? "—"
    : i === 0 || i === 4
      ? fmt(n) + " %"
      : size(n) + (i === 1 ? "" : t("/с"));
function saved<T>(key: string, initial: T) {
  const [x, set] = state<T>(() => loadPref(key, initial));
  effect(() => {
    storePref(key, x);
  }, [x]);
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
const defaultWidgets = ["Система", "Звук", "Накопители"];
const widgetNames = [...defaultWidgets, "Заметка"];
function Batch<T>({
  items,
  children,
}: {
  items: T[];
  children: (row: T) => React.ReactNode;
}) {
  const [limit, grow] = state(36);
  const end = React.useRef<HTMLDivElement>(null);
  const more = limit < items.length;
  effect(() => {
    if (!more || !end.current) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) grow((n) => n + 36);
      },
      { rootMargin: "320px" },
    );
    observer.observe(end.current);
    return () => observer.disconnect();
  }, [limit, more]);
  return (
    <>
      {items.slice(0, limit).map(children)}
      {more && <div ref={end} style={{ height: 2 }} />}
    </>
  );
}
function App() {
  const [storageIssue, flagStorage] = state(storageWarning);
  effect(() => {
    const on = () => flagStorage(true);
    window.addEventListener("nexus-storage-warning", on);
    if (storageWarning()) on();
    return () => window.removeEventListener("nexus-storage-warning", on);
  }, []);
  // Existing stable profiles should keep their preferences on upgrade.
  const [existingProfile] = state(() => {
    try {
      return (
        localStorage.getItem("glass") !== null &&
        localStorage.getItem("lang") !== null
      );
    } catch {
      return false;
    }
  });
  const [welcomed, welcomeDone] = saved("beyond-welcome", existingProfile);
  const [lang, changeLang] = saved("lang", "ru");
  const pages = [
      ...pageLabels.map(t),
      l("Инструменты", "Tools"),
      l("Обслуживание", "System Care"),
      l("Сеть", "Network"),
      "Nexus Studio",
      l("Обои", "Wallpapers"),
    ],
    names = metricLabels.map(t);
  effect(() => {
    document.documentElement.lang = lang;
    invoke("tray_language", { english: lang === "en" }).catch((e) =>
      notify(String(e)),
    );
  }, [lang]);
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
  const [gameKey, setKey] = saved("session-key", "");
  const [profiles, configureGames] = saved<Record<string, string>>(
    "gaming-profiles",
    {},
  );
  const [hud, showHud] = state(false);
  const selectedProfile = start && gameKey ? profiles[gameKey] : "";
  const [manual, toggleBoost] = state(false),
    [autoBoost, automate] = saved("auto-boost", false),
    [autoFrames, changeFrames] = saved("auto-frames", false),
    [boostHud, overlay] = saved("boost-hud", false),
    [level, setLevel] = saved("boost-level", -1),
    [island, showIsland] = state(false),
    [command, display] = state(false),
    [enabled, enableActivity] = saved("activity", false),
    [remind, reminder] = saved("break", 0),
    [parallax, moveWall] = saved("parallax", false),
    [sound, beep] = saved("beep", false),
    [dynamic, matchCover] = saved("dynamic", false),
    [recording, report] = state(false);
  const boosted =
    manual || !!(start && (autoBoost || selectedProfile === "boost"));
  const profile = boosted ? "eco" : selectedProfile;
  const link = useLink();
  const activity = useActivity(enabled, remind, notify);

  const [tone, paint] = state("");
  const soundContext = React.useRef<AudioContext | null>(null);
  effect(() => {
    paint("");
    if (!start || !gameKey || !dynamic) return;
    const url = loadPref<Record<string, string>>("custom-covers", {})[gameKey];
    if (!url?.startsWith("data:image/")) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 1;
      const ctx = c.getContext("2d")!;
      ctx.drawImage(img, 0, 0, 1, 1);
      const rgb = Array.from(ctx.getImageData(0, 0, 1, 1).data.slice(0, 3));
      const max = Math.max(...rgb, 1);
      paint(
        "rgb(" +
          rgb.map((x) => Math.round(95 + (150 * x) / max)).join(",") +
          ")",
      );
    };
    img.src = url;
    return () => {
      img.onload = null;
    };
  }, [start, gameKey, dynamic]);
  const [tray, inTray] = state(false),
    [ecoTray, ecoMode] = saved("eco-tray", true);
  const [periods, setPeriods] = saved<number[]>(
    "sample-periods",
    [0, 0, 0, 0, 0, 0, 10],
  );
  const accessories = useDesktopOptions();
  const { widgets: desktopOn, dock: dockOn } = accessories.cfg;
  const quiet =
    !desktopOn && !dockOn && tray && ecoTray && !start && !hud && !island;
  const track = useMusic(
    (desktopOn && accessories.cfg.visible[3]) ||
      (page === 3 && !tray) ||
      island ||
      hud,
  );
  const [intro, splash] = state(true);
  effect(() => {
    let id = setTimeout(() => splash(false), 1300);
    return () => clearTimeout(id);
  }, []);
  const base = quiet
    ? 10
    : profile === "eco"
      ? 5
      : profile === "live"
        ? 1
        : delay;
  const times = periods
    .slice(0, 6)
    .map((n) =>
      quiet ? Math.max(n, 10) : profile === "eco" ? Math.max(5, n) : n || base,
    );
  const interval = Math.min(base, ...times);
  const full = !quiet && (page === 0 || page === 2 || page === 3);
  const frameSession = boosted && autoFrames && !!start && !!gameKey;
  const requested = React.useRef(0);
  const needWindows =
    (dockOn || page === 13 || page === 8 || frameSession) && !quiet;
  effect(() => {
    if (!start) return;
    const save = () => storePref("last-active", Date.now());
    save();
    const timer = setInterval(save, 15000);
    window.addEventListener("pagehide", save);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", save);
    };
  }, [start]);
  const open = (p: number) => {
    if (sound) {
      const ctx = (soundContext.current ??= new AudioContext());
      const osc = ctx.createOscillator(),
        gain = ctx.createGain();
      osc.frequency.value = chime;
      osc.frequency.exponentialRampToValueAtTime(
        chime * 1.35,
        ctx.currentTime + 0.055,
      );
      gain.gain.setValueAtTime(0.025, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.065);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.07);
    }
    if (p === 5) chooseCategory(0);
    go(p);
    search("");
    select(-1);
    notify("");
  };
  effect(() => {
    let done = false,
      timer: number;
    async function read() {
      try {
        const tracking = loadPref<string[]>("track-games", []).length > 0;
        if (quiet && !tracking) {
          set((old: any) => (old?.rows?.length ? { ...old, rows: [] } : old));
          return;
        }
        const d = await invoke<any>("snapshot", {
          periods: times,
          full,
          tracking,
          needWindows,
        });
        if (done) return;
        React.startTransition(() => {
          set(d);
          error("");
          history((old) => [...old.slice(-60), d.metrics]);
        });
      } catch (e) {
        if (!done) error(t(String(e)));
      }
      if (!done) timer = window.setTimeout(read, interval * 1000);
    }
    if (!paused) timer = window.setTimeout(read, full || needWindows ? 60 : 0);
    return () => {
      done = true;
      clearTimeout(timer);
    };
  }, [interval, paused, full, quiet, needWindows, times.join(",")]);
  effect(() => {
    let t = setInterval(
      () => tick(Date.now()),
      start || hud || island ? 1000 : 30000,
    );
    return () => clearInterval(t);
  }, [start, hud, island]);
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
    const id = window.setTimeout(() => {
      if (page === 3 || page === 7) audio();
    }, 110);
    if (page === 4) {
      list([]);
      notify("");
      invoke<any[]>("files", { folder })
        .then((f) => live && list(f.sort((a, b) => b.time - a.time)))
        .catch((e) => live && notify(String(e)));
    }
    return () => {
      live = false;
      clearTimeout(id);
    };
  }, [page, folder, refresh]);
  const match = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase());
  const rows: any[] =
    page !== 0
      ? []
      : (data?.rows ?? [])
          .filter(
            (r: any) =>
              r.name &&
              match(r.name + " " + r.pid + " " + (r.path || "")) &&
              (!only || fav.includes(r.name)),
          )
          .sort(
            (a: any, b: any) =>
              (desc ? -1 : 1) *
              (sort === "name"
                ? a.name.localeCompare(b.name)
                : a[sort] - b[sort]),
          );
  const current = rows.find((r) => r.pid === pid);
  const copy = (s: string) =>
    navigator.clipboard
      .writeText(s)
      .then(() => {
        notify(t("Скопировано"));
        setTimeout(() => notify(""), 1500);
      })
      .catch(() => notify(t("Копирование недоступно")));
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

  effect(() => {
    if (!boosted) return;
    const show = boostHud && !hud;
    if (show) showHud(true);

    return () => {
      if (show) showHud(false);
    };
  }, [boosted]);
  const telemetry = useTelemetry(
    data,
    quiet ? -1 : page,
    paused,
    start,
    hud || island || desktopOn,
    periods[6] || 10,
  );
  const pct = (n: number) => (paused || n == null ? "—" : Math.round(n) + "%");
  const { frame, heat } = telemetry;
  const showValue = (n: any) => (n == null ? "—" : String(Math.round(n)));
  const linkStats = network(link.values);
  const alertText = link.bad
    ? l("Проблемы с сетью", "Unstable network")
    : recording
      ? "● REC"
      : message;
  useIsland(
    island,
    showIsland,
    {
      cpu: pct(data?.metrics[0]),
      fps: showValue(frame.fps),
      alert: alertText,
      title: track?.title,
      time: new Date(now).toLocaleTimeString(locale),
    },
    notify,
  );
  const hudPanel = useGaming(
    quiet ? "eco" : profile,
    hud,
    notify,
    () => showHud((on) => !on),
    () => inTray(false),
    recording,
    [
      pct(data?.metrics[0]),
      pct(data?.metrics[4]),
      data?.total ? pct((100 * data.metrics[1]) / data.total) : "—",
      telemetry.frame.running && telemetry.frame.fps != null
        ? String(Math.round(telemetry.frame.fps))
        : "—",
      ...["cpu", "gpu"].map((k) =>
        telemetry.heat[k] == null ? "—" : Math.round(telemetry.heat[k]) + "°",
      ),
      frame.running ? showValue(frame.low) : "—",
      frame.running ? showValue(frame.rare) : "—",
      ...["used", "graphics", "watts", "power"].map((k) => showValue(heat[k])),
      showValue(link.last),
      link.running ? showValue(linkStats.loss) : "—",
      new Date(now).toLocaleTimeString(locale, {
        hour: "2-digit",
        minute: "2-digit",
      }),
      start ? time(Math.max(0, now - start) / 1000) : "—",
      track?.title || "—",
      frame.running ? showValue(frame.frames.at(-1)) : "—",
      frame.running
        ? frame.frames
            .slice(-39)
            .map((v, i) => 2 * i + "," + (14 - Math.min(14, v * 0.33)))
            .join(" ")
        : "",
    ],
  );
  const session = () => {
    if (start) {
      const latest = [
        {
          game: game || "",
          key: gameKey,
          stats: telemetry.finish(),
          start,
          duration: time(Math.max(0, Date.now() - start) / 1000),
        },
        ...sessions,
      ].slice(0, 100);
      log(latest);
      if (autoSave) backup(latest).catch((e) => notify(String(e)));
      begin(0);
      setKey("");
    } else {
      tick(Date.now());
      begin(Date.now());
    }
  };
  const [widgets, configure] = saved("home-widgets", defaultWidgets);
  const [storedGlass, setGlass] = saved("glass", glass),
    [storedRail, update] = saved("sidebar", sidebar),
    [rev, refreshTab] = state(0),
    [options, configureWall] = saved("engine", defaults);
  const g = validGlass(storedGlass) ? storedGlass : glass,
    rail = validSidebar(storedRail) ? storedRail : sidebar;
  const back = useMedia(tray ? "" : "tab-" + page, rev),
    engine = useWallpaper(!!start, options, () => inTray(true)),
    hour = new Date(now).getHours();
  const [theme, selectTheme] = saved("theme", "Aurora"),
    [wall, background] = saved("wallpaper", "");
  const [note, write] = saved("quick-note", "");
  const desktop = usePanels(
    accessories,
    data,
    telemetry.heat,
    track?.title,
    note,
    lang,
    notify,
  );
  const [light, daylight] = saved("light", false),
    [blur, acrylic] = saved("acrylic", false),
    [glow, gradient] = saved("gradient", false),
    [chime, chooseSound] = saved("chime", 560);
  const previousBlur = React.useRef(false);
  effect(() => {
    if (previousBlur.current === blur) return;
    previousBlur.current = blur;
    invoke("acrylic", { enable: blur }).catch(() => {
      notify(l("Acrylic недоступен", "Acrylic unavailable"));
      acrylic(false);
    });
  }, [blur]);
  const lib = useExtensions(),
    keybind = useShortcut(),
    [location, navigate] = saved("nav-location99", "side"),
    [matchWall, adapt] = saved("match-wall99", false),
    [category, chooseCategory] = state(0);
  useLog(err, engine.error, recording, telemetry.warning);
  const accent99 =
    matchWall && engine.active && engine.tint ? engine.tint : tone || accent;
  const extra = lib.tiles.map((v) => "✦ " + v.title);
  const boardOrder = [
    ...widgets.filter((n) => !n.startsWith("✦ ") || extra.includes(n)),
    ...extra.filter((n) => !widgets.includes(n)),
  ];
  const [editing, edit] = state(false);
  const [naming, rename] = state(false);
  const w = () => getCurrentWindow();
  const [autoSave, autosave] = saved("auto-save-history", false);
  const [floating, float] = state(false);
  const previous = React.useRef<any>(null);
  const switching = React.useRef(false);
  async function compactMode() {
    if (switching.current) return;
    switching.current = true;
    const win = w();
    try {
      if (!floating) {
        const maximized = await win.isMaximized();
        if (maximized) await win.unmaximize();
        previous.current = {
          size: await win.innerSize(),
          position: await win.outerPosition(),
          maximized,
        };
        await win.setMinSize(new LogicalSize(352, 188));
        await win.setSize(new LogicalSize(384, 208));
        await win.setAlwaysOnTop(true);
        float(true);
      } else {
        await win.setMinSize(new LogicalSize(930, 620));
        await win.setSize(previous.current.size);
        await win.setPosition(previous.current.position);
        if (previous.current.maximized) await win.maximize();
        await win.setAlwaysOnTop(pinned);
        float(false);
      }
    } catch (e) {
      notify(String(e));
    } finally {
      switching.current = false;
    }
  }

  return (
    <div
      id="shell"
      data-theme={g.auto && (hour >= 20 || hour < 8) ? "Midnight" : theme}
      data-layout={g.layout}
      data-place={location}
      data-light={light && !(g.auto && (hour >= 20 || hour < 8))}
      data-glow={glow}
      data-blur={blur}
      className={
        (floating ? "floating " : "") +
        (small ? "mini " : "") +
        (dense ? "dense " : "") +
        (motion && !boosted ? "" : "still")
      }
      style={
        {
          "--accent":
            g.saturation === 100
              ? accent99
              : "hsl(from " +
                accent99 +
                " h calc(s * " +
                g.saturation / 100 +
                ") l)",
          "--radius": g.radius + "px",
          "--opacity": g.opacity + "%",
          "--duration": 16000 / g.speed + "ms",
          "--font": g.font,
        } as React.CSSProperties
      }
    >
      <svg className="lens99" aria-hidden="true" width="0" height="0">
        <defs>
          <filter id="lens99" x="0" y="0" width="100%" height="100%">
            <feTurbulence
              type="fractalNoise"
              baseFrequency=".009"
              numOctaves="1"
              result="wave"
            />
            <feDisplacementMap
              in="SourceGraphic"
              in2="wave"
              scale="8"
              xChannelSelector="R"
              yChannelSelector="B"
            />
          </filter>
        </defs>
      </svg>
      {back && <img className="backdrop" alt="" src={back.url} />}
      {intro && motion && (
        <div className="nexusIntro">
          <img src={logo} alt="" />
          <b>Nexus</b>
        </div>
      )}
      {telemetry.modal}
      <Command
        engine={engine}
        accessories={accessories}
        pages={pages}
        open={open}
        audio={audio}
        boost={() => toggleBoost(!manual)}
        hud={() => showHud(!hud)}
        island={() => showIsland(!island)}
        show={command}
        display={display}
        notify={notify}
      />
      {floating && (
        <div className="floatBox">
          <div className="bar" data-tauri-drag-region>
            <img className="brand" src={logo} alt="" />
            <b data-tauri-drag-region>Nexus</b>
            <span>
              {paused
                ? t("Пауза")
                : start
                  ? time(Math.max(0, now - start) / 1000)
                  : time(data?.uptime || 0)}
            </span>
            <Btn
              i={Maximize2}
              title={l("Вернуться", "Restore window")}
              click={compactMode}
            />
          </div>
          <div className="floatStats">
            {data &&
              [0, 4, 1].map((i) => (
                <div key={i}>
                  <small>{names[i]}</small>
                  <b key={metric(data.metrics[i], i)} className="roll">
                    {metric(data.metrics[i], i)}
                  </b>
                  {chart(i)}
                </div>
              ))}
          </div>
          <div className="bar">
            <span>{start ? game || t("Игра") : t("Игровая сессия")}</span>
            <button className="on" onClick={session}>
              {start ? t("Завершить") : t("Начать сессию")}
            </button>
          </div>
        </div>
      )}
      {!welcomed && (
        <Welcome
          data={data}
          lang={lang}
          language={(s) => {
            setLocale(s);
            changeLang(s);
          }}
          finish={(mode) => {
            if (mode) {
              setGlass({ ...g, layout: mode });
              automate(mode === "Gaming");
              animate(mode !== "Minimal");
              rate(mode === "Minimal" ? 5 : 2);
            }
            welcomeDone(true);
          }}
        />
      )}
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
                page ? t("Поиск файлов") : t("Поиск по имени, PID или пути")
              }
              onChange={(e) => search(e.target.value)}
            />
            <kbd>Ctrl F</kbd>
          </label>
        )}
        <div>
          <Center
            event={
              message ||
              err ||
              (engine.error
                ? l("Обои недоступны", "Wallpaper unavailable")
                : "")
            }
            warning={telemetry.warning}
            release={telemetry.newVersion}
          />
          <Btn
            i={CommandIcon}
            title="Nexus Command · Ctrl + K"
            click={() => display(true)}
          />
          <Btn
            i={PictureInPicture2}
            title={l("Компактный режим", "Compact mode")}
            click={compactMode}
          />
          <Btn
            i={Pin}
            title={t("Поверх окон")}
            on={pinned}
            click={() =>
              w()
                .setAlwaysOnTop(!pinned)
                .then(() => pin(!pinned))
            }
          />
          <Btn
            i={ArrowDownToLine}
            title={l("Свернуть в трей", "Hide in tray")}
            click={() =>
              w()
                .hide()
                .then(() => inTray(true))
                .catch((e) => notify(String(e)))
            }
          />
          <Btn i={Minus} title={t("Свернуть")} click={() => w().minimize()} />
          <Btn
            i={Square}
            title={t("Развернуть")}
            click={() => w().toggleMaximize()}
          />
          <Btn
            i={X}
            title={t("Закрыть")}
            click={() => {
              if (
                !recording ||
                confirm(
                  l(
                    "Запись активна. Выйти без сохранения?",
                    "Recording is active. Exit without saving?",
                  ),
                )
              )
                w().close();
            }}
          />
        </div>
      </header>
      <Sidebar
        rail={rail}
        update={update}
        icons={icons}
        pages={pages}
        page={page}
        open={open}
      >
        <Btn i={Menu} title={t("Меню")} click={() => collapse(!small)} />
      </Sidebar>
      <main>
        <section className="bar">
          <h1>{pages[page]}</h1>
          {telemetry.flags}
          {recording && (
            <button className="hotFlag" onClick={() => open(12)}>
              ● REC
            </button>
          )}
          {link.bad && (
            <button className="hotFlag" onClick={() => open(11)}>
              <Radio />
            </button>
          )}
          {[2, 7, 8].includes(page) && (
            <button
              aria-pressed={hud}
              className={hud ? "on" : ""}
              title={l(
                "Поверх оконных игр · FPS при активном захвате",
                "Windowed games · FPS during live capture",
              )}
              onClick={() => showHud(!hud)}
            >
              <Monitor />
              {l("Оверлей", "Overlay")}
            </button>
          )}
          {page === 7 && (
            <>
              <span className="day">
                {new Date(now).toLocaleDateString(locale, {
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
                {editing ? t("Готово") : t("Виджеты")}
              </button>
            </>
          )}
          {page === 0 && (
            <>
              <div className="group">
                <Btn
                  i={Rows3}
                  title={t("Обычные строки")}
                  on={!dense}
                  click={() => compact(false)}
                />
                <Btn
                  i={List}
                  title={t("Компактные строки")}
                  on={dense}
                  click={() => compact(true)}
                />
              </div>
              <Btn
                i={Star}
                title={t("Только избранные")}
                on={only}
                click={() => filter(!only)}
              />
              <Btn
                i={PanelRight}
                title={t("Сведения")}
                on={panel}
                click={() => show(!panel)}
              />
            </>
          )}
          {page < 2 && (
            <Btn
              i={paused ? Play : Pause}
              title={paused ? t("Продолжить") : t("Приостановить")}
              click={() => pause(!paused)}
            />
          )}
          {[3, 4].includes(page) && (
            <Btn
              i={RefreshCw}
              title={t("Обновить")}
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
                          data.cores + t(" потоков"),
                          size(data.total),
                          t("Чтение + запись"),
                          t("Приём + отдача"),
                          "100 %",
                        ][i]
                      }
                    </small>
                  </div>
                  <div className="number" key={str[0]}>
                    {str[0]} <small>{str[1]}</small>
                  </div>
                  <small>
                    {
                      [
                        data.brand?.replace(/\(R\)|\(TM\)/g, ""),
                        fmt((100 * v) / data.total, 0) + t("% занято"),
                        data.drives.length + t(" тома"),
                        "↓ " + size(data.down) + " ↑ " + size(data.up),
                        v == null ? t("Нет данных") : t("Пиковый движок"),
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
          {page === 13 && (
            <WallpaperPage
              engine={engine}
              change={configureWall}
              suspended={tray}
              desktop={<DesktopSettings desktop={desktop} />}
            />
          )}
          {page === 11 && <Network data={data} size={size} link={link} />}
          <Studio
            visible={page === 12}
            report={report}
            activity={activity}
            enabled={enabled}
            enable={enableActivity}
            reminder={reminder}
            remind={remind}
            sessions={sessions}
            game={game}
            boost={
              <Boost
                capture={autoFrames}
                changeFrames={changeFrames}
                active={boosted}
                manual={manual}
                toggle={toggleBoost}
                auto={autoBoost}
                automate={automate}
                hud={boostHud}
                overlay={overlay}
                level={level}
                volume={setLevel}
                island={island}
                show={showIsland}
                live={parallax}
                animate={moveWall}
                sound={sound}
                beep={beep}
                dynamic={dynamic}
                tint={matchCover}
              />
            }
          />
          <Games
            captureKey={frameSession ? gameKey : ""}
            capture={(pid) => {
              if (telemetry.frame.running || requested.current === start)
                return;
              requested.current = start;
              telemetry
                .track(pid)
                .catch(() =>
                  notify(l("Захват FPS недоступен", "FPS capture unavailable")),
                );
            }}
            profiles={profiles}
            configure={configureGames}
            now={now}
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
            <div
              className="home"
              data-live={parallax && motion && !boosted}
              onPointerMove={(e) => {
                if (parallax && motion && !boosted) {
                  const r = e.currentTarget.getBoundingClientRect();
                  e.currentTarget.style.setProperty(
                    "--dx",
                    ((e.clientX - r.left) / r.width - 0.5) * 18 + "px",
                  );
                  e.currentTarget.style.setProperty(
                    "--dy",
                    ((e.clientY - r.top) / r.height - 0.5) * 12 + "px",
                  );
                }
              }}
            >
              {editing && (
                <div className="choices">
                  {widgetNames.map((n) => (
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
                      {t(n)}
                    </button>
                  ))}
                </div>
              )}
              <section className="hero">
                {wall ? (
                  !tray && <img className="ridge photo" src={wall} alt="" />
                ) : g.hero === "Classic" ? (
                  <Ridge />
                ) : (
                  <div className="ridge scene">
                    <SceneView
                      scene={g.hero as Scene}
                      wide
                      fps={12}
                      paused={!motion || !g.live || boosted || tray}
                    />
                  </div>
                )}
                <Week sessions={sessions} now={now} open={() => open(8)} />
                <div className="session">
                  <div className="eyebrow">
                    <Gamepad2 />
                    {start ? t("Сессия идёт") : t("Игровая сессия")}
                  </div>
                  <strong>
                    {time(start ? Math.max(0, now - start) / 1000 : 0)}
                  </strong>
                  {naming && !start ? (
                    <input
                      maxLength={70}
                      autoFocus
                      placeholder={t("Введите название игры")}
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
                        {game ||
                          (start ? t("Игра") : t("Указать название игры"))}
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
                      {start ? t("Завершить") : t("Начать сессию")}
                    </button>
                    <button onClick={() => open(2)}>
                      <History />
                      {t("История")}
                    </button>
                  </div>
                </div>
              </section>
              <Board order={boardOrder} editing={editing} move={configure}>
                {widgets.includes("Система") && (
                  <section data-name="Система" className="system tile">
                    <button className="tilehead" onClick={() => open(0)}>
                      <Monitor />
                      {t("Система")}
                      <small>
                        {t("Процессы ·")} {data?.count ?? "…"}
                      </small>
                      <ArrowUpRight />
                    </button>
                    {!data && <p>{err || t("Чтение данных…")}</p>}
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
                                t("Процессор"),
                                t("Память"),
                                t("Диск"),
                                t("Сеть"),
                                t("Видеокарта"),
                              ][i]
                            }
                            <div>{chart(i)}</div>
                            <b>{metric(data.metrics[i], i)}</b>
                          </button>
                        );
                      })}
                  </section>
                )}
                {widgets.includes("Звук") && (
                  <section data-name="Звук" className="tile sound">
                    <button onClick={() => open(3)} className="tilehead">
                      <Volume2 />
                      {t("Громкость")}
                      <small>{vol >= 0 ? vol + " %" : "—"}</small>
                      <ArrowUpRight />
                    </button>
                    {vol >= 0 ? (
                      <input
                        aria-label={t("Громкость Windows")}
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
                        {t("Проверить устройство")}
                      </button>
                    )}
                  </section>
                )}
                {widgets.includes("Накопители") && (
                  <section data-name="Накопители" className="tile drives">
                    <button className="tilehead" onClick={() => open(4)}>
                      <HardDrive />
                      {t("Накопители")}
                      <ArrowUpRight />
                    </button>
                    {data?.drives.map((d: any) => (
                      <div key={d.name}>
                        <div className="disk">
                          <b>{d.name}</b>
                          <small>
                            {size(d.free)} {t("свободно из")} {size(d.size)}
                          </small>
                        </div>
                        <progress max={d.size || 1} value={d.size - d.free} />
                      </div>
                    ))}
                  </section>
                )}
                {widgets.includes("Заметка") && (
                  <section data-name="Заметка" className="tile">
                    <h2>
                      <NotebookPen />
                      {t("Заметка")}
                    </h2>
                    <textarea
                      placeholder={t("Записать мысль…")}
                      value={note}
                      onChange={(e) => write(e.target.value)}
                    />
                  </section>
                )}
                {lib.tiles.map((v) => (
                  <section
                    className="tile"
                    data-name={"✦ " + v.title}
                    key={v.title}
                  >
                    <TileBody item={v} data={data} time={now} />
                  </section>
                ))}{" "}
              </Board>
            </div>
          )}
          {page < 2 && !data && (
            <p>{err || t("Чтение показателей Windows…")}</p>
          )}
          {page === 0 && data && (
            <>
              <div className="table">
                <div className="thead">
                  <strong>
                    {t("Процессы ·")} {rows.length}
                  </strong>
                  <div className="row">
                    {header("name", t("Имя"))}
                    {header("pid", "PID")}
                    {header("cpu", "CPU")}
                    {header("ram", t("Память"))}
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
                        {app ? t("Приложения") : t("Фоновые процессы")}
                        <b>{items.length}</b>
                        <hr />
                      </button>
                      {!closed[g] && (
                        <Batch items={items}>
                          {(r) => (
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
                                  title={t("Избранное")}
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
                                <ProcessIcon row={r} />
                                <span>{r.name.replace(/\.exe$/i, "")}</span>
                              </div>
                              <small>{r.pid}</small>
                              <span>{fmt(r.cpu)} %</span>
                              <span>{size(r.ram)}</span>
                            </div>
                          )}
                        </Batch>
                      )}
                    </React.Fragment>
                  );
                })}
                {!rows.length && (
                  <p>
                    {only
                      ? t("Нет избранных процессов по этому фильтру")
                      : t("Ничего не найдено")}
                  </p>
                )}
              </div>
              {panel && (
                <aside key={pid}>
                  <div className="bar">
                    <Monitor />
                    <h2>{current?.name || t("Этот компьютер")}</h2>
                    <Btn
                      i={Copy}
                      title={t("Копировать сведения")}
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
                        title={t("Идентификатор")}
                        value={pid}
                      />
                      <Detail
                        icon={Cpu}
                        title={t("Процессор")}
                        value={metric(current.cpu, 0)}
                      />
                      <Detail
                        icon={MemoryStick}
                        title={t("Память")}
                        value={size(current.ram)}
                        color={1}
                      />
                      <Detail
                        icon={Clock}
                        title={t("Время работы")}
                        value={
                          current.pid === 0
                            ? time(data.uptime)
                            : time(current.age)
                        }
                        color={3}
                      />
                      <Detail
                        icon={Folder}
                        title={t("Путь")}
                        value={current.path || t("Недоступен")}
                        color={2}
                      />
                    </>
                  ) : (
                    <>
                      {tip && (
                        <div className="tip">
                          <div>
                            <Lightbulb />
                            {t("Подсказка")}
                            <Btn
                              i={X}
                              title={t("Скрыть")}
                              click={() => hint(false)}
                            />
                          </div>
                          {t(
                            "Выберите процесс, чтобы увидеть его путь и нагрузку. Нажмите на звезду для добавления в избранное.",
                          )}
                        </div>
                      )}
                      <Detail
                        icon={Cpu}
                        title={t("Процессор")}
                        value={data.brand}
                        sub={data.cores + t(" логических процессоров")}
                      />
                      <Detail
                        icon={MemoryStick}
                        title={t("Память")}
                        value={size(data.total)}
                        sub={
                          t("Доступно ") + size(data.total - data.metrics[1])
                        }
                        color={1}
                      />
                      {data.drives.map((d: any) => (
                        <Detail
                          key={d.name}
                          icon={HardDrive}
                          title={t("Накопитель ") + d.name}
                          value={size(d.size)}
                          sub={t("Свободно ") + size(d.free)}
                          color={2}
                        />
                      ))}
                      <Detail
                        icon={Monitor}
                        title={data.host}
                        value={data.os}
                        sub={t("В работе ") + time(data.uptime)}
                        color={3}
                      />
                    </>
                  )}
                </aside>
              )}
            </>
          )}
          {page === 1 && data && (
            <Performance
              info={telemetry}
              data={data}
              index={idx}
              names={names}
              colors={colors}
            />
          )}{" "}
          {page === 2 && (
            <div className="inner">
              <h2>
                <Timer /> {t("Таймер игры")}
              </h2>
              <input
                placeholder={t("Название игры")}
                value={game}
                disabled={!!start}
                onChange={(e) => setGame(e.target.value)}
              />
              <h1>{time(start ? (now - start) / 1000 : 0)}</h1>
              <button className="primary" onClick={session}>
                {start ? t("Завершить сессию") : t("Начать сессию")}
              </button>
              <GamingStats
                info={telemetry}
                rows={data?.rows ?? []}
                sessions={sessions}
                start={start}
              />
              <h2>
                <History /> {t("История")}
              </h2>
              {!sessions.length && (
                <p>{t("Здесь появятся завершённые сессии.")}</p>
              )}
              {sessions.map((s, i) => (
                <React.Fragment key={s.start}>
                  <div className="setting">
                    {s.game || t("Игра")}
                    <small>{new Date(s.start).toLocaleString(locale)}</small>
                    {s.duration}
                  </div>
                  <SessionDetails
                    s={s}
                    previous={sessions
                      .slice(i + 1)
                      .find((item) =>
                        s.key ? item.key === s.key : item.game === s.game,
                      )}
                  />
                </React.Fragment>
              ))}
            </div>
          )}
          <div hidden={page !== 3} className="inner nx">
            {page === 3 && (
              <>
                <h2>
                  <AudioLines /> {t("Громкость Windows")}
                </h2>
                {vol >= 0 && (
                  <div className="setting">
                    <Volume2 />
                    <input
                      aria-label={t("Громкость")}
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
                <p>{t("Устройство воспроизведения по умолчанию")}</p>
                <Audio
                  suspended={tray}
                  rows={data?.rows || []}
                  track={track}
                  vol={vol}
                  audio={audio}
                />
              </>
            )}
            <Devices
              level={level}
              volume={volume}
              boosted={boosted}
              notify={notify}
            />
          </div>
          {page === 4 && (
            <div className="inner fileList">
              <div className="bar">
                {[t("Загрузки"), t("Документы"), t("Рабочий стол")].map(
                  (s, i) => (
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
                  ),
                )}
              </div>
              <p>{t("По дате изменения · Нажмите, чтобы скопировать путь")}</p>
              <Batch key={folder} items={files.filter((f) => match(f.name))}>
                {(f) => (
                  <button
                    className="setting"
                    key={f.path}
                    title={f.path}
                    onClick={() => copy(f.path)}
                  >
                    {f.dir ? <Folder /> : <File />}
                    <span>{f.name}</span>
                    <small>
                      {new Date(f.time * 1000).toLocaleDateString(locale)}
                    </small>
                    {f.dir ? t("Папка") : size(f.size)}
                  </button>
                )}
              </Batch>
              {!files.some((f) => match(f.name)) && <p>{t("Нет элементов")}</p>}
            </div>
          )}
          <Care visible={page === 10} drives={data?.drives ?? []} />
          {page === 9 && (
            <Tools
              sessions={sessions}
              restore={log}
              auto={autoSave}
              toggle={autosave}
              running={!!start}
            />
          )}
          {page === 5 && (
            <div className="inner preferences">
              <div className="cats99">
                {[
                  l("Интерфейс", "Appearance"),
                  l("Мониторинг", "Monitoring"),
                  l("Команды и HUD", "Quick Panel & HUD"),
                  "Extensions",
                  l("Диагностика", "Diagnostics"),
                ].map((n, i) => (
                  <button
                    className={category === i ? "on" : ""}
                    key={n}
                    onClick={(e) => {
                      chooseCategory(i);
                      e.currentTarget.closest(".inner")!.scrollTop = 0;
                    }}
                  >
                    {n}
                  </button>
                ))}
              </div>
              {category === 0 && (
                <>
                  <label className="setting">
                    {l("Навигация", "Navigation")}
                    <select
                      value={location}
                      onChange={(e) => navigate(e.target.value)}
                    >
                      <option value="side">{l("Слева", "Left")}</option>
                      <option value="bottom">{l("Снизу", "Bottom")}</option>
                    </select>
                  </label>
                  <div className="nx">
                    <label className="setting">
                      {l(
                        "Подбирать акцент под активные обои",
                        "Match accent to active wallpaper",
                      )}
                      <input
                        type="checkbox"
                        checked={matchWall}
                        onChange={() => adapt(!matchWall)}
                      />
                    </label>
                  </div>
                  <Appearance
                    theme={theme}
                    select={selectTheme}
                    tint={tint}
                    wall={wall}
                    change={background}
                  />
                  <div className="nx">
                    {[
                      [l("Светлая тема", "Light theme"), light, daylight],
                      ["Acrylic", blur, acrylic],
                      [
                        l("Живой градиент", "Animated gradient"),
                        glow,
                        gradient,
                      ],
                      [l("Звуки интерфейса", "Interface sounds"), sound, beep],
                    ].map(([label, v, fn]: any) => (
                      <label className="setting" key={label}>
                        {label}
                        <input
                          type="checkbox"
                          checked={v}
                          onChange={() => fn(!v)}
                        />
                      </label>
                    ))}
                    {sound && (
                      <label className="setting">
                        {l("Звучание", "Chime")}
                        <select
                          value={chime}
                          onChange={(e) => chooseSound(+e.target.value)}
                        >
                          {[320, 560, 780].map((n, i) => (
                            <option value={n} key={n}>
                              {["Velvet", "Glass", "Crystal"][i]}
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                  </div>
                  <button onClick={() => welcomeDone(false)}>
                    {l("Выбрать профиль", "Choose profile")}
                  </button>
                  <GlassSettings
                    g={g}
                    set={setGlass}
                    rail={rail}
                    update={update}
                    pages={pages}
                    theme={theme}
                    select={selectTheme}
                    accent={accent}
                    tint={tint}
                    refresh={refreshTab}
                  />
                  <label className="setting">
                    {t("Язык")}
                    <select
                      aria-label="Language"
                      value={lang}
                      onChange={(e) => {
                        setLocale(e.target.value);
                        changeLang(e.target.value);
                      }}
                    >
                      <option value="ru">Русский</option>
                      <option value="en">English</option>
                    </select>
                  </label>
                  <div className="setting">
                    {t("Акцентный цвет")}
                    <div>
                      <input
                        className="customAccent"
                        type="color"
                        aria-label={l("Свой цвет", "Custom accent")}
                        value={accent}
                        onChange={(e) => tint(e.target.value)}
                      />
                      {["#72e6c1", "#ddaaff", ...colors].map((c) => (
                        <button
                          key={c}
                          aria-label={c}
                          style={{
                            background: c,
                            color: "#222",
                            borderRadius: 30,
                          }}
                          onClick={() => tint(c)}
                        >
                          {accent === c && <Check />}
                        </button>
                      ))}
                    </div>
                  </div>
                  {(
                    [
                      [
                        l("Экономия в трее", "Eco mode in tray"),
                        ecoTray,
                        ecoMode,
                      ],
                      [t("Анимации"), motion, animate],
                      [t("Компактные строки"), dense, compact],
                      [t("Подсказка о процессах"), tip, hint],
                    ] as const
                  ).map(([label, v, fn]) => (
                    <button
                      role="switch"
                      aria-checked={v}
                      className="setting"
                      key={label}
                      onClick={() => fn(!v)}
                    >
                      {label}
                      <span className="toggle" aria-hidden="true" />
                    </button>
                  ))}
                </>
              )}
              {category === 1 && (
                <>
                  <div className="setting">
                    {t("Интервал обновления")}
                    <select
                      value={delay}
                      onChange={(e) => rate(+e.target.value)}
                    >
                      {[1, 2, 5, 10].map((n) => (
                        <option key={n} value={n}>
                          {n} {t("с")}
                        </option>
                      ))}
                    </select>
                  </div>
                  <details className="sampling">
                    <summary>
                      {l("Интервалы датчиков", "Sensor intervals")}
                    </summary>
                    {[
                      ...names,
                      l("Батарея", "Battery"),
                      l("Температуры", "Temperatures"),
                    ].map((name, i) => (
                      <label className="setting" key={i}>
                        {name}
                        <select
                          value={periods[i]}
                          onChange={(e) =>
                            setPeriods(
                              periods.map((v, j) =>
                                j === i ? +e.target.value : v,
                              ),
                            )
                          }
                        >
                          {(i === 6
                            ? [5, 10, 20, 30, 60]
                            : [0, 1, 2, 5, 10, 30, 60]
                          ).map((n) => (
                            <option key={n} value={n}>
                              {n ? n + " " + t("с") : l("Общий", "Default")}
                            </option>
                          ))}
                        </select>
                      </label>
                    ))}
                  </details>
                  {telemetry.options}
                </>
              )}
              {category === 2 && (
                <>
                  <Hotkeys keys={keybind} />
                  {hudPanel}
                </>
              )}
              {category === 3 && (
                <Extensions
                  lib={lib}
                  settings={{ version: 1, theme, accent, glass: g }}
                  apply={(v) => {
                    selectTheme(v.theme);
                    tint(v.accent);
                    setGlass(v.glass);
                  }}
                  data={data}
                />
              )}
              {category === 4 && (
                <Recovery
                  busy={
                    !!(
                      start ||
                      recording ||
                      engine.active ||
                      hud ||
                      island ||
                      desktopOn ||
                      dockOn ||
                      frame.running
                    )
                  }
                />
              )}
            </div>
          )}
          {page === 6 && (
            <div className="inner">
              <h2>
                <img className="brand" src={logo} alt="" />
                Nexus · 1.0.0
              </h2>
              <button
                onClick={() =>
                  invoke("telegram").catch((e) => notify(String(e)))
                }
              >
                Telegram · @nexusaq <ArrowUpRight />
              </button>
              <p>{t("Системный монитор и игровые инструменты для Windows")}</p>
              <p>Rust · Tauri · React · PresentMon</p>
              <p>
                {t(
                  "Настройки, избранное и история сессий хранятся на этом компьютере.",
                )}
              </p>
            </div>
          )}
        </article>
        <footer>
          <span>v1.0.0</span>
          {(storageIssue && (
            <button onClick={() => flagStorage(false)}>
              {l(
                "Проверьте локальные данные: ошибка чтения или записи",
                "Local data could not be read or saved",
              )}{" "}
              ×
            </button>
          )) ||
            message ||
            err || (
              <>
                {data?.host}
                <span>{data && t("В работе ") + time(data.uptime)}</span>
              </>
            )}
          <button onClick={() => pause(!paused)}>
            <em />
            {paused ? t("Пауза") : t("Обновление каждые ") + interval + t(" с")}
            {paused ? <Play /> : <Pause />}
          </button>
        </footer>
      </main>
    </div>
  );
}
if (getCurrentWindow().label === "main") recoverSession(Date.now());
createRoot(document.getElementById("root")!).render(
  ["widgets", "dock"].includes(getCurrentWindow().label) ? (
    <Accessory dock={getCurrentWindow().label === "dock"} />
  ) : getCurrentWindow().label === "wall" ? (
    <DesktopScene />
  ) : getCurrentWindow().label === "hud" ? (
    <Hud />
  ) : getCurrentWindow().label === "island" ? (
    <Island />
  ) : (
    <App />
  ),
);
