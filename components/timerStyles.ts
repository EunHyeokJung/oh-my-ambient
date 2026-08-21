export type TimerStyleKind = "digital" | "analog";

export type TimerStyleId =
  | "timer-digital-focus"
  | "timer-digital-split"
  | "timer-digital-led"
  | "timer-digital-minimal"
  | "timer-analog-classic"
  | "timer-analog-sector"
  | "timer-analog-orbit"
  | "timer-analog-arc";

export type TimerStyleLayout =
  | "digital-focus"
  | "digital-split"
  | "digital-led"
  | "digital-minimal"
  | "analog-classic"
  | "analog-sector"
  | "analog-orbit"
  | "analog-arc";

export type TimerStylePreset = {
  id: TimerStyleId;
  kind: TimerStyleKind;
  layout: TimerStyleLayout;
  name: string;
  nameKo: string;
  description: string;
  descriptionKo: string;
};

export const TIMER_STYLE_PRESETS: ReadonlyArray<TimerStylePreset> = [
  { id: "timer-digital-focus", kind: "digital", layout: "digital-focus", name: "Focus", nameKo: "포커스", description: "Large time with a calm progress rail", descriptionKo: "큰 시간과 차분한 진행 표시" },
  { id: "timer-digital-split", kind: "digital", layout: "digital-split", name: "Split", nameKo: "스플릿", description: "Hours, minutes, and seconds in separate cells", descriptionKo: "시·분·초가 분리된 셀 구성" },
  { id: "timer-digital-led", kind: "digital", layout: "digital-led", name: "LED", nameKo: "LED", description: "A precise luminous instrument display", descriptionKo: "정밀한 발광 계기판 형태" },
  { id: "timer-digital-minimal", kind: "digital", layout: "digital-minimal", name: "Minimal", nameKo: "미니멀", description: "Only time and essential context", descriptionKo: "시간과 핵심 정보만 표시" },
  { id: "timer-analog-classic", kind: "analog", layout: "analog-classic", name: "Chronograph", nameKo: "크로노그래프", description: "A mechanical stopwatch-inspired dial", descriptionKo: "기계식 스톱워치 형태의 다이얼" },
  { id: "timer-analog-sector", kind: "analog", layout: "analog-sector", name: "Sector", nameKo: "섹터", description: "A precise minute track with color sectors", descriptionKo: "색상 구간이 있는 정밀 분 트랙" },
  { id: "timer-analog-orbit", kind: "analog", layout: "analog-orbit", name: "Orbit", nameKo: "오빗", description: "Concentric progress and session rings", descriptionKo: "진행도와 세션을 나타내는 동심원" },
  { id: "timer-analog-arc", kind: "analog", layout: "analog-arc", name: "Arc", nameKo: "아크", description: "An open gauge with a bold time readout", descriptionKo: "열린 게이지와 굵은 시간 표시" },
];

export const DEFAULT_TIMER_STYLE: TimerStyleId = "timer-digital-focus";

export function sanitizeTimerStyle(value: unknown): TimerStyleId {
  return TIMER_STYLE_PRESETS.some((preset) => preset.id === value)
    ? value as TimerStyleId
    : DEFAULT_TIMER_STYLE;
}

export function timerStylePreset(value: unknown): TimerStylePreset {
  const id = sanitizeTimerStyle(value);
  return TIMER_STYLE_PRESETS.find((preset) => preset.id === id)!;
}

export function timerStylesFor(kind: TimerStyleKind): ReadonlyArray<TimerStylePreset> {
  return TIMER_STYLE_PRESETS.filter((preset) => preset.kind === kind);
}
