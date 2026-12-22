import React from "react";
import { stability } from "./analysis99";
import { langText as l } from "./Extras";
export function Assistant({
  data,
  info,
  live,
}: {
  data: any;
  info: any;
  live: boolean;
}) {
  const score = stability(data);
  const gpu = live ? info.rows.at(-1)?.[5] : data.gpu,
    cpu = live ? info.rows.at(-1)?.[1] : data.cpu,
    peak = live ? Math.max(info.heat.cpu || 0, info.heat.gpu || 0) : data.peak;
  const slow = data.frames?.filter((x: number) => x > 50).length || 0;
  const tips: string[] = [];
  if (peak >= info.limit)
    tips.push(
      l(
        "Температура достигла порога. Сравните частоты и охлаждение после прогрева.",
        "Temperature reached your threshold. Check clocks and cooling after warm-up.",
      ),
    );
  if (gpu >= 95)
    tips.push(
      l(
        "Высокая нагрузка на GPU. Уменьшите масштаб рендера или качество отражений.",
        "GPU load is high. Try reducing render scale or reflection quality.",
      ),
    );
  if (cpu >= 90)
    tips.push(
      l(
        "Высокая нагрузка на CPU. Проверьте фоновые задачи и дальность прорисовки.",
        "CPU load is high. Check background work and reduce draw distance.",
      ),
    );
  if (slow || data.long > 0 || (score != null && score < 70))
    tips.push(
      l(
        "Повторите тот же участок после прогрева шейдеров и сравните 1% Low с ограничением FPS.",
        "Replay the same route after shader warm-up and compare 1% lows with a frame cap.",
      ),
    );
  return (
    <section className="assistant99">
      <div>
        <small>GAME ASSISTANT</small>
        <h2>
          {l("Стабильность", "Stability")}　{score ?? "—"} / 100
        </h2>
        <meter min={0} max={100} value={score || 0} />
        <small>
          {l("Кадры дольше 50 мс", "Frames over 50 ms")} · {data.long ?? "—"}
        </small>
      </div>
      <div>
        {score === null ? (
          <p>
            {l(
              "Запустите замер или импортируйте CSV.",
              "Start a capture or import a CSV.",
            )}
          </p>
        ) : (
          <>
            {tips.length ? (
              tips.map((t) => <p key={t}>{t}</p>)
            ) : (
              <p>
                {l(
                  "Явных признаков перегрузки нет. Сравните несколько прогонов с одинаковыми настройками.",
                  "No clear overload signal. Compare repeat runs at matching settings.",
                )}
              </p>
            )}
            <details>
              <summary>
                {l("Как рассчитана оценка", "About this score")}
              </summary>
              <p>
                {l(
                  "75% веса у 1% Low, 25% у 0,1% Low. Сравнение со средним FPS показывает равномерность. Подсказки — гипотезы.",
                  "75% weight for 1% low and 25% for 0.1% low, relative to average FPS. This estimates consistency. Suggestions are hypotheses.",
                )}
              </p>
            </details>
          </>
        )}
      </div>
    </section>
  );
}
export function Delta({ a, b }: { a: any; b: any }) {
  if (!a || !b || a === b) return null;
  function diff(key: string) {
    const x = a.stats[key],
      y = b.stats[key];
    if (x == null || y == null) return "—";
    const n = +(y - x).toFixed(1);
    return (n > 0 ? "+" : "") + n;
  }
  return (
    <div className="delta99">
      {l("Первая → вторая", "First → second")}　FPS {diff("avg")}　·　1% Low{" "}
      {diff("low")}　·　°C {diff("peak")}　·　{stability(a.stats) ?? "—"} →{" "}
      {stability(b.stats) ?? "—"} / 100
      {(a.key || a.game) !== (b.key || b.game) && (
        <p>{l("Выбраны разные игры", "Different games selected")}</p>
      )}
    </div>
  );
}
