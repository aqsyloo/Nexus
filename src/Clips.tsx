import React, { useEffect, useRef, useState } from "react";
import { Muxer, ArrayBufferTarget } from "webm-muxer";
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
  if (!url) return null;
  return (
    <section>
      {name.endsWith(".png") ? (
        <img src={url} />
      ) : (
        <video preload="metadata" controls src={url} />
      )}
      <div className="bar">
        <a href={url} download={name}>
          {l("Скачать", "Download")} ↓
        </a>
        <button
          onClick={async () => {
            if (confirm(l("Удалить из галереи?", "Delete from gallery?"))) {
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
  const ref = useRef<{
    stop: () => void;
    clip: () => Blob;
    photo: () => Promise<Blob>;
  } | null>(null);
  const refresh = () =>
    gallery((s) => s.getAllKeys())
      .then((v) => list(v.reverse()))
      .catch(() => status(l("Галерея недоступна", "Gallery unavailable")));
  useEffect(() => {
    if (visible) refresh();
  }, [visible]);
  useEffect(() => () => ref.current?.stop(), []);
  const stop = () => {
    ref.current?.stop();
    ref.current = null;
    set(false);
    report(false);
  };
  const start = async () => {
    wait(true);
    status("");
    let stream: MediaStream | undefined,
      encoder: VideoEncoder | undefined,
      timer = 0;
    const video = document.createElement("video");
    const dispose = () => {
      clearInterval(timer);
      stream?.getTracks().forEach((t) => t.stop());
      if (encoder && encoder.state !== "closed") encoder.close();
      video.srcObject = null;
    };
    try {
      stream = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 24 },
        audio: false,
      });
      video.muted = true;
      video.srcObject = stream;
      await video.play();
      const c = document.createElement("canvas"),
        ratio = Math.min(1, 1280 / video.videoWidth, 720 / video.videoHeight);
      const width = (c.width = Math.max(
          2,
          2 * Math.floor((video.videoWidth * ratio) / 2),
        )),
        height = (c.height = Math.max(
          2,
          2 * Math.floor((video.videoHeight * ratio) / 2),
        ));
      const ctx = c.getContext("2d", { alpha: false })!;
      let chunks: EncodedVideoChunk[] = [],
        bytes = 0,
        last = -Infinity;
      encoder = new VideoEncoder({
        output(chunk) {
          chunks.push(chunk);
          bytes += chunk.byteLength;
          while (
            chunks.length &&
            (bytes > 64000000 ||
              chunk.timestamp - chunks[0].timestamp > seconds * 1e6 ||
              chunks[0].type !== "key")
          )
            bytes -= chunks.shift()!.byteLength;
        },
        error() {
          dispose();
          set(false);
          report(false);
          status(l("Ошибка кодирования", "Encoder unavailable"));
        },
      });
      encoder.configure({
        codec: "vp8",
        width,
        height,
        bitrate: 2500000,
        framerate: 24,
        latencyMode: "realtime",
      });
      timer = window.setInterval(() => {
        if (
          !encoder ||
          encoder.state !== "configured" ||
          encoder.encodeQueueSize > 3 ||
          video.readyState < 2
        )
          return;
        ctx.drawImage(video, 0, 0, width, height);
        const timestamp = Math.round(performance.now() * 1000),
          frame = new VideoFrame(c, { timestamp });
        try {
          const keyFrame = timestamp - last >= 1000000;
          encoder.encode(frame, { keyFrame });
          if (keyFrame) last = timestamp;
        } finally {
          frame.close();
        }
      }, 1000 / 24);
      stream.getVideoTracks()[0].onended = stop;
      ref.current = {
        stop: dispose,
        clip() {
          if (!chunks.length) throw Error();
          const mux = new Muxer({
            target: new ArrayBufferTarget(),
            video: { codec: "V_VP8", width, height, frameRate: 24 },
            firstTimestampBehavior: "offset",
          });
          chunks.forEach((v) => mux.addVideoChunk(v));
          mux.finalize();
          return new Blob([mux.target.buffer], { type: "video/webm" });
        },
        photo: () =>
          new Promise((resolve, reject) => {
            ctx.drawImage(video, 0, 0, width, height);
            c.toBlob((b) => (b ? resolve(b) : reject()));
          }),
      };
      set(true);
      report(true);
    } catch {
      dispose();
      status(
        l(
          "Запись недоступна или выбор окна отменён",
          "Recording unavailable or window selection cancelled",
        ),
      );
    } finally {
      wait(false);
    }
  };
  async function save(photo: boolean) {
    try {
      const blob = photo ? await ref.current!.photo() : ref.current!.clip(),
        id = Date.now();
      await gallery((s) =>
        s.put({ blob, name: "Nexus-" + id + (photo ? ".png" : ".webm") }, id),
      );
      await refresh();
      status(l("Сохранено", "Saved"));
    } catch {
      status(
        l("Проверьте буфер и свободное место", "Check buffer and free space"),
      );
    }
  }
  if (!visible) return null;
  return (
    <>
      <h2>
        <Video />
        Game Clips
      </h2>
      <p>
        {l(
          "Выберите окно или экран. Видео без звука до 720p, буфер до 64 МБ. Запись продолжается при переходе в другие разделы. Галерея хранится локально.",
          "Choose a window or screen. Silent video up to 720p, buffer up to 64 MB. Recording continues across pages. The gallery stays on this PC.",
        )}
      </p>
      <div className="bar">
        <select
          disabled={on || busy}
          value={seconds}
          onChange={(e) => range(+e.target.value)}
        >
          {[15, 30, 60, 90, 120].map((v) => (
            <option key={v} value={v}>
              {v} {l("с", "s")}
            </option>
          ))}
        </select>
        <button disabled={busy} className="on" onClick={on ? stop : start}>
          {on ? l("Остановить", "Stop") : l("Выбрать окно", "Choose source")}
        </button>
        <button disabled={!on} onClick={() => save(false)}>
          <Video />
          {l("Сохранить клип", "Save clip")}
        </button>
        <button disabled={!on} onClick={() => save(true)}>
          <Camera />
          {l("Снимок", "Screenshot")}
        </button>
      </div>
      <p role="status">{info}</p>
      <div className="nxmedia">
        {keys.map((k) => (
          <Item key={String(k)} id={k} refresh={refresh} />
        ))}
      </div>
    </>
  );
}
