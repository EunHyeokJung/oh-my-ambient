import type { WidgetType } from "./widgetLayout";

export const NATIVE_APP_TARGETS = [
  "clock",
  "calendar",
  "weather",
  "stocks",
  "youtubeMusic",
  "activityMonitor",
  "bluetoothSettings",
  "batterySettings",
  "networkSettings",
  "storageSettings",
  "photos",
] as const;

export type NativeAppTarget = (typeof NATIVE_APP_TARGETS)[number];

export type WidgetCompanionApp = {
  target: NativeAppTarget;
  label: string;
  labelKo: string;
};

const COMPANION_APPS: Record<NativeAppTarget, Omit<WidgetCompanionApp, "target">> = {
  clock: { label: "Clock", labelKo: "시계" },
  calendar: { label: "Calendar", labelKo: "캘린더" },
  weather: { label: "Weather", labelKo: "날씨" },
  stocks: { label: "Stocks", labelKo: "주식" },
  youtubeMusic: { label: "YouTube Music", labelKo: "YouTube Music" },
  activityMonitor: { label: "Activity Monitor", labelKo: "활성 상태 보기" },
  bluetoothSettings: { label: "Bluetooth settings", labelKo: "Bluetooth 설정" },
  batterySettings: { label: "Battery settings", labelKo: "배터리 설정" },
  networkSettings: { label: "Network settings", labelKo: "네트워크 설정" },
  storageSettings: { label: "Storage settings", labelKo: "저장 공간 설정" },
  photos: { label: "Photos", labelKo: "사진" },
};

const WIDGET_APP_TARGETS: Record<WidgetType, NativeAppTarget> = {
  clock: "clock",
  digitalClock: "clock",
  date: "calendar",
  stock: "stocks",
  weather: "weather",
  music: "youtubeMusic",
  cpu: "activityMonitor",
  gpu: "activityMonitor",
  ram: "activityMonitor",
  battery: "batterySettings",
  devices: "bluetoothSettings",
  temperature: "activityMonitor",
  network: "networkSettings",
  worldClock: "clock",
  photo: "photos",
  storage: "storageSettings",
  timer: "clock",
};

export function companionAppForWidget(type: WidgetType): WidgetCompanionApp {
  const target = WIDGET_APP_TARGETS[type];
  return { target, ...COMPANION_APPS[target] };
}
