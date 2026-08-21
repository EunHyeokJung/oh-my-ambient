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
  description: string;
  layout: ClockLayout;
};

export const ANALOG_CLOCK_THEMES: ReadonlyArray<ClockThemePreset> = [
  { id: "analog-classic", name: "Classic Numeral", description: "12개 숫자와 분 눈금", layout: "numeral" },
  { id: "analog-midnight", name: "Minimal", description: "숫자 없는 얇은 인덱스", layout: "minimal" },
  { id: "analog-ivory", name: "Roman", description: "로마 숫자 이중 다이얼", layout: "roman" },
  { id: "analog-forest", name: "Bauhaus", description: "기하학 색면과 굵은 숫자", layout: "bauhaus" },
  { id: "analog-solar", name: "Explorer", description: "3·6·9와 삼각 인덱스", layout: "explorer" },
  { id: "analog-neon", name: "Orbit", description: "점 인덱스와 궤도 링", layout: "orbit" },
  { id: "analog-studio", name: "Sector", description: "동심원과 정밀 분 트랙", layout: "sector" },
  { id: "analog-ocean", name: "California", description: "로마·아라비아 혼합 문자판", layout: "california" },
  { id: "analog-rose", name: "Art Deco", description: "팔각 다이얼과 장식형 인덱스", layout: "art-deco" },
  { id: "analog-mono", name: "Square", description: "둥근 사각 프레임 시계", layout: "square" },
];

export const DIGITAL_CLOCK_THEMES: ReadonlyArray<ClockThemePreset> = [
  { id: "digital-clean", name: "Stacked", description: "날짜·시간·지역의 수직 구성", layout: "stacked" },
  { id: "digital-midnight", name: "Split", description: "시와 분을 나눈 듀얼 패널", layout: "split" },
  { id: "digital-terminal", name: "Terminal", description: "명령줄 형태의 시스템 시계", layout: "terminal" },
  { id: "digital-flip", name: "Flip Board", description: "네 장의 기계식 플립 카드", layout: "flip" },
  { id: "digital-ivory", name: "Editorial", description: "세리프 숫자와 편집 디자인", layout: "editorial" },
  { id: "digital-neon", name: "Outline", description: "윤곽선 숫자와 네온 초 표시", layout: "outline" },
  { id: "digital-glass", name: "Radial", description: "초 진행 링을 결합한 원형 시계", layout: "radial" },
  { id: "digital-amber", name: "Instrument", description: "계기판형 시간 데이터 모듈", layout: "instrument" },
  { id: "digital-mono", name: "Ultra Minimal", description: "시간만 남긴 중앙 정렬", layout: "minimal" },
  { id: "digital-aurora", name: "Word Clock", description: "시간을 단어 중심으로 표현", layout: "word" },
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
