type Reading = {
  avg?: number;
  low?: number;
  peak?: number;
  gpu?: number;
  cpu?: number;
  long?: number;
};
type Run = { start: number; key?: string; game: string; stats?: Reading };
export function diagnose(current: Run, runs: Run[], limit: number) {
  const v = current.stats || {};
  const usable = (s: Reading) =>
    Number.isFinite(s.avg) &&
    s.avg! > 0 &&
    Number.isFinite(s.low) &&
    s.low! >= 0;
  const prior = runs
    .filter(
      (r) =>
        r.start < current.start &&
        (current.key
          ? r.key === current.key
          : !r.key &&
            !!current.game.trim() &&
            r.game.trim().toLowerCase() ===
              current.game.trim().toLowerCase()) &&
        usable(r.stats || {}),
    )
    .sort((a, b) => b.start - a.start)
    .slice(0, 5);
  const baseline = prior.map((r) => r.stats!.low!).sort((a, b) => a - b),
    mid = Math.floor(baseline.length / 2);
  const median = baseline.length
    ? (baseline[mid] + baseline[Math.floor((baseline.length - 1) / 2)]) / 2
    : null;
  const delta =
    median && usable(v) ? Math.round(100 * (v.low! / median - 1)) : null;
  const signals: string[] = [];
  if ((v.peak ?? 0) >= limit) signals.push("heat");
  if ((v.gpu ?? 0) >= 95) signals.push("gpu");
  if ((v.cpu ?? 0) >= 90) signals.push("cpu");
  if ((usable(v) && v.low! < v.avg! * 0.65) || (v.long ?? 0) > 0)
    signals.push("dips");
  if (delta != null && delta <= -10) signals.push("regression");
  return { median, count: prior.length, delta, signals, measured: usable(v) };
}
