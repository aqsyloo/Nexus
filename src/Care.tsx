import { createPortal } from "react-dom";
import React, { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import {
  HardDrive,
  FolderOpen,
  Trash2,
  ScanSearch,
  ShieldCheck,
  File,
  X,
  ChartPie,
  Folder,
  LoaderCircle,
  FileSearch,
} from "lucide-react";
import { langText as l } from "./Extras";
import { locale } from "./locale";
import "./care.css";

type Drive = { name: string; size: number; free: number };
type Entry = { name: string; path: string; size: number; time: number };
type Report = {
  id: number;
  total: number;
  count: number;
  skipped: number;
  eligible: number;
  bytes: number;
  largest: Entry[];
  candidates: Entry[];
  folders: [string, number][];
  types: number[];
};
type Done = { moved: number; size: number; skipped: number };
const colors = [
  "#54dac8",
  "#8faaff",
  "#c499ff",
  "#ffac73",
  "#54bfee",
  "#7988a5",
];
function size(n: number) {
  const i = Math.max(0, Math.min(4, Math.floor(Math.log2(n || 1) / 10)));
  return (
    (n / 1024 ** i).toLocaleString(locale, {
      maximumFractionDigits: i ? 2 : 0,
    }) +
    " " +
    (locale === "ru"
      ? ["Б", "КБ", "МБ", "ГБ", "ТБ"]
      : ["B", "KB", "MB", "GB", "TB"])[i]
  );
}
function Chart({ data }: { data: Report }) {
  const names = [
    l("Видео и аудио", "Media"),
    l("Изображения", "Images"),
    l("Архивы", "Archives"),
    l("Программы", "Software"),
    l("Документы", "Documents"),
    l("Прочее", "Other"),
  ];
  let stop = 0;
  const segments = data.types.map((v, i) => {
    const a = stop;
    stop += (v * 100) / (data.total || 1);
    return colors[i] + " " + a + "% " + stop + "%";
  });
  return (
    <div className="careChart">
      <div
        className="ring"
        style={{
          background: data.total
            ? "conic-gradient(" + segments.join(",") + ")"
            : "var(--edge)",
        }}
      >
        <div>
          <b>{size(data.total)}</b>
          <small>{l("Всего", "Total")}</small>
        </div>
      </div>
      <div className="legend">
        {names.map((n, i) => (
          <div key={n}>
            <i style={{ background: colors[i] }} />
            {n}
            <b>{size(data.types[i])}</b>
          </div>
        ))}
      </div>
    </div>
  );
}
export function Care({
  visible,
  drives,
}: {
  visible: boolean;
  drives: Drive[];
}) {
  const [scope, choose] = useState("temp"),
    [picking, pick] = useState(false),
    [folder, setFolder] = useState(""),
    [busy, run] = useState(""),
    [count, progress] = useState(0),
    [report, set] = useState<Report>(),
    [tab, view] = useState(0),
    [selected, select] = useState<number[]>([]),
    [message, notify] = useState(""),
    [confirm, ask] = useState(false),
    [done, result] = useState<Done>();
  useEffect(() => {
    if (busy !== "scan") return;
    let active = true;
    const timer = setInterval(
      () =>
        invoke<number>("care_progress", { cancel: false })
          .then((n) => {
            if (active) progress(n);
          })
          .catch(() => {}),
      500,
    );
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [busy]);
  useEffect(() => {
    if (!visible) ask(false);
  }, [visible]);
  if (!visible) return null;
  const temp = scope === "temp",
    files = tab === 2 ? report?.candidates : report?.largest;
  const labels: Record<string, string> = {
    temp: l("Временные файлы", "Temporary files"),
    downloads: l("Загрузки", "Downloads"),
    documents: l("Документы", "Documents"),
    videos: l("Видео", "Videos"),
  };
  const mounts = drives.filter((d) => d.size > 0 && /^[a-z]:\\$/i.test(d.name));
  if (folder) labels.chosen = folder;
  for (const d of mounts) labels[d.name] = d.name;
  const reset = () => {
    set(undefined);
    select([]);
    notify("");
    view(0);
    result(undefined);
    ask(false);
  };
  const change = (v: string) => {
    if (!busy) {
      reset();
      choose(v);
    }
  };
  const scan = async () => {
    reset();
    progress(0);
    run("scan");
    try {
      const data = await invoke<Report>("care_scan", { scope });
      set(data);
      if (temp && data.eligible) view(2);
    } catch (e) {
      notify(e === "cancel" ? "cancel" : "scan");
    } finally {
      run("");
    }
  };
  const recycle = async () => {
    if (!report || !selected.length || busy || !confirm) return;
    ask(false);
    run("clean");
    try {
      const status = await invoke<Done>("care_recycle", {
        id: report.id,
        indices: selected,
      });
      reset();
      result(status);
    } catch {
      notify("clean");
    } finally {
      run("");
    }
  };
  const bytes = selected.reduce(
    (sum, id) => sum + (report?.candidates[id]?.size || 0),
    0,
  );
  const notice = l(
    "Только файлы .tmp, .log и .dmp из Temp, не менявшиеся минимум 7 дней. Занятые или изменённые файлы пропускаются.",
    "Only .tmp, .log and .dmp files in Temp unchanged for at least 7 days. Open or changed files are skipped.",
  );
  const bin = l(
    "Место освободится после очистки корзины в Windows.",
    "Disk space is reclaimed when you empty the Windows Recycle Bin.",
  );
  return (
    <div className="inner care">
      {picking && (
        <Browse
          start={folder || mounts[0]?.name || "C:\\"}
          mounts={mounts}
          finish={(path) => {
            pick(false);
            if (path) {
              reset();
              setFolder(path);
              choose("chosen");
            }
          }}
        />
      )}
      <div className="driveShelf">
        {mounts.map((d) => {
          const used = Math.min(
            100,
            Math.max(0, 100 - (d.free * 100) / d.size),
          );
          return (
            <button
              key={d.name}
              disabled={!!busy}
              aria-pressed={scope === d.name}
              onClick={() => change(d.name)}
            >
              <div>
                <HardDrive />
                <b>{d.name}</b>
                <strong>{Math.round(used)}%</strong>
              </div>
              <div className="usage">
                <i
                  style={{
                    width: used + "%",
                    background: used >= 90 ? "#ffab73" : "var(--accent)",
                  }}
                />
              </div>
              <small>
                {size(d.free)} {l("свободно из", "free of")} {size(d.size)}
              </small>
            </button>
          );
        })}
      </div>
      <div className="bar careActions">
        <select
          aria-label={l("Область анализа", "Scan location")}
          title={labels[scope]}
          disabled={!!busy}
          value={scope}
          onChange={(e) => change(e.target.value)}
        >
          {Object.entries(labels).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
        <button disabled={!!busy} onClick={() => pick(true)}>
          <FolderOpen />
          {l("Выбрать папку", "Choose folder")}
        </button>
        {busy === "scan" ? (
          <>
            <LoaderCircle className="careSpin" />
            <span>
              {count.toLocaleString(locale)} {l("файлов", "files")}
            </span>
            <button
              onClick={() =>
                invoke("care_progress", { cancel: true }).catch(() =>
                  notify("scan"),
                )
              }
            >
              <X />
              {l("Отмена", "Cancel")}
            </button>
          </>
        ) : (
          <button className="on" disabled={!!busy} onClick={scan}>
            <ScanSearch />
            {report
              ? l("Повторить анализ", "Scan again")
              : l("Анализировать", "Scan")}
          </button>
        )}
        {report && (
          <small>
            {report.count.toLocaleString(locale)} {l("файлов", "files")} ·{" "}
            {l("пропущено", "skipped")} {report.skipped}
          </small>
        )}
      </div>
      {message && (
        <p role="status">
          {message === "cancel"
            ? l("Анализ остановлен.", "Scan stopped.")
            : message === "scan"
              ? l(
                  "Папка недоступна. Выберите другую область.",
                  "Location unavailable. Choose a different location.",
                )
              : l(
                  "Файл недоступен. Повторите анализ.",
                  "File unavailable. Scan again.",
                )}
        </p>
      )}
      {done && (
        <section className="careNote" role="status">
          <ShieldCheck />
          <div>
            <b>
              {l("В корзине", "Recycled")} · {done.moved} · {size(done.size)}
            </b>
            <p>
              {l("Пропущено", "Skipped")} · {done.skipped}. {bin}
            </p>
          </div>
        </section>
      )}
      {!report && !done && (
        <section className="careNote">
          <ShieldCheck />
          <div>
            <b>{l("Сначала анализ", "Preview before cleanup")}</b>
            <p>
              {temp
                ? notice
                : l(
                    "Просмотр размеров папок и крупных файлов. Очистка доступна только в Temp.",
                    "Inspect folder sizes and large files. Cleanup is available only in Temp.",
                  )}
            </p>
            <small>
              {l(
                "Анализ не меняет файлы. Ссылки и точки повторной обработки пропускаются.",
                "Scans leave files untouched and skip links and reparse points.",
              )}
            </small>
          </div>
        </section>
      )}
      {report && (
        <>
          <Chart data={report} />
          <div className="bar careTabs">
            {[
              l("Крупные файлы", "Largest files"),
              l("Папки", "Folders"),
              l("Очистка", "Cleanup"),
            ]
              .slice(0, temp ? 3 : 2)
              .map((name, i) => {
                const Icon = [FileSearch, Folder, Trash2][i];
                return (
                  <button
                    key={i}
                    className={tab === i ? "on" : ""}
                    disabled={!!busy}
                    onClick={() => {
                      view(i);
                      ask(false);
                    }}
                  >
                    <Icon />
                    {name}
                    {i === 2 ? " · " + size(report.bytes) : ""}
                  </button>
                );
              })}
          </div>
          {tab === 1 ? (
            <>
              {report.folders.map(([name, n]) => (
                <div key={name} className="folderLine">
                  <span title={name}>
                    {name || l("Файлы в корне", "Files at root")}
                  </span>
                  <div className="usage">
                    <i
                      style={{ width: (n * 100) / (report.total || 1) + "%" }}
                    />
                  </div>
                  <b>{size(n)}</b>
                </div>
              ))}
              <p>
                {l(
                  "До 20 самых больших папок первого уровня.",
                  "Up to 20 largest top-level groups.",
                )}
              </p>
            </>
          ) : (
            <>
              {tab === 2 ? (
                <>
                  <p>{notice}</p>
                  {report.eligible > 300 && (
                    <p>
                      {l(
                        "Показаны 300 крупнейших файлов из",
                        "Showing the 300 largest of",
                      )}{" "}
                      {report.eligible}
                    </p>
                  )}
                  {!!files?.length && (
                    <div className="bar cleanBar">
                      <button
                        disabled={!!busy}
                        onClick={() =>
                          select(
                            selected.length === files.length
                              ? []
                              : files.map((_, i) => i),
                          )
                        }
                      >
                        {selected.length === files.length
                          ? l("Снять выбор", "Clear selection")
                          : l("Выбрать показанные", "Select shown")}
                      </button>
                      <button
                        disabled={!selected.length || !!busy}
                        className="on"
                        onClick={() => ask(true)}
                      >
                        <Trash2 />
                        {l("В корзину", "Recycle")} · {selected.length} ·{" "}
                        {size(bytes)}
                      </button>
                    </div>
                  )}
                </>
              ) : (
                <p>
                  {l(
                    "До 80 самых крупных файлов. Нажмите на папку, чтобы показать файл в Проводнике.",
                    "Up to 80 largest files. Use the folder icon to reveal a file in Explorer.",
                  )}
                </p>
              )}
              {!files?.length && (
                <p>{l("Подходящих файлов нет.", "No matching files.")}</p>
              )}
              {files?.map((row, i) => (
                <div className="careFile" key={i}>
                  <label title={row.path}>
                    {tab === 2 ? (
                      <input
                        type="checkbox"
                        disabled={!!busy}
                        checked={selected.includes(i)}
                        onChange={() =>
                          select(
                            selected.includes(i)
                              ? selected.filter((v) => v !== i)
                              : [...selected, i],
                          )
                        }
                      />
                    ) : (
                      <File />
                    )}
                    <span>
                      <b>
                        {row.name}
                        {tab !== 2 &&
                        row.time > 0 &&
                        Date.now() - row.time * 1000 > 180 * 86400000
                          ? " · " +
                            l("без изменений 180+ дней", "unchanged 180+ days")
                          : ""}
                      </b>
                      <small>{row.path}</small>
                    </span>
                  </label>
                  <small>
                    {new Date(row.time * 1000).toLocaleDateString(locale)}
                  </small>
                  <b>{size(row.size)}</b>
                  <button
                    disabled={!!busy}
                    title={l("Показать в Проводнике", "Show in Explorer")}
                    onClick={() =>
                      invoke("care_show", {
                        id: report.id,
                        index: i,
                        temp: tab === 2,
                      }).catch(() => notify("show"))
                    }
                  >
                    <FolderOpen />
                  </button>
                </div>
              ))}
            </>
          )}
          {confirm &&
            createPortal(
              <div className="updateShade">
                <div role="dialog" aria-modal="true" className="releasePanel">
                  <h2>{l("Переместить в корзину?", "Move to Recycle Bin?")}</h2>
                  <strong>
                    {selected.length} · {size(bytes)}
                  </strong>
                  <div className="carePaths">
                    {selected.map((i) => (
                      <p key={i}>{report.candidates[i].path}</p>
                    ))}
                  </div>
                  <p>{bin}</p>
                  <div className="bar">
                    <button autoFocus onClick={() => ask(false)}>
                      {l("Отмена", "Cancel")}
                    </button>
                    <button className="on" onClick={recycle}>
                      {l("Подтвердить", "Confirm")}
                    </button>
                  </div>
                </div>
              </div>,
              document.getElementById("shell")!,
            )}
        </>
      )}
    </div>
  );
}
type Location = { path: string; parent: string | null; names: string[] };
function Browse({
  start,
  mounts,
  finish,
}: {
  start: string;
  mounts: Drive[];
  finish: (path?: string) => void;
}) {
  const [path, input] = useState(start),
    [listing, show] = useState<Location>(),
    [busy, wait] = useState(false),
    [error, fail] = useState(false);
  async function visit(value: string, apply = false) {
    if (busy) return;
    wait(true);
    fail(false);
    try {
      const reply = await invoke<Location>("care_pick", { path: value, apply });
      if (apply) {
        finish(reply.path);
        return;
      }
      show(reply);
      input(reply.path);
    } catch {
      fail(true);
    } finally {
      wait(false);
    }
  }
  useEffect(() => {
    visit(start);
  }, []);
  return createPortal(
    <div className="updateShade">
      <div role="dialog" aria-modal="true" className="releasePanel browse">
        <h2>{l("Выберите папку для анализа", "Choose a folder to scan")}</h2>
        <div className="bar">
          {mounts.map((m) => (
            <button key={m.name} disabled={busy} onClick={() => visit(m.name)}>
              {m.name}
            </button>
          ))}
        </div>
        <form
          className="bar"
          onSubmit={(e) => {
            e.preventDefault();
            visit(path);
          }}
        >
          <button
            disabled={busy || !listing?.parent}
            type="button"
            onClick={() => listing?.parent && visit(listing.parent)}
          >
            ↑
          </button>
          <input
            autoFocus
            aria-label={l("Путь к папке", "Folder path")}
            value={path}
            disabled={busy}
            onChange={(e) => input(e.target.value)}
          />
          <button type="submit" disabled={busy}>
            {l("Перейти", "Go")}
          </button>
        </form>
        {error && (
          <p role="alert">
            {l(
              "Нужен путь к доступной локальной папке без ссылок.",
              "Enter an accessible local folder without links.",
            )}
          </p>
        )}
        <div className="browseList" key={listing?.path}>
          {listing?.names.map((n) => (
            <button
              key={n}
              disabled={busy}
              onClick={() => visit(listing.path.replace(/\\$/, "") + "\\" + n)}
            >
              <Folder />
              {n}
            </button>
          ))}
          {listing && !listing.names.length && (
            <p>{l("Нет вложенных папок", "No subfolders")}</p>
          )}
        </div>
        <div className="bar">
          <button onClick={() => finish()}>{l("Отмена", "Cancel")}</button>
          <button
            className="on"
            disabled={busy || !path}
            onClick={() => visit(path, true)}
          >
            {l("Выбрать", "Use folder")}
          </button>
        </div>
      </div>
    </div>,
    document.getElementById("shell")!,
  );
}
