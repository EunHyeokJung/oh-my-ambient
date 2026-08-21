export const WIDGET_TYPES = [
  "clock",
  "digitalClock",
  "date",
  "stock",
  "weather",
  "music",
  "cpu",
  "gpu",
  "ram",
  "battery",
  "devices",
  "temperature",
  "network",
  "worldClock",
  "photo",
  "storage",
  "timer",
] as const;

export type WidgetType = (typeof WIDGET_TYPES)[number];
export const WIDGET_IDS = ["clock", "stock", "weather", "music", "cpu", "gpu", "ram", "devices"] as const;
export type WidgetId = string;
export type LayoutMode = "wide" | "compact" | "mobile";

export type GridRect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

export type WidgetLayoutItem = GridRect & {
  id: WidgetId;
};

export const GRID_COLUMNS: Record<LayoutMode, number> = {
  wide: 36,
  compact: 24,
  mobile: 12,
};

const MINIMUM_SIZE: Record<WidgetType, Pick<GridRect, "w" | "h">> = {
  clock: { w: 4, h: 4 },
  digitalClock: { w: 4, h: 4 },
  date: { w: 4, h: 4 },
  stock: { w: 4, h: 4 },
  weather: { w: 8, h: 4 },
  music: { w: 8, h: 4 },
  cpu: { w: 4, h: 4 },
  gpu: { w: 4, h: 4 },
  ram: { w: 4, h: 4 },
  battery: { w: 4, h: 4 },
  devices: { w: 4, h: 4 },
  temperature: { w: 4, h: 4 },
  network: { w: 8, h: 4 },
  worldClock: { w: 8, h: 4 },
  photo: { w: 4, h: 4 },
  storage: { w: 4, h: 4 },
  timer: { w: 5, h: 5 },
};

const PREFERRED_SIZE: Record<LayoutMode, Record<WidgetType, Pick<GridRect, "w" | "h">>> = {
  wide: {
    clock: { w: 7, h: 7 },
    digitalClock: { w: 7, h: 7 },
    date: { w: 7, h: 7 },
    stock: { w: 7, h: 7 },
    weather: { w: 14, h: 7 },
    music: { w: 14, h: 7 },
    cpu: { w: 7, h: 7 },
    gpu: { w: 7, h: 7 },
    ram: { w: 7, h: 7 },
    battery: { w: 7, h: 7 },
    devices: { w: 7, h: 7 },
    temperature: { w: 7, h: 7 },
    network: { w: 14, h: 7 },
    worldClock: { w: 14, h: 7 },
    photo: { w: 7, h: 7 },
    storage: { w: 7, h: 7 },
    timer: { w: 7, h: 7 },
  },
  compact: {
    clock: { w: 6, h: 6 },
    digitalClock: { w: 6, h: 6 },
    date: { w: 6, h: 6 },
    stock: { w: 6, h: 6 },
    weather: { w: 12, h: 6 },
    music: { w: 12, h: 6 },
    cpu: { w: 6, h: 6 },
    gpu: { w: 6, h: 6 },
    ram: { w: 6, h: 6 },
    battery: { w: 6, h: 6 },
    devices: { w: 6, h: 6 },
    temperature: { w: 6, h: 6 },
    network: { w: 12, h: 6 },
    worldClock: { w: 12, h: 6 },
    photo: { w: 6, h: 6 },
    storage: { w: 6, h: 6 },
    timer: { w: 6, h: 6 },
  },
  mobile: {
    clock: { w: 6, h: 6 },
    digitalClock: { w: 6, h: 6 },
    date: { w: 6, h: 6 },
    stock: { w: 6, h: 6 },
    weather: { w: 12, h: 6 },
    music: { w: 12, h: 6 },
    cpu: { w: 6, h: 6 },
    gpu: { w: 6, h: 6 },
    ram: { w: 6, h: 6 },
    battery: { w: 6, h: 6 },
    devices: { w: 6, h: 6 },
    temperature: { w: 6, h: 6 },
    network: { w: 12, h: 6 },
    worldClock: { w: 12, h: 6 },
    photo: { w: 6, h: 6 },
    storage: { w: 6, h: 6 },
    timer: { w: 6, h: 6 },
  },
};

