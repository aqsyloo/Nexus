import React, { useEffect, useRef, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { invoke } from "@tauri-apps/api/core";
import { langText as l } from "./Extras";
import { mix } from "./Audio";
import { utility } from "./Network";
import { Search, Play, X, Mic } from "lucide-react";
import { calculate } from "./analysis99";
import logo from "./nexus.png";
export function Island() {
  const [packet, set] = useState<any>({}),
    bus = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    const b = new BroadcastChannel("nexus-island");
    bus.current = b;
    b.onmessage = (e) => set(e.data);
    b.postMessage("ready");
    return () => b.close();
  }, []);
  return (
    <div
      className="island"
      onMouseDown={(e) => {
        if (e.button === 0 && !(e.target as Element).closest("button"))
          getCurrentWindow().startDragging();
      }}
    >
      <img src={logo} />
      <b>CPU {packet.cpu || "—"}</b>
      <b>{packet.fps || "—"} FPS</b>
      <span>{packet.alert || packet.title || packet.time}</span>
      <button
        onClick={() => invoke("music", { action: "play" }).catch(() => {})}
      >
        <Play />
      </button>
      <button onClick={() => bus.current?.postMessage("close")}>
        <X />
      </button>
    </div>
  );
}
export function useIsland(
  show: boolean,
  toggle: (v: boolean) => void,
  packet: any,
  notify: any,
) {
  const ref = useRef(packet);
  ref.current = packet;
  useEffect(() => {
    if (!show) return;
    const b = new BroadcastChannel("nexus-island");
    const send = () => b.postMessage(ref.current);
    b.onmessage = (e) => (e.data === "close" ? toggle(false) : send());
    invoke("island", { show: true }).catch((e) => {
      notify(String(e));
      toggle(false);
    });
    const timer = setInterval(send, 1000);
    return () => {
      clearInterval(timer);
      b.close();
      invoke("island", { show: false }).catch(() => {});
    };
  }, [show]);
}
export function Command({
  pages,
  engine,
  accessories,
  open,
  audio,
  boost,
  hud,
  island,
  show,
  display,
  notify,
}: any) {
  const [q, set] = useState(""),
    [sleep, setSleep] = useState(0);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    const on = listen("command", () => display(true));
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey && !e.shiftKey && e.code === "KeyK") {
        e.preventDefault();
        display(true);
      }
      if (e.key === "Escape") display(false);
      if (e.ctrlKey && e.altKey && !e.repeat) {
        if (e.code === "KeyM") {
          e.preventDefault();
          mix()
            .then((x) => {
              if (x.mic == null) throw Error();
              return mix({ mic: !x.mic });
            })
            .catch(() =>
              notify(l("Микрофон недоступен", "Microphone unavailable")),
            );
        }
        if (
          ["Equal", "Minus", "NumpadAdd", "NumpadSubtract"].includes(e.code)
        ) {
          e.preventDefault();
          invoke<number>("volume")
            .then((n) =>
              audio(
                Math.min(
                  100,
                  Math.max(
                    0,
                    Math.round(n * 100) +
                      (["Equal", "NumpadAdd"].includes(e.code) ? 5 : -5),
                  ),
                ),
              ),
            )
            .catch(() => notify("—"));
        }
      }
    };
    window.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("keydown", key);
      on.then((f) => f());
    };
  }, []);
  useEffect(() => {
    if (!show) set("");
  }, [show]);
  const [recent, remember] = useState<string[]>([]),
    [results, found] = useState<[string, string, boolean][]>([]);
  useEffect(() => {
    found([]);
    if (!show || q.trim().length < 2 || calculate(q) != null) return;
    let dead = false;
    const id = setTimeout(
      () =>
        invoke<[string, string, boolean][]>("quick_search", { query: q })
          .then((r) => {
            if (!dead) found(r);
          })
          .catch(() => {}),
      220,
    );
    return () => {
      dead = true;
      clearTimeout(id);
    };
  }, [q, show]);
  if (!show) return null;
  const v = q.trim().toLowerCase(),
    volume = /^(volume|громкость) (100|[0-9]{1,2})$/.exec(v);
  const items: [string, () => void][] = [
    ["fps · " + l("Оверлей", "Overlay"), hud],
    ["Game Boost", boost],
    ["Nexus Island", island],
    [
      "music · " + l("Следующий трек", "Next track"),
      () => invoke("music", { action: "next" }).catch(() => notify("—")),
    ],
    [
      "music · " + l("Предыдущий трек", "Previous track"),
      () => invoke("music", { action: "prev" }).catch(() => notify("—")),
    ],
    [
      l("Виджеты рабочего стола", "Desktop widgets"),
      () =>
        accessories.save({
          ...accessories.cfg,
          widgets: !accessories.cfg.widgets,
        }),
    ],
    [
      "Nexus Dock",
      () =>
        accessories.save({ ...accessories.cfg, dock: !accessories.cfg.dock }),
    ],
    [
      engine.active
        ? l("Обои · пауза / продолжить", "Wallpaper · pause / resume")
        : l("Обои · включить Aurora", "Wallpaper · enable Aurora"),
      () =>
        engine.active ? engine.pause(!engine.manual) : engine.apply("Aurora"),
    ],
    ["calc · " + l("Калькулятор", "Calculator"), () => utility("calc")],
    ["notepad · " + l("Блокнот", "Notepad"), () => utility("notepad")],
    [
      "taskmgr · " + l("Диспетчер задач", "Task Manager"),
      () => utility("taskmgr"),
    ],
    ["temp · " + l("Температуры", "Temperatures"), () => open(1)],
    [
      "mic · " + l("Микрофон", "Microphone"),
      () =>
        mix()
          .then((x) => {
            if (x.mic == null) throw Error();
            return mix({ mic: !x.mic });
          })
          .catch(() =>
            notify(l("Микрофон недоступен", "Microphone unavailable")),
          ),
    ],
    [
      "music · " + l("Пауза / Продолжить", "Play / pause"),
      () => invoke("music", { action: "play" }).catch(() => notify("—")),
    ],
    ...pages.map(
      (n: string, i: number) => [n, () => open(i)] as [string, () => void],
    ),
  ];
  const filtered = items.filter(([n]) => n.toLowerCase().includes(v));
  if (!v)
    filtered.sort(
      (a, b) =>
        (recent.indexOf(a[0]) < 0 ? 100 : recent.indexOf(a[0])) -
        (recent.indexOf(b[0]) < 0 ? 100 : recent.indexOf(b[0])),
    );
  const answer = calculate(q);
  if (answer != null)
    filtered.unshift([
      "= " + answer + " · " + l("Копировать", "Copy"),
      () =>
        navigator.clipboard.writeText(String(answer)).catch(() => notify("—")),
    ]);
  for (const [name, path, app] of results)
    filtered.push([
      (app ? l("Приложение", "App") : l("В папке", "Reveal")) + " · " + name,
      () =>
        invoke("quick_search", { query: q, select: path }).catch(() =>
          notify(l("Недоступно", "Unavailable")),
        ),
    ]);
  const minutes = /^(?:sleep|сон) ([1-9]\d{0,2})$/.exec(v);
  if (sleep && (!v || "sleep".startsWith(v) || "сон".startsWith(v)))
    filtered.unshift([
      l("Отменить сон", "Cancel sleep") +
        " · " +
        new Date(sleep).toLocaleTimeString(),
      () => {
        clearTimeout(timer.current);
        setSleep(0);
        notify("");
      },
    ]);
  if (minutes)
    filtered.unshift([
      l("Спящий режим через ", "Sleep in ") + minutes[1] + l(" мин", " min"),
      () => {
        if (
          !confirm(
            l("Перевести ПК в спящий режим через ", "Put the PC to sleep in ") +
              minutes[1] +
              l(" мин?", " min?"),
          )
        )
          return;
        clearTimeout(timer.current);
        const ms = Number(minutes[1]) * 60000;
        setSleep(Date.now() + ms);
        notify(
          l(
            "Таймер сна · отмена Ctrl + K",
            "Sleep scheduled · cancel with Ctrl + K",
          ),
        );
        timer.current = window.setTimeout(() => {
          setSleep(0);
          notify("");
          invoke("sleep_pc").catch(() =>
            notify(l("Сон недоступен", "Sleep unavailable")),
          );
        }, ms);
      },
    ]);
  if (volume)
    filtered.unshift(["Volume " + volume[2] + "%", () => audio(+volume[2])]);
  function run(f: () => void) {
    const item = items.find(([, fn]) => fn === f);
    if (item)
      remember((old) =>
        [item[0], ...old.filter((x) => x !== item[0])].slice(0, 6),
      );
    display(false);
    f();
  }
  return (
    <div
      className="nxshade"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) display(false);
      }}
    >
      <section className="nxcmd" role="dialog" aria-label="Nexus Command">
        <div className="bar">
          <Search />
          <input
            autoFocus
            placeholder={l(
              "Поиск · 25*4, музыка, volume 50…",
              "Quick Panel · search, 25*4, music, volume 50…",
            )}
            value={q}
            onChange={(e) => set(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && filtered.length) run(filtered[0][1]);
            }}
          />
          <button onClick={() => display(false)}>Esc</button>
        </div>
        {!v && recent.length > 0 && (
          <small>{l("Недавние команды", "Recent commands")}</small>
        )}
        {filtered.map(([n, f], i) => (
          <button
            key={n + i}
            title={results.find((r) => n.endsWith(r[0]))?.[1]}
            onClick={() => run(f)}
          >
            {!v && recent.includes(n) ? "↶ " : ""}
            {n}
          </button>
        ))}
      </section>
    </div>
  );
}
export function Boost({
  capture,
  changeFrames,
  active,
  manual,
  toggle,
  auto,
  automate,
  hud,
  overlay,
  level,
  volume,
  island,
  show,
  live,
  animate,
  sound,
  beep,
  dynamic,
  tint,
}: any) {
  return (
    <>
      <div className="nxhero">
        <h2>
          Game Boost ·{" "}
          {active ? l("Активен", "Active") : l("Ожидание", "Standby")}
        </h2>
        <p>
          {l(
            "Снижает приоритет Nexus, частоту опроса и отключает анимации. Выберите Game Boost в профиле игры или включите для всех сессий.",
            "Lowers Nexus priority, slows sampling and disables motion. Choose Game Boost in a game profile or enable it for every session.",
          )}
        </p>
        <div className="bar">
          <button className="on" onClick={() => toggle(!manual)}>
            {manual
              ? l("Выключить ручной режим", "Disable manual mode")
              : l("Включить вручную", "Enable manually")}
          </button>
          <button onClick={() => utility("game-mode")}>
            Windows Game Mode ↗
          </button>
        </div>
      </div>
      <h2>Nexus Automations</h2>
      <label className="setting">
        {l(
          "Захват FPS для одного найденного окна игры при Boost",
          "Capture FPS during Boost when one game window matches",
        )}
        <input
          type="checkbox"
          checked={capture}
          onChange={() => changeFrames(!capture)}
        />
      </label>
      {[
        [
          l("Game Boost в каждой сессии", "Game Boost for every session"),
          auto,
          automate,
        ],
        [
          l(
            "Включать оверлей при старте Boost",
            "Show overlay when Boost starts",
          ),
          hud,
          overlay,
        ],
      ].map(([n, x, f]) => (
        <label className="setting" key={n}>
          {n}
          <input type="checkbox" checked={x} onChange={() => f(!x)} />
        </label>
      ))}
      <label className="setting">
        {l(
          "Громкость Windows при старте Boost",
          "Windows volume when Boost starts",
        )}
        <select value={level} onChange={(e) => volume(+e.target.value)}>
          {[-1, 0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map((n) => (
            <option key={n} value={n}>
              {n < 0 ? l("Не менять", "Keep current") : n + "%"}
            </option>
          ))}
        </select>
      </label>
      <p>
        {l(
          "Громкость вернётся после Boost, если вы не поменяли её вручную. При аварийном завершении восстановление не гарантировано.",
          "Volume returns after Boost unless changed manually. Recovery after a crash is not guaranteed.",
        )}
      </p>
      <h2>Nexus Island · Command</h2>
      <p>
        {l(
          "Ctrl + K в Nexus или Ctrl + Shift + K из другого окна. Команды fps, volume 50, mic, boost, sleep 30.",
          "Ctrl + K inside Nexus or Ctrl + Shift + K from another window. Try fps, volume 50, mic, boost, sleep 30.",
        )}
      </p>
      {[
        [l("Плавающая панель Island", "Floating Island"), island, show],
        [l("Параллакс на главной", "Overview parallax"), live, animate],
        [l("Звуки интерфейса", "Interface sounds"), sound, beep],
        [
          l("Акцент по своей обложке игры", "Accent from custom game cover"),
          dynamic,
          tint,
        ],
      ].map(([n, x, f]) => (
        <label className="setting" key={n}>
          {n}
          <input type="checkbox" checked={x} onChange={() => f(!x)} />
        </label>
      ))}
    </>
  );
}
