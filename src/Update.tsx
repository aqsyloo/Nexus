import React, { useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { langText as l } from "./Extras";

export function Update({
  current,
  close,
}: {
  current: string;
  close: () => void;
}) {
  const [info, set] = useState<{
      version: string;
      notes: string;
      kind: "EXE" | "MSI";
    }>(),
    [stage, status] = useState("notes"),
    [error, fail] = useState(false);
  const run = async (action: string) => {
    status(action);
    fail(false);
    try {
      const response = await invoke<{
        version: string;
        notes: string;
        kind: "EXE" | "MSI";
      }>("update_msi", { action, version: info?.version || "" });
      if (action === "notes") set(response);
      status(action === "download" ? "ready" : "idle");
    } catch {
      fail(true);
      status("idle");
    }
  };
  React.useEffect(() => {
    run("notes");
  }, []);
  const busy = !["idle", "ready"].includes(stage);
  const newer =
    info &&
    (info.version.localeCompare(current.split("-")[0], "en", {
      numeric: true,
    }) > 0 ||
      current.startsWith(info.version + "-"));
  return (
    <div className="updateShade">
      <div role="dialog" aria-modal="true" className="releasePanel">
        <div className="bar">
          <h2>Nexus {info && "v" + info.version}</h2>
          <button disabled={busy && stage === "download"} onClick={close}>
            ✕
          </button>
        </div>
        {info && (
          <div className="changes">
            {info.notes
              .replace(/\*\*/g, "")
              .split("\n")
              .map((line, i) => (
                <p key={i}>{line}</p>
              ))}
          </div>
        )}
        {newer && (
          <p>
            {info.kind === "EXE"
              ? l(
                  "EXE без цифровой подписи. Установка для текущего пользователя. Закройте Nexus перед установкой.",
                  "Unsigned EXE for your account. Close Nexus before installing.",
                )
              : l(
                  "MSI без цифровой подписи. Устанавливается для всех пользователей отдельно от portable. При запросе установщика закройте Nexus.",
                  "Unsigned MSI. Installs for all users separately from portable copies. Close Nexus when prompted by the installer.",
                )}
          </p>
        )}
        {busy && (
          <p>
            {stage === "install"
              ? l("Открываем установщик…", "Opening setup…")
              : stage === "download"
                ? l(
                    "Загрузка и проверка SHA-256…",
                    "Downloading and verifying SHA-256…",
                  )
                : l("Загрузка изменений…", "Loading release notes…")}
          </p>
        )}
        {error && (
          <p role="alert">
            {l(
              "Не удалось получить или проверить выпуск. Повторите попытку.",
              "Could not retrieve or verify the release. Try again.",
            )}
          </p>
        )}
        {!busy &&
          (!info ? (
            <button onClick={() => run("notes")}>
              {l("Повторить", "Retry")}
            </button>
          ) : newer ? (
            <button
              className="on"
              onClick={() => run(stage === "ready" ? "install" : "download")}
            >
              {stage === "ready"
                ? l("Установить ", "Install ") + info.kind
                : l("Скачать ", "Download ") + info.kind}
            </button>
          ) : (
            <p>{l("Установлена актуальная версия", "You are up to date")}</p>
          ))}
      </div>
    </div>
  );
}
