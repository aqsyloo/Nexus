// Stored data from previous releases can be incomplete or damaged.
export function validSession(s: any): boolean {
  return (
    !!s &&
    typeof s.game === "string" &&
    Number.isSafeInteger(s.start) &&
    s.start > 0 &&
    s.start < 8640000000000000 &&
    typeof s.duration === "string" &&
    /^\d{1,6}:[0-5]\d:[0-5]\d$/.test(s.duration) &&
    (s.key == null ||
      (typeof s.key === "string" && !Object.hasOwn(Object.prototype, s.key))) &&
    (s.stats == null ||
      (typeof s.stats === "object" &&
        !Array.isArray(s.stats) &&
        ["avg", "low", "rare", "long", "cpu", "gpu", "peak"].every(
          (k) => s.stats[k] == null || Number.isFinite(s.stats[k]),
        )))
  );
}
export function valid(key: string, x: any, fallback: any) {
  if (
    x == null ||
    typeof x !== typeof fallback ||
    Array.isArray(x) !== Array.isArray(fallback)
  )
    return false;
  switch (key) {
    case "engine":
      return (
        [10, 15, 20, 30, 60, 90, 120, 144].includes(x.fps) &&
        [0.5, 1, 1.5, 2].includes(x.speed) &&
        ["full", "game", "battery"].every((k) => typeof x[k] === "boolean")
      );
    case "boost-level":
      return Number.isInteger(x) && x >= -1 && x <= 100;
    case "break":
      return [0, 20, 30, 45, 60, 90].includes(x);
    case "session-key":
      return !Object.hasOwn(Object.prototype, x);
    case "lang":
      return x === "ru" || x === "en";
    case "focus-history":
      return Object.values(x).every(
        (day: any) =>
          day &&
          typeof day === "object" &&
          Object.values(day).every(Number.isFinite),
      );
    case "companions":
    case "categories":
      return Object.values(x).every((v) => typeof v === "string");
    case "sessions":
      return x.length <= 100 && x.every(validSession);
    case "sample-periods":
      return (
        x.length === 7 &&
        x.every((v: number, i: number) =>
          (i === 6 ? [5, 10, 20, 30, 60] : [0, 1, 2, 5, 10, 30, 60]).includes(
            v,
          ),
        )
      );
    case "interval":
      return [1, 2, 5, 10].includes(x);
    case "minutes":
      return [1, 5, 15, 30].includes(x);
    case "start":
      return Number.isSafeInteger(x) && x >= 0 && x <= Date.now();
    case "rc-release-check":
      return (
        x.length === 2 &&
        Number.isFinite(x[0]) &&
        typeof x[1] === "string" &&
        /^1\.0\.0-rc\.[1-9]\d{0,3}$/.test(x[1])
      );
    case "release-check":
      return (
        x.length === 2 &&
        Number.isFinite(x[0]) &&
        typeof x[1] === "string" &&
        /^\d+\.\d+\.\d+$/.test(x[1])
      );
    case "hud-prefs":
      return (
        Array.isArray(x.fields) &&
        x.fields.length > 0 &&
        x.fields.length <= 18 &&
        new Set(x.fields).size === x.fields.length &&
        x.fields.every(
          (v: number) => Number.isInteger(v) && v >= 0 && v < 18,
        ) &&
        Number.isFinite(x.scale) &&
        Number.isFinite(x.alpha) &&
        x.scale >= 75 &&
        x.scale <= 150 &&
        x.alpha >= 30 &&
        x.alpha <= 100
      );
    case "manual-games":
      return x.every(
        (g: any) => typeof g?.name === "string" && typeof g.path === "string",
      );
    case "library-hours":
      return Object.values(x).every(
        (v: any) =>
          Number.isFinite(v?.total) &&
          Number.isFinite(v.last) &&
          v.days &&
          typeof v.days === "object" &&
          !Array.isArray(v.days) &&
          Object.values(v.days).every(Number.isFinite),
      );
    case "counted-sessions":
      return x.every(Number.isSafeInteger);
    case "custom-covers":
    case "gaming-profiles":
      return Object.values(x).every((v) => typeof v === "string");
    case "game-launches":
      return Object.values(x).every(Number.isFinite);
    default:
      return !Array.isArray(x) || x.every((v) => typeof v === "string");
  }
}
let warning = false;
export function storageWarning() {
  return warning;
}
function warn() {
  if (!warning) {
    warning = true;
    queueMicrotask(() =>
      window.dispatchEvent(new Event("nexus-storage-warning")),
    );
  }
}
export function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    const value = JSON.parse(raw);
    if (valid(key, value, fallback)) return value;
  } catch {}
  // Preserve one copy for manual recovery before the UI saves a default value.
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null && localStorage.getItem("recovery:" + key) === null)
      localStorage.setItem("recovery:" + key, raw);
  } catch {}
  warn();
  return fallback;
}
export function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    warn();
    return false;
  }
}
export function recoverSession(now: number) {
  const start = read("start", 0);
  if (!start) return;
  const checkpoint = read("last-active", 0);
  // Older installations have no checkpoint. Leave their running timer alone.
  if (
    !Number.isSafeInteger(checkpoint) ||
    checkpoint < start ||
    checkpoint > now
  )
    return;
  const history = read<any[]>("sessions", []);
  const seconds = Math.floor((checkpoint - start) / 1000);
  const duration = [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
  ]
    .map((v) => String(v).padStart(2, "0"))
    .join(":");
  if (
    !history.some((s) => s.start === start) &&
    !write(
      "sessions",
      [
        {
          start,
          duration,
          game: read("game", ""),
          key: read("session-key", ""),
        },
        ...history,
      ].slice(0, 100),
    )
  )
    return;
  write("start", 0);
  write("session-key", "");
  try {
    localStorage.removeItem("auto-game");
  } catch {
    warn();
  }
}
