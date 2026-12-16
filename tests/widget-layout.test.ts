import assert from "node:assert/strict";
import test from "node:test";
import {
  GRID_COLUMNS,
  appendWidgetLayout,
  autoArrangeLayout,
  centeredLayoutOffset,
  fittedRowHeight,
  getDefaultLayout,
  hasCollision,
  randomizeLayout,
  resolveLayout,
  sanitizeLayout,
  widgetTypeFromId,
  type LayoutMode,
} from "../components/widgetLayout.ts";

const modes: LayoutMode[] = ["wide", "compact", "mobile"];

test("default layouts contain every widget without overlap", () => {
  for (const mode of modes) {
    const layout = getDefaultLayout(mode);
    assert.equal(layout.length, 8);
    assert.equal(hasCollision(layout), false);
    for (const item of layout) {
      assert.ok(item.x >= 0);
      assert.ok(item.x + item.w <= GRID_COLUMNS[mode]);
      if (item.id === "weather" || item.id === "music") assert.equal(item.w, item.h * 2);
      else assert.equal(item.w, item.h);
    }
  }
});

test("dragging onto a widget swaps into the vacated area", () => {
  for (const mode of modes) {
    const layout = getDefaultLayout(mode);
    const clock = layout.find((item) => item.id === "clock")!;
    const stock = layout.find((item) => item.id === "stock")!;
    const moved = resolveLayout(layout, { ...clock, x: stock.x, y: stock.y }, GRID_COLUMNS[mode]);
    const nextClock = moved.find((item) => item.id === "clock")!;
    const nextStock = moved.find((item) => item.id === "stock")!;
    assert.equal(hasCollision(moved), false);
    assert.deepEqual({ x: nextClock.x, y: nextClock.y }, { x: stock.x, y: stock.y });
    assert.deepEqual({ x: nextStock.x, y: nextStock.y }, { x: clock.x, y: clock.y });
  }
});

test("resizing reflows colliding widgets and stays inside the grid", () => {
  const layout = getDefaultLayout("wide");
  const clock = layout.find((item) => item.id === "clock")!;
  const resized = resolveLayout(layout, { ...clock, w: 13, h: 18 }, GRID_COLUMNS.wide);
  const nextClock = resized.find((item) => item.id === "clock")!;
  assert.equal(hasCollision(resized), false);
  assert.ok(nextClock.x + nextClock.w <= GRID_COLUMNS.wide);
  assert.equal(resized.length, 8);
});

test("corrupt persisted layouts fall back to safe values", () => {
  for (const mode of modes) {
    const sanitized = sanitizeLayout([
      { id: "clock", x: -500, y: -20, w: 999, h: 0 },
      { id: "unknown", x: 1, y: 1, w: 1, h: 1 },
    ], mode);
    assert.equal(sanitized.length, 8);
    assert.equal(hasCollision(sanitized), false);
    for (const item of sanitized) {
      assert.ok(item.x >= 0);
      assert.ok(item.y >= 0);
      assert.ok(item.x + item.w <= GRID_COLUMNS[mode]);
    }
  }
});

test("persisted RAM layouts are repaired to a square", () => {
  for (const mode of modes) {
    const layout = getDefaultLayout(mode);
    const stretched = layout.map((item) => item.id === "ram" ? { ...item, w: item.w * 2 } : item);
    const repaired = sanitizeLayout(stretched, mode);
    const ram = repaired.find((item) => item.id === "ram")!;
    assert.equal(ram.w, ram.h);
    assert.equal(hasCollision(repaired), false);
  }
});

test("row height fits the complete layout inside the available viewport", () => {
  for (const mode of modes) {
    const layout = getDefaultLayout(mode);
    const rows = Math.max(...layout.map((item) => item.y + item.h));
    for (const availableHeight of [240, 640, 900, 1400]) {
      const gutter = 16;
      const rowHeight = fittedRowHeight(availableHeight, rows, gutter);
      assert.ok(rowHeight * rows - gutter <= availableHeight + 0.001);
      assert.ok(rowHeight > 0);
    }
  }
});

test("a reduced layout is centered with equal outer margins", () => {
  const layout = [
    { x: 2, y: 3, w: 4, h: 4 },
    { x: 6, y: 3, w: 8, h: 4 },
    { x: 2, y: 7, w: 4, h: 4 },
  ];
  const gridUnit = 32;
  const gutter = 12;
  const canvasWidth = 900;
  const canvasHeight = 600;
  const offset = centeredLayoutOffset(layout, gridUnit, gutter, canvasWidth, canvasHeight);
  const left = offset.x + Math.min(...layout.map((item) => item.x)) * gridUnit;
  const right = canvasWidth - (offset.x + Math.max(...layout.map((item) => item.x + item.w)) * gridUnit - gutter);
  const top = offset.y + Math.min(...layout.map((item) => item.y)) * gridUnit;
  const bottom = canvasHeight - (offset.y + Math.max(...layout.map((item) => item.y + item.h)) * gridUnit - gutter);
  assert.ok(Math.abs(left - right) < 0.001);
  assert.ok(Math.abs(top - bottom) < 0.001);
});

