import test, { beforeEach } from "node:test";
import assert from "node:assert/strict";
import { read, write, recoverSession, validSession } from "../src/persist.ts";
const data = new Map();
globalThis.window = new EventTarget();
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => data.set(k, v),
    removeItem: (k) => data.delete(k),
  },
  configurable: true,
});
beforeEach(() => data.clear());
test("corrupt preferences use a fallback without losing the original", () => {
  data.set("sessions", "bad");
  assert.deepEqual(read("sessions", []), []);
  assert.equal(data.get("recovery:sessions"), "bad");
  write("interval", 0);
  assert.equal(read("interval", 2), 2);
  write("sample-periods", [0]);
  assert.equal(read("sample-periods", [1, 2]).length, 2);
});
test("validate backup times, stats and game keys", () => {
  const s = { start: 1710000000000, game: "Demo", duration: "127:59:59" };
  assert.ok(validSession(s));
  assert.ok(validSession({ ...s, key: "steam:123", stats: { avg: 60 } }));
  for (const fields of [
    { start: -1 },
    { duration: "00:60:00" },
    { key: "constructor" },
    { stats: { avg: {} } },
  ])
    assert.equal(validSession({ ...s, ...fields }), false);
});
test("a stopped application does not contribute idle time to sessions", () => {
  const start = Date.now() - 86400000;
  for (const [k, v] of Object.entries({
    start,
    game: "Demo",
    "session-key": "steam:123",
    "last-active": start + 125000,
  }))
    write(k, v);
  recoverSession(Date.now());
  recoverSession(Date.now());
  assert.deepEqual(read("sessions", []), [
    { game: "Demo", key: "steam:123", duration: "00:02:05", start },
  ]);
  assert.equal(read("start", 1), 0);
});
test("legacy timers and stale checkpoints are not discarded", () => {
  const start = Date.now() - 500;
  write("start", start);
  write("last-active", start - 1);
  recoverSession(Date.now());
  assert.equal(read("start", 0), start);
});
test("failed writes report an error without throwing", () => {
  const start = Date.now() - 15000;
  write("start", start);
  write("last-active", start + 14000);
  const save = localStorage.setItem;
  try {
    localStorage.setItem = () => {
      throw Error("full");
    };
    assert.equal(write("theme", "OLED"), false);
    recoverSession(Date.now());
    assert.equal(read("start", 0), start);
  } finally {
    localStorage.setItem = save;
  }
  recoverSession(Date.now());
  assert.equal(read("sessions", [])[0].duration, "00:00:14");
});
test("valid settings survive a reload while malformed nested values are rejected", () => {
  const periods = [1, 0, 5, 2, 60, 30, 20];
  write("sample-periods", periods);
  assert.deepEqual(read("sample-periods", []), periods);
  write("library-hours", { test: { total: 0, last: 1, days: { 1: "bad" } } });
  assert.deepEqual(read("library-hours", {}), {});
  write("session-key", "__proto__");
  assert.equal(read("session-key", ""), "");
});
