import React, { useEffect, useRef, useState } from "react";
import { capture, Region, trimVideo } from "./capture";
import { invoke } from "@tauri-apps/api/core";
import { langText as l } from "./Extras";
import { Camera, Video } from "lucide-react";
function gallery<T>(
  action: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((ok, fail) => {
    const db = indexedDB.open("nexus-media", 1);
    db.onupgradeneeded = () => db.result.createObjectStore("gallery");
    db.onerror = () => fail(db.error);
    db.onsuccess = () => {
      const tx = db.result.transaction("gallery", "readwrite");
      const r = action(tx.objectStore("gallery"));
      tx.oncomplete = () => ok(r.result);
      tx.onabort = () => fail(tx.error);
      db.result.close();
    };
  });
}
type Media = { name: string; blob: Blob };
function Item({ id, refresh }: any) {
  const [url, set] = useState(""),
    [name, title] = useState("");
  useEffect(() => {
    let u = "",
      dead = false;
    gallery<Media>((s) => s.get(id)).then((m) => {
      if (!dead && m) {
        u = URL.createObjectURL(m.blob);
        set(u);
        title(m.name);
      }
    });
    return () => {
      dead = true;
      URL.revokeObjectURL(u);
    };
  }, [id]);
  const player = useRef<HTMLVideoElement>(null),
    abort = useRef<AbortController | null>(null);
  const [from, left] = useState(0),
    [until, right] = useState(0),
    [working, lock] = useState(false),
    [error, fail] = useState(false);
  useEffect(() => () => abort.current?.abort(), []);
  if (!url) return null;
  return (
    <section>
      {name.endsWith(".png") ? (
        <img src={url} />
      ) : (
        <>
          <video
            ref={player}
            preload="metadata"
            controls={!working}
            src={url}
            onLoadedMetadata={(e) => {
              if (Number.isFinite(e.currentTarget.duration))
                right(+e.currentTarget.duration.toFixed(2));
            }}
          />
          <details>
            <summary>{l("Обрезать копию", "Trim a copy")}</summary>
            <p>
              {l(
                "Начало и конец в секундах. Идёт в реальном времени.",
                "Start and end in seconds. Runs in real time.",
              )}
            </p>
            <div className="bar">
              <input
                type="number"
                step=".1"
                min="0"
                value={from}
                onChange={(e) => left(+e.target.value)}
              />
              <input
                type="number"
                step=".1"
                min="0"
                value={until}
                onChange={(e) => right(+e.target.value)}
              />
              <button
                disabled={working || from >= until}
                onClick={async () => {
                  fail(false);
                  lock(true);
                  const ctrl = (abort.current = new AbortController());
                  try {
                    const blob = await trimVideo(
                      player.current!,
                      from,
                      until,
                      ctrl.signal,
                    );
                    const key = Date.now();
                    await gallery((s) =>
                      s.put({ blob, name: "Nexus-cut-" + key + ".webm" }, key),
                    );
                    refresh();
                  } catch {
                    fail(true);
                  } finally {
                    lock(false);
                  }
                }}
              >
                {working ? "…" : l("Сохранить копию", "Save copy")}
              </button>
            </div>
            {error && (
              <p role="alert">
                {l(
                  "Проверьте границы и поддержку записи",
                  "Check the range and capture support",
                )}
              </p>
            )}
          </details>
        </>
      )}
      <div className="bar">
        <a href={url} download={name}>
          {l("Скачать", "Download")} ↓
        </a>
        <button
          onClick={async () => {
            if (
              !working &&
              confirm(l("Удалить из галереи?", "Delete from gallery?"))
            ) {
              await gallery((s) => s.delete(id));
              refresh();
            }
          }}
        >
          ×
        </button>
      </div>
      <small>{new Date(+id).toLocaleString()}</small>
    </section>
  );
}
export function Clips({ visible, report }: any) {
  const [seconds, range] = useState(30),
    [on, set] = useState(false),
    [busy, wait] = useState(false),
    [keys, list] = useState<IDBValidKey[]>([]),
    [info, status] = useState("");
  const [mode, source] = useState("off"),
    [region, crop] = useState<Region>([0, 0, 100, 100]);
  const ref = useRef<Awaited<ReturnType<typeof capture>> | null>(null);
  const live = useRef(true);
  const refresh = () =>
    gallery((s) => s.getAllKeys())
      .then((v) => list(v.reverse()))
      .catch(() => status(l("Галерея недоступна", "Gallery unavailable")));
  useEffect(() => {
    if (visible) refresh();
  }, [visible]);
  useEffect(
    () => () => {
      live.current = false;
      ref.current?.stop();
    },
    [],
  );
  useEffect(() => {
    invoke("recording", { on }).catch(() => {});
  }, [on]);
  const stop = async () => {
    const current = ref.current;
    if (!current) return;
    wait(true);
    if (!seconds) await save(false);
    current.stop();
    ref.current = null;
    set(false);
    report(false);
    wait(false);
  };
  const start = async () => {
    wait(true);
    status("");
    let stream: MediaStream | undefined;
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 24 },
        audio: mode === "system",
      });
      if (mode === "mic") {
        const mic = await navigator.mediaDevices.getUserMedia({ audio: true });
        mic.getAudioTracks().forEach((t) => stream!.addTrack(t));
      }
      if (mode !== "off" && !stream.getAudioTracks().length)
        throw Error("audio");
      ref.current = await capture(stream, region, seconds, stop, () => {
        set(false);
        report(false);
        status(l("Ошибка кодирования", "Encoder unavailable"));
      });
      if (!live.current) {
        ref.current.stop();
        return;
      }
      set(true);
      report(true);
    } catch (e) {
      stream?.getTracks().forEach((t) => t.stop());
      status(
        mode !== "off"
          ? l(
              "Звук недоступен. Проверьте разрешения и выбор источника.",
              "Audio unavailable. Check permissions and the selected source.",
            )
          : l(
              "Выбор отменён или захват недоступен",
              "Cancelled or capture unavailable",
            ),
      );
    } finally {
      wait(false);
    }
  };
  async function save(photo: boolean) {
    try {
      const blob = photo
          ? await ref.current!.photo()
          : await ref.current!.clip(),
        id = Date.now();
      await gallery((s) =>
        s.put({ blob, name: "Nexus-" + id + (photo ? ".png" : ".webm") }, id),
      );
      await refresh();
      status(l("Сохранено", "Saved"));
      return true;
    } catch {
      status(
        l("Проверьте буфер и свободное место", "Check buffer and free space"),
      );
    }
  }
  const captureLock = useRef(false);
  useEffect(() => {
    if (!on) return;
    const bus = new BroadcastChannel("nexus-capture");
    let dead = false,
      timer = 0;
    const send = (result = "") => {
      if (!dead)
        bus.postMessage({
          rolling: seconds > 0,
          busy: busy || captureLock.current,
          result,
        });
    };
    bus.onmessage = async (e) => {
      if (e.data === "ready") return send();
      if (!ref.current || busy || captureLock.current) return;
      if (e.data === "end") {
        await stop();
        return;
      }
      if (e.data !== "photo" && !(e.data === "clip" && seconds)) return;
      captureLock.current = true;
      send();
      const ok = await save(e.data === "photo");
      captureLock.current = false;
      send(ok ? "✓" : "!");
      clearTimeout(timer);
      if (!dead) timer = window.setTimeout(() => send(), 1600);
    };
    send();
    return () => {
      dead = true;
      clearTimeout(timer);
      bus.close();
    };
  }, [on, busy, seconds]);
  const [shown, more] = useState(8);
  if (!visible) return null;
  return (
    <>
      <h2>
        <Video />
        Nexus Capture
      </h2>
      <p>
        {l(
          "До 720p · 24 FPS. Буфер до 64 МБ. Полная запись сохраняется при остановке или при достижении 256 МБ. Остановите запись перед выходом.",
          "Up to 720p at 24 FPS. Replay buffer up to 64 MB. Full recordings save on stop or at 256 MB. Stop before exiting.",
        )}
      </p>
      <fieldset disabled={on || busy} className="crop99">
        <label>
          {l("Звук", "Audio")}
          <select value={mode} onChange={(e) => source(e.target.value)}>
            <option value="off">{l("Без звука", "Silent")}</option>
            <option value="system">
              {l("Звук источника", "Shared audio")}
            </option>
            <option value="mic">{l("Микрофон", "Microphone")}</option>
          </select>
        </label>
        <details>
          <summary>
            {l("Область экрана", "Capture region")} · {region.join(" / ")} %
          </summary>
          <div className="region99">
            <i
              style={{
                left: region[0] + "%",
                top: region[1] + "%",
                width: region[2] + "%",
                height: region[3] + "%",
              }}
            />
          </div>
          {region.map((v, i) => (
            <label key={i}>
              {["X", "Y", l("Ширина", "Width"), l("Высота", "Height")][i]}
              <input
                type="range"
                min={i < 2 ? 0 : 10}
                max={i < 2 ? 90 : 100 - region[i - 2]}
                value={v}
                onChange={(e) => {
                  const a: Region = [...region];
                  a[i] = +e.target.value;
                  if (i < 2) a[i + 2] = Math.min(a[i + 2], 100 - a[i]);
                  crop(a);
                }}
              />
              {v}%
            </label>
          ))}
          <button onClick={() => crop([0, 0, 100, 100])}>
            {l("Весь экран", "Full frame")}
          </button>
        </details>
      </fieldset>
      <div className="bar">
        <select
          disabled={on || busy}
          value={seconds}
          onChange={(e) => range(+e.target.value)}
        >
          <option value={0}>{l("Полная запись", "Full recording")}</option>
          {[15, 30, 60, 90, 120].map((v) => (
            <option key={v} value={v}>
              {v} {l("с", "s")}
            </option>
          ))}
        </select>
        <button disabled={busy} className="on" onClick={on ? stop : start}>
          {on ? l("Остановить", "Stop") : l("Выбрать окно", "Choose source")}
        </button>
        <button disabled={!on || !seconds || busy} onClick={() => save(false)}>
          <Video />
          {l("Сохранить клип", "Save clip")}
        </button>
        <button disabled={!on || busy} onClick={() => save(true)}>
          <Camera />
          {l("Снимок", "Screenshot")}
        </button>
      </div>
      <p role="status">{info}</p>
      <div className="nxmedia">
        {keys.slice(0, shown).map((k) => (
          <Item key={String(k)} id={k} refresh={refresh} />
        ))}
      </div>
      {keys.length > shown && (
        <button onClick={() => more(shown + 8)}>{l("Ещё", "More")}</button>
      )}
    </>
  );
}
