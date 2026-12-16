import assert from "node:assert/strict";
import test from "node:test";
import { creatorLayoutFor } from "../components/creatorPreset.ts";
import { fitsGrid, measureGrid, previewDrop, projectGesture, sameLayout } from "../components/widgetGesture.ts";
import { appendWidgetLayout, GRID_COLUMNS, hasCollision, rectsOverlap, resolveLayout, sanitizeLayout } from "../components/widgetLayout.ts";

const spacing = { left: 3, top: 4, right: 6, bottom: 2 };

for (const mode of ["wide", "compact", "mobile"] as const) {
  const layout = creatorLayoutFor(mode);
  const columns = GRID_COLUMNS[mode];
  const grid = measureGrid(layout, columns, mode === "mobile" ? 365 : 1210, 720, 14, spacing);
  const first = layout[0];

  test(`${mode}: matching cells reuse a preview, even after fractional pointer movement`, () => {
    const a = projectGesture(first, "move", grid, 0, 1.7 * grid.unit);
    const b = projectGesture(first, "move", grid, 0, 2.3 * grid.unit);
    assert.equal(a.y, 1.7);
    const preview = previewDrop(layout, first, a, columns, []);
    assert.equal(previewDrop(layout, first, b, columns, [], preview), preview);
    assert.equal(sameLayout(layout, preview.layout), false);
    assert.ok(fitsGrid(layout, grid));
    for (const item of layout) {
      for (const kind of ["move", "resize"] as const) {
        for (const delta of [-1e5, 1e5]) {
          const rect = projectGesture(item, kind, grid, delta, delta);
          assert.ok(fitsGrid([rect], grid));
          if (item.id === "ram") assert.equal(rect.w, rect.h);
        }
      }
    }
  });

  test(`${mode}: a blocked drop preserves pins and the starting layout`, () => {
    const pin = layout[1];
    const preview = previewDrop(layout, first, { ...first, x: pin.x, y: pin.y }, columns, [pin.id]);
    assert.equal(preview.blocked, true);
    assert.equal(preview.layout, layout);
    const extra = appendWidgetLayout(layout, "network--two", "network", mode);
    const fitted = measureGrid(extra, columns, mode === "mobile" ? 365 : 1210, 720, 14, spacing, grid);
    assert.ok(fitsGrid(extra, fitted));
  });

  test(`${mode}: swapping dissimilar widgets keeps sizes and unrelated positions`, () => {
    const destination = layout.find((item) => item.id === "weather")!;
    const target = { ...first, x: destination.x, y: destination.y };
    const next = resolveLayout(layout, target, columns);
    const reversed = resolveLayout([...layout].reverse(), target, columns);
    assert.deepEqual(next, reversed.reverse());
    assert.ok(!hasCollision(next));
    for (const [index, item] of layout.entries()) {
      assert.equal(next[index].w, item.w);
      assert.equal(next[index].h, item.h);
      if (item !== first && !rectsOverlap(item, target)) assert.deepEqual(next[index], item);
    }
  });

  test(`${mode}: repeated moves preserve a valid, reloadable layout`, () => {
    let current = layout;
    for (let n = 0; n < 150; n++) {
      const item = current[n % current.length];
      const next = resolveLayout(current, { ...item, x: n * 7 % columns, y: n * 11 % 24 }, columns, ["date", "timer"]);
      assert.equal(hasCollision(next), false);
      assert.deepEqual(next, sanitizeLayout(next, mode, layout.map(({ id }) => id)));
      current = next;
    }
  });
}

test("a packed layout swaps to the equal-sized cell under the pointer", () => {
  const layout = creatorLayoutFor("wide");
  const grid = measureGrid(layout, 36, 1360, 776, 20, spacing);
  const drop = previewDrop(layout, layout[0], { ...layout[0], y: 4 }, 36, [], undefined, grid);
  assert.equal(drop.target.y, 7);
  assert.equal(drop.layout.find(item => item.id === "date")?.y, 0);
  assert.ok(fitsGrid(drop.layout, grid));
});