const DEFAULT_LAYOUTS: Record<LayoutMode, WidgetLayoutItem[]> = {
  wide: [
    { id: "clock", x: 0, y: 0, w: 7, h: 7 },
    { id: "stock", x: 7, y: 0, w: 7, h: 7 },
    { id: "weather", x: 14, y: 0, w: 14, h: 7 },
    { id: "devices", x: 28, y: 0, w: 7, h: 7 },
    { id: "cpu", x: 0, y: 7, w: 7, h: 7 },
    { id: "gpu", x: 7, y: 7, w: 7, h: 7 },
    { id: "ram", x: 14, y: 7, w: 7, h: 7 },
    { id: "music", x: 21, y: 7, w: 14, h: 7 },
  ],
  compact: [
    { id: "clock", x: 0, y: 0, w: 6, h: 6 },
    { id: "stock", x: 6, y: 0, w: 6, h: 6 },
    { id: "weather", x: 12, y: 0, w: 12, h: 6 },
    { id: "cpu", x: 0, y: 6, w: 6, h: 6 },
    { id: "gpu", x: 6, y: 6, w: 6, h: 6 },
    { id: "ram", x: 12, y: 6, w: 6, h: 6 },
    { id: "devices", x: 18, y: 6, w: 6, h: 6 },
    { id: "music", x: 6, y: 12, w: 12, h: 6 },
  ],
  mobile: [
    { id: "clock", x: 0, y: 0, w: 6, h: 6 },
    { id: "stock", x: 6, y: 0, w: 6, h: 6 },
    { id: "weather", x: 0, y: 6, w: 12, h: 6 },
    { id: "cpu", x: 0, y: 12, w: 6, h: 6 },
    { id: "gpu", x: 6, y: 12, w: 6, h: 6 },
    { id: "ram", x: 0, y: 18, w: 6, h: 6 },
    { id: "devices", x: 6, y: 18, w: 6, h: 6 },
    { id: "music", x: 0, y: 24, w: 12, h: 6 },
  ],
};

export function widgetTypeFromId(id: string): WidgetType | null {
  const prefix = id.split("--", 1)[0];
  return WIDGET_TYPES.includes(prefix as WidgetType) ? prefix as WidgetType : null;
}

export function fittedRowHeight(availableHeight: number, rowCount: number, gutter: number) {
  const safeHeight = Math.max(1, Number.isFinite(availableHeight) ? availableHeight : 1);
  const safeRows = Math.max(1, Number.isFinite(rowCount) ? rowCount : 1);
  const safeGutter = Math.max(0, Number.isFinite(gutter) ? gutter : 0);
  return Math.max(1, Math.min(58, (safeHeight + safeGutter) / safeRows));
}

export function centeredLayoutOffset(
  layout: readonly GridRect[],
  gridUnit: number,
  gutter: number,
  canvasWidth: number,
  canvasHeight: number,
) {
  if (layout.length === 0) return { x: canvasWidth / 2, y: canvasHeight / 2 };
  const minimumLeft = Math.min(...layout.map((item) => item.x));
  const minimumTop = Math.min(...layout.map((item) => item.y));
  const maximumRight = Math.max(...layout.map((item) => item.x + item.w));
  const maximumBottom = Math.max(...layout.map((item) => item.y + item.h));
  const occupiedWidth = Math.max(0, (maximumRight - minimumLeft) * gridUnit - gutter);
  const occupiedHeight = Math.max(0, (maximumBottom - minimumTop) * gridUnit - gutter);
  return {
    x: (canvasWidth - occupiedWidth) / 2 - minimumLeft * gridUnit,
    y: (canvasHeight - occupiedHeight) / 2 - minimumTop * gridUnit,
  };
}

export function getDefaultLayout(mode: LayoutMode): WidgetLayoutItem[] {
  return DEFAULT_LAYOUTS[mode].map((item) => ({ ...item }));
}

export function modeForWidth(width: number): LayoutMode {
  if (width <= 620) return "mobile";
  if (width <= 1100) return "compact";
  return "wide";
}

export function minimumSize(idOrType: WidgetId | WidgetType) {
  const type = WIDGET_TYPES.includes(idOrType as WidgetType)
    ? idOrType as WidgetType
    : widgetTypeFromId(idOrType) ?? "clock";
  return MINIMUM_SIZE[type];
}

