import { canvasSpacingInsets, type CanvasSpacing } from "./canvasSpacing.ts";
import {
  centeredLayoutOffset,
  fittedRowHeight,
  minimumSize,
  rectsOverlap,
  resolveLayout,
  snapRect,
  widgetTypeFromId,
  type GridRect,
  type WidgetLayoutItem,
} from "./widgetLayout.ts";

export type GestureKind = "move" | "resize";
export const DRAG_START_PX = 5;
export const LONG_PRESS_MS = 1000;

export type CanvasGrid = {
  unit: number;
  offsetX: number;
  offsetY: number;
  gutter: number;
  columns: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
  key: string;
};

export function fitsGrid(layout: readonly GridRect[], grid: CanvasGrid) {
  return layout.every(({ x, y, w, h }) =>
    x >= grid.left && x + w <= grid.right && y >= grid.top && y + h <= grid.bottom);
}

// Read the committed layout only. The preview may extend to another row,
// but changing the scale under a held pointer makes it drift off the widget.
export function measureGrid(
  layout: readonly GridRect[], columns: number, width: number, height: number,
  gutter: number, spacing: CanvasSpacing, pinnedGrid?: CanvasGrid | null,
): CanvasGrid {
  const { left, top, right, bottom } = canvasSpacingInsets(spacing, width, height);
  const key = [columns, width, height, gutter, left, top, right, bottom].join(":");
  if (pinnedGrid?.key === key && fitsGrid(layout, pinnedGrid)) return pinnedGrid;
  const innerWidth = Math.max(1, width - left - right);
  const innerHeight = Math.max(1, height - top - bottom);
  const rows = Math.max(1, ...layout.map((item) => item.y + item.h));
  const unit = Math.min(innerWidth / columns, fittedRowHeight(innerHeight, rows, gutter));
  const offset = centeredLayoutOffset(layout, unit, gutter, innerWidth, innerHeight);
  // Centering a partial layout can put the logical origin outside the canvas.
  // Round away floating point noise at exact cell boundaries.
  const epsilon = 1e-6;
  return {
    unit, offsetX: left + offset.x, offsetY: top + offset.y, key, columns, gutter,
    left: Math.max(0, Math.ceil(-offset.x / unit - epsilon)),
    top: Math.max(0, Math.ceil(-offset.y / unit - epsilon)),
    right: Math.min(columns, Math.floor((innerWidth + gutter - offset.x) / unit + epsilon)),
    bottom: Math.floor((innerHeight + gutter - offset.y) / unit + epsilon),
  };
}

export function projectGesture(
  origin: WidgetLayoutItem, kind: GestureKind, grid: CanvasGrid, dx: number, dy: number,
): GridRect {
  const { x, y, w, h } = origin;
  const horizontal = dx / grid.unit;
  const vertical = dy / grid.unit;
  if (kind === "move") {
    return {
      x: Math.max(grid.left, Math.min(grid.right - w, x + horizontal)),
      y: Math.max(grid.top, Math.min(grid.bottom - h, y + vertical)),
      w, h,
    };
  }

  const minimum = minimumSize(origin.id);
  if (widgetTypeFromId(origin.id) === "ram") {
    const delta = Math.abs(horizontal) >= Math.abs(vertical) ? horizontal : vertical;
    const size = Math.max(minimum.w, Math.min(grid.right - x, grid.bottom - y, w + delta));
    return { x, y, w: size, h: size };
  }
  return {
    x, y,
    w: Math.max(minimum.w, Math.min(grid.right - x, w + horizontal)),
    h: Math.max(minimum.h, Math.min(grid.bottom - y, h + vertical)),
  };
}

export function sameRect(a: GridRect, b: GridRect) {
  return a.x === b.x && a.y === b.y && a.w === b.w && a.h === b.h;
}

export function sameLayout(a: WidgetLayoutItem[], b: WidgetLayoutItem[]) {
  return a.length === b.length && a.every((item, i) => item.id === b[i].id && sameRect(item, b[i]));
}

export type DropPreview = {
  snapped: WidgetLayoutItem;
  target: WidgetLayoutItem;
  layout: WidgetLayoutItem[];
  blocked: boolean;
};

export function previewDrop(
  layout: WidgetLayoutItem[], origin: WidgetLayoutItem, rect: GridRect, columns: number,
  pins: readonly string[], previous?: DropPreview, dragGrid?: CanvasGrid,
): DropPreview {
  const snapped = { id: origin.id, ...snapRect(rect, origin.id, columns) };
  if (previous && previous.snapped.id === origin.id && sameRect(previous.snapped, snapped)) return previous;
  const blocked = pins.includes(origin.id) ||
    layout.some((item) => pins.includes(item.id) && rectsOverlap(item, snapped));
  if (blocked || sameRect(snapped, origin)) return { snapped, target: snapped, layout, blocked };

  const next = resolveLayout(layout, snapped, columns, pins);
  if (dragGrid && !fitsGrid(next, dragGrid)) {
    // On a packed grid a partial overlap can otherwise push a neighbor
    // off screen and shrink the entire board. Offer a direct swap when
    // the dragged center is over a tile of the same size.
    const cx = snapped.x + snapped.w / 2;
    const cy = snapped.y + snapped.h / 2;
    const slot = layout.find((item) => item.w === snapped.w && item.h === snapped.h &&
      cx >= item.x && cx < item.x + item.w && cy >= item.y && cy < item.y + item.h);
    if (slot) {
      const target = { ...snapped, x: slot.x, y: slot.y };
      return { snapped, target, layout: slot === origin ? layout : resolveLayout(layout, target, columns, pins), blocked };
    }
  }
  return { snapped, target: snapped, layout: next, blocked };
}
