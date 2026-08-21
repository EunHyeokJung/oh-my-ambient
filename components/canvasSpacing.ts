import type { LayoutMode } from "./widgetLayout";

export type CanvasSpacing = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

export type CanvasSpacingCollection = Record<LayoutMode, CanvasSpacing>;

export const CANVAS_SPACING_PRESETS = {
  compact: { top: 0, right: 0, bottom: 0, left: 0 },
  balanced: { top: 2, right: 2, bottom: 2, left: 2 },
  spacious: { top: 5, right: 5, bottom: 5, left: 5 },
} as const satisfies Record<string, CanvasSpacing>;

export function sanitizeCanvasSpacing(value: unknown): CanvasSpacing {
  const raw = value && typeof value === "object" ? value as Partial<CanvasSpacing> : {};
  const edge = (candidate: unknown) => typeof candidate === "number" && Number.isFinite(candidate)
    ? Math.max(0, Math.min(12, Math.round(candidate * 10) / 10))
    : 0;
  return {
    top: edge(raw.top),
    right: edge(raw.right),
    bottom: edge(raw.bottom),
    left: edge(raw.left),
  };
}

export function createCanvasSpacingCollection(value?: Partial<Record<LayoutMode, unknown>>): CanvasSpacingCollection {
  return {
    wide: sanitizeCanvasSpacing(value?.wide),
    compact: sanitizeCanvasSpacing(value?.compact),
    mobile: sanitizeCanvasSpacing(value?.mobile),
  };
}

export function canvasSpacingInsets(value: CanvasSpacing, width: number, height: number) {
  const spacing = sanitizeCanvasSpacing(value);
  return {
    top: height * spacing.top / 100,
    right: width * spacing.right / 100,
    bottom: height * spacing.bottom / 100,
    left: width * spacing.left / 100,
  };
}
