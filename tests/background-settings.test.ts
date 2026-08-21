import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_BACKGROUND_SETTINGS,
  GRADIENT_PRESETS,
  SOLID_PRESETS,
  backgroundToCSS,
  hexToHSV,
  hsvToHex,
  sanitizeBackgroundSettings,
} from "../components/backgroundSettings.ts";

test("ships four gradient and six solid background presets", () => {
  assert.equal(GRADIENT_PRESETS.length, 4);
  assert.equal(SOLID_PRESETS.length, 6);
  assert.equal(GRADIENT_PRESETS[0].id, "forest");
  assert.equal(SOLID_PRESETS.some((preset) => preset.id === "white"), true);
  assert.equal(SOLID_PRESETS.some((preset) => preset.id === "grey"), true);
  assert.equal(SOLID_PRESETS.some((preset) => preset.id === "dark"), true);
});

test("invalid persisted background values safely use defaults", () => {
  const result = sanitizeBackgroundSettings({
    mode: "unknown",
    gradient: { start: "red", glow: null, end: "#12345Z", angle: 999 },
    solid: "transparent",
  });
  assert.deepEqual(result, { ...DEFAULT_BACKGROUND_SETTINGS, gradient: { ...DEFAULT_BACKGROUND_SETTINGS.gradient, angle: 360 } });
});

test("background CSS supports gradient and solid modes", () => {
  const gradient = backgroundToCSS(DEFAULT_BACKGROUND_SETTINGS);
  assert.match(gradient, /radial-gradient/);
  assert.match(gradient, /linear-gradient\(145deg/);

  const solid = backgroundToCSS({ ...DEFAULT_BACKGROUND_SETTINGS, mode: "solid", solid: "#F3F4F6" });
  assert.equal(solid, "#F3F4F6");
});

test("custom picker HSV conversion round-trips representative colors", () => {
  const channels = (color: string) => [1, 3, 5].map((start) => Number.parseInt(color.slice(start, start + 2), 16));
  for (const color of ["#FF0000", "#30D158", "#0A84FF", "#AF52DE", "#17181C"]) {
    const expected = channels(color);
    const actual = channels(hsvToHex(hexToHSV(color)));
    assert.ok(actual.every((channel, index) => Math.abs(channel - expected[index]) <= 1));
  }
});
