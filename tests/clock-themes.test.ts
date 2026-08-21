import assert from "node:assert/strict";
import test from "node:test";
import {
  ANALOG_CLOCK_THEMES,
  DIGITAL_CLOCK_THEMES,
  clockLayoutFor,
  clockThemesFor,
  defaultClockTheme,
  sanitizeClockTheme,
} from "../components/clockThemes.ts";

test("ships ten distinct styles for each clock type", () => {
  assert.equal(ANALOG_CLOCK_THEMES.length, 10);
  assert.equal(DIGITAL_CLOCK_THEMES.length, 10);
  assert.equal(new Set([...ANALOG_CLOCK_THEMES, ...DIGITAL_CLOCK_THEMES].map((theme) => theme.id)).size, 20);
  assert.equal(new Set(ANALOG_CLOCK_THEMES.map((theme) => theme.layout)).size, 10);
  assert.equal(new Set(DIGITAL_CLOCK_THEMES.map((theme) => theme.layout)).size, 10);
  assert.equal(clockThemesFor("clock"), ANALOG_CLOCK_THEMES);
  assert.equal(clockThemesFor("digitalClock"), DIGITAL_CLOCK_THEMES);
});

test("clock presets resolve to structurally different face layouts", () => {
  assert.equal(clockLayoutFor("clock", "analog-classic"), "numeral");
  assert.equal(clockLayoutFor("clock", "analog-ivory"), "roman");
  assert.equal(clockLayoutFor("clock", "analog-forest"), "bauhaus");
  assert.equal(clockLayoutFor("clock", "analog-mono"), "square");
  assert.equal(clockLayoutFor("digitalClock", "digital-flip"), "flip");
  assert.equal(clockLayoutFor("digitalClock", "digital-glass"), "radial");
  assert.equal(clockLayoutFor("digitalClock", "digital-aurora"), "word");
});

test("clock theme preferences safely fall back by clock type", () => {
  assert.equal(defaultClockTheme("clock"), "analog-classic");
  assert.equal(defaultClockTheme("digitalClock"), "digital-clean");
  assert.equal(sanitizeClockTheme("clock", "analog-neon"), "analog-neon");
  assert.equal(sanitizeClockTheme("clock", "analog-ocean"), "analog-ocean");
  assert.equal(sanitizeClockTheme("digitalClock", "digital-terminal"), "digital-terminal");
  assert.equal(sanitizeClockTheme("digitalClock", "digital-aurora"), "digital-aurora");
  assert.equal(sanitizeClockTheme("clock", "digital-neon"), "analog-classic");
  assert.equal(sanitizeClockTheme("digitalClock", "invalid"), "digital-clean");
});
