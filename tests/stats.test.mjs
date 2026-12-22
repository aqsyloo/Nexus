import test from "node:test";
import assert from "node:assert/strict";
import { network, period, localDay } from "../src/stats.ts";
test("jitter compares consecutive replies and counts missing replies separately", () => {
  assert.deepEqual(network([]), { avg: null, loss: null, jitter: null });
  assert.deepEqual(network([0, null, 30, 10]), {
    avg: 40 / 3,
    loss: 25,
    jitter: 20,
  });
  assert.deepEqual(network([null, null]), {
    avg: null,
    loss: 100,
    jitter: null,
  });
});
test("a session crossing midnight contributes only time in the selected window", () => {
  const end = new Date(2026, 1, 7, 0, 20);
  assert.equal(localDay(end), "2026-02-07");
  const session = { game: "Test", start: +end - 1800000, duration: "01:00:00" };
  assert.deepEqual(period([session], 1, +end), [["Test", 1200000]]);
  assert.deepEqual(period([session], 7, +end), [["Test", 1800000]]);
});
