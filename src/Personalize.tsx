import { read as loadPref, write as storePref } from "./persist";
import React, { useEffect, useRef, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  AppWindow,
  Boxes,
  GripHorizontal,
  ArrowLeft,
  ArrowRight,
  Expand,
  Shrink,
  ImagePlus,
  Trash2,
  Check,
  Palette,
  SlidersHorizontal,
} from "lucide-react";
import { langText as l } from "./Extras";
import { t } from "./locale";

const icons = new Map<string, Promise<string>>();
function icon(path: string, pid: number) {
  if (!icons.has(path)) {
    if (icons.size >= 112) icons.delete(icons.keys().next().value!);
    icons.set(
      path,
      invoke<ArrayBuffer>("process_icon", { pid })
        .then((bytes) => {
          const c = document.createElement("canvas");
          c.width = c.height = 32;
          c.getContext("2d")!.putImageData(
            new ImageData(new Uint8ClampedArray(bytes), 32, 32),
            0,
            0,
          );
          return c.toDataURL();
        })
        .catch(() => ""),
    );
  }
  return icons.get(path)!;
}
export function ProcessIcon({
  row,
}: {
  row: { path: string; pid: number; app: boolean };
}) {
  const anchor = useRef<HTMLSpanElement>(null);
  const [src, set] = useState("");
  useEffect(() => {
    set("");
    if (!row.path) return;
    let active = true;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        icon(row.path, row.pid).then((url) => {
          if (active) set(url);
        });
      }
    });
    observer.observe(anchor.current!);
    return () => {
      active = false;
      observer.disconnect();
    };
  }, [row.path, row.pid]);
  return (
    <span className="exe" ref={anchor}>
      {src ? <img src={src} alt="" /> : row.app ? <AppWindow /> : <Boxes />}
    </span>
  );
}
const themes = [
  ["Aurora", "#101723", "#1f3345", "#72e6c1"],
  ["Nebula", "#18122a", "#473462", "#c4a4ff"],
  ["Ember", "#22171a", "#573535", "#ffad78"],
  ["Tide", "#071b23", "#123d48", "#5ce2ed"],
  ["Midnight", "#080d23", "#192549", "#8baaff"],
  ["Sakura", "#22121e", "#4f243f", "#ffacc9"],
  ["Cyberpunk", "#15152b", "#352867", "#f8fb58"],
  ["Frost", "#0b1c28", "#274252", "#abe3ff"],
  ["OLED", "#000000", "#191919", "#8ac8ff"],
];
export function Appearance({ theme, select, tint, wall, change }: any) {
  const [err, report] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  async function upload(f: File) {
    try {
      if (
        !["image/jpeg", "image/png", "image/webp"].includes(f.type) ||
        f.size > 16 * 1024 * 1024
      )
        throw Error();
      const img = await createImageBitmap(f);
      const c = document.createElement("canvas"),
        ratio = Math.min(1, 1800 / img.width, 1200 / img.height);
      c.width = Math.max(1, Math.round(img.width * ratio));
      c.height = Math.max(1, Math.round(img.height * ratio));
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      img.close();
      const url = c.toDataURL("image/jpeg", 0.84);
      localStorage.setItem("wallpaper", JSON.stringify(url));
      change(url);
      report(false);
    } catch {
      report(true);
    }
  }
  return (
    <>
      <h2>
        <Palette />
        {l("Оформление", "Appearance")}
      </h2>
      <div className="themes">
        {themes.map(([name, base, surface, accent]) => (
          <button
            key={name}
            aria-pressed={theme === name}
            onClick={() => {
              select(name);
              tint(accent);
            }}
          >
            <div style={{ background: base }}>
              <div style={{ background: surface }}>
                <i style={{ background: accent }} />
                <i />
                <i />
              </div>
              <div style={{ background: surface }}>
                <i />
                <i style={{ background: accent }} />
              </div>
            </div>
            <span>
              {name}
              {theme === name && <Check />}
            </span>
          </button>
        ))}
      </div>
      <div className="setting wallpaper">
        <div>
          {wall && <img src={wall} alt="" />}
          <div>
            {l("Фон игровой сессии", "Session background")}
            <small>JPG · PNG · WebP · 16 MB</small>
          </div>
        </div>
        <input
          hidden
          ref={file}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) upload(f);
            e.target.value = "";
          }}
        />
        <div>
          <button onClick={() => file.current?.click()}>
            <ImagePlus />
            {l("Выбрать", "Choose image")}
          </button>
          {wall && (
            <button
              title={l("Сбросить", "Reset")}
              onClick={() => {
                change("");
                report(false);
              }}
            >
              <Trash2 />
            </button>
          )}
        </div>
      </div>
      {err && (
        <p role="alert">
          {l(
            "Не удалось сохранить фон. Попробуйте изображение поменьше.",
            "Cannot save this image. Try a smaller file.",
          )}
        </p>
      )}
      <h2>
        <SlidersHorizontal />
        {t("Интерфейс")}
      </h2>
    </>
  );
}
type Props = {
  children: React.ReactNode;
  order: string[];
  editing: boolean;
  move: (order: string[]) => void;
};
export function Board({ children, order, editing, move }: Props) {
  const [wide, resize] = useState<string[]>(() =>
    loadPref<string[]>("wide", []),
  );
  const [target, aim] = useState("");
  useEffect(() => {
    storePref("wide", wide);
  }, [wide]);
  const items = React.Children.toArray(children) as React.ReactElement<any>[];
  const ordered = order.filter((n) =>
    items.some((el) => el.props["data-name"] === n),
  );
  function smooth(run: () => void) {
    if (
      !document.startViewTransition ||
      document.querySelector("#shell.still") ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      run();
      return;
    }
    document.startViewTransition(() => {
      run();
      return new Promise<void>((ok) => requestAnimationFrame(() => ok()));
    });
  }
  function reorder(a: number, b: number) {
    if (a === b || b < 0 || b >= ordered.length) return;
    const next = ordered.slice();
    next.splice(b, 0, next.splice(a, 1)[0]);
    smooth(() => move(next));
  }
  function hit(x: number, y: number) {
    return (
      document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-name]")
        ?.dataset.name || ""
    );
  }
  return (
    <div className={"widgets board" + (editing ? " arranging" : "")}>
      {ordered.map((name, i) => {
        const el = items.find((e) => e.props["data-name"] === name)!;
        const full = wide.includes(name);
        return React.cloneElement(
          el,
          {
            key: name,
            style: {
              ...el.props.style,
              viewTransitionName: editing
                ? "widget-" + order.indexOf(name)
                : undefined,
            },
            className:
              el.props.className +
              (full ? " full" : "") +
              (target === name ? " landing" : ""),
          },
          editing && (
            <div className="arrange">
              <button
                className="grip"
                aria-label={l("Перетащить", "Drag")}
                onPointerDown={(e) =>
                  e.currentTarget.setPointerCapture(e.pointerId)
                }
                onPointerMove={(e) => {
                  if (e.currentTarget.hasPointerCapture(e.pointerId))
                    aim(hit(e.clientX, e.clientY));
                }}
                onPointerCancel={() => aim("")}
                onPointerUp={(e) => {
                  aim("");
                  reorder(i, ordered.indexOf(hit(e.clientX, e.clientY)));
                }}
              >
                <GripHorizontal />
                {t(name)}
              </button>
              <button
                disabled={!i}
                title={l("Раньше", "Move earlier")}
                onClick={() => reorder(i, i - 1)}
              >
                <ArrowLeft />
              </button>
              <button
                disabled={i === ordered.length - 1}
                title={l("Позже", "Move later")}
                onClick={() => reorder(i, i + 1)}
              >
                <ArrowRight />
              </button>
              <button
                title={
                  full
                    ? l("Половина ширины", "Half width")
                    : l("На всю ширину", "Full width")
                }
                onClick={() =>
                  smooth(() =>
                    resize(
                      full ? wide.filter((x) => x !== name) : [...wide, name],
                    ),
                  )
                }
              >
                {full ? <Shrink /> : <Expand />}
              </button>
            </div>
          ),
          el.props.children,
        );
      })}
    </div>
  );
}
