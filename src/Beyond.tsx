import React, { useEffect, useRef, useState } from "react";
import { Gamepad2, BriefcaseBusiness, Feather, ArrowRight } from "lucide-react";
import { langText as l } from "./Extras";
import logo from "./nexus.png";
import "./beyond.css";

export function Welcome({
  data,
  lang,
  language,
  finish,
}: {
  data: any;
  lang: string;
  language: (s: string) => void;
  finish: (mode?: string) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [mode, choose] = useState("Gaming");
  useEffect(() => {
    const d = dialog.current!;
    d.showModal();
    return () => d.close();
  }, []);
  const memory = data?.total / 2 ** 30;
  return (
    <dialog ref={dialog} className="beyond" onCancel={() => finish()}>
      <div className="intro" data-tauri-drag-region>
        <img src={logo} alt="" />
        <div>
          <small>NEXUS　 /　 BEYOND</small>
          <h1>{l("Ваш рабочий стол", "Your workspace")}</h1>
        </div>
        <select
          aria-label="Welcome language"
          value={lang}
          onChange={(e) => language(e.target.value)}
        >
          <option value="ru">Русский</option>
          <option value="en">English</option>
        </select>
      </div>
      <div className="specs">
        {data ? (
          <>
            {data.brand}　·　{memory.toFixed(1)} GB RAM
            <br />
            {data.os}　·　{data.cores} {l("потоков", "threads")}
          </>
        ) : (
          l("Определяем конфигурацию…", "Reading hardware…")
        )}
      </div>
      <h3>{l("Выберите начальный профиль", "Choose a starting profile")}</h3>
      <div className="modes">
        {[Gamepad2, BriefcaseBusiness, Feather].map((Icon, i) => {
          const key = ["Gaming", "Professional", "Minimal"][i];
          return (
            <button
              key={key}
              aria-pressed={mode === key}
              onClick={() => choose(key)}
            >
              <Icon />
              <strong>{["Gamer", "Work", "Minimal"][i]}</strong>
              <span>
                {
                  [
                    l(
                      "Игровой вид и Game Boost в сессиях",
                      "Gaming layout and Game Boost during sessions",
                    ),
                    l(
                      "Рабочая панель и плавные переходы",
                      "Professional layout and smooth transitions",
                    ),
                    l(
                      "Без анимаций, замеры раз в 5 секунд",
                      "No animations, sampling every 5 seconds",
                    ),
                  ][i]
                }
              </span>
            </button>
          );
        })}
      </div>
      <p>
        {!data
          ? l(
              "Настройки можно изменить позже.",
              "Change your settings at any time.",
            )
          : memory < 9 || data.cores <= 4
            ? l(
                "Для этой конфигурации рекомендуем Minimal и обои до 20 FPS.",
                "Try Minimal and a 20 FPS wallpaper limit on this PC.",
              )
            : l(
                "Для игр оставьте паузу обоев в полноэкранном режиме. Для работы попробуйте 30 FPS.",
                "Keep fullscreen wallpaper pause on for games. Try 30 FPS for desk work.",
              )}
      </p>
      <div className="finish">
        <button onClick={() => finish()}>{l("Пропустить", "Skip")}</button>
        <button onClick={() => finish(mode)}>
          {l("Применить профиль", "Apply profile")} <ArrowRight size={16} />
        </button>
      </div>
    </dialog>
  );
}
