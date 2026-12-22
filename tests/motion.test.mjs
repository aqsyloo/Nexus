import test from "node:test";
import assert from "node:assert/strict";
import { landscapes, nextFrame, rates } from "../src/motion.ts";
import { validGlass, glass } from "../src/glassPrefs.ts";
import { read } from "../src/persist.ts";
test("15 unique scenes also work in Overview", () => {
  assert.equal(new Set(landscapes).size, 15);
  for (const hero of landscapes) assert.ok(validGlass({ ...glass, hero }));
});
test("wallpaper frame budgets across common refresh rates", () => {
  for (const hz of [60, 75, 120, 144, 240])
    for (const fps of rates) {
      let deadline = 0,
        frames = 0;
      for (let i = 0; i < 10 * hz; i++) {
        const due = nextFrame(1000 + (i * 1000) / hz, deadline, fps);
        if (due !== null) {
          frames++;
          deadline = due;
        }
      }
      assert.ok(
        Math.abs(frames - Math.min(hz, fps) * 10) <= 1,
        JSON.stringify({ hz, fps, frames }),
      );
    }
  assert.ok(nextFrame(10000, 1, 60) > 10000);
});
for (const fps of rates)
  test(fps + " FPS persists on restart", () => {
    const value = { fps, speed: 1, game: true, battery: true, full: true };
    Object.defineProperty(globalThis, "localStorage", {
      value: { getItem: () => JSON.stringify(value) },
      configurable: true,
    });
    assert.deepEqual(read("engine", {}), value);
  });
