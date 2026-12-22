export function calculate(raw: string) {
  if (
    raw.length > 100 ||
    !/^[\d.,+\-*/()\s]+$/.test(raw) ||
    !/[+\-*/]/.test(raw)
  )
    return;
  const text = raw.replaceAll(",", ".").replace(/\s+/g, "");
  let i = 0;
  function atom(): number {
    if (text[i] === "-") {
      i++;
      return -atom();
    }
    if (text[i] === "(") {
      i++;
      const v = add();
      if (text[i++] !== ")") throw Error();
      return v;
    }
    const match = /^(?:\d+(?:\.\d*)?|\.\d+)/.exec(text.slice(i));
    if (!match) throw Error();
    i += match[0].length;
    return Number(match[0]);
  }
  function mult() {
    let v = atom();
    while (text[i] === "*" || text[i] === "/") {
      const op = text[i++],
        r = atom();
      v = op === "*" ? v * r : v / r;
    }
    return v;
  }
  function add() {
    let v = mult();
    while (text[i] === "+" || text[i] === "-") {
      const op = text[i++],
        r = mult();
      v = op === "+" ? v + r : v - r;
    }
    return v;
  }
  try {
    const v = add();
    if (i === text.length && Number.isFinite(v)) return +v.toPrecision(12);
  } catch {}
}
export function stability(x: {
  avg?: number | null;
  low?: number | null;
  rare?: number | null;
}) {
  if (
    !x ||
    !Number.isFinite(x.avg) ||
    !x.avg ||
    x.avg < 0 ||
    x.low == null ||
    !Number.isFinite(x.low) ||
    x.low < 0
  )
    return null;
  const rare = x.rare ?? x.low;
  return Math.max(
    0,
    Math.min(100, Math.round(((0.75 * x.low + 0.25 * rare) * 100) / x.avg)),
  );
}
export const shortcuts = [
  "Ctrl+Space",
  "Ctrl+Shift+Space",
  "Ctrl+Shift+P",
  "Alt+Q",
  "",
];
export const tags = [
  "CPU",
  "GPU",
  "RAM",
  "Download",
  "Upload",
  "Clock",
  "Note",
];
export const color = (x: unknown) =>
  typeof x === "string" && /^#[a-f0-9]{6}$/i.test(x);
export type Tile = {
  title: string;
  metric: string;
  color: string;
  text: string;
};
export function tile(v: any): Tile {
  if (
    !v ||
    !tags.includes(v.metric) ||
    typeof v.title !== "string" ||
    !v.title.trim() ||
    v.title.length > 48 ||
    !color(v.color) ||
    typeof v.text !== "string" ||
    v.text.length > 200
  )
    throw Error();
  return {
    title: v.title.trim(),
    metric: v.metric,
    color: v.color,
    text: v.text,
  };
}
export const layerKinds = ["Glow", "Meter", "Text", "Wash"] as const;
export type Layer = {
  kind: (typeof layerKinds)[number];
  visible: boolean;
  x: number;
  y: number;
  scale: number;
  opacity: number;
  color: string;
  text: string;
};
function layer(v: any): Layer {
  if (
    !v ||
    !layerKinds.includes(v.kind) ||
    !color(v.color) ||
    typeof v.text !== "string" ||
    v.text.length > 80 ||
    typeof v.visible !== "boolean" ||
    ![v.x, v.y, v.opacity].every(
      (n) => Number.isInteger(n) && n >= 0 && n <= 100,
    ) ||
    !Number.isInteger(v.scale) ||
    v.scale < 25 ||
    v.scale > 200
  )
    throw Error();
  const { kind, visible, x, y, scale, opacity, color: tint, text } = v;
  return { kind, visible, x, y, scale, opacity, color: tint, text };
}
export const fxDefault = {
  layers: [] as Layer[],
  effect: "Off",
  color: "#79e8e4",
  light: 100,
  speed: 1,
  depth: 0,
  clock: false,
  text: "",
};
export const effects = ["Off", "Particles", "Rain", "Snow", "Fog"];
export function effectConfig(v: any): typeof fxDefault {
  if (
    !v ||
    (v.layers !== undefined &&
      (!Array.isArray(v.layers) || v.layers.length > 8)) ||
    !effects.includes(v.effect) ||
    typeof v.clock !== "boolean" ||
    !color(v.color) ||
    typeof v.text !== "string" ||
    v.text.length > 80 ||
    !Number.isFinite(v.light) ||
    v.light < 40 ||
    v.light > 150 ||
    !Number.isFinite(v.speed) ||
    v.speed < 0.25 ||
    v.speed > 3 ||
    !Number.isFinite(v.depth) ||
    v.depth < 0 ||
    v.depth > 12
  )
    throw Error();
  return {
    layers: (v.layers || []).map(layer),
    effect: v.effect,
    color: v.color,
    light: v.light,
    speed: v.speed,
    depth: v.depth,
    clock: v.clock,
    text: v.text,
  };
}
