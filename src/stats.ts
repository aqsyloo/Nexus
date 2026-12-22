export function network(samples: (number | null)[]) {
  const good = samples.filter((v): v is number => v !== null);
  const avg = (a: number[]) =>
    a.length ? a.reduce((a, b) => a + b, 0) / a.length : null;
  const delta = samples.flatMap((v, i) =>
    v != null && samples[i - 1] != null ? [Math.abs(v - samples[i - 1]!)] : [],
  );
  return {
    avg: avg(good),
    jitter: avg(delta),
    loss: samples.length ? 100 * (1 - good.length / samples.length) : null,
  };
}
export function localDay(d: Date) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function period(sessions: any[], days: number, now: number) {
  const min = new Date(now);
  min.setHours(0, 0, 0, 0);
  min.setDate(min.getDate() - days + 1);
  const totals = new Map<string, number>();
  for (const s of sessions) {
    const length =
      s.duration
        .split(":")
        .reduce((n: number, t: string) => 60 * n + Number(t), 0) * 1000;
    const ms = Math.min(now, s.start + length) - Math.max(+min, s.start);
    if (ms > 0) totals.set(s.game, (totals.get(s.game) || 0) + ms);
  }
  return [...totals].sort((a, b) => b[1] - a[1]);
}
