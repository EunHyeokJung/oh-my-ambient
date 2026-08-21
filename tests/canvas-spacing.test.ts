import assert from "node:assert/strict";
import test from "node:test";
import {
  CANVAS_SPACING_PRESETS,
  canvasSpacingInsets,
  createCanvasSpacingCollection,
  sanitizeCanvasSpacing,
} from "../components/canvasSpacing.ts";

test("canvas spacing ships compact, balanced, and spacious presets", () => {
  assert.deepEqual(CANVAS_SPACING_PRESETS.compact, { top: 0, right: 0, bottom: 0, left: 0 });
  assert.deepEqual(CANVAS_SPACING_PRESETS.balanced, { top: 2, right: 2, bottom: 2, left: 2 });
  assert.deepEqual(CANVAS_SPACING_PRESETS.spacious, { top: 5, right: 5, bottom: 5, left: 5 });
});

test("canvas spacing sanitizes corrupt values and clamps each edge", () => {
  assert.deepEqual(sanitizeCanvasSpacing({ top: -4, right: 99, bottom: 2.26, left: Number.NaN }), {
    top: 0,
    right: 12,
    bottom: 2.3,
    left: 0,
  });
});

test("responsive layout modes keep independent spacing preferences", () => {
  const collection = createCanvasSpacingCollection({
    wide: { top: 1, right: 2, bottom: 3, left: 4 },
    compact: { top: 5, right: 6, bottom: 7, left: 8 },
  });
  assert.deepEqual(collection.wide, { top: 1, right: 2, bottom: 3, left: 4 });
  assert.deepEqual(collection.compact, { top: 5, right: 6, bottom: 7, left: 8 });
  assert.deepEqual(collection.mobile, CANVAS_SPACING_PRESETS.compact);
});

test("percentage spacing converts to responsive pixel insets", () => {
  assert.deepEqual(
    canvasSpacingInsets({ top: 10, right: 5, bottom: 2, left: 1 }, 1200, 800),
    { top: 80, right: 60, bottom: 16, left: 12 },
  );
});
