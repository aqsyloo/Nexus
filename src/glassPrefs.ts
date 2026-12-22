export const layouts = [
  "Dashboard",
  "Minimal",
  "Gaming",
  "Professional",
  "Bento",
];
export const fonts = ["Segoe UI", "Arial", "Consolas"];
export const glass = {
  layout: layouts[0],
  font: fonts[0],
  radius: 16,
  saturation: 100,
  opacity: 80,
  speed: 100,
  auto: false,
  hero: "Aurora",
  live: false,
};
export const sidebar = {
  order: [7, 8, 2, 12, 1, 0, 11, 3, 4, 10, 9, 13],
  hidden: [] as number[],
  pins: [] as number[],
  hover: true,
};
export function validSidebar(x: any) {
  return (
    typeof x.hover === "boolean" &&
    [x.order, x.hidden, x.pins].every(
      (a) =>
        Array.isArray(a) &&
        new Set(a).size === a.length &&
        a.every((i) => sidebar.order.includes(i)),
    ) &&
    x.order.length === sidebar.order.length
  );
}
export function validGlass(x: any) {
  return (
    !!x &&
    layouts.includes(x.layout) &&
    fonts.includes(x.font) &&
    [
      "Aurora",
      "Afterglow",
      "Silk",
      "Orbit",
      "Eclipse",
      "Solstice",
      "Rain",
      "Fireflies",
      "Snow",
      "Lagoon",
      "Emberfall",
      "Cosmos",
      "Tide",
      "Dunes",
      "Pulse",
      "Classic",
    ].includes(x.hero) &&
    typeof x.live === "boolean" &&
    typeof x.auto === "boolean" &&
    [
      ["radius", 0, 28],
      ["saturation", 0, 150],
      ["opacity", 40, 100],
      ["speed", 50, 200],
    ].every(
      ([k, min, max]) => Number.isInteger(x[k]) && x[k] >= min && x[k] <= max,
    )
  );
}
export function decodeTheme(text: string) {
  const x = JSON.parse(text);
  if (
    x?.version !== 1 ||
    !validGlass(x.glass) ||
    ![
      "Aurora",
      "Nebula",
      "Ember",
      "Tide",
      "Midnight",
      "Sakura",
      "Cyberpunk",
      "Frost",
      "OLED",
    ].includes(x.theme) ||
    typeof x.accent !== "string" ||
    !/^#[0-9a-f]{6}$/i.test(x.accent)
  )
    throw Error();
  return {
    theme: x.theme as string,
    accent: x.accent as string,
    glass: Object.fromEntries(
      Object.keys(glass).map((k) => [k, x.glass[k]]),
    ) as typeof glass,
  };
}
