import { Stack, LayerStudio } from "./LayerStudio";
import { nextFrame } from "./motion";
import React, { useEffect, useRef, useState } from "react";
import { langText as l } from "./Extras";
import { effectConfig, effects, fxDefault } from "./analysis99";
import { media, Scene, scenes } from "./Scenes";
import { locale } from "./locale";
import { Download, Upload } from "lucide-react";
export function download(name: string, value: unknown) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(value)], { type: "application/octet-stream" }),
  );
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
type FX = typeof fxDefault;
export const Layers = React.memo(function Layers({
  fx,
  paused,
  fps,
  children,
}: {
  fx: FX;
  paused: boolean;
  fps: number;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    if (!fx.clock || paused) return;
    tick(Date.now());
    const id = setInterval(() => tick(Date.now()), 10000);
    return () => clearInterval(id);
  }, [fx.clock, paused]);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const c = canvas.getContext("2d")!;
    let id = 0,
      last = 0,
      start = performance.now();
    const points = Array.from({ length: 110 }, (_, i) => [
      (i * 0.739) % 1,
      (i * 0.413) % 1,
      1 + (i % 4),
    ]);
    const draw = (n: number) => {
      if (!paused) id = requestAnimationFrame(draw);
      const due = nextFrame(n, last, fps);
      if (due === null) return;
      last = due;
      const w = canvas.clientWidth,
        h = canvas.clientHeight;
      if (!w || !h) return;
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      c.clearRect(0, 0, w, h);
      c.fillStyle = c.strokeStyle = fx.color;
      const t = (n - start) * fx.speed * 0.001;
      for (const [a, b, d] of points) {
        let x = a * w,
          y = ((b + t * 0.021 * d) % 1) * h;
        c.globalAlpha = 0.16 + d * 0.12;
        if (fx.effect === "Rain") {
          y = ((b + t * 0.21 * d) % 1) * h;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x - 3 * d, y + 7 * d);
          c.stroke();
        } else if (fx.effect === "Fog") {
          if (a > 0.14) continue;
          x = ((a * 7 + t * 0.02) % 1) * w;
          y = (0.43 + b * 0.5) * h;
          const r = 0.34 * w;
          const grad = c.createRadialGradient(x, y, 0, x, y, r);
          grad.addColorStop(0, fx.color + "4d");
          grad.addColorStop(1, fx.color + "00");
          c.fillStyle = grad;
          c.fillRect(x - r, y - r, 2 * r, 2 * r);
        } else {
          const snow = fx.effect === "Snow";
          x += Math.sin(t * 0.8 + b * 9) * d * 4;
          c.beginPath();
          c.arc(x, snow ? y : h - y, d * (snow ? 0.76 : 1.04), 0, Math.PI * 2);
          c.fill();
        }
      }
    };
    const observer = new ResizeObserver(() => {
      if (paused) {
        last = 0;
        draw(start);
      }
    });
    observer.observe(canvas);
    draw(start);
    return () => {
      cancelAnimationFrame(id);
      observer.disconnect();
    };
  }, [paused, fx.effect, fx.speed, fx.color, fps]);
  return (
    <section
      className="layers99"
      style={
        {
          "--depth": fx.depth / 100,
          "--fx": fx.color,
          "--lit": fx.light / 100,
          "--tempo": 18 / fx.speed + "s",
        } as React.CSSProperties
      }
    >
      <section
        className={"layer99" + (fx.depth ? " moving99" : "")}
        style={{ animationPlayState: paused ? "paused" : "running" }}
      >
        {children}
      </section>
      {fx.effect !== "Off" && <canvas className="particles99" ref={ref} />}
      <Stack layers={fx.layers} />
      {(fx.clock || fx.text) && (
        <section className="stamp99">
          {fx.clock && (
            <strong>
              {new Date(now).toLocaleTimeString(locale, {
                hour: "2-digit",
                minute: "2-digit",
              })}
            </strong>
          )}
          {fx.text}
        </section>
      )}
    </section>
  );
});
export function Designer({
  fx,
  change,
  choice,
  choose,
  importImage,
  active,
}: {
  fx: FX;
  change: (f: FX) => void;
  choice: Scene;
  choose: (s: Scene) => void;
  importImage: (f: File) => Promise<void>;
  active: boolean;
}) {
  const [msg, say] = useState("");
  const error = () =>
    say(
      l(
        "Проверьте файл. Для локальной сцены нужно изображение до 8 МБ и остановленные обои.",
        "Check the file. Local scenes need an image up to 8 MB and stopped playback.",
      ),
    );
  async function save() {
    try {
      let image: string | undefined;
      if (choice === "Local") {
        const f = await media("wall");
        if (!f || !f.type.startsWith("image/") || f.size > 8388608)
          throw Error();
        if (
          !confirm(
            l(
              "Включить изображение в файл сцены?",
              "Embed your image in the scene file?",
            ),
          )
        )
          return;
        image = await new Promise<string>((ok, fail) => {
          const reader = new FileReader();
          reader.onload = () => ok(String(reader.result));
          reader.onerror = fail;
          reader.readAsDataURL(f);
        });
      }
      download("Nexus.nexuswall", { version: 1, scene: choice, fx, image });
      say("");
    } catch {
      error();
    }
  }
  async function load(f: File) {
    try {
      if (f.size > 12000000) throw Error();
      const v = JSON.parse(await f.text()),
        next = effectConfig(v.fx);
      if (v.version !== 1) throw Error();
      if (v.scene === "Local") {
        if (
          active ||
          typeof v.image !== "string" ||
          !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(v.image)
        )
          throw Error();
        if (
          !confirm(
            l(
              "Заменить локальную картинку в Nexus?",
              "Replace the local file in Nexus?",
            ),
          )
        )
          return;
        const b = await (await fetch(v.image)).blob();
        if (b.size > 8388608) throw Error();
        const file = new File([b], "Nexus." + b.type.slice(6), {
          type: b.type,
        });
        const bitmap = await createImageBitmap(file);
        bitmap.close();
        await importImage(file);
      } else if (!scenes.includes(v.scene)) throw Error();
      choose(v.scene);
      change(next);
      say(l("Сцена загружена", "Scene loaded"));
    } catch {
      error();
    }
  }
  return (
    <details className="editor99">
      <summary>Wallpaper Studio</summary>
      <div className="tool99">
        {effects.map((e, i) => (
          <button
            key={e}
            className={fx.effect === e ? "on" : ""}
            onClick={() => change({ ...fx, effect: e })}
          >
            {
              [
                l("Без эффекта", "Off"),
                l("Частицы", "Particles"),
                l("Дождь", "Rain"),
                l("Снег", "Snow"),
                l("Туман", "Fog"),
              ][i]
            }
          </button>
        ))}
        <input
          aria-label={l("Цвет", "Color")}
          type="color"
          value={fx.color}
          onChange={(e) => change({ ...fx, color: e.target.value })}
        />
      </div>
      <div className="tool99">
        {(["speed", "light", "depth"] as const).map((k, i) => (
          <label key={k}>
            {
              [
                l("Скорость", "Speed"),
                l("Свет", "Light"),
                l("Глубина", "Depth"),
              ][i]
            }
            <input
              type="range"
              min={[0.25, 40, 0][i]}
              max={[3, 150, 12][i]}
              step={i ? 1 : 0.25}
              value={fx[k]}
              onChange={(e) => change({ ...fx, [k]: +e.target.value })}
            />
            {fx[k]}
            {i ? "%" : "×"}
          </label>
        ))}
      </div>
      <div className="tool99">
        <label>
          <input
            type="checkbox"
            checked={fx.clock}
            onChange={() => change({ ...fx, clock: !fx.clock })}
          />
          {l("Часы", "Clock")}
        </label>
        <input
          placeholder={l("Подпись", "Caption")}
          maxLength={80}
          value={fx.text}
          onChange={(e) => change({ ...fx, text: e.target.value })}
        />
        <button onClick={save}>
          <Download />
          .nexuswall
        </button>
        <label className="fileButton">
          <Upload />
          {l("Загрузить", "Import")}
          <input
            type="file"
            hidden
            accept=".nexuswall"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) load(f);
              e.target.value = "";
            }}
          />
        </label>
        <button onClick={() => change(fxDefault)}>{l("Сброс", "Reset")}</button>
      </div>
      <LayerStudio
        color={fx.color}
        layers={fx.layers}
        save={(layers) => change({ ...fx, layers })}
      />
      <small>
        {msg ||
          l(
            "Эффекты общие для всех мониторов. Изменения видны сразу.",
            "Effects apply live across monitors.",
          )}
      </small>
    </details>
  );
}
