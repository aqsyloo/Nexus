import React from "react";
import { diagnose } from "./sessionAnalysis";
import { read } from "./persist";
import { langText as l } from "./Extras";
import { Activity } from "lucide-react";
export function Intelligence({ run, runs }: { run: any; runs: any[] }) {
  const limit = read("heat-limit", 90);
  const { median, count, delta, signals, measured } = diagnose(
    run,
    runs,
    limit,
  );
  const tips: Record<string, string> = {
    heat: l(
      "Достигнут порог " +
        limit +
        " °C. Сравните частоты после прогрева и проверьте охлаждение.",
      "The " +
        limit +
        " °C threshold was reached. Compare clocks after warm-up and check cooling.",
    ),
    gpu: l(
      "Средняя загрузка GPU от 95%. Снизьте масштаб рендера на 10% и повторите замер.",
      "Average GPU load reached 95%. Reduce render scale by 10% and repeat the run.",
    ),
    cpu: l(
      "Средняя загрузка CPU от 90%. Проверьте фоновые задачи и уменьшите дальность прорисовки.",
      "Average CPU load reached 90%. Review background tasks and try reducing draw distance.",
    ),
    dips: l(
      "Обнаружены просадки. Повторите тот же участок с ограничением FPS после прогрева шейдеров.",
      "Frame dips detected. Replay the same route with a frame cap after shader warm-up.",
    ),
    regression: l(
      "1% Low упал минимум на 10%. Проверьте последнее изменение графики на том же участке.",
      "1% low dropped at least 10%. Retest the last graphics change on the same route.",
    ),
  };
  return (
    <section className="b2intel">
      <h2>
        <Activity /> Nexus Intelligence
      </h2>
      {measured && delta !== null ? (
        <>
          <strong className="b2delta">
            1% Low　{delta > 0 ? "+" : ""}
            {delta}%
          </strong>
          <small>
            {l(
              "Медиана прошлых замеров этой игры",
              "Previous median for this game",
            )}{" "}
            · {median?.toFixed(1)} FPS　·　{count} {l("зам.", count === 1 ? "run" : "runs")}
          </small>
        </>
      ) : (
        <p>
          {measured
            ? l(
                "Для сравнения нужен предыдущий замер этой игры с 1% Low.",
                "Record another run of the same game with 1% lows to compare.",
              )
            : l(
                "Включите замер FPS для сравнения 1% Low.",
                "Capture FPS and 1% lows to compare runs.",
              )}
        </p>
      )}
      {signals.map((s) => (
        <p key={s}>{tips[s]}</p>
      ))}
      {measured && !signals.length && (
        <p>
          {l(
            "По доступным показателям пороги предупреждений не превышены.",
            "Available readings are within the alert thresholds.",
          )}
        </p>
      )}
      <small>
        {l(
          "Локальный анализ. Разные карты и настройки могут влиять на сравнение.",
          "Analyzed locally. Different maps and settings can affect the comparison.",
        )}
      </small>
    </section>
  );
}
