import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { langText as l } from "./Extras";
import { Scene, scenes, SceneView, media, useMedia } from "./Scenes";
import { Monitor, Pause, Play, Square, Upload } from "lucide-react";
import { rates } from "./motion";
import { useGallery, useReactive, GallerySettings } from "./WallStudio";
export const defaults = {
  fps: 20,
  speed: 1,
  game: true,
  full: true,
  battery: true,
};
type Settings = typeof defaults;
type Packet = Pick<ReturnType<typeof useGallery>, "monitors" | "cfg"> & {
  scene: Scene;
  paused: boolean;
  revision: number;
  fps: number;
  speed: number;
};
const channel = "nexus-wall";
export function DesktopScene() {
  const [packet, set] = useState<Packet>();
  useReactive(packet?.cfg, !!packet?.paused, ".desktopSurface");
  useEffect(() => {
    const bus = new BroadcastChannel(channel);
    bus.onmessage = (e) => {
      if (e.data?.scene) set(e.data);
    };
    const timer = setInterval(() => {
      const metrics = Array.from(
        document.querySelectorAll<HTMLCanvasElement>(".desktopSurface canvas"),
        (c, i) => "#" + (i + 1) + "　" + (c.dataset.stats || "…"),
      ).join(" / ");
      bus.postMessage({ metrics });
    }, 2000);
    bus.postMessage("ready");
    return () => {
      clearInterval(timer);
      bus.close();
    };
  }, []);
  return (
    <div className="desktopSurface scene">
      {packet &&
        (packet.monitors.length
          ? packet.monitors
          : [{ x: 0, y: 0, w: 100, h: 100 }]
        ).map((m, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              overflow: "hidden",
              left: m.x + "%",
              top: m.y + "%",
              width: m.w + "%",
              height: m.h + "%",
            }}
          >
            <SceneView
              scene={packet.cfg.screens[i] || packet.scene}
              revision={packet.revision}
              fps={packet.fps}
              speed={packet.speed}
              paused={packet.paused}
              onError={() => {
                const bus = new BroadcastChannel(channel);
                bus.postMessage("error");
                bus.close();
              }}
            />
          </div>
        ))}
    </div>
  );
}
export function useWallpaper(game: boolean, opts: Settings, hide: () => void) {
  const [active, set] = useState<Scene | null>(null),
    [busy, wait] = useState(false),
    [manual, pause] = useState(false),
    [status, update] = useState<{ full: boolean; battery?: { ac: boolean } }>(),
    [error, fail] = useState(false),
    [revision, refresh] = useState(0);
  const [metrics, report] = useState("");
  const gallery = useGallery(active, apply, hide);
  const paused = !!(
    manual ||
    (game && opts.game) ||
    (status?.full && opts.full) ||
    (opts.battery && status?.battery?.ac === false)
  );
  async function apply(scene: Scene | null) {
    wait(true);
    fail(false);
    try {
      await invoke("wallpaper", { enable: !!scene });
      if (!active || !scene) {
        pause(false);
        update(undefined);
      }
      set(scene);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    if (!active) return;
    let dead = false;
    const check = () =>
      invoke<any>("wall_status")
        .then((v) => {
          if (dead) return;
          if (!v.attached) {
            set(null);
            fail(true);
            invoke("wallpaper", { enable: false }).catch(() => {});
          } else update(v);
        })
        .catch(() => {
          if (!dead) fail(true);
        });
    check();
    const id = setInterval(check, 3000);
    return () => {
      dead = true;
      clearInterval(id);
    };
  }, [active]);
  useEffect(() => {
    if (!active) return;
    const bus = new BroadcastChannel(channel);
    const send = () =>
      bus.postMessage({
        scene: active,
        cfg: gallery.cfg,
        monitors: gallery.monitors,
        revision,
        paused,
        fps: opts.fps,
        speed: opts.speed,
      });
    bus.onmessage = (e) => {
      if (e.data === "ready") send();
      if (typeof e.data?.metrics === "string") report(e.data.metrics);
      if (e.data === "error") fail(true);
    };
    send();
    return () => bus.close();
  }, [active, revision, paused, opts, gallery.cfg, gallery.monitors]);
  return {
    active,
    metrics,
    gallery,
    busy,
    manual,
    pause,
    error,
    apply,
    paused,
    revision,
    refresh,
    opts,
  };
}
export async function validateImage(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 32 * 1024 ** 2
  )
    throw Error();
  const bitmap = await createImageBitmap(file);
  bitmap.close();
}
export function WallpaperPage({
  engine: e,
  change,
  suspended,
  desktop,
}: {
  desktop: React.ReactNode;
  engine: ReturnType<typeof useWallpaper>;
  change: (s: Settings) => void;
  suspended: boolean;
}) {
  const [panels, view] = useState(false);
  const tabs = (
    <div className="tab98">
      <button className={!panels ? "on" : ""} onClick={() => view(false)}>
        Wallpaper Engine
      </button>
      <button className={panels ? "on" : ""} onClick={() => view(true)}>
        {l("Виджеты и Dock", "Widgets & Dock")}
      </button>
    </div>
  );
  const [choice, choose] = useState<Scene>(e.active || "Aurora"),
    [invalid, flag] = useState(false),
    [loading, load] = useState(false),
    [freeze, stop] = useState(false);
  const file = useMedia("wall", e.revision),
    opts = e.opts;
  const { cfg, save } = e.gallery;
  const [filter, show] = useState("all"),
    [stats, measure] = useState("");
  const same =
    choice === e.active &&
    e.gallery.monitors.some(
      (_, i) => !cfg.screens[i] || cfg.screens[i] === choice,
    );
  const still = panels || freeze || suspended || e.paused || same;
  useReactive(cfg, still, ".cinema");
  useEffect(() => {
    measure("");
    if (still) return;
    const id = setInterval(
      () =>
        measure(
          document.querySelector<HTMLCanvasElement>(".cinema canvas")?.dataset
            .stats || "",
        ),
      1000,
    );
    return () => clearInterval(id);
  }, [choice, still, opts.fps]);
  const local = l("Свой файл", "Local file");
  const title = (s: Scene) => (s === "Local" ? local : s);
  async function upload(f: File) {
    load(true);
    flag(false);
    try {
      if (["video/webm", "video/mp4"].includes(f.type)) {
        const v = document.createElement("video");
        v.muted = true;
        v.src = URL.createObjectURL(f);
        try {
          await new Promise<void>((ok, fail) => {
            const timeout = window.setTimeout(fail, 15000);
            v.onloadeddata = () => {
              clearTimeout(timeout);
              v.videoWidth ? ok() : fail();
            };
            v.onerror = () => {
              clearTimeout(timeout);
              fail();
            };
          });
        } finally {
          URL.revokeObjectURL(v.src);
        }
      } else await validateImage(f);
      await media("wall", f);
      e.refresh(Date.now());
      choose("Local");
    } catch {
      flag(true);
    } finally {
      load(false);
    }
  }
  if (panels)
    return (
      <div className="inner wallpapers nx">
        {tabs}
        {desktop}
      </div>
    );
  return (
    <div className="inner wallpapers nx">
      {tabs}
      <div className="scene cinema">
        <SceneView
          scene={choice}
          paused={still}
          revision={e.revision}
          fps={opts.fps}
          speed={opts.speed}
          onError={() => flag(true)}
        />
        <div>
          <small>NEXUS WALLPAPER ENGINE</small>
          <h2>{title(choice)}</h2>
        </div>
        <button
          aria-label={l("Пауза предпросмотра", "Toggle preview")}
          style={{ display: same ? "none" : undefined }}
          disabled={e.paused}
          onClick={() => stop(!freeze)}
        >
          {freeze || e.paused ? <Play /> : <Pause />}
        </button>
      </div>
      <div className="galleryBar">
        <select value={filter} onChange={(ev) => show(ev.target.value)}>
          <option value="all">{l("Все сцены", "All scenes")}</option>
          <option value="favorites">{l("Избранное", "Favorites")}</option>
          <option value="playlist">{l("Плейлист", "Playlist")}</option>
        </select>
        {(["favorites", "playlist"] as const).map((k, i) => (
          <button
            key={k}
            aria-pressed={cfg[k].includes(choice)}
            onClick={() =>
              save({
                ...cfg,
                [k]: cfg[k].includes(choice)
                  ? cfg[k].filter((x) => x !== choice)
                  : [...cfg[k], choice],
              })
            }
          >
            {i
              ? l("♫ Плейлист", "♫ Playlist")
              : l("★ Избранное", "★ Favorites")}
          </button>
        ))}
        <small
          title={l(
            "Предпросмотр · время отрисовки кадра · размер буфера",
            "Preview · frame draw time · canvas buffer",
          )}
        >
          {stats}
        </small>
      </div>
      <div className="sceneList">
        {[...scenes, ...(file ? ["Local" as const] : [])]
          .filter(
            (s) =>
              filter === "all" ||
              (filter === "favorites" ? cfg.favorites : cfg.playlist).includes(
                s,
              ),
          )
          .map((s) => (
            <button
              key={s}
              onClick={() => {
                choose(s);
                flag(false);
              }}
              aria-pressed={choice === s}
            >
              <div className="scene">
                {s === "Local" ? <Monitor /> : <SceneView scene={s} small />}
              </div>
              {title(s)}
            </button>
          ))}
        <label className="uploadScene">
          <Upload /> JPG · PNG · WebP
          <br />
          MP4 · WebM
          <input
            hidden
            type="file"
            accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
            disabled={loading || e.busy || e.active === "Local"}
            onChange={(ev) => {
              const f = ev.target.files?.[0];
              if (f) upload(f);
              ev.target.value = "";
            }}
          />
        </label>
      </div>
      <div className="sceneActions">
        <span>
          {e.active
            ? title(e.active) +
              " · " +
              (e.paused
                ? e.manual
                  ? l("Пауза", "Paused")
                  : l("Автопауза", "Auto-paused")
                : l("На рабочем столе", "On desktop"))
            : l("Предпросмотр", "Preview")}
        </span>
        {e.active && (
          <>
            <button
              disabled={e.busy || (e.paused && !e.manual)}
              onClick={() => e.pause(!e.manual)}
            >
              {e.manual ? <Play /> : <Pause />}
              {e.manual ? l("Продолжить", "Resume") : l("Пауза", "Pause")}
            </button>
            <button disabled={e.busy} onClick={() => e.apply(null)}>
              <Square />
              {l("Остановить", "Stop")}
            </button>
          </>
        )}
        <button
          className="applyScene"
          disabled={
            loading ||
            e.busy ||
            invalid ||
            e.active === choice ||
            (choice === "Local" && !file)
          }
          onClick={() => e.apply(choice)}
        >
          <Monitor />
          {l("Установить обои", "Apply wallpaper")}
        </button>
      </div>
      {e.active && !e.paused && e.metrics && (
        <p>
          {l(
            "Рабочий стол · отрисовка кадра · буфер",
            "Desktop · draw time per frame · canvas buffer",
          )}
          　{e.metrics}
        </p>
      )}
      {e.error && (
        <p role="alert">
          {l(
            "Не удалось вывести обои. Проверьте Проводник Windows и формат файла.",
            "Wallpaper unavailable. Check Windows Explorer and the media format.",
          )}
        </p>
      )}
      {invalid && (
        <p role="alert">
          {l(
            "Файл не удалось открыть или сохранить.",
            "Could not open or save this file.",
          )}
        </p>
      )}
      <p>
        {l(
          "Обои работают до выхода из Nexus. Видео без звука. Для замены активного файла остановите обои.",
          "Wallpapers run until Nexus exits. Videos are muted. Stop an active file before replacing it.",
        )}
      </p>
      {file && (
        <div className="setting">
          {file.name}
          <button
            disabled={e.active === "Local" || e.busy}
            onClick={async () => {
              try {
                await media("wall", null);
                save({
                  ...cfg,
                  favorites: cfg.favorites.filter((x) => x !== "Local"),
                  playlist: cfg.playlist.filter((x) => x !== "Local"),
                });
                e.refresh(Date.now());
                choose("Aurora");
                flag(false);
              } catch {
                flag(true);
              }
            }}
          >
            {l("Убрать из Nexus", "Remove from Nexus")}
          </button>
        </div>
      )}
      {(["fps", "speed"] as const).map((k) => (
        <label key={k} className="setting">
          {k === "fps"
            ? l("Частота встроенных сцен", "Built-in scene frame limit")
            : l("Скорость", "Speed")}
          <select
            value={opts[k]}
            onChange={(ev) => change({ ...opts, [k]: +ev.target.value })}
          >
            {(k === "fps" ? rates : [0.5, 1, 1.5, 2]).map((n) => (
              <option key={n} value={n}>
                {n}
                {k === "fps" ? " FPS" : "×"}
              </option>
            ))}
          </select>
        </label>
      ))}
      <GallerySettings gallery={e.gallery} choice={choice} />
      {(["game", "full", "battery"] as const).map((k, i) => (
        <label className="setting" key={k}>
          {
            [
              l(
                "Пауза во время игровой сессии",
                "Pause during gaming sessions",
              ),
              l("Пауза в полноэкранном режиме", "Pause for fullscreen apps"),
              l("Пауза при работе от батареи", "Pause on battery"),
            ][i]
          }
          <input
            type="checkbox"
            checked={opts[k]}
            onChange={() => change({ ...opts, [k]: !opts[k] })}
          />
        </label>
      ))}
    </div>
  );
}
