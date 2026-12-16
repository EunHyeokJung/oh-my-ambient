export type ClockWidgetType = "clock" | "digitalClock";

export type AnalogClockThemeId =
  | "analog-classic"
  | "analog-midnight"
  | "analog-ivory"
  | "analog-forest"
  | "analog-solar"
  | "analog-neon"
  | "analog-studio"
  | "analog-ocean"
  | "analog-rose"
  | "analog-mono";

export type DigitalClockThemeId =
  | "digital-clean"
  | "digital-midnight"
  | "digital-terminal"
  | "digital-flip"
  | "digital-ivory"
  | "digital-neon"
  | "digital-glass"
  | "digital-amber"
  | "digital-mono"
  | "digital-aurora";

export type ClockThemeId = AnalogClockThemeId | DigitalClockThemeId;

export type AnalogClockLayout =
  | "numeral"
  | "minimal"
  | "roman"
  | "bauhaus"
  | "explorer"
  | "orbit"
  | "sector"
  | "california"
  | "art-deco"
  | "square";

export type DigitalClockLayout =
  | "stacked"
  | "split"
  | "terminal"
  | "flip"
  | "editorial"
  | "outline"
  | "radial"
  | "instrument"
  | "minimal"
  | "word";

export type ClockLayout = AnalogClockLayout | DigitalClockLayout;

export type ClockThemePreset = {
  id: ClockThemeId;
  name: string;
  nameKo: string;
  layout: ClockLayout;
};

export const ANALOG_CLOCK_THEMES: ReadonlyArray<ClockThemePreset> = [
  { id: "analog-classic", name: "Classic Numeral", nameKo: "클래식", layout: "numeral" },
  { id: "analog-midnight", name: "Minimal", nameKo: "미니멀", layout: "minimal" },
  { id: "analog-ivory", name: "Roman", nameKo: "로마", layout: "roman" },
  { id: "analog-forest", name: "Bauhaus", nameKo: "바우하우스", layout: "bauhaus" },
  { id: "analog-solar", name: "Explorer", nameKo: "익스플로러", layout: "explorer" },
  { id: "analog-neon", name: "Orbit", nameKo: "오빗", layout: "orbit" },
  { id: "analog-studio", name: "Sector", nameKo: "섹터", layout: "sector" },
  { id: "analog-ocean", name: "California", nameKo: "캘리포니아", layout: "california" },
  { id: "analog-rose", name: "Art Deco", nameKo: "아르데코", layout: "art-deco" },
  { id: "analog-mono", name: "Square", nameKo: "스퀘어", layout: "square" },
];

export const DIGITAL_CLOCK_THEMES: ReadonlyArray<ClockThemePreset> = [
  { id: "digital-clean", name: "Stacked", nameKo: "기본", layout: "stacked" },
  { id: "digital-midnight", name: "Split", nameKo: "분할", layout: "split" },
  { id: "digital-terminal", name: "Terminal", nameKo: "터미널", layout: "terminal" },
  { id: "digital-flip", name: "Flip Board", nameKo: "플립", layout: "flip" },
  { id: "digital-ivory", name: "Editorial", nameKo: "에디토리얼", layout: "editorial" },
  { id: "digital-neon", name: "Outline", nameKo: "윤곽선", layout: "outline" },
  { id: "digital-glass", name: "Radial", nameKo: "원형", layout: "radial" },
  { id: "digital-amber", name: "Instrument", nameKo: "계기판", layout: "instrument" },
  { id: "digital-mono", name: "Ultra Minimal", nameKo: "미니멀", layout: "minimal" },
  { id: "digital-aurora", name: "Word Clock", nameKo: "문자", layout: "word" },
];

export function isClockWidgetType(type: string): type is ClockWidgetType {
  return type === "clock" || type === "digitalClock";
}

export function clockThemesFor(type: ClockWidgetType): ReadonlyArray<ClockThemePreset> {
  return type === "clock" ? ANALOG_CLOCK_THEMES : DIGITAL_CLOCK_THEMES;
}

export function defaultClockTheme(type: ClockWidgetType): ClockThemeId {
  return type === "clock" ? "analog-classic" : "digital-clean";
}

export function clockLayoutFor(type: ClockWidgetType, value: unknown): ClockLayout {
  const theme = sanitizeClockTheme(type, value);
  return clockThemesFor(type).find((preset) => preset.id === theme)!.layout;
}

export function sanitizeClockTheme(type: ClockWidgetType, value: unknown): ClockThemeId {
  const presets = clockThemesFor(type);
  return presets.some((preset) => preset.id === value) ? value as ClockThemeId : defaultClockTheme(type);
}
