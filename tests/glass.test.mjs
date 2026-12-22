import test from "node:test";
import assert from "node:assert/strict";
import {
  glass,
  sidebar,
  validSidebar,
  decodeTheme,
} from "../src/glassPrefs.ts";
const theme = { version: 1, theme: "Aurora", accent: "#72e6c1", glass };
test("themes import visual preferences only", () => {
  const value = decodeTheme(
    JSON.stringify({
      ...theme,
      wall: "user.jpg",
      glass: { ...glass, path: "C:/private" },
    }),
  );
  assert.deepEqual(value, { glass, theme: theme.theme, accent: theme.accent });
});
test("invalid styles cannot reach CSS", () => {
  for (const bad of [
    { accent: "url(remote)" },
    { version: 2 },
    { theme: "none" },
    { glass: { ...glass, radius: -1 } },
    { glass: { ...glass, speed: 0 } },
  ])
    assert.throws(() => decodeTheme(JSON.stringify({ ...theme, ...bad })));
});
test("sidebar requires every movable tab once and keeps settings accessible", () => {
  assert.ok(validSidebar(sidebar));
  for (const bad of [
    { order: [] },
    { order: [...sidebar.order, 7] },
    { hidden: [5] },
    { pins: [67] },
  ])
    assert.equal(validSidebar({ ...sidebar, ...bad }), false);
});
