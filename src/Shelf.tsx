import React, { useEffect, useState } from "react";
import { locale, t } from "./locale";
import { langText as l } from "./Extras";
import { Gamepad2 } from "lucide-react";
type Played = { game: string; key?: string; start: number; duration: string };
type Totals = { total: number; last: number; days: Record<string, number> };
export function playtime(sessions: Played[]) {
  const db: Record<string, Totals> = JSON.parse(
    localStorage.getItem("library-hours") || "{}",
  );
  const seen = new Set<number>(
    JSON.parse(localStorage.getItem("counted-sessions") || "[]"),
  );
  const cutoff = new Date();
  cutoff.setDate(cutoff.getDate() - 29);
  cutoff.setHours(0, 0, 0, 0);
  let changed = false;
  for (const s of sessions) {
    if (seen.has(s.start) || (!s.key && !s.game)) continue;
    const id = s.key || "title:" + s.game;
    const entry = (db[id] ??= { total: 0, last: 0, days: {} });
    const length =
      s.duration.split(":").reduce((v, n) => 60 * v + Number(n), 0) * 1000;
    entry.total += length;
    entry.last = Math.max(entry.last, s.start);
    const end = Math.min(Date.now(), s.start + length);
    for (let cursor = Math.max(+cutoff, s.start); cursor < end;) {
      const day = new Date(cursor);
      day.setHours(0, 0, 0, 0);
      const key = String(+day);
      day.setDate(day.getDate() + 1);
      const until = Math.min(end, +day);
      entry.days[key] = (entry.days[key] || 0) + until - cursor;
      cursor = until;
    }
    seen.add(s.start);
    changed = true;
  }
  if (changed) {
    for (const entry of Object.values(db))
      for (const day of Object.keys(entry.days))
        if (+day < +cutoff) delete entry.days[day];
    localStorage.setItem("library-hours", JSON.stringify(db));
    localStorage.setItem(
      "counted-sessions",
      JSON.stringify([...seen].slice(-2000)),
    );
  }
  return db;
}
export function summary(
  data: Record<string, Totals>,
  id: string,
  title: string,
) {
  const entries = [data[id], data["title:" + title]].filter(Boolean);
  const sum = (days?: number) => {
    const from = new Date();
    from.setHours(0, 0, 0, 0);
    from.setDate(from.getDate() - (days || 1) + 1);
    const ms = entries.reduce(
      (a, e) =>
        a +
        (days
          ? Object.entries(e.days).reduce(
              (n, [d, v]) => n + (+d >= +from ? v : 0),
              0,
            )
          : e.total),
      0,
    );
    return (
      Math.floor(ms / 3600000) +
      " " +
      t("ч") +
      " " +
      (Math.floor(ms / 60000) % 60) +
      " " +
      t("мин")
    );
  };
  return { last: Math.max(0, ...entries.map((e) => e.last)), sum };
}
export function Cover({
  name,
  id,
  enabled,
  image,
}: {
  name: string;
  id?: number;
  enabled: boolean;
  image?: string;
}) {
  const [failed, fail] = useState(false);
  const src =
    image ||
    (id && enabled
      ? "https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/" +
        id +
        "/header.jpg"
      : "");
  useEffect(() => fail(false), [src]);
  const hue = Array.from(name).reduce(
    (x, c) => (x * 37 + c.charCodeAt(0)) % 360,
    194,
  );
  return (
    <div className="gameArt" style={{ "--h": hue } as React.CSSProperties}>
      <Gamepad2 />
      <strong>{name.slice(0, 2).toUpperCase()}</strong>
      {src && !failed && (
        <img
          alt=""
          referrerPolicy="no-referrer"
          loading="lazy"
          src={src}
          onError={() => fail(true)}
        />
      )}
    </div>
  );
}
export function TotalsPanel({ stats }: { stats: ReturnType<typeof summary> }) {
  return (
    <>
      <div className="playTotals">
        {[
          l("7 дней", "7 days"),
          l("30 дней", "30 days"),
          l("Всё время", "All time"),
        ].map((v, i) => (
          <div key={i}>
            {v}
            <b>{stats.sum([7, 30, undefined][i])}</b>
          </div>
        ))}
      </div>
      {stats.last > 0 && (
        <p>
          {l("Последняя сессия", "Last session")} ·{" "}
          {new Date(stats.last).toLocaleString(locale)}
        </p>
      )}
    </>
  );
}
export async function thumbnail(file: File) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 10000000
  )
    throw Error();
  const image = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = 460;
  canvas.height = 215;
  const ratio = Math.max(460 / image.width, 215 / image.height),
    w = image.width * ratio,
    h = image.height * ratio;
  canvas.getContext("2d")!.drawImage(image, (460 - w) / 2, (215 - h) / 2, w, h);
  image.close();
  return canvas.toDataURL("image/jpeg", 0.79);
}
