import test from "node:test";
import assert from "node:assert/strict";
import { newerVersion } from "../src/versions.ts";
import { valid } from "../src/persist.ts";
test("RC checks are numeric and stay on the same release line", () => {
  const now = "1.0.0-rc.2";
  assert.equal(newerVersion(now, "1.0.0-rc.10"), true);
  for (const other of [
    now,
    "error",
    "0.9.9",
    "1.0.0-rc.1",
    "1.0.0-rc.02",
    "1.0.0-beta.3",
    "1.0.0",
    "1.1.0-rc.3",
    "1.0.0-rc.1.exe",
  ])
    assert.equal(newerVersion(now, other), false);
  assert.equal(newerVersion("0.9.9", "1.0.0"), true);
  assert.equal(newerVersion("0.9.9", now), false);
});
test("release cache rejects older channel data", () => {
  assert.equal(valid("rc-release-check", [123, "1.0.0-rc.1"], []), true);
  assert.equal(valid("rc-release-check", [123, "0.9.9"], []), false);
});