export function rectsOverlap(a: GridRect, b: GridRect) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function finiteOr(value: unknown, fallback: number) {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

export function clampRect(rect: GridRect, id: WidgetId, columns: number): GridRect {
  const minimum = minimumSize(id);
  const type = widgetTypeFromId(id);
  let w = Math.min(columns, Math.max(minimum.w, finiteOr(rect.w, minimum.w)));
  let h = Math.max(minimum.h, finiteOr(rect.h, minimum.h));
  if (type === "ram") {
    const size = Math.min(columns, Math.max(minimum.w, minimum.h, Math.min(w, h)));
    w = size;
    h = size;
  }
  return {
    x: Math.max(0, Math.min(columns - w, finiteOr(rect.x, 0))),
    y: Math.max(0, finiteOr(rect.y, 0)),
    w,
    h,
  };
}

export function snapRect(rect: GridRect, id: WidgetId, columns: number): GridRect {
  return clampRect({
    x: Math.round(rect.x),
    y: Math.round(rect.y),
    w: Math.round(rect.w),
    h: Math.round(rect.h),
  }, id, columns);
}

function nearestOpenRect(
  item: WidgetLayoutItem,
  placed: WidgetLayoutItem[],
  columns: number,
  preferred?: Pick<GridRect, "x" | "y">,
) {
  const original = clampRect(item, item.id, columns);
  if (!placed.some((candidate) => rectsOverlap(original, candidate))) return original;

  if (preferred) {
    const preferredRect = clampRect({ ...original, ...preferred }, item.id, columns);
    if (!placed.some((candidate) => rectsOverlap(preferredRect, candidate))) return preferredRect;
  }

  const highestBottom = Math.max(0, ...placed.map((candidate) => candidate.y + candidate.h));
  const searchBottom = Math.max(highestBottom + 40, original.y + 40);
  let best: GridRect | null = null;
  let bestScore = Number.POSITIVE_INFINITY;

  for (let y = 0; y <= searchBottom; y += 1) {
    for (let x = 0; x <= columns - original.w; x += 1) {
      const candidate = { ...original, x, y };
      if (placed.some((placedItem) => rectsOverlap(candidate, placedItem))) continue;
      const score = Math.abs(x - original.x) + Math.abs(y - original.y) * 1.15;
      if (score < bestScore) {
        best = candidate;
        bestScore = score;
      }
    }
  }

  return best ?? { ...original, x: 0, y: highestBottom };
}

export function appendWidgetLayout(
  current: WidgetLayoutItem[],
  id: WidgetId,
  type: WidgetType,
  mode: LayoutMode,
) {
  const preferred = PREFERRED_SIZE[mode][type];
  const item = { id, x: 0, y: 0, ...preferred };
  const rect = nearestOpenRect(item, current, GRID_COLUMNS[mode]);
  return [...current, { id, ...rect }];
}

export function resolveLayout(
  current: WidgetLayoutItem[],
  moved: WidgetLayoutItem,
  columns: number,
  pinnedIds: readonly string[] = [],
): WidgetLayoutItem[] {
  const pinned = new Set(pinnedIds);
  if (pinned.has(moved.id)) return current.map((item) => ({ ...item }));
  const normalizedMoved = { ...snapRect(moved, moved.id, columns), id: moved.id };
  const vacated = current.find((item) => item.id === moved.id);
  const placed: WidgetLayoutItem[] = current
    .filter((item) => item.id !== moved.id && pinned.has(item.id))
    .map((item) => ({ id: item.id, ...snapRect(item, item.id, columns) }));
  const openMoved = nearestOpenRect(normalizedMoved, placed, columns);
  placed.push({ id: moved.id, ...openMoved });

  for (const item of current) {
    if (item.id === moved.id || pinned.has(item.id)) continue;
    const nextRect = nearestOpenRect(item, placed, columns, vacated);
    placed.push({ ...nextRect, id: item.id });
  }

  const order = current.map((item) => item.id);
  if (!order.includes(moved.id)) order.push(moved.id);
  return order.map((id) => placed.find((item) => item.id === id))
    .filter((item): item is WidgetLayoutItem => Boolean(item));
}

function rowMajorItems(current: WidgetLayoutItem[]) {
  return [...current].sort((a, b) => a.y - b.y || a.x - b.x || a.id.localeCompare(b.id));
}

function packLayout(items: WidgetLayoutItem[], columns: number, fixed: WidgetLayoutItem[] = []) {
  const placed: WidgetLayoutItem[] = fixed.map((item) => ({ ...item }));

  for (const item of items) {
    const size = snapRect({ ...item, x: 0, y: 0 }, item.id, columns);
    const highestBottom = Math.max(0, ...placed.map((candidate) => candidate.y + candidate.h));
    let openRect: GridRect | null = null;

    for (let y = 0; y <= highestBottom; y += 1) {
      for (let x = 0; x <= columns - size.w; x += 1) {
        const candidate = { ...size, x, y };
        if (!placed.some((placedItem) => rectsOverlap(candidate, placedItem))) {
          openRect = candidate;
          break;
        }
      }
      if (openRect) break;
    }

    placed.push({ id: item.id, ...(openRect ?? { ...size, x: 0, y: highestBottom }) });
  }

  return placed;
}

export function autoArrangeLayout(current: WidgetLayoutItem[], columns: number, pinnedIds: readonly string[] = []) {
  const pinned = new Set(pinnedIds);
  const fixed = current.filter((item) => pinned.has(item.id));
  const arranged = packLayout(rowMajorItems(current).filter((item) => !pinned.has(item.id)), columns, fixed);
  const byId = new Map(arranged.map((item) => [item.id, item]));
  return current.map((item) => ({ ...(byId.get(item.id) ?? item) }));
}

export function randomizeLayout(
  current: WidgetLayoutItem[],
  columns: number,
  random: () => number = Math.random,
  pinnedIds: readonly string[] = [],
) {
  const pinned = new Set(pinnedIds);
  const fixed = current.filter((item) => pinned.has(item.id));
  const ordered = rowMajorItems(current).filter((item) => !pinned.has(item.id));
  const shuffled = [...ordered];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const sample = random();
    const normalized = Number.isFinite(sample) ? Math.max(0, Math.min(0.999999999, sample)) : 0;
    const target = Math.floor(normalized * (index + 1));
    [shuffled[index], shuffled[target]] = [shuffled[target], shuffled[index]];
  }

  if (shuffled.length > 1 && shuffled.every((item, index) => item.id === ordered[index].id)) {
    [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
  }

  const arranged = packLayout(shuffled, columns, fixed);
  return arranged;
}

export function sanitizeLayout(
  value: unknown,
  mode: LayoutMode,
  widgetIds: readonly string[] = WIDGET_IDS,
): WidgetLayoutItem[] {
  const columns = GRID_COLUMNS[mode];
  const defaults = getDefaultLayout(mode);
  const rawById = new Map<string, Partial<WidgetLayoutItem>>();
  if (Array.isArray(value)) {
    for (const candidate of value) {
      if (!candidate || typeof candidate !== "object") continue;
      const raw = candidate as Partial<WidgetLayoutItem>;
      if (typeof raw.id === "string" && widgetIds.includes(raw.id)) rawById.set(raw.id, raw);
    }
  }

  const result: WidgetLayoutItem[] = [];
  for (const id of widgetIds) {
    const type = widgetTypeFromId(id);
    if (!type) continue;
    const preferred = PREFERRED_SIZE[mode][type];
    const fallback = defaults.find((item) => item.id === id) ?? { id, x: 0, y: 0, ...preferred };
    const raw = rawById.get(id);
    const candidate = {
      id,
      ...snapRect({
        x: finiteOr(raw?.x, fallback.x),
        y: finiteOr(raw?.y, fallback.y),
        w: finiteOr(raw?.w, fallback.w),
        h: finiteOr(raw?.h, fallback.h),
      }, id, columns),
    };
    const rect = nearestOpenRect(candidate, result, columns);
    result.push({ id, ...rect });
  }
  return result;
}

export function hasCollision(layout: WidgetLayoutItem[]) {
  return layout.some((item, index) => layout.slice(index + 1).some((other) => rectsOverlap(item, other)));
}
