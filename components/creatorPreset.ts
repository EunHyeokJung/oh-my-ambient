import type { LayoutMode, WidgetLayoutItem, WidgetType } from "./widgetLayout";

export const CREATOR_WIDGET_TYPES: readonly WidgetType[] = [
  "clock",
  "weather",
  "devices",
  "date",
  "stock",
  "music",
  "cpu",
  "gpu",
  "ram",
  "timer",
];

const CREATOR_LAYOUTS: Record<LayoutMode, readonly WidgetLayoutItem[]> = {
  wide: [
    { id: "clock", x: 0, y: 0, w: 7, h: 7 },
    { id: "weather", x: 7, y: 0, w: 17, h: 7 },
    { id: "devices", x: 24, y: 0, w: 7, h: 7 },
    { id: "date", x: 0, y: 7, w: 7, h: 7 },
    { id: "stock", x: 7, y: 7, w: 7, h: 7 },
    { id: "music", x: 14, y: 7, w: 17, h: 7 },
    { id: "cpu", x: 0, y: 14, w: 7, h: 7 },
    { id: "gpu", x: 7, y: 14, w: 7, h: 7 },
    { id: "ram", x: 14, y: 14, w: 7, h: 7 },
    { id: "timer", x: 21, y: 14, w: 10, h: 7 },
  ],
  compact: [
    { id: "clock", x: 0, y: 0, w: 6, h: 6 },
    { id: "weather", x: 6, y: 0, w: 12, h: 6 },
    { id: "devices", x: 18, y: 0, w: 6, h: 6 },
    { id: "date", x: 0, y: 6, w: 6, h: 6 },
    { id: "stock", x: 6, y: 6, w: 6, h: 6 },
    { id: "music", x: 12, y: 6, w: 12, h: 6 },
    { id: "cpu", x: 0, y: 12, w: 6, h: 6 },
    { id: "gpu", x: 6, y: 12, w: 6, h: 6 },
    { id: "ram", x: 12, y: 12, w: 6, h: 6 },
    { id: "timer", x: 18, y: 12, w: 6, h: 6 },
  ],
  mobile: [
    { id: "clock", x: 0, y: 0, w: 6, h: 6 },
    { id: "devices", x: 6, y: 0, w: 6, h: 6 },
    { id: "weather", x: 0, y: 6, w: 12, h: 6 },
    { id: "date", x: 0, y: 12, w: 6, h: 6 },
    { id: "stock", x: 6, y: 12, w: 6, h: 6 },
    { id: "music", x: 0, y: 18, w: 12, h: 6 },
    { id: "cpu", x: 0, y: 24, w: 6, h: 6 },
    { id: "gpu", x: 6, y: 24, w: 6, h: 6 },
    { id: "ram", x: 0, y: 30, w: 6, h: 6 },
    { id: "timer", x: 6, y: 30, w: 6, h: 6 },
  ],
};

const CREATOR_COLUMNS: Record<LayoutMode, number> = { wide: 36, compact: 24, mobile: 12 };

export function creatorLayoutFor(mode: LayoutMode): WidgetLayoutItem[] {
  return CREATOR_LAYOUTS[mode].map((item) => ({ ...item }));
}

export function creatorLayoutFits(mode: LayoutMode) {
  return CREATOR_LAYOUTS[mode].every((item) => item.x >= 0 && item.x + item.w <= CREATOR_COLUMNS[mode]);
}