test("multiple instances of the same widget are added without overlap", () => {
  for (const mode of modes) {
    const firstId = "cpu--first";
    const secondId = "cpu--second";
    let layout = appendWidgetLayout(getDefaultLayout(mode), firstId, "cpu", mode);
    layout = appendWidgetLayout(layout, secondId, "cpu", mode);
    assert.equal(layout.length, 10);
    assert.equal(hasCollision(layout), false);
    assert.equal(widgetTypeFromId(firstId), "cpu");
    assert.ok(layout.every((item) => item.x + item.w <= GRID_COLUMNS[mode]));

    const restored = sanitizeLayout(layout, mode, layout.map((item) => item.id));
    assert.equal(restored.length, 10);
    assert.equal(hasCollision(restored), false);
  }
});

test("new telemetry, world clock, photo, and timer widgets receive safe preferred layouts", () => {
  const types = ["temperature", "network", "worldClock", "photo", "storage", "timer"] as const;
  for (const mode of modes) {
    let layout = getDefaultLayout(mode);
    for (const type of types) layout = appendWidgetLayout(layout, `${type}--test`, type, mode);
    assert.equal(layout.length, 14);
    assert.equal(hasCollision(layout), false);
    assert.ok(layout.every((item) => item.x >= 0 && item.x + item.w <= GRID_COLUMNS[mode]));
    for (const type of types) assert.equal(widgetTypeFromId(`${type}--test`), type);
  }
});

test("auto arrangement compacts widgets while preserving their sizes", () => {
  for (const mode of modes) {
    const columns = GRID_COLUMNS[mode];
    const original = getDefaultLayout(mode).map((item, index) => ({ ...item, x: 0, y: 40 + index * 10 }));
    const arranged = autoArrangeLayout(original, columns);
    const originalSizes = new Map(original.map((item) => [item.id, { w: item.w, h: item.h }]));

    assert.equal(hasCollision(arranged), false);
    assert.deepEqual(new Set(arranged.map((item) => item.id)), new Set(original.map((item) => item.id)));
    assert.ok(arranged.every((item) => item.x >= 0 && item.y >= 0 && item.x + item.w <= columns));
    assert.ok(Math.max(...arranged.map((item) => item.y + item.h)) < 40);
    for (const item of arranged) assert.deepEqual({ w: item.w, h: item.h }, originalSizes.get(item.id));
  }
});

test("random arrangement changes order without overlap or size changes", () => {
  for (const mode of modes) {
    const columns = GRID_COLUMNS[mode];
    const original = getDefaultLayout(mode);
    const randomized = randomizeLayout(original, columns, () => 0);
    const originalSizes = new Map(original.map((item) => [item.id, { w: item.w, h: item.h }]));

    assert.equal(hasCollision(randomized), false);
    assert.deepEqual(randomized.map((item) => item.id), original.map((item) => item.id));
    assert.notDeepEqual(randomized.map(({ x, y }) => [x, y]), original.map(({ x, y }) => [x, y]));
    assert.ok(randomized.every((item) => item.x >= 0 && item.y >= 0 && item.x + item.w <= columns));
    for (const item of randomized) assert.deepEqual({ w: item.w, h: item.h }, originalSizes.get(item.id));
  }
});

test("pinned widgets keep their exact grid position while neighbors move", () => {
  for (const mode of modes) {
    const columns = GRID_COLUMNS[mode];
    const original = getDefaultLayout(mode);
    const pinned = original.find((item) => item.id === "clock")!;
    const stock = original.find((item) => item.id === "stock")!;
    const moved = resolveLayout(original, { ...stock, x: pinned.x, y: pinned.y }, columns, [pinned.id]);
    const nextPinned = moved.find((item) => item.id === pinned.id)!;

    assert.deepEqual(nextPinned, pinned);
    assert.equal(hasCollision(moved), false);
  }
});

test("a pinned widget cannot be moved or resized by layout resolution", () => {
  const original = getDefaultLayout("wide");
  const pinned = original.find((item) => item.id === "ram")!;
  const attempted = resolveLayout(original, { ...pinned, x: 0, y: 0, w: pinned.w + 4, h: pinned.h + 4 }, GRID_COLUMNS.wide, [pinned.id]);
  assert.deepEqual(attempted, original);
});

test("automatic and random arrangements preserve every pinned rectangle", () => {
  for (const mode of modes) {
    const columns = GRID_COLUMNS[mode];
    const original = getDefaultLayout(mode);
    const pinnedIds = ["clock", "ram"];
    const pinnedBefore = new Map(original.filter((item) => pinnedIds.includes(item.id)).map((item) => [item.id, item]));

    for (const arranged of [
      autoArrangeLayout(original, columns, pinnedIds),
      randomizeLayout(original, columns, () => 0, pinnedIds),
    ]) {
      assert.equal(hasCollision(arranged), false);
      for (const id of pinnedIds) assert.deepEqual(arranged.find((item) => item.id === id), pinnedBefore.get(id));
    }
  }
});
