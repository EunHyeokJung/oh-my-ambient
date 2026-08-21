import assert from "node:assert/strict";
import test from "node:test";
import {
  CREATOR_WIDGET_TYPES,
  creatorLayoutFits,
  creatorLayoutFor,
} from "../components/creatorPreset.ts";
import { GRID_COLUMNS, hasCollision, type LayoutMode } from "../components/widgetLayout.ts";

const modes: LayoutMode[] = ["wide", "compact", "mobile"];

test("creator preset contains the current ten-widget dashboard", () => {
  assert.deepEqual(CREATOR_WIDGET_TYPES, [
    "clock", "weather", "devices", "date", "stock", "music", "cpu", "gpu", "ram", "timer",
  ]);
  assert.equal(new Set(CREATOR_WIDGET_TYPES).size, 10);
});

test("creator layouts are collision-free and responsive", () => {
  for (const mode of modes) {
    const layout = creatorLayoutFor(mode);
    assert.equal(layout.length, CREATOR_WIDGET_TYPES.length);
    assert.equal(hasCollision(layout), false);
    assert.equal(creatorLayoutFits(mode), true);
    assert.deepEqual(new Set(layout.map((item) => item.id)), new Set(CREATOR_WIDGET_TYPES));
    assert.ok(layout.every((item) => item.x + item.w <= GRID_COLUMNS[mode]));
  }
});

test("wide creator layout matches the current MacBook arrangement", () => {
  const layout = creatorLayoutFor("wide");
  const byId = new Map(layout.map((item) => [item.id, item]));
  assert.deepEqual(byId.get("weather"), { id: "weather", x: 7, y: 0, w: 17, h: 7 });
  assert.deepEqual(byId.get("music"), { id: "music", x: 14, y: 7, w: 17, h: 7 });
  assert.deepEqual(byId.get("timer"), { id: "timer", x: 21, y: 14, w: 10, h: 7 });
});
