import React, { useState, useLayoutEffect, useRef } from "react";
import { glass, sidebar, layouts, fonts, decodeTheme } from "./glassPrefs";
import { langText as l } from "./Extras";
import { Pin, Eye, EyeOff, ArrowUp, ArrowDown } from "lucide-react";
import { media, scenes } from "./Scenes";
import { validateImage } from "./Wallpaper";
type Rail = {
  rail: typeof sidebar;
  update: (s: typeof sidebar) => void;
  pages: string[];
};
function flip(a: number[], n: number) {
  return a.includes(n) ? a.filter((x) => x !== n) : [...a, n];
}
export function Sidebar({
  rail,
  update,
  pages,
  icons,
  page,
  open,
  children,
}: {
  icons: React.ElementType[];
  page: number;
  open: (n: number) => void;
  children: React.ReactNode;
} & Rail) {
  const node = useRef<HTMLElement>(null),
    drag = useRef<number | undefined>(undefined);
  useLayoutEffect(() => {
    const n = node.current!,
      position = () => {
        const el = n.querySelector<HTMLElement>(".active");
        n.style.setProperty(
          "--pos",
          el ? el.offsetTop + el.offsetHeight / 2 - 9 + "px" : "-50px",
        );
      };
    position();
    const o = new ResizeObserver(position);
    o.observe(n);
    return () => o.disconnect();
  }, [rail, page]);
  const [menu, popup] = useState<{ i: number; x: number; y: number }>();
  React.useEffect(() => {
    const close = () => popup(undefined);
    window.addEventListener("click", close);
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("click", close);
      window.removeEventListener("keydown", close);
    };
  }, []);
  const list = rail.order.filter((i) => !rail.hidden.includes(i));
  const groups = [
    list.filter((i) => rail.pins.includes(i)),
    list.filter((i) => !rail.pins.includes(i)),
    [5, 6],
  ];
  return (
    <>
      <nav ref={node} className={rail.hover ? "expandable" : ""}>
        {children}
        {groups.map((group, j) =>
          group.length ? (
            <React.Fragment key={j}>
              <small>
                {
                  [
                    l("Закреплено", "Pinned"),
                    l("Разделы", "Workspace"),
                    "Nexus",
                  ][j]
                }
              </small>
              {group.map((i) => {
                const Icon = icons[i];
                return (
                  <button
                    key={i}
                    title={pages[i]}
                    onClick={() => open(i)}
                    aria-current={page === i ? "page" : undefined}
                    className={page === i ? "active" : ""}
                    draggable={j !== 2}
                    onDragStart={() => (drag.current = i)}
                    onDragEnd={() => (drag.current = undefined)}
                    onDragOver={(ev) => ev.preventDefault()}
                    onDrop={(ev) => {
                      ev.preventDefault();
                      const n = drag.current;
                      if (n === undefined || !group.includes(n)) return;
                      const order = rail.order.filter((x) => x !== n);
                      order.splice(rail.order.indexOf(i), 0, n);
                      update({ ...rail, order });
                    }}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      if (j !== 2)
                        popup({
                          i,
                          x: e.clientX,
                          y: Math.min(innerHeight - 105, e.clientY),
                        });
                    }}
                  >
                    <Icon />
                    <span>{pages[i]}</span>
                  </button>
                );
              })}
            </React.Fragment>
          ) : null,
        )}
      </nav>
      {menu && (
        <section className="menu98" style={{ left: menu.x, top: menu.y }}>
          <button
            onClick={() => update({ ...rail, pins: flip(rail.pins, menu.i) })}
          >
            <Pin />
            {rail.pins.includes(menu.i)
              ? l("Открепить", "Unpin")
              : l("Закрепить", "Pin")}
          </button>
          <button
            onClick={() =>
              update({ ...rail, hidden: flip(rail.hidden, menu.i) })
            }
          >
            <EyeOff />
            {l("Скрыть", "Hide")}
          </button>
        </section>
      )}
    </>
  );
}
type Props = Rail & {
  g: typeof glass;
  set: (v: typeof glass) => void;
  accent: string;
  tint: (s: string) => void;
  theme: string;
  select: (s: string) => void;
  refresh: (n: number) => void;
};
export function GlassSettings({
  g,
  set,
  rail,
  update,
  pages,
  accent,
  tint,
  theme,
  select,
  refresh,
}: Props) {
  const [tab, pick] = useState(7),
    [status, say] = useState("");
  async function run(fn: () => Promise<void>) {
    try {
      await fn();
      say(l("Готово", "Done"));
    } catch {
      say(l("Не удалось обработать файл", "Unable to process file"));
    }
  }
  function move(i: number, d: number) {
    const order = [...rail.order];
    order.splice(i + d, 0, ...order.splice(i, 1));
    update({ ...rail, order });
  }
  return (
    <div className="glassOptions nx">
      <details open>
        <summary>Nexus Glass</summary>
        {(["layout", "font", "hero"] as const).map((k, i) => (
          <label className="setting" key={k}>
            {
              [
                l("Макет обзора", "Overview layout"),
                l("Шрифт", "Font"),
                l("Сцена обзора", "Overview scene"),
              ][i]
            }
            <select
              value={g[k]}
              onChange={(e) => set({ ...g, [k]: e.target.value })}
            >
              {[layouts, fonts, [...scenes, "Classic"]][i].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
        ))}
        {(["live", "auto"] as const).map((k, i) => (
          <label className="setting" key={k}>
            {
              [
                l("Анимация сцены в обзоре", "Animate overview scene"),
                l("Midnight с 20 до 8 часов", "Midnight from 8 PM to 8 AM"),
              ][i]
            }
            <input
              type="checkbox"
              checked={g[k]}
              onChange={() => set({ ...g, [k]: !g[k] })}
            />
          </label>
        ))}
        {(["radius", "opacity", "saturation", "speed"] as const).map((k, i) => (
          <label className="setting" key={k}>
            {
              [
                l("Скругление", "Corner radius"),
                l("Непрозрачность", "Opacity"),
                l("Насыщенность акцента", "Accent saturation"),
                l("Скорость переходов", "Transition speed"),
              ][i]
            }{" "}
            · {g[k]}
            {i ? "%" : " px"}
            <input
              type="range"
              min={[0, 40, 0, 50][i]}
              max={[28, 100, 150, 200][i]}
              value={g[k]}
              onChange={(e) => set({ ...g, [k]: +e.target.value })}
            />
          </label>
        ))}
        <div className="setting">
          <button
            onClick={() => {
              const a = document.createElement("a");
              a.href = URL.createObjectURL(
                new Blob(
                  [JSON.stringify({ version: 1, glass: g, theme, accent })],
                  { type: "application/octet-stream" },
                ),
              );
              a.download = "Nexus.nexustheme";
              a.click();
              setTimeout(() => URL.revokeObjectURL(a.href), 10000);
            }}
          >
            {l("Экспорт темы", "Export theme")}
          </button>
          <label className="fileButton">
            {l("Импорт", "Import")} .nexustheme
            <input
              type="file"
              hidden
              accept=".nexustheme"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f)
                  run(async () => {
                    if (f.size > 8192) throw Error();
                    const v = decodeTheme(await f.text());
                    set(v.glass);
                    tint(v.accent);
                    select(v.theme);
                  });
              }}
            />
          </label>
          <button onClick={() => set(glass)}>
            {l("Сброс Glass", "Reset Glass")}
          </button>
        </div>
        <div className="setting">
          {l("Фон раздела", "Page background")}
          <select value={tab} onChange={(e) => pick(+e.target.value)}>
            {pages.map((p, i) => (
              <option key={i} value={i}>
                {p}
              </option>
            ))}
          </select>
          <label className="fileButton">
            {l("Выбрать", "Choose")}
            <input
              type="file"
              hidden
              accept="image/png,image/jpeg,image/webp"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f)
                  run(async () => {
                    await validateImage(f);
                    await media("tab-" + tab, f);
                    refresh(Date.now());
                  });
              }}
            />
          </label>
          <button
            onClick={() =>
              run(async () => {
                await media("tab-" + tab, null);
                refresh(Date.now());
              })
            }
          >
            {l("Очистить", "Clear")}
          </button>
        </div>
        <output>{status}</output>
      </details>
      <details>
        <summary>{l("Боковая панель", "Sidebar")}</summary>
        <label className="setting">
          {l("Раскрывать при наведении", "Expand on hover")}
          <input
            type="checkbox"
            checked={rail.hover}
            onChange={() => update({ ...rail, hover: !rail.hover })}
          />
        </label>
        {rail.order.map((n, i) => (
          <div className="setting" key={n}>
            {pages[n]}
            <div>
              <button
                disabled={!i}
                title={l("Выше", "Up")}
                onClick={() => move(i, -1)}
              >
                <ArrowUp />
              </button>
              <button
                disabled={i === rail.order.length - 1}
                title={l("Ниже", "Down")}
                onClick={() => move(i, 1)}
              >
                <ArrowDown />
              </button>
              <button
                title={l("Закрепить", "Pin")}
                aria-pressed={rail.pins.includes(n)}
                onClick={() => update({ ...rail, pins: flip(rail.pins, n) })}
              >
                <Pin />
              </button>
              <button
                title={l("Видимость", "Visibility")}
                onClick={() =>
                  update({ ...rail, hidden: flip(rail.hidden, n) })
                }
              >
                {rail.hidden.includes(n) ? <EyeOff /> : <Eye />}
              </button>
            </div>
          </div>
        ))}
        <button onClick={() => update(sidebar)}>
          {l("Восстановить меню", "Restore menu")}
        </button>
      </details>
    </div>
  );
}
