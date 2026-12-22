import test from "node:test";
import assert from "node:assert/strict";
import { effectConfig, fxDefault } from "../src/analysis99.ts";
import { diagnose } from "../src/sessionAnalysis.ts";
const item = {
  kind: "Text",
  visible: true,
  x: 10,
  y: 15,
  scale: 100,
  opacity: 80,
  color: "#88ffcc",
  text: "Hello",
};
test("old wallpaper files load without layers", () => {
  const { layers, ...old } = fxDefault;
  assert.deepEqual(effectConfig(old), fxDefault);
});
test("scene layer bounds, order and data-only imports", () => {
  const read = (layers) => effectConfig({ ...fxDefault, layers }).layers;
  assert.deepEqual(
    read([
      { ...item, url: "file:///ignored" },
      { ...item, kind: "Meter" },
    ]),
    [item, { ...item, kind: "Meter" }],
  );
  for (const obj of [
    { scale: 201 },
    { text: "a".repeat(81) },
    { x: -1 },
    { opacity: 110 },
    { visible: 1 },
    { kind: "Script" },
    { color: "invalid" },
  ])
    assert.throws(() => read([{ ...item, ...obj }]));
  assert.throws(() => read(Array(9).fill(item)));
  assert.throws(() => read(null));
});
const run = (start, low, key = "one") => ({
  start,
  game: "Example",
  key,
  stats: { avg: 100, low },
});
test("compare at most five earlier valid runs with matching game IDs", () => {
  const current = run(10, 55);
  const rows = [
    run(2, 30),
    run(6, 80),
    run(5, 72),
    run(3, 60),
    run(8, 90),
    run(7, 70),
    run(11, 10),
    run(9, 20, "two"),
    run(9, null),
    current,
  ];
  const result = diagnose(current, rows, 90);
  assert.equal(result.count, 5);
  assert.equal(result.median, 72);
  assert.equal(result.delta, -24);
  assert.deepEqual(result.signals, ["dips", "regression"]);
});
test("name fallback, even median, missing data and sensor thresholds", () => {
  const current = run(8, 90, "");
  current.stats = { ...current.stats, cpu: 93, gpu: 98, peak: 89 };
  const rows = [run(1, 80, ""), { ...run(2, 90, ""), game: " example " }];
  const result = diagnose(current, rows, 89);
  assert.equal(result.median, 85);
  assert.deepEqual(result.signals, ["heat", "gpu", "cpu"]);
  assert.equal(diagnose({ ...current, game: "" }, rows, 90).count, 0);
  assert.equal(diagnose(run(5, null, ""), rows, 90).delta, null);
  assert.equal(diagnose(current, [run(1, 0, "")], 90).delta, null);
});
