import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { langText as l } from "./Extras";
import { utility } from "./Network";
import { read, write } from "./persist";
import {
  Mic,
  MicOff,
  SkipForward,
  SkipBack,
  Play,
  RefreshCw,
} from "lucide-react";
export const mix = (args: any = {}) =>
  invoke<any>("mixer", { meter: false, ...args });
export function useMusic(active: boolean) {
  const [track, set] = useState<any>(null);
  useEffect(() => {
    if (!active) return;
    let dead = false,
      id = 0,
      last = "",
      url = "";
    async function load() {
      try {
        let v = await invoke<any>("music", { action: "info" });
        if (dead) return;
        if (v.title + v.artist !== last) {
          last = v.title + v.artist;
          v = await invoke<any>("music", { action: "cover" });
          if (dead) return;
          URL.revokeObjectURL(url);
          url = v.image?.length
            ? URL.createObjectURL(new Blob([new Uint8Array(v.image)]))
            : "";
          set({ title: v.title, artist: v.artist, url });
        }
      } catch {
        if (!dead) {
          last = "";
          set(null);
        }
      }
      if (!dead) id = window.setTimeout(load, 4500);
    }
    load();
    return () => {
      dead = true;
      clearTimeout(id);
      URL.revokeObjectURL(url);
    };
  }, [active]);
  return track;
}
export function Audio({ rows, track, vol, audio, suspended }: any) {
  const [out, set] = useState<any>(),
    [peak, level] = useState(0),
    [msg, info] = useState(""),
    [index, select] = useState(0),
    [rev, refresh] = useState(0);
  const err = () =>
    info(l("Устройство или сеанс недоступны", "Device or session unavailable"));
  const update = (args: any = {}) =>
    mix(args)
      .then((v) => {
        set(v);
        info("");
      })
      .catch(err);
  useEffect(() => {
    if (suspended) return;
    update();
    let busy = false;
    const id = setInterval(() => {
      if (!busy) {
        busy = true;
        mix({ meter: true })
          .then(level)
          .catch(() => clearInterval(id))
          .finally(() => (busy = false));
      }
    }, 150);
    return () => clearInterval(id);
  }, [suspended]);
  const name = (pid: number) =>
    rows.find((r: any) => r.pid === pid)?.name ||
    (pid ? "PID " + pid : l("Система", "System"));
  const slot = "audio-slot-" + index,
    profile = read<Record<string, number>>(slot, {});
  return (
    <div className="nx">
      <div className="nxhero">
        <div className="bar">
          {track?.url && <img className="album" src={track.url} />}
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2>
              {track?.title || l("Нет воспроизведения", "Nothing playing")}
            </h2>
            <small>{track?.artist}</small>
          </div>
          {(
            [
              ["prev", SkipBack],
              ["play", Play],
              ["next", SkipForward],
            ] as const
          ).map(([action, I]) => (
            <button
              key={action}
              aria-label={action}
              onClick={() => invoke("music", { action }).catch(err)}
            >
              <I />
            </button>
          ))}
        </div>
        <div className="nxmeter">
          <i style={{ width: Math.min(100, peak * 100) + "%" }} />
        </div>
        <div className="bar">
          <button
            disabled={out?.mic == null}
            onClick={() => update({ mic: !out.mic })}
          >
            {out?.mic ? <MicOff /> : <Mic />}
            {out?.mic
              ? l("Включить микрофон", "Unmute microphone")
              : l("Выключить микрофон", "Mute microphone")}
          </button>
          <button onClick={() => utility("devices")}>
            {l("Устройства", "Devices")} ↗
          </button>
          <button onClick={() => utility("mixer")}>
            {l("Маршрутизация", "Routing")} ↗
          </button>
        </div>
      </div>
      <p>
        {l(
          "В Nexus · Ctrl + Alt + M для микрофона, Ctrl + Alt + плюс или минус для громкости",
          "In Nexus · Ctrl + Alt + M for microphone, Ctrl + Alt + plus or minus for volume",
        )}
      </p>
      <h2>{l("Профили микшера", "Mixer profiles")}</h2>
      <div className="bar">
        <select value={index} onChange={(e) => select(+e.target.value)}>
          {[
            l("Игры", "Gaming"),
            l("Музыка", "Music"),
            l("Работа", "Work"),
            l("Стрим", "Streaming"),
          ].map((s, i) => (
            <option key={i} value={i}>
              {s}
            </option>
          ))}
        </select>
        <button
          disabled={!out || vol < 0}
          onClick={() => {
            write(slot, {
              master: vol,
              ...Object.fromEntries(
                Object.entries(out.rows).map(([p, v]) => [name(+p), v]),
              ),
            });
            refresh(rev + 1);
          }}
        >
          {l("Запомнить уровни", "Save levels")}
        </button>
        <button
          disabled={!out || !Number.isFinite(profile.master)}
          onClick={async () => {
            if (
              !confirm(
                l(
                  "Изменить громкость Windows и приложений?",
                  "Apply Windows and application volumes?",
                ),
              )
            )
              return;
            audio(profile.master);
            for (const p of Object.keys(out.rows)) {
              const n = profile[name(+p)];
              if (Number.isFinite(n)) await update({ pid: +p, level: n });
            }
          }}
        >
          {l("Применить", "Apply")}
        </button>
        <button onClick={() => update()}>
          <RefreshCw />
        </button>
      </div>
      <p>{msg}</p>
      {Object.entries(out?.rows || {}).map(([p, v]) => (
        <label className="setting" key={p}>
          {name(+p)}
          <input
            type="range"
            min="0"
            max="100"
            value={Number(v)}
            onChange={(e) => update({ pid: +p, level: +e.target.value })}
          />
          {String(v)}%
        </label>
      ))}
    </div>
  );
}
export function Devices({ boosted, notify, level, volume }: any) {
  const [items, set] = useState<any[]>([]),
    [busy, wait] = useState(false),
    [error, fail] = useState(false);
  const [desired, choose] = useState(() => read("boost-output", ""));
  const queue = React.useRef(Promise.resolve());
  function change(id?: string) {
    wait(true);
    fail(false);
    const run = queue.current.then(async () => {
      try {
        set(await invoke<any[]>("outputs", { id }));
        if (id && id === read("restore-output", ""))
          write("restore-output", "");
      } catch {
        fail(true);
      } finally {
        wait(false);
      }
    });
    queue.current = run;
  }
  useEffect(() => {
    if (!boosted || (!desired && level < 0)) return;
    const apply = async (n: number | null) =>
      volume(
        Math.round(
          100 * (await invoke<number>("session_volume", { level: n })),
        ),
      );
    let old = "";
    const run = async () => {
      if (desired) {
        const rows = await invoke<any[]>("outputs");
        old = rows.find((x) => x.Default)?.ID;
        if (!old) throw Error();
        if (old !== desired) {
          if (!write("restore-output", old)) throw Error();
          set(await invoke<any[]>("outputs", { id: desired }));
        }
      }
      if (level >= 0) await apply(level);
    };
    const error = () =>
      notify(l("Проверьте устройство вывода", "Check output device"));
    queue.current = queue.current.then(run).catch(error);
    return () => {
      queue.current = queue.current
        .then(async () => {
          if (level >= 0) await apply(null).catch(error);
          if (!old || old === desired) return;
          const rows = await invoke<any[]>("outputs");
          if (rows.find((x) => x.Default)?.ID === desired)
            set(await invoke<any[]>("outputs", { id: old }));
          write("restore-output", "");
          const n = await invoke<number>("volume");
          volume(Math.round(100 * n));
        })
        .catch(error);
    };
  }, [boosted]);
  const previous = read("restore-output", "");
  return (
    <>
      <h2>{l("Выход звука", "Audio output")}</h2>
      <p>
        {l(
          "Прямое переключение требует установленного модуля PowerShell AudioDeviceCmdlets. Без него используйте кнопку «Устройства».",
          "Direct switching requires the AudioDeviceCmdlets PowerShell module. Otherwise use Devices.",
        )}
      </p>
      <div className="bar">
        <button disabled={busy} onClick={() => change()}>
          {l("Найти устройства", "Find devices")}
        </button>
        {previous && !boosted && (
          <button disabled={busy} onClick={() => change(previous)}>
            {l("Вернуть устройство", "Restore device")}
          </button>
        )}
        {items.map((x) => (
          <button
            key={x.ID}
            disabled={busy || x.Default}
            onClick={() => change(x.ID)}
          >
            {x.Default ? "✓ " : ""}
            {x.Name}
          </button>
        ))}
      </div>
      {error && (
        <p>
          {l(
            "Проверьте модуль и доступность устройства",
            "Check the module and device availability",
          )}
        </p>
      )}
      {(items.length > 0 || desired) && (
        <label className="setting">
          Game Boost
          <select
            disabled={boosted}
            value={desired}
            onChange={(e) => {
              choose(e.target.value);
              write("boost-output", e.target.value);
            }}
          >
            <option value="">{l("Не менять", "Keep current")}</option>
            {desired && !items.some((x) => x.ID === desired) && (
              <option value={desired}>
                {l("Сохранённый выход", "Saved output")}
              </option>
            )}
            {items.map((x) => (
              <option key={x.ID} value={x.ID}>
                {x.Name}
              </option>
            ))}
          </select>
        </label>
      )}
    </>
  );
}
