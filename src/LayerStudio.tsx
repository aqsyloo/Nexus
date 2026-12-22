import React from "react";
import { Layer, layerKinds } from "./analysis99";
import { langText as l } from "./Extras";
import { ArrowUp, ArrowDown, Eye, EyeOff, Trash2 } from "lucide-react";
import "./beta2.css";
export function Stack({ layers }: { layers: Layer[] }) {
  return (
    <>
      {layers.map(({ kind, visible, x, y, scale, opacity, color, text }, i) => {
        if (!visible) return null;
        const style: React.CSSProperties = {
          color,
          opacity: opacity / 100,
          left: x + "%",
          top: y + "%",
          transform: "translate(-50%,-50%) scale(" + scale / 100 + ")",
        };
        if (kind === "Glow") {
          style.left = "var(--cursorX,50%)";
          style.top = "var(--cursorY,50%)";
        }
        return (
          <section key={i} style={style} className={"b2layer b2" + kind}>
            {kind === "Text"
              ? text
              : kind === "Meter"
                ? Array.from({ length: 36 }, (_, j) => (
                    <i key={j} style={{ height: "var(--beat" + j + ", 2%)" }} />
                  ))
                : null}
          </section>
        );
      })}
    </>
  );
}
export function LayerStudio({
  layers,
  save,
  color,
}: {
  layers: Layer[];
  save: (next: Layer[]) => void;
  color: string;
}) {
  const names = [
    l("Свет за курсором", "Cursor glow"),
    l("Визуализатор", "Visualizer"),
    l("Надпись", "Text"),
    l("Градиент", "Gradient"),
  ];
  return (
    <section className="b2studio">
      <strong>
        {l("Слои", "Layers")} · {layers.length}/8
      </strong>
      <div className="tool99">
        {layerKinds.map((kind, i) => (
          <button
            key={kind}
            disabled={layers.length >= 8}
            onClick={() =>
              save([
                ...layers,
                {
                  kind,
                  x: 50,
                  y: i === 1 ? 76 : 50,
                  color,
                  opacity: i === 3 ? 45 : 90,
                  visible: true,
                  scale: 100,
                  text: i === 2 ? "NEXUS" : "",
                },
              ])
            }
          >
            + {names[i]}
          </button>
        ))}
      </div>
      {layers.length > 0 && (
        <small>
          {l(
            "Последний слой сверху. Визуализатор показывает историю громкости Windows.",
            "Last layer on top. The visualizer shows Windows playback level history.",
          )}
        </small>
      )}
      {layers.map((layer, i) => {
        const patch = (v: Partial<Layer>) =>
          save(layers.map((a, j) => (j === i ? { ...a, ...v } : a)));
        function move(d: number) {
          const a = layers.slice();
          a.splice(i, 1);
          a.splice(i + d, 0, layer);
          save(a);
        }
        return (
          <div className="b2row" key={i}>
            <div className="tool99">
              <b>
                {i + 1} · {names[layerKinds.indexOf(layer.kind)]}
              </b>
              <input
                type="color"
                aria-label={l("Цвет слоя", "Layer color")}
                value={layer.color}
                onChange={(e) => patch({ color: e.target.value })}
              />
              {layer.kind === "Text" && (
                <input
                  aria-label={names[2]}
                  value={layer.text}
                  maxLength={80}
                  onChange={(e) => patch({ text: e.target.value })}
                />
              )}
              <button
                title={l("Видимость", "Visibility")}
                onClick={() => patch({ visible: !layer.visible })}
              >
                {layer.visible ? <Eye /> : <EyeOff />}
              </button>
              <button
                title={l("Назад", "Send backward")}
                disabled={!i}
                onClick={() => move(-1)}
              >
                <ArrowUp />
              </button>
              <button
                title={l("Вперёд", "Bring forward")}
                disabled={i === layers.length - 1}
                onClick={() => move(1)}
              >
                <ArrowDown />
              </button>
              <button
                title={l("Удалить слой", "Remove layer")}
                onClick={() => save(layers.filter((_, j) => j !== i))}
              >
                <Trash2 />
              </button>
            </div>
            <div className="tool99">
              {(["x", "y", "scale", "opacity"] as const).map((k, j) =>
                layer.kind === "Glow" && j < 2 ? null : (
                  <label key={k}>
                    {
                      [
                        "X",
                        "Y",
                        l("Размер", "Scale"),
                        l("Непрозрачность", "Opacity"),
                      ][j]
                    }
                    <input
                      type="range"
                      min={j === 2 ? 25 : 0}
                      max={j === 2 ? 200 : 100}
                      value={layer[k]}
                      onChange={(e) => patch({ [k]: +e.target.value })}
                    />
                    {layer[k]}%
                  </label>
                ),
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}
