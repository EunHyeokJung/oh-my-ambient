"use client";

import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { ArrowsOutSimple } from "@phosphor-icons/react/ArrowsOutSimple";
import { GearSix } from "@phosphor-icons/react/GearSix";
import { LanguagePicker, WidgetPicker, widgetLabel } from "./WidgetPicker";
import { createStatusStore, EMPTY_STATUS, systemMetrics, type StatusStore, type BluetoothDevice, type SystemStatus } from "./statusStore";
import { useVisiblePoll } from "./useVisiblePoll";
import { useDialogFocus } from "./useDialogFocus";
import { createPortal } from "react-dom";
import { BluetoothConnected } from "@phosphor-icons/react/BluetoothConnected";
import { Camera } from "@phosphor-icons/react/Camera";
import { DeviceMobile } from "@phosphor-icons/react/DeviceMobile";
import { DeviceTablet } from "@phosphor-icons/react/DeviceTablet";
import { GameController } from "@phosphor-icons/react/GameController";
import { Headphones } from "@phosphor-icons/react/Headphones";
import { Keyboard } from "@phosphor-icons/react/Keyboard";
import { Laptop } from "@phosphor-icons/react/Laptop";
import { MouseSimple } from "@phosphor-icons/react/MouseSimple";
import { PencilSimple } from "@phosphor-icons/react/PencilSimple";
import { SpeakerHifi } from "@phosphor-icons/react/SpeakerHifi";
import { Watch } from "@phosphor-icons/react/Watch";
import {
  DEVICE_ICON_LABELS,
  DEVICE_ICON_TYPES,
  inferDeviceIcon,
  mergeDeviceProfiles,
  sanitizeDeviceProfiles,
  type DeviceIconType,
  type DeviceProfile,
  type DeviceProfiles,
} from "./deviceProfiles";
import { BackgroundSettingsDrawer } from "./BackgroundSettingsDrawer";
import { Onboarding, type OnboardingResult } from "./Onboarding";
import { CREATOR_WIDGET_TYPES, creatorLayoutFor } from "./creatorPreset";
import {
  ONBOARDING_STORAGE_KEY,
  localized,
  localeFor,
  setDashboardLanguage,
  useDashboardLanguage,
  type DashboardLanguage,
} from "./localization";
import {
  SEEK_PREVIEW_SETTLE_TIMEOUT_MS,
  previousButtonAction,
  seekPositionForPointer,
  seekStatusHasSettled,
  type PreviousRestartMarker,
} from "./musicControls";
import {
  DEFAULT_BACKGROUND_SETTINGS,
  backgroundToCSS,
  sanitizeBackgroundSettings,
  type BackgroundSettings,
} from "./backgroundSettings";
import {
  CANVAS_SPACING_PRESETS,
  createCanvasSpacingCollection,
  sanitizeCanvasSpacing,
  type CanvasSpacing,
  type CanvasSpacingCollection,
} from "./canvasSpacing";
import {
  clockLayoutFor,
  clockThemesFor,
  isClockWidgetType,
  sanitizeClockTheme,
  type ClockThemeId,
  type AnalogClockLayout,
  type ClockWidgetType,
  type DigitalClockLayout,
} from "./clockThemes";
import {
  DEFAULT_TIMER_STYLE,
  sanitizeTimerStyle,
  timerStylePreset,
  timerStylesFor,
  type TimerStyleId,
} from "./timerStyles";
import {
  DEFAULT_TIMER_OPTIONS,
  MACOS_ALERT_SOUNDS,
  createTimerRuntime,
  deleteTimerRuntime,
  dismissTimerAlarm,
  loadTimerRuntime,
  markTimerAlarmSoundPlayed,
  nextTimerDelay,
  resetTimerRuntime,
  sanitizeTimerOptions,
  saveTimerRuntime,
  setTimerAlarmDuration,
  setTimerPomodoroDuration,
  skipTimerPhase,
  timerConfigKey,
  timerSnapshot,
  toggleTimerRuntime,
  type TimerOptions,
  type TimerPhase,
  type TimerRuntimeState,
  type TimerSnapshot,
  type MacOSAlertSound,
} from "./timerRuntime";
import {
  GRID_COLUMNS,
  WIDGET_TYPES,
  widgetTypeFromId,
  appendWidgetLayout,
  autoArrangeLayout,
  modeForWidth,
  randomizeLayout,
  resolveLayout,
  sanitizeLayout,
  type GridRect,
  type LayoutMode,
  type WidgetId,
  type WidgetLayoutItem,
  type WidgetType,
} from "./widgetLayout";
import {
  fitsGrid, measureGrid, previewDrop, projectGesture, sameLayout,
  type CanvasGrid, type DropPreview, type GestureKind,
} from "./widgetGesture";
import { isWidgetGestureControl, useWidgetGesture } from "./useWidgetGesture";
import { companionAppForWidget } from "./widgetAppLaunch";
import {
  MAX_PHOTO_BYTES,
  deletePhotoAsset,
  loadPhotoAsset,
  preparePhotoAsset,
  savePhotoAsset,
} from "./photoStore";

type ForecastHour = { time: Date; temperature: number; code: number };
type Weather = {
  temperature: number | null;
  apparent: number | null;
  code: number | null;
  humidity: number | null;
  high: number | null;
  low: number | null;
  hours: ForecastHour[];
};

type Stock = {
  symbol: string;
  name: string;
  price: number | null;
  change: number | null;
  changePercent: number | null;
  currency: string;
  history: number[];
};

type StockSymbol = "^KS11" | "^KQ11" | "^GSPC" | "^IXIC" | "AAPL" | "MSFT" | "NVDA" | "TSLA" | "005930.KS" | "000660.KS";

const CONTROLS_IDLE_TIMEOUT_MS = 2_000;
const MUSIC_SEEK_KEYS = new Set(["ArrowLeft", "ArrowRight", "Home", "End", "PageUp", "PageDown"]);

const STOCK_OPTIONS: ReadonlyArray<{ value: StockSymbol; label: string; displaySymbol: string; name: string }> = [
  { value: "^KS11", label: "KOSPI", displaySymbol: "KOSPI.KS", name: "KOSPI Composite" },
  { value: "^KQ11", label: "KOSDAQ", displaySymbol: "KOSDAQ.KS", name: "KOSDAQ Composite" },
  { value: "^GSPC", label: "S&P 500", displaySymbol: "S&P 500", name: "S&P 500 Index" },
  { value: "^IXIC", label: "NASDAQ", displaySymbol: "NASDAQ", name: "NASDAQ Composite" },
  { value: "AAPL", label: "Apple", displaySymbol: "AAPL", name: "Apple Inc." },
  { value: "MSFT", label: "Microsoft", displaySymbol: "MSFT", name: "Microsoft Corporation" },
  { value: "NVDA", label: "NVIDIA", displaySymbol: "NVDA", name: "NVIDIA Corporation" },
  { value: "TSLA", label: "Tesla", displaySymbol: "TSLA", name: "Tesla, Inc." },
  { value: "005930.KS", label: "삼성전자", displaySymbol: "005930.KS", name: "Samsung Electronics" },
  { value: "000660.KS", label: "SK하이닉스", displaySymbol: "000660.KS", name: "SK hynix" },
];

const PREVIEW_STATUS: SystemStatus = {
  timestamp: Date.now(),
  host: { name: "MacBook Pro", model: "MacBook Pro · Apple Silicon" },
  cpu: { usage: 34, systemUsage: 12, userUsage: 22, cores: 12, loadAverage: 2.1 },
  memory: {
    usedBytes: 23.56 * 1024 ** 3,
    totalBytes: 32 * 1024 ** 3,
    usage: 73.625,
    appBytes: 16.28 * 1024 ** 3,
    wiredBytes: 2.81 * 1024 ** 3,
    compressedBytes: 4.47 * 1024 ** 3,
    pressureLevel: 1,
    swapUsedBytes: 0,
  },
  gpu: { usage: 8, renderUsage: 5, tilerUsage: 3, model: "Apple M2 Pro" },
  battery: { percentage: 84, charging: true },
  temperature: { cpuCelsius: 52.4, gpuCelsius: 47.8, thermalState: "nominal" },
  network: { connected: true, interfaceName: "en0", localAddress: "192.0.2.17", downloadBytesPerSecond: 18.6 * 1024 ** 2, uploadBytesPerSecond: 1.42 * 1024 ** 2, totalReceivedBytes: 48.2 * 1024 ** 3, totalSentBytes: 9.8 * 1024 ** 3 },
  storage: { usedBytes: 312.4 * 1024 ** 3, totalBytes: 494.4 * 1024 ** 3, freeBytes: 182 * 1024 ** 3, usage: 63.2 },
  bluetooth: [
    { id: "mouse", name: "Wireless Mouse", connected: true, battery: 85 },
    { id: "keyboard", name: "Keyboard", connected: true, battery: 69 },
    { id: "speaker", name: "Desk Speaker", connected: true, battery: null },
  ],
  nowPlaying: {
    available: true,
    playing: true,
    title: "Daybreak",
    artist: "North Shore",
    album: "Quiet Hours",
    app: "YouTube Music",
    duration: 233,
    elapsedTime: 78,
    artworkURL: null,
    updatedAt: Date.now(),
  },
};

const PREVIEW_STOCK: Stock = {
  symbol: "KOSPI.KS",
  name: "KOSPI Composite",
  price: 6296,
  change: -301.88,
  changePercent: -4.58,
  currency: "KRW",
  history: [82, 88, 66, 57, 45, 39, 22, 36, 31, 42, 38, 55, 51, 47, 40, 46, 39, 33, 31, 45, 32, 31, 44, 41, 37, 20],
};

const EMPTY_WEATHER: Weather = {
  temperature: null,
  apparent: null,
  code: null,
  humidity: null,
  high: null,
  low: null,
  hours: [],
};

const FORECAST_PLACEHOLDERS: ForecastHour[] = Array.from({ length: 6 }, (_, index) => ({
  time: new Date(2000, 0, 1, index + 1),
  temperature: 0,
  code: 0,
}));

function clamp(value: number | null | undefined) {
  if (typeof value !== "number" || !Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, value));
}

function formatGB(bytes: number) {
  return Number.isFinite(bytes) && bytes >= 0 ? `${(bytes / 1024 ** 3).toFixed(2)} GB` : "—";
}

function formatMemorySize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes < 0) return "—";
  if (bytes < 1024 ** 2) return `${Math.round(bytes / 1024)} KB`;
  if (bytes < 1024 ** 3) return `${(bytes / 1024 ** 2).toFixed(1)} MB`;
  return `${(bytes / 1024 ** 3).toFixed(2)} GB`;
}

function formatDataRate(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 KB/s";
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1)} GB/s`;
  if (bytes >= 1024 ** 2) return `${(bytes / 1024 ** 2).toFixed(1)} MB/s`;
  return `${Math.max(0.1, bytes / 1024).toFixed(1)} KB/s`;
}

function memoryPressureLabel(level: number) {
  if (level === 1) return "Normal";
  if (level === 2) return "Warning";
  if (level === 4) return "Critical";
  return "Unknown";
}

function memoryPressureTone(level: number) {
  if (level === 1) return "normal";
  if (level === 2) return "warning";
  if (level === 4) return "critical";
  return "unknown";
}

function formatPlaybackTime(seconds: number | null) {
  if (seconds === null || !Number.isFinite(seconds)) return "—:—";
  const safe = Math.max(0, Math.floor(seconds));
  return `${Math.floor(safe / 60)}:${String(safe % 60).padStart(2, "0")}`;
}

function weatherLabel(code: number | null, language: DashboardLanguage) {
  if (code === null) return localized(language, "Loading", "확인 중");
  if (code === 0) return localized(language, "Clear", "맑음");
  if (code <= 3) return localized(language, "Mostly Clear", "대체로 맑음");
  if (code === 45 || code === 48) return localized(language, "Fog", "안개");
  if (code <= 57) return localized(language, "Drizzle", "이슬비");
  if (code <= 67) return localized(language, "Rain", "비");
  if (code <= 77) return localized(language, "Snow", "눈");
  if (code <= 82) return localized(language, "Showers", "소나기");
  if (code <= 86) return localized(language, "Snow Showers", "눈 소나기");
  return localized(language, "Thunderstorm", "뇌우");
}

function weatherShort(code: number, language: DashboardLanguage) {
  if (code === 0) return localized(language, "Clear", "맑음");
  if (code <= 3) return localized(language, "Cloudy", "구름");
  if (code <= 67) return localized(language, "Rain", "비");
  if (code <= 86) return localized(language, "Snow", "눈");
  return localized(language, "Storm", "뇌우");
}

function weatherIconKind(code: number | null) {
  if (code === null) return "cloud";
  if (code === 0) return "clear";
  if (code <= 2) return "partly";
  if (code === 3) return "cloud";
  if (code === 45 || code === 48) return "fog";
  if (code <= 67 || (code >= 80 && code <= 82)) return "rain";
  if (code <= 77 || code === 85 || code === 86) return "snow";
  return "storm";
}

function WeatherIcon({ code, night = false, variant = "hourly" }: { code: number | null; night?: boolean; variant?: "summary" | "hourly" }) {
  return (
    <span className={`weather-icon ${weatherIconKind(code)} ${night ? "is-night" : ""} ${variant}`} aria-hidden="true">
      <i className="weather-sun" />
      <i className="weather-moon" />
      <i className="weather-cloud" />
      <i className="weather-fall"><b /><b /><b /></i>
    </span>
  );
}

let clockSnapshot = new Date();
let clockTimer: number | null = null;
const clockListeners = new Set<() => void>();

function tickClock() {
  clockTimer = null;
  if (document.hidden || !clockListeners.size) return;
  clockSnapshot = new Date();
  clockTimer = window.setTimeout(tickClock, 1000 - clockSnapshot.getMilliseconds());
  clockListeners.forEach((notify) => notify());
}

function syncClockVisibility() {
  if (clockTimer !== null) window.clearTimeout(clockTimer);
  tickClock();
}

function subscribeClock(listener: () => void) {
  const first = clockListeners.size === 0;
  clockListeners.add(listener);
  if (first) {
    document.addEventListener("visibilitychange", syncClockVisibility);
    tickClock();
  }
  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0) {
      document.removeEventListener("visibilitychange", syncClockVisibility);
      if (clockTimer !== null) window.clearTimeout(clockTimer);
      clockTimer = null;
    }
  };
}

function readClock() {
  return clockSnapshot;
}

const noClock = () => () => {};
function useClock(active = true) {
  return useSyncExternalStore(active ? subscribeClock : noClock, readClock, readClock);
}

function useMetric<K extends keyof SystemStatus>(store: StatusStore, key: K) {
  const read = () => store.read()[key];
  return useSyncExternalStore(store.subscribe, read, read);
}

function useSystemStatus(enabled: boolean, metrics: string, music: boolean, devices: boolean) {
  const isPreview = typeof window !== "undefined" && (
    window.location.port === "3000" || new URLSearchParams(window.location.search).has("preview")
  );
  const [store] = useState(() => createStatusStore(isPreview ? PREVIEW_STATUS : EMPTY_STATUS));
  const system = metrics.length > 0;
  const read = useCallback(async (signal: AbortSignal) => {
    const query = `system=${Number(system)}&music=${Number(music)}&devices=${Number(devices)}`;
    const response = await fetch(`/api/status?${query}${system ? "&metrics=" + metrics : ""}`, { cache: "no-store", signal });
    if (!response.ok) return;
    const sample = await response.json() as SystemStatus;
    if (!signal.aborted) store.publish(sample);
  }, [devices, metrics, music, store, system]);
  useVisiblePoll(enabled && !isPreview && (system || music || devices), 1000, read, "dashboard-status-refresh");
  return store;
}

const DEVICE_ICON_STORAGE_KEY = "my-dashboard.bluetooth-device-icons.v1";

function useDeviceProfiles(devices: BluetoothDevice[]) {
  const [profiles, setProfiles] = useState<DeviceProfiles>(() => {
    if (typeof window === "undefined") return {};
    try {
      const saved = window.localStorage.getItem(DEVICE_ICON_STORAGE_KEY);
      return saved ? sanitizeDeviceProfiles(JSON.parse(saved)) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setProfiles((current) => mergeDeviceProfiles(current, devices));
    }, 0);
    return () => window.clearTimeout(timer);
  }, [devices]);

  useEffect(() => {
    try {
      window.localStorage.setItem(DEVICE_ICON_STORAGE_KEY, JSON.stringify(profiles));
    } catch {
      // Preferences still work in memory when storage is unavailable.
    }
  }, [profiles]);

  const setDeviceIcon = useCallback((id: string, icon: DeviceIconType) => {
    setProfiles((current) => current[id] ? { ...current, [id]: { ...current[id], icon } } : current);
  }, []);

  return { profiles, setDeviceIcon };
}

function useWeather(enabled: boolean) {
  const [weather, setWeather] = useState<Weather>(EMPTY_WEATHER);

  const read = useCallback(async (signal: AbortSignal) => {
    const response = await fetch("/api/weather", { cache: "no-store", signal });
    if (!response.ok) return;
    const data = await response.json();
    const now = Date.now();
    const hourlyTimes: string[] = data.hourly?.time ?? [];
    const hours = hourlyTimes
      .map((time, index) => ({
        time: new Date(time.length === 16 ? `${time}:00+09:00` : time),
        temperature: data.hourly?.temperature_2m?.[index],
        code: data.hourly?.weather_code?.[index],
      }))
      .filter((hour) => hour.time.getTime() >= now - 30 * 60 * 1000)
      .slice(0, 6);
    setWeather({
      temperature: data.current?.temperature_2m ?? null,
      apparent: data.current?.apparent_temperature ?? null,
      code: data.current?.weather_code ?? null,
      humidity: data.current?.relative_humidity_2m ?? null,
      high: data.daily?.temperature_2m_max?.[0] ?? null,
      low: data.daily?.temperature_2m_min?.[0] ?? null,
      hours,
    });
  }, []);
  useVisiblePoll(enabled, 15 * 60 * 1000, read);

  return weather;
}

function useStock(symbol: StockSymbol, enabled: boolean) {
  const isPreview = typeof window !== "undefined" && window.location.port === "3000";
  const option = STOCK_OPTIONS.find((candidate) => candidate.value === symbol) ?? STOCK_OPTIONS[0];
  const previewStock = useMemo(
    () => isPreview ? { ...PREVIEW_STOCK, symbol: option.displaySymbol, name: option.name } : null,
    [isPreview, option.displaySymbol, option.name],
  );
  const [stockState, setStockState] = useState<{ symbol: StockSymbol; value: Stock | null }>({ symbol, value: previewStock });

  const read = useCallback(async (signal: AbortSignal) => {
    const response = await fetch(`/api/stocks?symbol=${encodeURIComponent(symbol)}`, { cache: "no-store", signal });
    if (!response.ok) return;
    const values = await response.json() as Stock[];
    if (values[0]) setStockState({ symbol, value: values[0] });
  }, [symbol]);
  useVisiblePoll(enabled && !isPreview, 5 * 60 * 1000, read);
  return stockState.symbol === symbol ? stockState.value : previewStock;
}

const ROMAN_CLOCK_NUMBERS = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"];

function analogClockLabels(layout: AnalogClockLayout) {
  if (layout === "roman") return ROMAN_CLOCK_NUMBERS;
  if (layout === "california") return ["I", "II", null, "4", "5", "6", "7", "8", null, "X", "XI", "XII"];
  if (["explorer", "art-deco", "square"].includes(layout)) {
    return Array.from({ length: 12 }, (_, index) => [3, 6, 9, 12].includes(index + 1) ? String(index + 1) : null);
  }
  if (layout === "numeral" || layout === "bauhaus") return Array.from({ length: 12 }, (_, index) => String(index + 1));
  return Array.from({ length: 12 }, () => null);
}

const ClockDial = memo(function ClockDial({ layout }: { layout: AnalogClockLayout }) {
  const labels = analogClockLabels(layout);
  const ticks = Array.from({ length: 60 }, (_, index) => index);

  return (
    <>
      <span className="clock-decoration clock-decoration-outer" aria-hidden="true" />
      <span className="clock-decoration clock-decoration-inner" aria-hidden="true" />
      <span className="clock-quadrants" aria-hidden="true"><i /><i /><i /><i /></span>
      {ticks.map((tick) => <i key={tick} className={`clock-tick tick-${tick} ${tick % 5 === 0 ? "major" : ""}`} style={{ transform: `rotate(${tick * 6}deg)` }} />)}
      {labels.map((label, index) => {
          if (!label) return null;
          const number = index + 1;
          const angle = (number * 30 - 90) * Math.PI / 180;
          return <b key={number} className={`clock-number number-${number}`} style={{ left: `${50 + Math.cos(angle) * 38}%`, top: `${50 + Math.sin(angle) * 38}%` }}>{label}</b>;
        })}
      {layout === "sector" && <span className="clock-face-brand">60</span>}
      <span className="clock-sector-label sector-15">15</span>
      <span className="clock-sector-label sector-30">30</span>
      <span className="clock-sector-label sector-45">45</span>
      <span className="clock-sector-label sector-60">60</span>
    </>
  );
});

function AnalogClockFace({ theme, hour, minute, second }: { theme: ClockThemeId; hour: number; minute: number; second: number }) {
  const layout = clockLayoutFor("clock", theme) as AnalogClockLayout;
  return (
    <div className={`clock-face analog-layout-${layout}`}>
      <ClockDial layout={layout} />
      <span className="clock-hand hour" style={{ transform: `translateX(-50%) rotate(${hour}deg)` }} />
      <span className="clock-hand minute" style={{ transform: `translateX(-50%) rotate(${minute}deg)` }} />
      <span className="clock-hand second" style={{ transform: `translateX(-50%) rotate(${second}deg)` }} />
      <span className="clock-pin" />
    </div>
  );
}

const ClockWidget = memo(function ClockWidget({ theme = "analog-classic" }: { theme?: ClockThemeId }) {
  const language = useDashboardLanguage();
  const now = useClock();
  const hour = (now.getHours() % 12) * 30 + now.getMinutes() * 0.5;
  const minute = now.getMinutes() * 6 + now.getSeconds() * 0.1;
  const second = now.getSeconds() * 6;

  return (
    <section className={`widget-card clock-widget clock-theme-${theme}`} aria-label={`${localized(language, "Current time", "현재 시각")} ${now.toLocaleTimeString(localeFor(language))}`}>
      <AnalogClockFace theme={theme} hour={hour} minute={minute} second={second} />
    </section>
  );
});

function StockChart({ history, positive }: { history: number[]; positive: boolean }) {
  const language = useDashboardLanguage();
  const points = useMemo(() => {
    if (history.length < 2) return "0,50 100,50";
    const min = Math.min(...history);
    const max = Math.max(...history);
    const range = max - min || 1;
    return history.map((value, index) => `${(index / (history.length - 1)) * 100},${94 - ((value - min) / range) * 84}`).join(" ");
  }, [history]);
  const color = positive ? "#32d168" : "#ff5865";

  return (
    <svg className="stock-chart" viewBox="0 0 100 100" preserveAspectRatio="none" aria-label={localized(language, "Today's market trend", "오늘의 지수 흐름")}>
      <polyline points={points} fill="none" stroke={color} strokeWidth="2.5" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function StockWidget({ symbol, enabled }: { symbol: StockSymbol; enabled: boolean }) {
  const language = useDashboardLanguage();
  const stock = useStock(symbol, enabled);
  const option = STOCK_OPTIONS.find((candidate) => candidate.value === symbol) ?? STOCK_OPTIONS[0];
  const change = stock?.change ?? 0;
  const positive = change >= 0;
  return (
    <section className="widget-card stock-widget" aria-label={localized(language, `${option.label} stock widget`, `${option.label} 주식 위젯`)}>
      <div className="stock-heading">
        <div><span className={`trend-triangle ${positive ? "up" : "down"}`} /><strong>{stock?.symbol ?? option.displaySymbol}</strong></div>
        <b className={positive ? "gain" : "loss"}>{stock?.change === null || !stock ? "—" : `${positive ? "+" : ""}${stock.change.toLocaleString("en-US", { maximumFractionDigits: 2 })}`}</b>
      </div>
      <div className="stock-subheading">
        <span>{stock?.name ?? option.name}</span>
        <b className={positive ? "gain" : "loss"}>{stock?.changePercent === null || !stock ? "—" : `${positive ? "+" : ""}${stock.changePercent.toFixed(2)}%`}</b>
      </div>
      <StockChart history={stock?.history ?? []} positive={positive} />
      <div className="stock-price">{stock?.price === null || !stock ? "—" : stock.price.toLocaleString("en-US", { maximumFractionDigits: 2 })}</div>
    </section>
  );
}

const seoulHour = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", timeZone: "Asia/Seoul", hourCycle: "h23" });
function isSeoulNight(time: Date) {
  const hour = Number(seoulHour.format(time));
  return hour < 6 || hour >= 19;
}

function WeatherWidget({ weather }: { weather: Weather }) {
  const language = useDashboardLanguage();
  const night = isSeoulNight(new Date());
  return (
    <section className="widget-card weather-widget" aria-label={localized(language, "Seoul weather", "서울 날씨")}>
      <div className="weather-current">
        <div>
          <h2>{localized(language, "Seoul", "서울")}</h2>
          <div className="weather-temperature">{weather.temperature === null ? "—" : Math.round(weather.temperature)}°</div>
        </div>
        <div className="weather-summary">
          <WeatherIcon code={weather.code} night={night} variant="summary" />
          <strong>{weatherLabel(weather.code, language)}</strong>
          <span>H:{weather.high === null ? "—" : Math.round(weather.high)}° L:{weather.low === null ? "—" : Math.round(weather.low)}°</span>
        </div>
      </div>
      <div className="hourly-forecast">
        {(weather.hours.length ? weather.hours : FORECAST_PLACEHOLDERS).map((hour, index) => (
          <div className="forecast-hour" key={`${hour.time.toISOString()}-${index}`}>
            <span>{hour.time.toLocaleTimeString(localeFor(language), { timeZone: "Asia/Seoul", hour: "numeric", hour12: true })}</span>
            <WeatherIcon code={hour.code} night={isSeoulNight(hour.time)} />
            <b>{weather.hours.length ? `${Math.round(hour.temperature)}°` : "—"}</b>
            <small>{weather.hours.length ? weatherShort(hour.code, language) : ""}</small>
          </div>
        ))}
      </div>
    </section>
  );
}

function MusicWidget({ store }: { store: StatusStore }) {
  const language = useDashboardLanguage();
  const track = useMetric(store, "nowPlaying");
  const now = useClock(track.playing);
  const [failedArtworkURL, setFailedArtworkURL] = useState<string | null>(null);
  const [pendingCommand, setPendingCommand] = useState<"previous" | "toggle" | "next" | null>(null);
  const [seekPreview, setSeekPreview] = useState<number | null>(null);
  const seekRequestRef = useRef(0);
  const seekPointerPositionRef = useRef<number | null>(null);
  const pendingSeekRef = useRef<{
    requestId: number;
    target: number;
    trackIdentity: string;
    baselineUpdatedAt: number;
  } | null>(null);
  const seekSettleTimerRef = useRef<number | null>(null);
  const previousRestartRef = useRef<PreviousRestartMarker | null>(null);
  const previousRestartReleaseTimerRef = useRef<number | null>(null);
  const holdSessionRef = useRef<{
    direction: -1 | 1;
    target: number;
    timeout: number | null;
    interval: number | null;
    active: boolean;
  } | null>(null);
  const holdReleaseTimerRef = useRef<number | null>(null);
  const suppressTransportClickRef = useRef(false);
  const duration = track.duration && track.duration > 0 ? track.duration : null;
  const sampledElapsed = Math.max(0, track.elapsedTime ?? 0);
  const liveElapsed = track.playing && track.updatedAt > 0
    ? sampledElapsed + Math.max(0, (now.getTime() - track.updatedAt) / 1000)
    : sampledElapsed;
  const elapsed = duration === null ? liveElapsed : Math.min(duration, liveElapsed);
  const displayedElapsed = seekPreview ?? elapsed;
  const progress = duration === null ? 0 : clamp((displayedElapsed / duration) * 100);
  const available = track.available && Boolean(track.title);
  const source = /youtube/i.test(track.app ?? "") ? "YouTube Music" : (track.app ?? "");
  const showArtwork = available && Boolean(track.artworkURL) && track.artworkURL !== failedArtworkURL;
  const trackIdentity = [track.title ?? "", track.artist ?? "", track.album ?? ""].join("\u001f");

  const clearPendingSeek = useCallback(() => {
    if (seekSettleTimerRef.current !== null) {
      window.clearTimeout(seekSettleTimerRef.current);
      seekSettleTimerRef.current = null;
    }
    pendingSeekRef.current = null;
  }, []);

  const sendMediaCommand = useCallback(async (command: "previous" | "toggle" | "next") => {
    if (!available || pendingCommand) return;
    setPendingCommand(command);
    try {
      const response = await fetch(`/api/media/${command}`, { method: "POST", signal: AbortSignal.timeout(1800) });
      if (!response.ok) throw new Error(`Media command failed: ${response.status}`);
      window.setTimeout(() => window.dispatchEvent(new Event("dashboard-status-refresh")), 220);
      window.setTimeout(() => window.dispatchEvent(new Event("dashboard-status-refresh")), 620);
      window.setTimeout(() => window.dispatchEvent(new Event("dashboard-status-refresh")), 1100);
      window.setTimeout(() => window.dispatchEvent(new Event("dashboard-status-refresh")), 1650);
      window.setTimeout(() => window.dispatchEvent(new Event("dashboard-status-refresh")), 2200);
      await new Promise((resolve) => window.setTimeout(resolve, 320));
    } catch {
      // The next status sample restores the canonical player state.
    } finally {
      setPendingCommand(null);
    }
  }, [available, pendingCommand]);

  const sendSeekCommand = useCallback(async (position: number, retainPreview = false) => {
    if (!available || duration === null) return;
    const nextPosition = Math.max(0, Math.min(duration, position));
    const requestId = ++seekRequestRef.current;
    clearPendingSeek();
    if (!retainPreview) {
      pendingSeekRef.current = {
        requestId,
        target: nextPosition,
        trackIdentity,
        baselineUpdatedAt: track.updatedAt,
      };
    }
    setSeekPreview(nextPosition);
    try {
      const response = await fetch(`/api/media/seek?position=${encodeURIComponent(nextPosition.toFixed(3))}`, {
        method: "POST",
        signal: AbortSignal.timeout(1800),
      });
      if (!response.ok) throw new Error(`Media seek failed: ${response.status}`);
      window.setTimeout(() => window.dispatchEvent(new Event("dashboard-status-refresh")), 120);
      window.setTimeout(() => window.dispatchEvent(new Event("dashboard-status-refresh")), 420);
      window.setTimeout(() => window.dispatchEvent(new Event("dashboard-status-refresh")), 900);
    } catch {
      // The next status sample restores the canonical player position.
    } finally {
      if (!retainPreview && pendingSeekRef.current?.requestId === requestId) {
        seekSettleTimerRef.current = window.setTimeout(() => {
          if (pendingSeekRef.current?.requestId !== requestId) return;
          pendingSeekRef.current = null;
          seekSettleTimerRef.current = null;
          setSeekPreview(null);
          window.dispatchEvent(new Event("dashboard-status-refresh"));
        }, SEEK_PREVIEW_SETTLE_TIMEOUT_MS);
      }
    }
  }, [available, clearPendingSeek, duration, track.updatedAt, trackIdentity]);

  const handlePreviousClick = useCallback(() => {
    const action = previousButtonAction({
      elapsedSeconds: displayedElapsed,
      trackIdentity,
      restartMarker: previousRestartRef.current,
      nowMs: window.performance.now(),
    });

    if (action === "restart") {
      previousRestartRef.current = {
        trackIdentity,
        restartedAtMs: window.performance.now(),
      };
      if (previousRestartReleaseTimerRef.current !== null) {
        window.clearTimeout(previousRestartReleaseTimerRef.current);
      }
      void sendSeekCommand(0, true);
      previousRestartReleaseTimerRef.current = window.setTimeout(() => {
        previousRestartReleaseTimerRef.current = null;
        setSeekPreview(null);
        window.dispatchEvent(new Event("dashboard-status-refresh"));
      }, 700);
      return;
    }

    previousRestartRef.current = null;
    if (previousRestartReleaseTimerRef.current !== null) {
      window.clearTimeout(previousRestartReleaseTimerRef.current);
      previousRestartReleaseTimerRef.current = null;
    }
    setSeekPreview(null);
    void sendMediaCommand("previous");
  }, [displayedElapsed, sendMediaCommand, sendSeekCommand, trackIdentity]);

  const stopWidgetGesture = (event: ReactPointerEvent<HTMLElement>) => event.stopPropagation();

  const performHoldSeek = useCallback((session: NonNullable<typeof holdSessionRef.current>) => {
    if (duration === null || holdSessionRef.current !== session) return;
    const nextPosition = Math.max(0, Math.min(duration, session.target + session.direction * 5));
    if (nextPosition === session.target) return;
    session.target = nextPosition;
    setSeekPreview(nextPosition);
    void sendSeekCommand(nextPosition, true);
  }, [duration, sendSeekCommand]);

  const stopTransportHold = useCallback((cancelled = false) => {
    const session = holdSessionRef.current;
    if (!session) return;
    if (session.timeout !== null) window.clearTimeout(session.timeout);
    if (session.interval !== null) window.clearInterval(session.interval);
    holdSessionRef.current = null;
    if (cancelled) suppressTransportClickRef.current = false;
    if (session.active) {
      window.dispatchEvent(new Event("dashboard-status-refresh"));
      if (holdReleaseTimerRef.current !== null) window.clearTimeout(holdReleaseTimerRef.current);
      holdReleaseTimerRef.current = window.setTimeout(() => {
        setSeekPreview(null);
        window.dispatchEvent(new Event("dashboard-status-refresh"));
      }, 520);
    }
  }, []);

  const startTransportHold = useCallback((event: ReactPointerEvent<HTMLButtonElement>, direction: -1 | 1) => {
    stopWidgetGesture(event);
    if (!available || duration === null || pendingCommand !== null) return;
    stopTransportHold(true);
    if (holdReleaseTimerRef.current !== null) {
      window.clearTimeout(holdReleaseTimerRef.current);
      holdReleaseTimerRef.current = null;
    }
    suppressTransportClickRef.current = false;
    const session = {
      direction,
      target: displayedElapsed,
      timeout: null as number | null,
      interval: null as number | null,
      active: false,
    };
    holdSessionRef.current = session;
    event.currentTarget.setPointerCapture(event.pointerId);
    session.timeout = window.setTimeout(() => {
      if (holdSessionRef.current !== session) return;
      session.active = true;
      previousRestartRef.current = null;
      suppressTransportClickRef.current = true;
      performHoldSeek(session);
      session.interval = window.setInterval(() => performHoldSeek(session), 320);
    }, 450);
  }, [available, displayedElapsed, duration, pendingCommand, performHoldSeek, stopTransportHold]);

  const finishTransportHold = useCallback((event: ReactPointerEvent<HTMLButtonElement>, cancelled = false) => {
    stopWidgetGesture(event);
    stopTransportHold(cancelled);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }, [stopTransportHold]);

  useEffect(() => () => {
    const session = holdSessionRef.current;
    if (session?.timeout !== null && session?.timeout !== undefined) window.clearTimeout(session.timeout);
    if (session?.interval !== null && session?.interval !== undefined) window.clearInterval(session.interval);
    if (holdReleaseTimerRef.current !== null) window.clearTimeout(holdReleaseTimerRef.current);
    if (previousRestartReleaseTimerRef.current !== null) window.clearTimeout(previousRestartReleaseTimerRef.current);
    if (seekSettleTimerRef.current !== null) window.clearTimeout(seekSettleTimerRef.current);
  }, []);

  useEffect(() => {
    previousRestartRef.current = null;
    const pending = pendingSeekRef.current;
    if (pending && pending.trackIdentity !== trackIdentity) {
      clearPendingSeek();
      setSeekPreview(null);
    }
  }, [clearPendingSeek, trackIdentity]);

  useEffect(() => {
    const pending = pendingSeekRef.current;
    if (!pending || pending.trackIdentity !== trackIdentity) return;
    if (!seekStatusHasSettled({
      target: pending.target,
      sampledElapsed,
      baselineUpdatedAt: pending.baselineUpdatedAt,
      currentUpdatedAt: track.updatedAt,
    })) return;
    clearPendingSeek();
    setSeekPreview(null);
  }, [clearPendingSeek, sampledElapsed, track.updatedAt, trackIdentity]);

  return (
    <section className={`widget-card music-widget ${available ? "" : "is-empty"}`} aria-label={available ? localized(language, `${track.title} music player`, `${track.title} 음악 플레이어`) : localized(language, "YouTube Music player", "YouTube Music 플레이어")}>
      <div className={`music-artwork ${showArtwork ? "has-image" : ""}`}>
        {showArtwork ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={track.artworkURL!}
            alt={localized(language, `${track.title} album artwork`, `${track.title} 앨범 표지`)}
            draggable={false}
            onError={() => setFailedArtworkURL(track.artworkURL)}
          />
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l12-2v13M9 9l12-2" /><circle cx="6" cy="18" r="3" /><circle cx="18" cy="16" r="3" /></svg>
        )}
      </div>
      <div className="music-content">
        <div className="music-source"><span title={source}>{source}</span></div>
        <div className="music-copy">
          {available ? (
            <>
              <h2 title={track.title ?? undefined}>{track.title}</h2>
              <div className="music-meta-stack">
                <p title={track.artist ?? undefined}>{track.artist ?? localized(language, "Unknown artist", "알 수 없는 아티스트")}</p>
                {track.album && <small title={track.album}>{track.album}</small>}
              </div>
            </>
          ) : <p className="music-empty-label">{localized(language, "Nothing playing", "재생 중인 곡 없음")}</p>}
        </div>
        <div className="music-playback">
          <div className="music-controls" role="group" aria-label={localized(language, "Playback controls", "재생 제어")}>
            <button
              type="button"
              className="music-control-button"
              aria-label={localized(language, "Previous track", "이전 곡")}
              title={localized(language, "Click: restart or previous track · Hold: seek back 5 seconds", "클릭: 처음부터 또는 이전 곡 · 길게 누르기: 5초씩 뒤로")}
              disabled={!available || pendingCommand !== null}
              onPointerDown={(event) => startTransportHold(event, -1)}
              onPointerUp={(event) => finishTransportHold(event)}
              onPointerCancel={(event) => finishTransportHold(event, true)}
              onClick={() => {
                if (suppressTransportClickRef.current) {
                  suppressTransportClickRef.current = false;
                  return;
                }
                handlePreviousClick();
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 5.5v13M18 6.7 9.5 12l8.5 5.3V6.7Z" /></svg>
            </button>
            <button
              type="button"
              className={`music-control-button music-play-button ${pendingCommand === "toggle" ? "is-pending" : ""}`}
              aria-label={track.playing ? localized(language, "Pause", "일시 정지") : localized(language, "Play", "재생")}
              title={track.playing ? localized(language, "Pause", "일시 정지") : localized(language, "Play", "재생")}
              aria-pressed={track.playing}
              disabled={!available || pendingCommand !== null}
              onPointerDown={stopWidgetGesture}
              onClick={() => void sendMediaCommand("toggle")}
            >
              {track.playing
                ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6v12M16 6v12" /></svg>
                : <svg viewBox="0 0 24 24" aria-hidden="true"><path className="play-glyph" d="m9 6 9 6-9 6V6Z" /></svg>}
            </button>
            <button
              type="button"
              className="music-control-button"
              aria-label={localized(language, "Next track", "다음 곡")}
              title={localized(language, "Click: next track · Hold: seek forward 5 seconds", "클릭: 다음 곡 · 길게 누르기: 5초씩 앞으로")}
              disabled={!available || pendingCommand !== null}
              onPointerDown={(event) => startTransportHold(event, 1)}
              onPointerUp={(event) => finishTransportHold(event)}
              onPointerCancel={(event) => finishTransportHold(event, true)}
              onClick={() => {
                if (suppressTransportClickRef.current) {
                  suppressTransportClickRef.current = false;
                  return;
                }
                previousRestartRef.current = null;
                void sendMediaCommand("next");
              }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M17.5 5.5v13M6 6.7l8.5 5.3L6 17.3V6.7Z" /></svg>
            </button>
          </div>
          <div className="music-timeline" role="group" aria-label={duration === null ? localized(language, "Playback time unavailable", "재생 시간 확인 불가") : `${formatPlaybackTime(displayedElapsed)} / ${formatPlaybackTime(duration)}`}>
            <div
              className={`music-progress ${seekPreview !== null ? "is-seeking" : ""}`}
              style={{ "--music-progress": `${progress}%` } as CSSProperties}
            >
              <i key={track.title ?? "empty"} style={{ transform: `scaleX(${progress / 100})` }} />
              <input
                type="range"
                min="0"
                max={duration ?? 1}
                step="0.1"
                value={displayedElapsed}
                disabled={!available || duration === null}
                aria-label={localized(language, "Playback position", "재생 위치")}
                aria-valuetext={duration === null ? localized(language, "Playback time unavailable", "재생 시간 확인 불가") : `${formatPlaybackTime(displayedElapsed)} / ${formatPlaybackTime(duration)}`}
                data-widget-gesture="ignore"
                onPointerDown={(event) => {
                  stopWidgetGesture(event);
                  previousRestartRef.current = null;
                  clearPendingSeek();
                  const rect = event.currentTarget.getBoundingClientRect();
                  const pointerPosition = seekPositionForPointer({
                    clientX: event.clientX,
                    trackLeft: rect.left,
                    trackWidth: rect.width,
                    duration: duration ?? 0,
                  });
                  seekPointerPositionRef.current = pointerPosition;
                  setSeekPreview(pointerPosition);
                }}
                onPointerUp={(event) => {
                  stopWidgetGesture(event);
                  const pointerPosition = seekPointerPositionRef.current ?? Number(event.currentTarget.value);
                  seekPointerPositionRef.current = null;
                  void sendSeekCommand(pointerPosition);
                }}
                onPointerCancel={(event) => {
                  stopWidgetGesture(event);
                  seekPointerPositionRef.current = null;
                  clearPendingSeek();
                  setSeekPreview(null);
                }}
                onChange={(event) => {
                  const nextPosition = Number(event.currentTarget.value);
                  seekPointerPositionRef.current = nextPosition;
                  setSeekPreview(nextPosition);
                }}
                onKeyDown={(event) => {
                  if (!MUSIC_SEEK_KEYS.has(event.key)) return;
                  clearPendingSeek();
                  seekPointerPositionRef.current = null;
                }}
                onKeyUp={(event) => {
                  if (MUSIC_SEEK_KEYS.has(event.key)) {
                    void sendSeekCommand(Number(event.currentTarget.value));
                  }
                }}
              />
            </div>
            <div className="music-time"><span>{available ? formatPlaybackTime(displayedElapsed) : "—:—"}</span><span>{available ? formatPlaybackTime(duration) : "—:—"}</span></div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Ring({ value, label, system, user, color = "#0a84ff" }: { value: number | null; label: string; system?: number; user?: number; color?: string }) {
  const language = useDashboardLanguage();
  const safe = clamp(value);
  const systemValue = clamp(system);
  const userValue = Math.min(clamp(user), 100 - systemValue);
  const background = system !== undefined && user !== undefined
    ? `conic-gradient(#ff453a 0 ${systemValue}%, #0a84ff ${systemValue}% ${systemValue + userValue}%, rgba(255,255,255,.24) ${systemValue + userValue}% 100%)`
    : `conic-gradient(${color} 0 ${safe}%, rgba(255,255,255,.24) ${safe}% 100%)`;
  return (
    <div className="gauge-ring" style={{ background }} role="img" aria-label={`${label} ${value === null ? localized(language, "unavailable", "확인 불가") : localized(language, `${Math.round(value)} percent`, `${Math.round(value)}퍼센트`)}`}>
      <div className="gauge-center"><strong>{value === null ? "—" : `${Math.round(value)}%`}</strong><span>{label}</span></div>
    </div>
  );
}

function MemoryRing({ memory }: { memory: SystemStatus["memory"] }) {
  const language = useDashboardLanguage();
  const total = Math.max(0, memory.totalBytes);
  const percent = (bytes: number) => total > 0 ? clamp((bytes / total) * 100) : 0;
  const app = percent(memory.appBytes);
  const wired = Math.min(percent(memory.wiredBytes), 100 - app);
  const compressed = Math.min(percent(memory.compressedBytes), 100 - app - wired);
  const appEnd = app;
  const wiredEnd = appEnd + wired;
  const compressedEnd = wiredEnd + compressed;
  const background = `conic-gradient(#0a84ff 0 ${appEnd}%, #ff9f0a ${appEnd}% ${wiredEnd}%, #ff375f ${wiredEnd}% ${compressedEnd}%, rgba(255,255,255,.24) ${compressedEnd}% 100%)`;
  const description = localized(
    language,
    `RAM ${Math.round(memory.usage)} percent, App ${formatGB(memory.appBytes)}, Wired ${formatGB(memory.wiredBytes)}, Compressed ${formatGB(memory.compressedBytes)}`,
    `RAM ${Math.round(memory.usage)}퍼센트, App ${formatGB(memory.appBytes)}, Wired ${formatGB(memory.wiredBytes)}, Compressed ${formatGB(memory.compressedBytes)}`,
  );

  return (
    <div className="gauge-ring memory-ring" style={{ background }} role="img" aria-label={description} title={description}>
      <div className="gauge-center"><strong>{Math.round(memory.usage)}%</strong><span>RAM</span></div>
    </div>
  );
}

function CPUGauge({ store }: { store: StatusStore }) {
  const cpu = useMetric(store, "cpu");
  const language = useDashboardLanguage();
  return (
    <section className="widget-card stat-widget cpu-widget">
      <Ring value={cpu.usage} label="CPU" system={cpu.systemUsage} user={cpu.userUsage} />
      <div className="legend-list">
        <div><i className="legend-color red" /><span>{localized(language, "System", "시스템")}</span><b>{Math.round(cpu.systemUsage)}%</b></div>
        <div><i className="legend-color blue" /><span>{localized(language, "User", "사용자")}</span><b>{Math.round(cpu.userUsage)}%</b></div>
      </div>
    </section>
  );
}

function GPUGauge({ store }: { store: StatusStore }) {
  const gpu = useMetric(store, "gpu");
  const language = useDashboardLanguage();
  return (
    <section className="widget-card stat-widget gpu-widget">
      <Ring value={gpu.usage ?? null} label="GPU" color="#b8b8b8" />
      <div className="value-list">
        <div><span>{localized(language, "Render", "렌더")}</span><b>{gpu.renderUsage == null ? "—" : `${Math.round(gpu.renderUsage)}%`}</b></div>
        <div><span>{localized(language, "Tiler", "타일러")}</span><b>{gpu.tilerUsage == null ? "—" : `${Math.round(gpu.tilerUsage)}%`}</b></div>
      </div>
    </section>
  );
}

function RAMGauge({ store }: { store: StatusStore }) {
  const memory = useMetric(store, "memory");
  const language = useDashboardLanguage();
  const pressureTone = memoryPressureTone(memory.pressureLevel);

  return (
    <section className="widget-card stat-widget ram-widget">
      <MemoryRing memory={memory} />
      <div className="value-list ram-value-list">
        <div><span>{localized(language, "Used / Total", "사용 / 전체")}</span><b>{formatGB(memory.usedBytes)} / {formatGB(memory.totalBytes)}</b></div>
        <div>
          <span>{localized(language, "Pressure / Swap", "압력 / 스왑")}</span>
          <b>
            <span className={`memory-pressure pressure-${pressureTone}`}>
              {memory.pressureLevel} ({language === "ko" ? ({ Normal: "정상", Warning: "주의", Critical: "위험", Unknown: "알 수 없음" } as Record<string, string>)[memoryPressureLabel(memory.pressureLevel)] : memoryPressureLabel(memory.pressureLevel)})
            </span>
            {" / "}{formatMemorySize(memory.swapUsedBytes)}
          </b>
        </div>
      </div>
    </section>
  );
}

function DeviceGlyph({ type }: { type: DeviceIconType }) {
  const iconProps = { "aria-hidden": true, size: 24, weight: "fill" as const };
  if (type === "mouse") return <MouseSimple {...iconProps} />;
  if (type === "keyboard") return <Keyboard {...iconProps} />;
  if (type === "headphones") return <Headphones {...iconProps} />;
  if (type === "gamepad") return <GameController {...iconProps} />;
  if (type === "phone") return <DeviceMobile {...iconProps} />;
  if (type === "tablet") return <DeviceTablet {...iconProps} />;
  if (type === "laptop") return <Laptop {...iconProps} />;
  if (type === "watch") return <Watch {...iconProps} />;
  if (type === "speaker") return <SpeakerHifi {...iconProps} />;
  if (type === "camera") return <Camera {...iconProps} />;
  if (type === "stylus") return <PencilSimple {...iconProps} />;
  if (type === "earbuds") {
    return (
      <svg className="device-symbol device-symbol-earbuds" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M7.25 2.5A4.25 4.25 0 0 0 3 6.75v1.5A3.75 3.75 0 0 0 6.75 12H8v7.25a2.25 2.25 0 0 0 4.5 0V7.75A5.25 5.25 0 0 0 7.25 2.5Zm9.5 0a4.25 4.25 0 0 1 4.25 4.25v1.5A3.75 3.75 0 0 1 17.25 12H16v7.25a2.25 2.25 0 0 1-2.25 2.25V7.75a3 3 0 0 1 3-3 1 1 0 0 1 0 2 1 1 0 0 0-1 1V10h1.5A1.75 1.75 0 0 0 19 8.25v-1.5a2.25 2.25 0 0 0-2.25-2.25 1 1 0 0 1 0-2Z" />
      </svg>
    );
  }
  if (type === "trackpad") {
    return (
      <svg className="device-symbol device-symbol-trackpad" viewBox="0 0 24 24" aria-hidden="true">
        <path fillRule="evenodd" d="M5.25 3h13.5A3.25 3.25 0 0 1 22 6.25v11.5A3.25 3.25 0 0 1 18.75 21H5.25A3.25 3.25 0 0 1 2 17.75V6.25A3.25 3.25 0 0 1 5.25 3Zm0 2A1.25 1.25 0 0 0 4 6.25v10.5h16V6.25A1.25 1.25 0 0 0 18.75 5H5.25ZM4.1 18.75c.32.18.72.25 1.15.25h13.5c.43 0 .83-.07 1.15-.25H4.1Z" clipRule="evenodd" />
      </svg>
    );
  }
  return <BluetoothConnected {...iconProps} />;
}

function DevicesWidget({ bluetooth, profiles, options }: { bluetooth: BluetoothDevice[]; profiles: DeviceProfiles; options: DeviceWidgetOptions }) {
  const language = useDashboardLanguage();
  const devices = bluetooth.filter((device) => device.connected).slice(0, 4);

  return (
    <section className="widget-card devices-widget" aria-label={localized(language, "Connected device batteries", "연결 기기 배터리")}>
      {devices.length ? (
        <div className={`device-grid count-${Math.min(4, devices.length)}`}>
          {devices.map((device) => {
            const icon = profiles[device.id]?.icon ?? inferDeviceIcon(device.name);
            const battery = typeof device.battery === "number" && Number.isFinite(device.battery) ? device.battery : null;
            const batteryLabel = battery === null ? "—" : `${Math.round(battery)}%`;
            const batteryAriaLabel = battery === null
              ? localized(language, "battery unavailable", "배터리 정보 없음")
              : localized(language, `battery ${batteryLabel}`, `배터리 ${batteryLabel}`);
            return (
              <div role="group" className={`device-gauge ${battery === null ? "battery-unavailable" : ""}`} key={device.id} aria-label={`${device.name}, ${batteryAriaLabel}`}>
                <div className="device-ring" style={battery === null ? undefined : { background: `conic-gradient(#30d158 0 ${clamp(battery)}%, rgba(255,255,255,.13) ${clamp(battery)}% 100%)` }}>
                  <div className="device-ring-content">
                    {options.showIcon && <DeviceGlyph type={icon} />}
                    {options.deviceNamePosition === "inside" && <small className="device-inside-name" title={device.name}>{device.name}</small>}
                    {battery !== null && options.batteryTextPosition === "inside" && <span>{batteryLabel}</span>}
                  </div>
                </div>
                {(options.deviceNamePosition === "below" || (battery !== null && options.batteryTextPosition === "below")) && (
                  <div className="device-gauge-footer">
                    {options.deviceNamePosition === "below" && <small title={device.name}>{device.name}</small>}
                    {battery !== null && options.batteryTextPosition === "below" && <span>{batteryLabel}</span>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="devices-empty">
          <DeviceGlyph type="generic" />
          <span>{localized(language, "No connected Bluetooth devices", "연결된 Bluetooth 기기 없음")}</span>
        </div>
      )}
    </section>
  );
}

const ENGLISH_SMALL_NUMBERS = ["ZERO", "ONE", "TWO", "THREE", "FOUR", "FIVE", "SIX", "SEVEN", "EIGHT", "NINE", "TEN", "ELEVEN", "TWELVE", "THIRTEEN", "FOURTEEN", "FIFTEEN", "SIXTEEN", "SEVENTEEN", "EIGHTEEN", "NINETEEN"];
const ENGLISH_TENS = ["", "", "TWENTY", "THIRTY", "FORTY", "FIFTY"];
const KOREAN_SMALL_NUMBERS = ["영", "일", "이", "삼", "사", "오", "육", "칠", "팔", "구", "십"];

function englishClockNumber(value: number) {
  if (value < 20) return ENGLISH_SMALL_NUMBERS[value];
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return `${ENGLISH_TENS[tens]}${ones ? ` ${ENGLISH_SMALL_NUMBERS[ones]}` : ""}`;
}

function koreanClockNumber(value: number) {
  if (value <= 10) return KOREAN_SMALL_NUMBERS[value];
  const tens = Math.floor(value / 10);
  const ones = value % 10;
  return `${tens > 1 ? KOREAN_SMALL_NUMBERS[tens] : ""}십${ones ? KOREAN_SMALL_NUMBERS[ones] : ""}`;
}

function DigitalClockFace({ theme, now, language }: { theme: ClockThemeId; now: Date; language: DashboardLanguage }) {
  const layout = clockLayoutFor("digitalClock", theme) as DigitalClockLayout;
  const hour = String(now.getHours()).padStart(2, "0");
  const minute = String(now.getMinutes()).padStart(2, "0");
  const seconds = String(now.getSeconds()).padStart(2, "0");
  const time = `${hour}:${minute}`;
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  const { weekday, shortWeekday, monthDay, fullDate } = useMemo(() => {
    const date = new Date(year, month, day, 12);
    const locale = localeFor(language);
    return {
      weekday: date.toLocaleDateString(locale, { weekday: "long" }),
      shortWeekday: date.toLocaleDateString(locale, { weekday: "short" }).toUpperCase(),
      monthDay: date.toLocaleDateString(locale, { month: "short", day: "numeric" }).toUpperCase(),
      fullDate: date.toLocaleDateString(locale, { month: "long", day: "numeric", weekday: "long" }),
    };
  }, [year, month, day, language]);
  const offset = -now.getTimezoneOffset();
  const zone = offset === 0 ? "UTC" : `UTC${offset < 0 ? "−" : "+"}${String(Math.floor(Math.abs(offset) / 60)).padStart(2, "0")}:${String(Math.abs(offset) % 60).padStart(2, "0")}`;
  const machineDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

  if (layout === "split") {
    return <div className="digital-face digital-face-split">
      <header><span>{shortWeekday}</span><small>{zone}</small></header>
      <div className="digital-split-time"><strong>{hour}</strong><i>:</i><strong>{minute}</strong></div>
      <footer><span>{seconds} SEC</span><span>{monthDay}</span></footer>
    </div>;
  }

  if (layout === "terminal") {
    return <div className="digital-face digital-face-terminal">
      <small>{zone}</small>
      <strong><i>&gt;</i>{time}<b>:{seconds}</b></strong>
      <span>{machineDate}</span>
    </div>;
  }

  if (layout === "flip") {
    const digits = `${hour}${minute}`.split("");
    return <div className="digital-face digital-face-flip">
      <header><span>{shortWeekday}</span><small>{monthDay}</small></header>
      <div className="digital-flip-time">
        {digits.map((digit, index) => <span key={`${digit}-${index}`} className="flip-digit">{digit}</span>)}
        <i>:</i>
      </div>
      <footer><span>{zone}</span><b>{seconds}</b></footer>
    </div>;
  }

  if (layout === "editorial") {
    return <div className="digital-face digital-face-editorial">
      <header><strong>{weekday}</strong><span>{monthDay}</span></header>
      <div><b>{hour}</b><i>:</i><b>{minute}</b></div>
      <footer><span>{now.getFullYear()}</span><strong>{seconds}</strong></footer>
    </div>;
  }

  if (layout === "outline") {
    return <div className="digital-face digital-face-outline">
      <header><span>{zone}</span><small>{shortWeekday}</small></header>
      <strong>{time}</strong>
      <div><i /><b>{seconds}</b><i /></div>
      <footer>{monthDay}</footer>
    </div>;
  }

  if (layout === "radial") {
    const secondsProgress = (Number(seconds) / 60) * 100;
    return <div className="digital-face digital-face-radial">
      <div className="digital-radial-dial">
        <svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="45" pathLength="100" /><circle className="radial-progress" cx="50" cy="50" r="45" pathLength="100" style={{ strokeDashoffset: 100 - secondsProgress }} /></svg>
        <strong>{time}</strong><b>{seconds}</b>
      </div>
      <small>{shortWeekday} · {monthDay}</small>
    </div>;
  }

  if (layout === "instrument") {
    return <div className="digital-face digital-face-instrument">
      <header><span>{localized(language, "Local time", "현지 시각")}</span><b>{zone}</b></header>
      <strong>{time}</strong>
      <div className="instrument-cells"><span><i>{localized(language, "Sec", "초")}</i><b>{seconds}</b></span><span><i>{localized(language, "Day", "요일")}</i><b>{shortWeekday}</b></span><span><i>{localized(language, "Date", "일")}</i><b>{now.getDate()}</b></span></div>
    </div>;
  }

  if (layout === "minimal") {
    return <div className="digital-face digital-face-minimal">
      <span>{zone}</span><strong>{time}</strong><small>{shortWeekday} · {seconds}</small>
    </div>;
  }

  if (layout === "word") {
    const wordHour = language === "ko" ? `${koreanClockNumber(now.getHours())}시` : englishClockNumber(now.getHours());
    const wordMinute = language === "ko" ? (now.getMinutes() ? `${koreanClockNumber(now.getMinutes())}분` : "정각") : (now.getMinutes() ? englishClockNumber(now.getMinutes()) : "O'CLOCK");
    return <div className="digital-face digital-face-word">
      <strong>{wordHour}</strong><b>{wordMinute}</b>
      <footer><span>{time}</span><small>{monthDay}</small></footer>
    </div>;
  }

  return <div className="digital-face digital-face-stacked">
    <span>{fullDate}</span>
    <div><strong>{time}</strong><b>{seconds}</b></div>
    <small>{zone}</small>
  </div>;
}

function DigitalClockWidget({ theme = "digital-clean" }: { theme?: ClockThemeId }) {
  const language = useDashboardLanguage();
  const now = useClock();
  const layout = clockLayoutFor("digitalClock", theme) as DigitalClockLayout;
  return (
    <section className={`widget-card digital-clock-widget digital-layout-${layout} clock-theme-${theme}`} aria-label={`${localized(language, "Current time", "현재 시각")} ${now.toLocaleTimeString(localeFor(language))}`}>
      <DigitalClockFace theme={theme} now={now} language={language} />
    </section>
  );
}

function readLocalDay() {
  return clockSnapshot.getFullYear() * 10000 + (clockSnapshot.getMonth() + 1) * 100 + clockSnapshot.getDate();
}

function DateWidget() {
  const language = useDashboardLanguage();
  const day = useSyncExternalStore(subscribeClock, readLocalDay, readLocalDay);
  const now = new Date(Math.floor(day / 10000), Math.floor(day / 100) % 100 - 1, day % 100, 12);
  return (
    <section className="widget-card date-widget" aria-label={now.toLocaleDateString(localeFor(language), { dateStyle: "full" })}>
      <span>{now.toLocaleDateString(localeFor(language), { year: "numeric", month: "long" })}</span>
      <strong>{now.getDate()}</strong>
      <b>{now.toLocaleDateString(localeFor(language), { weekday: "long" })}</b>
    </section>
  );
}

function BatteryWidget({ store }: { store: StatusStore }) {
  const battery = useMetric(store, "battery");
  const host = useMetric(store, "host");
  const language = useDashboardLanguage();
  const percentage = battery.percentage ?? null;
  return (
    <section className="widget-card stat-widget battery-widget" aria-label={localized(language, "Mac battery status", "Mac 배터리 상태")}>
      <Ring value={percentage} label={localized(language, "Battery", "배터리")} color="#30d158" />
      <div className="value-list">
        <div><span>{localized(language, "Status", "상태")}</span><b>{percentage === null ? localized(language, "Unavailable", "확인 불가") : battery.charging ? localized(language, "Charging", "충전 중") : localized(language, "On battery", "배터리 사용")}</b></div>
        <div><span>{localized(language, "Device", "기기")}</span><b title={host.name}>{host.name}</b></div>
      </div>
    </section>
  );
}

function TemperatureGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 14.5V5a2 2 0 0 1 4 0v9.5a4.5 4.5 0 1 1-4 0Z" /><path d="M12 7v9" /></svg>;
}

function NetworkGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9.5a14.4 14.4 0 0 1 18 0M6.5 13a9.4 9.4 0 0 1 11 0M10 16.5a4 4 0 0 1 4 0" /><circle cx="12" cy="20" r="1" /></svg>;
}

function PhotoGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3" /><circle cx="9" cy="9" r="2" /><path d="m5.5 17 4.3-4.3 3.1 3.1 2.2-2.2 3.4 3.4" /></svg>;
}

function TemperatureWidget({ store }: { store: StatusStore }) {
  const temperature = useMetric(store, "temperature");
  const language = useDashboardLanguage();
  const cpu = temperature.cpuCelsius ?? null;
  const gpu = temperature.gpuCelsius ?? null;
  const hottest = Math.max(cpu ?? 0, gpu ?? 0);
  const progress = clamp(((hottest - 25) / 75) * 100);
  const tone = hottest >= 90 || temperature.thermalState === "critical" ? "critical"
    : hottest >= 78 || temperature.thermalState === "serious" ? "serious"
      : hottest >= 65 || temperature.thermalState === "fair" ? "fair" : "nominal";
  const toneLabel = !hottest && temperature.thermalState === "unknown" ? localized(language, "Unavailable", "정보 없음") : language === "ko" ? { nominal: "정상", fair: "따뜻함", serious: "높음", critical: "위험" }[tone] : { nominal: "Normal", fair: "Warm", serious: "High", critical: "Critical" }[tone];
  return (
    <section className={`widget-card temperature-widget temperature-${tone}`} aria-label={localized(language, `System temperature ${hottest ? `${Math.round(hottest)} degrees` : "unavailable"}`, `시스템 온도 ${hottest ? `${Math.round(hottest)}도` : "확인 불가"}`)}>
      <header><span className="metric-icon"><TemperatureGlyph /></span><div><strong>{localized(language, "Temperature", "온도")}</strong><small>{toneLabel}</small></div></header>
      <div className="temperature-gauge" style={{ "--temperature-progress": `${progress}%` } as CSSProperties}>
        <div><strong>{hottest ? Math.round(hottest) : "—"}<sup>{hottest ? "°" : ""}</sup></strong><span>{localized(language, "Peak", "최고")}</span></div>
      </div>
      <div className="temperature-values">
        <div><span>CPU</span><b>{cpu === null ? "—" : `${cpu.toFixed(1)}°C`}</b></div>
        <div><span>GPU</span><b>{gpu === null ? "—" : `${gpu.toFixed(1)}°C`}</b></div>
      </div>
    </section>
  );
}

function NetworkWidget({ store }: { store: StatusStore }) {
  const network = useMetric(store, "network");
  const language = useDashboardLanguage();
  const downloadLevel = clamp(Math.log10(network.downloadBytesPerSecond + 1) / 8 * 100);
  const uploadLevel = clamp(Math.log10(network.uploadBytesPerSecond + 1) / 8 * 100);
  return (
    <section className="widget-card network-widget" aria-label={localized(language, `Network ${network.connected ? "connected" : "disconnected"}`, `네트워크 ${network.connected ? "연결됨" : "연결 끊김"}`)}>
      <header>
        <span className={`metric-icon ${network.connected ? "online" : "offline"}`}><NetworkGlyph /></span>
        <div><strong>{network.connected ? localized(language, "Online", "온라인") : localized(language, "Offline", "오프라인")}</strong><small>{network.interfaceName ?? localized(language, "No network", "네트워크 없음")}{network.localAddress ? ` · ${network.localAddress}` : ""}</small></div>
      </header>
      <div className="network-rates">
        <div><span><i>↓</i> {localized(language, "Download", "다운로드")}</span><strong>{formatDataRate(network.downloadBytesPerSecond)}</strong><b><i style={{ width: `${downloadLevel}%` }} /></b></div>
        <div><span><i>↑</i> {localized(language, "Upload", "업로드")}</span><strong>{formatDataRate(network.uploadBytesPerSecond)}</strong><b><i style={{ width: `${uploadLevel}%` }} /></b></div>
      </div>
      <footer><span>{localized(language, "Received", "받음")} {formatMemorySize(network.totalReceivedBytes)}</span><span>{localized(language, "Sent", "보냄")} {formatMemorySize(network.totalSentBytes)}</span></footer>
    </section>
  );
}

function StorageWidget({ store }: { store: StatusStore }) {
  const storage = useMetric(store, "storage");
  const language = useDashboardLanguage();
  return (
    <section className="widget-card stat-widget storage-widget" aria-label={localized(language, `Storage ${Math.round(storage.usage)} percent used`, `저장 공간 ${Math.round(storage.usage)}퍼센트 사용 중`)}>
      <Ring value={storage.totalBytes > 0 ? storage.usage : null} label={localized(language, "Storage", "저장 공간")} color="#bf5af2" />
      <div className="value-list">
        <div><span>{localized(language, "Used", "사용 중")}</span><b>{formatMemorySize(storage.usedBytes)}</b></div>
        <div><span>{localized(language, "Available", "사용 가능")}</span><b>{formatMemorySize(storage.freeBytes)}</b></div>
      </div>
    </section>
  );
}

// Only the built-in time zone choices reach this cache.
const zoneFormats = new Map<string, Intl.DateTimeFormat>();
function zoneFormat(timeZone: string, dateLanguage?: DashboardLanguage) {
  const key = `${timeZone}/${dateLanguage ?? "time"}`;
  let format = zoneFormats.get(key);
  if (!format) {
    format = dateLanguage
      ? new Intl.DateTimeFormat(localeFor(dateLanguage), { timeZone, weekday: "short", month: "numeric", day: "numeric" })
      : new Intl.DateTimeFormat("en-GB", { timeZone, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    zoneFormats.set(key, format);
  }
  return format;
}

function zonedClockParts(now: Date, timeZone: string) {
  const parts = zoneFormat(timeZone).formatToParts(now);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return { hour: value("hour") % 24, minute: value("minute"), second: value("second") };
}

function WorldClockWidget({ options }: { options: WorldClockOptions }) {
  const language = useDashboardLanguage();
  const now = useClock();
  const zones = options.zones;
  return (
    <section className={`widget-card world-clock-widget mode-${options.mode}`} aria-label={localized(language, "World clocks", "세계 시간")}>
      <div className={`world-clock-grid count-${zones.length}`}>
        {zones.map((zone) => {
          const location = WORLD_TIME_ZONES.find((item) => item.value === zone) ?? WORLD_TIME_ZONES[0];
          const time = zonedClockParts(now, zone);
          const hourAngle = (time.hour % 12) * 30 + time.minute * 0.5;
          const minuteAngle = time.minute * 6 + time.second * 0.1;
          const secondAngle = time.second * 6;
          return (
            <article key={zone}>
              {options.mode === "analog" ? (
                <div className="world-analog-face" aria-hidden="true">
                  {Array.from({ length: 12 }, (_, index) => <i key={index} style={{ transform: `rotate(${index * 30}deg)` }} />)}
                  <b className="world-hour-hand" style={{ transform: `translateX(-50%) rotate(${hourAngle}deg)` }} />
                  <b className="world-minute-hand" style={{ transform: `translateX(-50%) rotate(${minuteAngle}deg)` }} />
                  <b className="world-second-hand" style={{ transform: `translateX(-50%) rotate(${secondAngle}deg)` }} />
                  <em />
                </div>
              ) : (
                <div className="world-digital-time"><strong>{String(time.hour).padStart(2, "0")}:{String(time.minute).padStart(2, "0")}</strong><b>{String(time.second).padStart(2, "0")}</b></div>
              )}
              <div className="world-location"><strong>{localized(language, location.label, location.labelKo)}</strong><small>{zoneFormat(zone, language).format(now)}</small></div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

function timerParts(milliseconds: number, mode: TimerOptions["mode"]) {
  const round = mode === "pomodoro" ? Math.ceil : Math.floor;
  const totalSeconds = Math.max(0, round(milliseconds / 1000));
  return {
    hours: Math.floor(totalSeconds / 3600),
    minutes: Math.floor(totalSeconds / 60) % 60,
    seconds: totalSeconds % 60,
  };
}

function formatTimerDisplay(milliseconds: number, mode: TimerOptions["mode"]) {
  const parts = timerParts(milliseconds, mode);
  const hours = String(parts.hours).padStart(2, "0");
  const minutes = String(parts.minutes).padStart(2, "0");
  const seconds = String(parts.seconds).padStart(2, "0");
  return mode === "stopwatch" || parts.hours > 0 ? `${hours}:${minutes}:${seconds}` : `${minutes}:${seconds}`;
}

function formatTodayWork(milliseconds: number, language: DashboardLanguage) {
  const totalMinutes = Math.floor(Math.max(0, milliseconds) / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (language === "ko") return hours ? `${hours}시간 ${minutes}분` : `${minutes}분`;
  return hours ? `${hours}h ${minutes}m` : `${minutes}m`;
}

function timerPhaseLabel(phase: TimerPhase, language: DashboardLanguage) {
  if (phase === "focus") return localized(language, "Focus", "집중");
  if (phase === "shortBreak") return localized(language, "Short Break", "짧은 휴식");
  return localized(language, "Long Break", "긴 휴식");
}

function TimerPlayGlyph({ paused }: { paused: boolean }) {
  return paused
    ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 7 8 5-8 5Z" /></svg>
    : <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 7v10M15 7v10" /></svg>;
}

function TimerResetGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 8.5A7.5 7.5 0 1 1 4.8 14M5.5 8.5V4m0 4.5H10" /></svg>;
}

function TimerSkipGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 7 7 5-7 5Zm8 0 7 5-7 5Z" /></svg>;
}

function TimerAlarmGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6.5 17.5h11M8 17.5V11a4 4 0 0 1 8 0v6.5M10 20h4M7 4.5 4.5 7M17 4.5 19.5 7" /></svg>;
}

function TimerStopAlertGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="1.5" /></svg>;
}

function formatAlarmCountdown(milliseconds: number) {
  const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor(totalSeconds / 60) % 60;
  const seconds = totalSeconds % 60;
  return hours
    ? `${hours}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`
    : `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

async function playTimerAlertSound(sound: MacOSAlertSound) {
  try {
    await fetch(`/api/alert/sound?name=${encodeURIComponent(sound)}`, { method: "POST", signal: AbortSignal.timeout(1_800) });
  } catch {
    // Flashing remains available if the system sound cannot be played.
  }
}

function TimerAlarmMenu({ position, snapshot, mode, phase, language, onSet, onDismiss, onClose }: {
  position: { offset: number; left: number; origin: "top" | "bottom" };
  snapshot: TimerSnapshot;
  mode: TimerOptions["mode"];
  phase: TimerPhase;
  language: DashboardLanguage;
  onSet: (durationMs: number) => void;
  onDismiss: () => void;
  onClose: () => void;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  useDialogFocus(closeRef);
  const [customOpen, setCustomOpen] = useState(false);
  const [customAmount, setCustomAmount] = useState("20");
  const [customUnit, setCustomUnit] = useState<"hr" | "min" | "sec">("min");
  const [error, setError] = useState("");
  const l = useCallback((en: string, ko: string) => localized(language, en, ko), [language]);
  const pomodoro = mode === "pomodoro";
  const phaseName = timerPhaseLabel(phase, language);

  useEffect(() => {
    const closeOnOutsidePress = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Element && target.closest("[data-timer-alarm-trigger]")) return;
      if (!menuRef.current?.contains(target as Node)) onClose();
    };
    const closeOnEscape = (event: globalThis.KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    const closeOnViewportChange = () => onClose();
    document.addEventListener("pointerdown", closeOnOutsidePress);
    document.addEventListener("keydown", closeOnEscape);
    window.addEventListener("resize", closeOnViewportChange);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      document.removeEventListener("keydown", closeOnEscape);
      window.removeEventListener("resize", closeOnViewportChange);
    };
  }, [onClose]);

  useEffect(() => {
    if (customOpen) inputRef.current?.focus({ preventScroll: true });
  }, [customOpen]);

  const submitCustomAlarm = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsedAmount = Number(customAmount.trim());
    const unitMs = customUnit === "hr" ? 60 * 60_000 : customUnit === "min" ? 60_000 : 1_000;
    const durationMs = parsedAmount * unitMs;
    if (customAmount.trim() === "" || !Number.isInteger(parsedAmount) || parsedAmount < 1 || durationMs > 24 * 60 * 60_000) {
      setError(l("Enter a whole-number duration from 1 second to 24 hours.", "1초부터 24시간까지 정수로 입력하세요."));
      return;
    }
    onSet(durationMs);
    onClose();
  };

  return (
    <div
      ref={menuRef}
      className={`timer-alarm-popover origin-${position.origin}`}
      role="dialog"
      aria-label={pomodoro ? l(`Set ${phaseName} duration`, `${phaseName} 시간 설정`) : l("Set stopwatch alarm", "스톱워치 알람 설정")}
      style={{
        [position.origin]: position.offset,
        left: position.left,
        maxHeight: `calc(100dvh - ${position.offset + 12}px)`,
      }}
    >
      <header>
        <div>
          <strong>{snapshot.alarmTriggered
            ? l("Time's up", "알림 시간입니다")
            : pomodoro
              ? `${phaseName} · ${formatAlarmCountdown(snapshot.durationMs)}`
              : snapshot.alarmRemainingMs !== null
                ? formatAlarmCountdown(snapshot.alarmRemainingMs)
                : l("Alarm duration", "알람 시간")}</strong>
        </div>
        <button ref={closeRef} type="button" aria-label={l("Close alarm menu", "알람 메뉴 닫기")} onClick={onClose}><CloseGlyph /></button>
      </header>
      {snapshot.alarmTriggered && <button type="button" className="timer-alarm-stop" onClick={() => { onDismiss(); onClose(); }}>{l("Stop alert", "알림 끄기")}</button>}
      {!pomodoro && snapshot.alarmArmed && <button type="button" className="timer-alarm-cancel" onClick={() => { onDismiss(); onClose(); }}>{l("Cancel current alarm", "현재 알람 취소")}</button>}
      <div className="timer-alarm-presets" aria-label={pomodoro ? l("Pomodoro duration", "뽀모도로 시간") : l("Alarm duration", "알람 시간")}>{[10, 15, 30, 45, 60].map((minutes) => (
        <button type="button" key={minutes} onClick={() => { onSet(minutes * 60_000); onClose(); }}><span>{minutes}</span><small>{l("min", "분")}</small></button>
      ))}</div>
      <button type="button" className={`timer-alarm-custom-toggle ${customOpen ? "selected" : ""}`} aria-expanded={customOpen} onClick={() => { setCustomOpen((current) => !current); setError(""); }}>
        <TimerAlarmGlyph /><span>{l("Custom", "직접 입력")}</span>
      </button>
      {customOpen && <form className="timer-alarm-custom-form" onSubmit={submitCustomAlarm}>
        <label><span>{l("Time", "시간")}</span><input ref={inputRef} type="number" min="1" max={customUnit === "hr" ? 24 : customUnit === "min" ? 1_440 : 86_400} step="1" value={customAmount} aria-label={l("Custom alarm time", "직접 입력할 알람 시간")} onChange={(event) => { setCustomAmount(event.currentTarget.value); setError(""); }} /></label>
        <select value={customUnit} aria-label={l("Alarm time unit", "알람 시간 단위")} onChange={(event) => { setCustomUnit(event.currentTarget.value as "hr" | "min" | "sec"); setError(""); }}>
          <option value="hr">{l("hr", "시간")}</option><option value="min">{l("min", "분")}</option><option value="sec">{l("sec", "초")}</option>
        </select>
        <button type="submit">{l("Set", "설정")}</button>
        {error && <p role="alert">{error}</p>}
      </form>}
    </div>
  );
}

function useTimerController(widgetId: string, optionsValue: TimerOptions, disabled = false) {
  const { mode, focusMinutes, shortBreakMinutes, longBreakMinutes, sessionsUntilLongBreak, autoStartBreaks, autoStartFocus, alarmBehavior, alarmSound } = optionsValue;
  const options = useMemo(() => sanitizeTimerOptions({ mode, focusMinutes, shortBreakMinutes, longBreakMinutes, sessionsUntilLongBreak, autoStartBreaks, autoStartFocus, alarmBehavior, alarmSound }), [
    alarmBehavior,
    alarmSound,
    autoStartBreaks,
    autoStartFocus,
    focusMinutes,
    longBreakMinutes,
    mode,
    sessionsUntilLongBreak,
    shortBreakMinutes,
  ]);
  const optionsKey = timerConfigKey(options);
  const [runtime, setRuntime] = useState<TimerRuntimeState>(() => createTimerRuntime(options));
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (disabled) return;
    const hydrationTimer = window.setTimeout(() => {
      const timestamp = Date.now();
      const loaded = loadTimerRuntime(widgetId, options, timestamp);
      saveTimerRuntime(widgetId, loaded);
      setRuntime(loaded);
      setNow(timestamp);
    }, 0);
    return () => window.clearTimeout(hydrationTimer);
  }, [disabled, options, optionsKey, widgetId]);

  const snapshot = useMemo(() => timerSnapshot(runtime, options, now), [now, options, runtime]);
  useEffect(() => {
    if (disabled) return;
    let wake: number | undefined;
    const refresh = () => {
      window.clearTimeout(wake);
      const timestamp = Date.now();
      setNow(timestamp);
      const next = timerSnapshot(runtime, options, timestamp);
      if (next.needsCommit) {
        saveTimerRuntime(widgetId, next.runtime);
        setRuntime(next.runtime);
      }
    };
    const schedule = () => {
      window.clearTimeout(wake);
      const delay = nextTimerDelay(snapshot, now, !document.hidden);
      if (delay !== null) wake = window.setTimeout(refresh, Math.max(1, now + delay - Date.now()));
    };
    const visibility = () => {
      if (document.hidden) schedule();
      else refresh();
    };
    schedule();
    document.addEventListener("visibilitychange", visibility);
    return () => {
      window.clearTimeout(wake);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [disabled, now, options, runtime, snapshot, widgetId]);

  const commit = useCallback((update: (current: TimerRuntimeState, timestamp: number) => TimerRuntimeState) => {
    const timestamp = Date.now();
    setNow(timestamp);
    setRuntime((current) => {
      const next = update(current, timestamp);
      saveTimerRuntime(widgetId, next);
      return next;
    });
  }, [widgetId]);

  return {
    options,
    snapshot,
    toggle: useCallback(() => commit((current, timestamp) => toggleTimerRuntime(current, options, timestamp)), [commit, options]),
    reset: useCallback(() => commit((current, timestamp) => resetTimerRuntime(current, options, timestamp)), [commit, options]),
    skip: useCallback(() => commit((current, timestamp) => skipTimerPhase(current, options, timestamp)), [commit, options]),
    setAlarm: useCallback((durationMs: number) => commit((current, timestamp) => setTimerAlarmDuration(current, options, durationMs, timestamp)), [commit, options]),
    setPomodoroDuration: useCallback((durationMs: number) => commit((current, timestamp) => setTimerPomodoroDuration(current, options, durationMs, timestamp)), [commit, options]),
    dismissAlarm: useCallback(() => commit((current, timestamp) => dismissTimerAlarm(current, options, timestamp)), [commit, options]),
    markAlarmSoundPlayed: useCallback(() => commit((current, timestamp) => markTimerAlarmSoundPlayed(current, options, timestamp)), [commit, options]),
  };
}

function TimerFace({ snapshot, options, style, language }: {
  snapshot: TimerSnapshot;
  options: TimerOptions;
  style: TimerStyleId;
  language: DashboardLanguage;
}) {
  const preset = timerStylePreset(style);
  const layout = preset.layout;
  const display = formatTimerDisplay(snapshot.displayMs, options.mode);
  const parts = timerParts(snapshot.displayMs, options.mode);
  const modeLabel = options.mode === "pomodoro" ? localized(language, "Pomodoro", "뽀모도로") : "";
  const phaseLabel = options.mode === "pomodoro" ? timerPhaseLabel(snapshot.runtime.phase, language) : "";
  const todayLabel = localized(language, "Today", "오늘");
  const progressStyle = { "--timer-progress": `${snapshot.progress * 360}deg` } as CSSProperties;

  if (layout === "digital-split") {
    return <div className="timer-face timer-face-digital-split">
      {options.mode === "pomodoro" ? <header><span>{modeLabel}</span><b>{phaseLabel}</b></header> : <header aria-hidden="true" />}
      <div className="timer-split-cells">
        <span><strong>{String(parts.hours).padStart(2, "0")}</strong><small>HR</small></span>
        <i>:</i>
        <span><strong>{String(parts.minutes).padStart(2, "0")}</strong><small>MIN</small></span>
        <i>:</i>
        <span><strong>{String(parts.seconds).padStart(2, "0")}</strong><small>SEC</small></span>
      </div>
      <footer><span>{todayLabel}</span><strong>{formatTodayWork(snapshot.todayWorkMs, language)}</strong></footer>
    </div>;
  }

  if (layout === "digital-led") {
    return <div className="timer-face timer-face-digital-led">
      {options.mode === "pomodoro" ? <header><span>{modeLabel}</span><b>{snapshot.runtime.running ? localized(language, "Running", "진행 중") : localized(language, "Paused", "일시 정지")}</b></header> : <header aria-hidden="true" />}
      <strong>{display}</strong>
      <div className="timer-led-rail"><i style={{ transform: `scaleX(${snapshot.progress})` }} /></div>
      <footer>{options.mode === "pomodoro" && <span>{phaseLabel}</span>}<b>{todayLabel} {formatTodayWork(snapshot.todayWorkMs, language)}</b></footer>
    </div>;
  }

  if (layout === "digital-minimal") {
    return <div className="timer-face timer-face-digital-minimal">
      {options.mode === "pomodoro" && <span>{phaseLabel}</span>}
      <strong>{display}</strong>
      <small>{todayLabel} · {formatTodayWork(snapshot.todayWorkMs, language)}</small>
    </div>;
  }

  if (layout === "digital-focus") {
    return <div className="timer-face timer-face-digital-focus">
      {options.mode === "pomodoro" ? <header><span>{modeLabel}</span><b>{phaseLabel}</b></header> : <header aria-hidden="true" />}
      <div className="timer-focus-stage"><strong>{display}</strong></div>
      <div className="timer-focus-status">
        <div className="timer-focus-rail"><i style={{ transform: `scaleX(${snapshot.progress})` }} /></div>
        <footer><span>{todayLabel} {formatTodayWork(snapshot.todayWorkMs, language)}</span>{options.mode === "pomodoro" && <b>{snapshot.runtime.completedFocusSessions % options.sessionsUntilLongBreak}/{options.sessionsUntilLongBreak}</b>}</footer>
      </div>
    </div>;
  }

  if (layout === "analog-sector") {
    return <div className="timer-face timer-face-analog-sector" style={progressStyle}>
      <div className="timer-sector-dial">
        <i className="sector-progress" />
        <span className="sector-label sector-label-15">15</span><span className="sector-label sector-label-30">30</span><span className="sector-label sector-label-45">45</span><span className="sector-label sector-label-60">60</span>
        <b className="timer-analog-hand" style={{ transform: `translateX(-50%) rotate(${snapshot.progress * 360}deg)` }} />
        <div><strong>{display}</strong>{options.mode === "pomodoro" && <small>{phaseLabel}</small>}</div>
      </div>
    </div>;
  }

  if (layout === "analog-orbit") {
    const sessionProgress = options.mode === "pomodoro" ? (snapshot.runtime.completedFocusSessions % options.sessionsUntilLongBreak) / options.sessionsUntilLongBreak : Math.min(1, snapshot.todayWorkMs / (8 * 60 * 60 * 1000));
    return <div className="timer-face timer-face-analog-orbit" style={{ ...progressStyle, "--timer-session-progress": `${sessionProgress * 360}deg` } as CSSProperties}>
      <div className="timer-orbit-ring"><i /><div><strong>{display}</strong>{options.mode === "pomodoro" && <small>{phaseLabel}</small>}</div></div>
    </div>;
  }

  if (layout === "analog-arc") {
    return <div className="timer-face timer-face-analog-arc">
      <svg viewBox="0 0 120 82" aria-hidden="true"><path d="M16 68a48 48 0 1 1 88 0" /><path className="timer-arc-progress" pathLength="100" d="M16 68a48 48 0 1 1 88 0" style={{ strokeDashoffset: 100 - snapshot.progress * 100 }} /></svg>
      <div>{options.mode === "pomodoro" && <span>{phaseLabel}</span>}<strong>{display}</strong><small>{todayLabel} {formatTodayWork(snapshot.todayWorkMs, language)}</small></div>
    </div>;
  }

  return <div className="timer-face timer-face-analog-classic" style={progressStyle}>
    <div className="timer-chronograph-dial">
      <i className="timer-chronograph-marks" />
      <b className="timer-analog-hand" style={{ transform: `translateX(-50%) rotate(${snapshot.progress * 360}deg)` }} />
      <em />
      <div className="timer-chronograph-subdial"><strong>{snapshot.runtime.completedFocusSessions}</strong><small>SET</small></div>
      <div className="timer-chronograph-readout"><strong>{display}</strong>{options.mode === "pomodoro" && <small>{phaseLabel}</small>}</div>
    </div>
  </div>;
}

function timerPreviewSnapshot(optionsValue: TimerOptions) {
  const options = sanitizeTimerOptions(optionsValue);
  const runtime = createTimerRuntime(options, 0);
  runtime.elapsedMs = options.mode === "pomodoro" ? 6.3 * 60_000 : 42 * 60_000 + 18_000;
  runtime.todayWorkMs = 3 * 60 * 60_000 + 24 * 60_000;
  runtime.completedFocusSessions = 2;
  return timerSnapshot(runtime, options, 0);
}

function TimerWidget({ widgetId, options: optionsValue, style, preview = false }: {
  widgetId: string;
  options: TimerOptions;
  style: TimerStyleId;
  preview?: boolean;
}) {
  const language = useDashboardLanguage();
  const sanitizedOptions = sanitizeTimerOptions(optionsValue);
  const controller = useTimerController(widgetId, sanitizedOptions, preview);
  const options = preview ? sanitizedOptions : controller.options;
  const snapshot = preview ? timerPreviewSnapshot(options) : controller.snapshot;
  const preset = timerStylePreset(style);
  const statusLabel = options.mode === "pomodoro" ? timerPhaseLabel(snapshot.runtime.phase, language) : localized(language, "Stopwatch", "스톱워치");
  const alarmButtonRef = useRef<HTMLButtonElement>(null);
  const alarmSoundGuard = useRef<number | null>(null);
  const [alarmMenuOpen, setAlarmMenuOpen] = useState(false);
  const [alarmMenuPosition, setAlarmMenuPosition] = useState({ offset: 12, left: 12, origin: "top" as "top" | "bottom" });
  const closeAlarmMenu = useCallback(() => setAlarmMenuOpen(false), []);

  useEffect(() => {
    const triggeredAt = snapshot.runtime.alarmTriggeredAt;
    if (preview || triggeredAt === null || options.alarmBehavior !== "soundAndFlash" || snapshot.runtime.alarmSoundPlayedAt !== null || alarmSoundGuard.current === triggeredAt) return;
    alarmSoundGuard.current = triggeredAt;
    controller.markAlarmSoundPlayed();
    void playTimerAlertSound(options.alarmSound);
  }, [controller, options.alarmBehavior, options.alarmSound, preview, snapshot.runtime.alarmSoundPlayedAt, snapshot.runtime.alarmTriggeredAt]);

  const toggleAlarmMenu = () => {
    if (alarmMenuOpen) {
      setAlarmMenuOpen(false);
      return;
    }
    const anchor = alarmButtonRef.current?.getBoundingClientRect();
    if (!anchor) return;
    const menuWidth = Math.min(248, window.innerWidth - 24);
    const below = window.innerHeight - anchor.bottom;
    const origin = below >= anchor.top ? "top" : "bottom";
    const edge = origin === "top" ? anchor.bottom : window.innerHeight - anchor.top;
    const offset = Math.max(12, Math.min(edge + 9, window.innerHeight - 220));
    const left = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, anchor.left + anchor.width / 2 - menuWidth / 2));
    setAlarmMenuPosition({ offset, left, origin });
    setAlarmMenuOpen(true);
  };

  const handleAlarmControl = () => {
    if (snapshot.alarmTriggered) {
      closeAlarmMenu();
      controller.dismissAlarm();
      return;
    }
    toggleAlarmMenu();
  };

  const alarmStatus = snapshot.alarmTriggered
    ? localized(language, "alarm ringing", "알람 울리는 중")
    : snapshot.alarmRemainingMs !== null
      ? localized(language, `alarm in ${formatAlarmCountdown(snapshot.alarmRemainingMs)}`, `${formatAlarmCountdown(snapshot.alarmRemainingMs)} 후 알람`)
      : "";
  return (
    <>
      <section
        className={`widget-card timer-widget timer-mode-${options.mode} timer-kind-${preset.kind} timer-layout-${preset.layout} timer-phase-${snapshot.runtime.phase} ${snapshot.runtime.running ? "is-running" : "is-paused"} ${snapshot.alarmArmed ? "is-alarm-armed" : ""} ${snapshot.alarmTriggered ? "is-alarming" : ""} ${preview ? "is-preview" : ""}`}
        aria-label={localized(language, `${statusLabel}, ${formatTimerDisplay(snapshot.displayMs, options.mode)}, today ${formatTodayWork(snapshot.todayWorkMs, language)}${alarmStatus ? `, ${alarmStatus}` : ""}`, `${statusLabel}, ${formatTimerDisplay(snapshot.displayMs, options.mode)}, 오늘 ${formatTodayWork(snapshot.todayWorkMs, language)}${alarmStatus ? `, ${alarmStatus}` : ""}`)}
      >
        {snapshot.alarmTriggered && <span className="timer-alarm-live" role="alert">{localized(language, "Alarm time reached", "알림 시간이 되었습니다")}</span>}
        <div className="timer-small-readout">
          {options.mode === "pomodoro" && <span>{statusLabel}</span>}
          <strong>{formatTimerDisplay(snapshot.displayMs, options.mode)}</strong>
        </div>
        <TimerFace snapshot={snapshot} options={options} style={style} language={language} />
        {!preview && <div className="timer-controls" role="group" aria-label={localized(language, "Timer controls", "타이머 제어")}>
          <button type="button" className="timer-control-button" aria-label={localized(language, "Reset current timer", "현재 타이머 초기화")} title={localized(language, "Reset", "초기화")} onClick={controller.reset}><TimerResetGlyph /></button>
          <button type="button" className="timer-control-button timer-primary-control" aria-label={snapshot.runtime.running ? localized(language, "Pause timer", "타이머 일시 정지") : localized(language, "Start timer", "타이머 시작")} aria-pressed={snapshot.runtime.running} title={snapshot.runtime.running ? localized(language, "Pause", "일시 정지") : localized(language, "Start", "시작")} onClick={controller.toggle}><TimerPlayGlyph paused={!snapshot.runtime.running} /></button>
          <button
            ref={alarmButtonRef}
            type="button"
            data-timer-alarm-trigger
            className={`timer-control-button timer-alarm-control ${snapshot.alarmArmed ? "is-armed" : ""} ${snapshot.alarmTriggered ? "is-ringing" : ""}`}
            aria-label={snapshot.alarmTriggered ? localized(language, "Stop alert", "알림 끄기") : options.mode === "pomodoro" ? localized(language, `Set ${statusLabel} duration`, `${statusLabel} 시간 설정`) : snapshot.alarmRemainingMs !== null ? localized(language, `Alarm set for ${formatAlarmCountdown(snapshot.alarmRemainingMs)}`, `${formatAlarmCountdown(snapshot.alarmRemainingMs)} 후 알람 설정됨`) : localized(language, "Set alarm", "알람 설정")}
            aria-expanded={snapshot.alarmTriggered ? undefined : alarmMenuOpen}
            aria-haspopup={snapshot.alarmTriggered ? undefined : "dialog"}
            title={snapshot.alarmTriggered ? localized(language, "Stop alert", "알림 끄기") : options.mode === "pomodoro" ? localized(language, "Duration", "시간 설정") : localized(language, "Alarm", "알람")}
            onClick={handleAlarmControl}
          >
            {snapshot.alarmTriggered ? <TimerStopAlertGlyph /> : <TimerAlarmGlyph />}
          </button>
          {options.mode === "pomodoro" && <button type="button" className="timer-control-button" aria-label={localized(language, "Skip this phase", "현재 단계 건너뛰기")} title={localized(language, "Skip", "건너뛰기")} onClick={controller.skip}><TimerSkipGlyph /></button>}
        </div>}
        <footer className="timer-widget-footer"><span>{localized(language, "Today", "오늘")}</span><strong>{formatTodayWork(snapshot.todayWorkMs, language)}</strong>{options.mode === "pomodoro" && <b>{snapshot.runtime.completedFocusSessions} {localized(language, "sessions", "세션")}</b>}</footer>
      </section>
      {!preview && alarmMenuOpen && typeof document !== "undefined" && createPortal(
        <TimerAlarmMenu position={alarmMenuPosition} snapshot={snapshot} mode={options.mode} phase={snapshot.runtime.phase} language={language} onSet={options.mode === "pomodoro" ? controller.setPomodoroDuration : controller.setAlarm} onDismiss={controller.dismissAlarm} onClose={closeAlarmMenu} />,
        document.body,
      )}
    </>
  );
}

function PhotoWidget({ widgetId, options, previewData }: { widgetId: string; options: PhotoWidgetOptions; previewData?: string | null }) {
  const language = useDashboardLanguage();
  const [storedPhoto, setStoredPhoto] = useState<string | null>(null);
  useEffect(() => {
    let cancelled = false;
    void loadPhotoAsset(options.imageKey ?? widgetId).then((value) => { if (!cancelled) setStoredPhoto(value); }).catch(() => { if (!cancelled) setStoredPhoto(null); });
    return () => { cancelled = true; };
  }, [options.imageKey, options.revision, widgetId]);
  const source = previewData === undefined ? storedPhoto : previewData;
  return (
    <section className={`widget-card photo-widget fit-${options.fit}`} aria-label={options.fileName ? localized(language, `Photo ${options.fileName}`, `사진 ${options.fileName}`) : localized(language, "Photo widget", "사진 위젯")}>
      {source ? (
        // Local IndexedDB images are already resized and cannot use a remote image loader.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={source} alt={options.fileName ?? localized(language, "Selected photo", "선택한 사진")} />
      ) : (
        <div className="photo-empty"><PhotoGlyph /><span>{localized(language, "Choose a photo", "사진을 선택하세요")}</span></div>
      )}
    </section>
  );
}

type WidgetTheme = "graphite" | "glass" | "accent";
type WidgetDensity = "comfortable" | "compact";
type DeviceTextPosition = "hidden" | "inside" | "below";
type WorldClockMode = "analog" | "digital";
type PhotoFit = "cover" | "contain";

type DeviceWidgetOptions = {
  showIcon: boolean;
  deviceNamePosition: DeviceTextPosition;
  batteryTextPosition: DeviceTextPosition;
};

type WorldClockOptions = {
  mode: WorldClockMode;
  zones: string[];
};

type PhotoWidgetOptions = {
  fit: PhotoFit;
  imageKey?: string;
  fileName?: string;
  revision?: number;
};

type WidgetInstance = {
  id: WidgetId;
  type: WidgetType;
  name: string;
  theme: WidgetTheme;
  density: WidgetDensity;
  pinned: boolean;
  clockTheme?: ClockThemeId;
  deviceOptions?: DeviceWidgetOptions;
  stockSymbol?: StockSymbol;
  worldClockOptions?: WorldClockOptions;
  photoOptions?: PhotoWidgetOptions;
  timerOptions?: TimerOptions;
  timerStyle?: TimerStyleId;
};

type WidgetDraft = Pick<WidgetInstance, "name" | "theme" | "density" | "clockTheme" | "deviceOptions" | "stockSymbol" | "worldClockOptions" | "photoOptions" | "timerOptions" | "timerStyle">;

type WidgetEditorMode = "edit" | "style" | "theme";

const WIDGET_TYPES_WITH_INDEPENDENT_STYLES = new Set<WidgetType>([
  "clock",
  "digitalClock",
  "devices",
  "worldClock",
  "photo",
  "timer",
]);

function supportsIndependentWidgetStyle(type: WidgetType) {
  return WIDGET_TYPES_WITH_INDEPENDENT_STYLES.has(type);
}

const WIDGET_TYPES_WITH_DENSITY = new Set<WidgetType>([
  "weather",
  "music",
  "cpu",
  "gpu",
  "ram",
  "battery",
  "devices",
  "storage",
]);

function supportsWidgetDensity(type: WidgetType) {
  return WIDGET_TYPES_WITH_DENSITY.has(type);
}

type WidgetContextMenu = {
  widgetId: WidgetId;
  x: number;
  y: number;
};

type WidgetRenderOverrides = { photoData?: string | null; timerPreview?: boolean };

type LayoutCollection = Record<LayoutMode, WidgetLayoutItem[]>;
type CanvasStyle = CSSProperties & { "--grid-cell"?: string; "--grid-row"?: string; "--grid-offset-x"?: string; "--grid-offset-y"?: string };

const LEGACY_LAYOUT_STORAGE_KEY = "my-dashboard.widget-layout.v4";
const LEGACY_WIDGET_STATE_STORAGE_KEY = "my-dashboard.widgets.v5";
const WIDGET_STATE_STORAGE_KEY = "my-dashboard.widgets.v6";
const DEFAULT_DEVICE_WIDGET_OPTIONS: DeviceWidgetOptions = {
  showIcon: true,
  deviceNamePosition: "below",
  batteryTextPosition: "inside",
};
const WORLD_TIME_ZONES = [
  { value: "Asia/Seoul", label: "Seoul", labelKo: "서울", offset: "KST" },
  { value: "Asia/Tokyo", label: "Tokyo", labelKo: "도쿄", offset: "JST" },
  { value: "Asia/Shanghai", label: "Shanghai", labelKo: "상하이", offset: "CST" },
  { value: "Asia/Singapore", label: "Singapore", labelKo: "싱가포르", offset: "SGT" },
  { value: "America/New_York", label: "New York", labelKo: "뉴욕", offset: "ET" },
  { value: "America/Los_Angeles", label: "Los Angeles", labelKo: "로스앤젤레스", offset: "PT" },
  { value: "America/Chicago", label: "Chicago", labelKo: "시카고", offset: "CT" },
  { value: "Europe/London", label: "London", labelKo: "런던", offset: "GMT" },
  { value: "Europe/Paris", label: "Paris", labelKo: "파리", offset: "CET" },
  { value: "Europe/Berlin", label: "Berlin", labelKo: "베를린", offset: "CET" },
  { value: "Australia/Sydney", label: "Sydney", labelKo: "시드니", offset: "AET" },
  { value: "Pacific/Honolulu", label: "Honolulu", labelKo: "호놀룰루", offset: "HST" },
] as const;
const DEFAULT_WORLD_CLOCK_OPTIONS: WorldClockOptions = {
  mode: "digital",
  zones: ["Asia/Seoul", "America/New_York", "Europe/London", "Asia/Tokyo"],
};
const DEVICE_TEXT_POSITION_LABELS: Record<DeviceTextPosition, string> = {
  hidden: "표시 안함",
  inside: "그래프 내부",
  below: "그래프 하단",
};
const DEVICE_ICON_LABELS_EN: Record<DeviceIconType, string> = {
  mouse: "Mouse",
  keyboard: "Keyboard",
  earbuds: "Earbuds",
  headphones: "Headphones",
  trackpad: "Trackpad",
  gamepad: "Gamepad",
  phone: "Phone",
  tablet: "Tablet",
  laptop: "Laptop",
  watch: "Watch",
  speaker: "Speaker",
  camera: "Camera",
  stylus: "Stylus",
  generic: "Bluetooth",
};
const WIDGET_LABELS: Record<WidgetType, string> = {
  clock: "Analog Clock",
  digitalClock: "Digital Clock",
  date: "Date",
  stock: "KOSPI",
  weather: "Weather",
  music: "Now Playing",
  cpu: "CPU",
  gpu: "GPU",
  ram: "RAM",
  battery: "Mac Battery",
  devices: "Connected Devices",
  temperature: "Temperature",
  network: "Network",
  worldClock: "World Clock",
  photo: "Photo",
  storage: "Storage",
  timer: "Stopwatch",
};
const WIDGET_LABELS_KO: Record<WidgetType, string> = {
  clock: "아날로그 시계", digitalClock: "디지털 시계", date: "날짜", stock: "KOSPI", weather: "날씨",
  music: "현재 재생", cpu: "CPU", gpu: "GPU", ram: "RAM", battery: "Mac 배터리", devices: "연결 기기",
  temperature: "시스템 온도", network: "네트워크", worldClock: "세계 시간", photo: "사진", storage: "저장 공간",
  timer: "스톱워치",
};

const DEFAULT_WIDGETS: WidgetInstance[] = [
  { id: "clock", type: "clock", name: WIDGET_LABELS.clock, theme: "graphite", density: "comfortable", pinned: false, clockTheme: "analog-classic" },
  { id: "stock", type: "stock", name: WIDGET_LABELS.stock, theme: "graphite", density: "comfortable", pinned: false, stockSymbol: "^KS11" },
  { id: "weather", type: "weather", name: WIDGET_LABELS.weather, theme: "graphite", density: "comfortable", pinned: false },
  { id: "music", type: "music", name: WIDGET_LABELS.music, theme: "graphite", density: "comfortable", pinned: false },
  { id: "cpu", type: "cpu", name: WIDGET_LABELS.cpu, theme: "graphite", density: "comfortable", pinned: false },
  { id: "gpu", type: "gpu", name: WIDGET_LABELS.gpu, theme: "graphite", density: "comfortable", pinned: false },
  { id: "ram", type: "ram", name: WIDGET_LABELS.ram, theme: "graphite", density: "comfortable", pinned: false },
  { id: "devices", type: "devices", name: WIDGET_LABELS.devices, theme: "graphite", density: "comfortable", pinned: false, deviceOptions: { ...DEFAULT_DEVICE_WIDGET_OPTIONS } },
];

function copyDefaultWidgets() {
  return DEFAULT_WIDGETS.map((widget) => ({
    ...widget,
    deviceOptions: widget.deviceOptions ? { ...widget.deviceOptions } : undefined,
  }));
}

function createInitialWidgets(types: WidgetType[], language: DashboardLanguage): WidgetInstance[] {
  const seen = new Set<WidgetType>();
  return types.filter((type) => {
    if (seen.has(type)) return false;
    seen.add(type);
    return true;
  }).map((type) => ({
    id: type,
    type,
    name: widgetLabel(type, language),
    theme: "graphite" as WidgetTheme,
    density: "comfortable" as WidgetDensity,
    pinned: false,
    clockTheme: isClockWidgetType(type) ? sanitizeClockTheme(type, undefined) : undefined,
    deviceOptions: type === "devices" ? { ...DEFAULT_DEVICE_WIDGET_OPTIONS } : undefined,
    stockSymbol: type === "stock" ? "^KS11" : undefined,
    worldClockOptions: type === "worldClock" ? sanitizeWorldClockOptions(undefined) : undefined,
    photoOptions: type === "photo" ? sanitizePhotoWidgetOptions(undefined, type) : undefined,
    timerOptions: type === "timer" ? sanitizeTimerOptions(DEFAULT_TIMER_OPTIONS) : undefined,
    timerStyle: type === "timer" ? DEFAULT_TIMER_STYLE : undefined,
  }));
}

function createLayoutsForWidgets(widgets: WidgetInstance[]): LayoutCollection {
  const build = (mode: LayoutMode) => widgets.reduce<WidgetLayoutItem[]>(
    (layout, widget) => appendWidgetLayout(layout, widget.id, widget.type, mode),
    [],
  );
  return { wide: build("wide"), compact: build("compact"), mobile: build("mobile") };
}

function createCreatorWidgets(language: DashboardLanguage) {
  return createInitialWidgets([...CREATOR_WIDGET_TYPES], language).map((widget) => widget.type === "timer"
    ? { ...widget, timerOptions: sanitizeTimerOptions({ ...DEFAULT_TIMER_OPTIONS, mode: "pomodoro" }) }
    : widget);
}

function createCreatorLayouts(): LayoutCollection {
  return {
    wide: creatorLayoutFor("wide"),
    compact: creatorLayoutFor("compact"),
    mobile: creatorLayoutFor("mobile"),
  };
}

function sanitizeDeviceWidgetOptions(value: unknown): DeviceWidgetOptions {
  const raw = value && typeof value === "object" ? value as Partial<DeviceWidgetOptions> : {};
  const positions: DeviceTextPosition[] = ["hidden", "inside", "below"];
  return {
    showIcon: typeof raw.showIcon === "boolean" ? raw.showIcon : DEFAULT_DEVICE_WIDGET_OPTIONS.showIcon,
    deviceNamePosition: positions.includes(raw.deviceNamePosition as DeviceTextPosition)
      ? raw.deviceNamePosition as DeviceTextPosition
      : DEFAULT_DEVICE_WIDGET_OPTIONS.deviceNamePosition,
    batteryTextPosition: positions.includes(raw.batteryTextPosition as DeviceTextPosition)
      ? raw.batteryTextPosition as DeviceTextPosition
      : DEFAULT_DEVICE_WIDGET_OPTIONS.batteryTextPosition,
  };
}

function sanitizeWorldClockOptions(value: unknown): WorldClockOptions {
  const raw = value && typeof value === "object" ? value as Partial<WorldClockOptions> : {};
  const allowed = new Set<string>(WORLD_TIME_ZONES.map((zone) => zone.value));
  const zones = Array.isArray(raw.zones)
    ? [...new Set(raw.zones.filter((zone): zone is string => typeof zone === "string" && allowed.has(zone)))].slice(0, 4)
    : [];
  return {
    mode: raw.mode === "analog" ? "analog" : "digital",
    zones: zones.length ? zones : [...DEFAULT_WORLD_CLOCK_OPTIONS.zones],
  };
}

function sanitizePhotoWidgetOptions(value: unknown, id?: string): PhotoWidgetOptions {
  const raw = value && typeof value === "object" ? value as Partial<PhotoWidgetOptions> : {};
  return {
    fit: raw.fit === "contain" ? "contain" : "cover",
    imageKey: id,
    fileName: typeof raw.fileName === "string" ? raw.fileName.slice(0, 120) : undefined,
    revision: typeof raw.revision === "number" && Number.isFinite(raw.revision) ? Math.max(0, Math.floor(raw.revision)) : 0,
  };
}

function createWidgetId(type: WidgetType) {
  const unique = globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  return `${type}--${unique}`;
}

function sanitizeInstances(value: unknown): WidgetInstance[] {
  if (!Array.isArray(value)) return copyDefaultWidgets();
  const seen = new Set<string>();
  const result: WidgetInstance[] = [];
  for (const candidate of value) {
    if (!candidate || typeof candidate !== "object") continue;
    const raw = candidate as Partial<WidgetInstance>;
    if (!WIDGET_TYPES.includes(raw.type as WidgetType)) continue;
    const type = raw.type as WidgetType;
    const id = typeof raw.id === "string" && raw.id.length <= 128 && !seen.has(raw.id)
      ? raw.id
      : createWidgetId(type);
    if ((id !== type && !id.startsWith(`${type}--`)) || seen.has(id)) continue;
    const theme: WidgetTheme = ["graphite", "glass", "accent"].includes(raw.theme ?? "")
      ? raw.theme as WidgetTheme
      : "graphite";
    const density: WidgetDensity = raw.density === "compact" ? "compact" : "comfortable";
    const name = typeof raw.name === "string" && raw.name.trim()
      ? raw.name.trim().slice(0, 40)
      : WIDGET_LABELS[type];
    seen.add(id);
    result.push({
      id,
      type,
      name,
      theme,
      density,
      pinned: raw.pinned === true,
      clockTheme: isClockWidgetType(type) ? sanitizeClockTheme(type, raw.clockTheme) : undefined,
      deviceOptions: type === "devices" ? sanitizeDeviceWidgetOptions(raw.deviceOptions) : undefined,
      stockSymbol: type === "stock" && STOCK_OPTIONS.some((option) => option.value === raw.stockSymbol)
        ? raw.stockSymbol as StockSymbol
        : type === "stock" ? "^KS11" : undefined,
      worldClockOptions: type === "worldClock" ? sanitizeWorldClockOptions(raw.worldClockOptions) : undefined,
      photoOptions: type === "photo" ? sanitizePhotoWidgetOptions(raw.photoOptions, id) : undefined,
      timerOptions: type === "timer" ? sanitizeTimerOptions(raw.timerOptions) : undefined,
      timerStyle: type === "timer" ? sanitizeTimerStyle(raw.timerStyle) : undefined,
    });
  }
  return result;
}

function createDefaultLayouts(): LayoutCollection {
  const ids = DEFAULT_WIDGETS.map(({ id }) => id);
  return {
    wide: sanitizeLayout(undefined, "wide", ids),
    compact: sanitizeLayout(undefined, "compact", ids),
    mobile: sanitizeLayout(undefined, "mobile", ids),
  };
}

function AddGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>;
}

function EditGlyph({ done = false }: { done?: boolean }) {
  return done ? (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6" /></svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h10M18 7h2M4 17h2m4 0h10M9 4v6m6 4v6" /></svg>
  );
}

function FullScreenGlyph({ active = false }: { active?: boolean }) {
  return active ? (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9h6V3M21 9h-6V3M3 15h6v6M21 15h-6v6" /></svg>
  ) : (
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 3H3v6M15 3h6v6M9 21H3v-6M15 21h6v-6" /></svg>
  );
}

function PaletteGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3a9 9 0 1 0 0 18h1.2a2 2 0 0 0 1.4-3.4l-.4-.4a1.5 1.5 0 0 1 1.1-2.6H17A4 4 0 0 0 21 10.5C21 6.4 17 3 12 3Z" /><circle cx="7.5" cy="10" r=".8" /><circle cx="10" cy="6.8" r=".8" /><circle cx="14.2" cy="6.8" r=".8" /><circle cx="17" cy="10" r=".8" /></svg>;
}

function ResetGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.2 8A8 8 0 1 1 4 14m1.2-6H10M5.2 8V3" /></svg>;
}

function AutoArrangeGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><path d="M14 17h6m-3-3 3 3-3 3" /></svg>;
}

function RandomizeGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h3.2c4.8 0 4.8 10 9.6 10H20m-3-3 3 3-3 3M4 17h3.2c1.8 0 2.9-1.4 3.9-3.2M13 9.7C14 8.2 15.1 7 16.8 7H20m-3-3 3 3-3 3" /></svg>;
}

function SpacingGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="7" y="7" width="10" height="10" rx="2" /><path d="M9 3H3v6M15 3h6v6M9 21H3v-6M15 21h6v-6" /></svg>;
}

function PinGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 4 6 6-3.2.8-3 3L14 18l-1 1-4-4-4 4-1-1 4-4-4-4 1-1 4.2.2 3-3Z" /></svg>;
}

function UndoGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 7-5 5 5 5M5 12h8a6 6 0 0 1 6 6" /></svg>;
}

function CloseGlyph() {
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>;
}

type DashboardWindowMessageHandler = {
  postMessage: (message: { action: "getFullScreenState" | "toggleFullScreen" }) => void;
};

function dashboardWindowMessageHandler() {
  const nativeWindow = window as Window & {
    webkit?: { messageHandlers?: { dashboardWindow?: DashboardWindowMessageHandler } };
  };
  return nativeWindow.webkit?.messageHandlers?.dashboardWindow;
}

function useFullScreenControl() {
  const [isFullScreen, setIsFullScreen] = useState(false);

  useEffect(() => {
    const nativeHandler = dashboardWindowMessageHandler();
    const onNativeChange = (event: Event) => {
      const detail = (event as CustomEvent<{ isFullScreen?: unknown }>).detail;
      if (typeof detail?.isFullScreen === "boolean") setIsFullScreen(detail.isFullScreen);
    };
    const onBrowserChange = () => {
      if (!nativeHandler) setIsFullScreen(Boolean(document.fullscreenElement));
    };

    window.addEventListener("dashboard-fullscreen-change", onNativeChange);
    document.addEventListener("fullscreenchange", onBrowserChange);
    if (nativeHandler) nativeHandler.postMessage({ action: "getFullScreenState" });
    else onBrowserChange();

    return () => {
      window.removeEventListener("dashboard-fullscreen-change", onNativeChange);
      document.removeEventListener("fullscreenchange", onBrowserChange);
    };
  }, []);

  const toggleFullScreen = useCallback(async () => {
    const nativeHandler = dashboardWindowMessageHandler();
    if (nativeHandler) {
      nativeHandler.postMessage({ action: "toggleFullScreen" });
      return;
    }
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      // The browser can reject full-screen requests outside a trusted user gesture.
    }
  }, []);

  return { isFullScreen, toggleFullScreen };
}

function WidgetModal({ title, subtitle, onClose, children, className = "" }: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
}) {
  const language = useDashboardLanguage();
  const closeRef = useRef<HTMLButtonElement>(null);
  useDialogFocus(closeRef);
  return (
    <div className="widget-modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className={`widget-modal ${className}`} role="dialog" aria-modal="true" aria-label={title}>
        <header>
          <div><h2>{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
          <button ref={closeRef} type="button" className="modal-close" aria-label={localized(language, "Close", "닫기")} onClick={onClose}><CloseGlyph /></button>
        </header>
        {children}
      </section>
    </div>
  );
}

function CanvasSpacingModal({ value, onChange, onClose }: {
  value: CanvasSpacing;
  onChange: (value: CanvasSpacing) => void;
  onClose: () => void;
}) {
  const language = useDashboardLanguage();
  const l = <T,>(english: T, korean: T) => localized(language, english, korean);
  const presetEntries = Object.entries(CANVAS_SPACING_PRESETS) as [keyof typeof CANVAS_SPACING_PRESETS, CanvasSpacing][];
  const edgeEntries = [
    ["top", l("Top", "위")],
    ["right", l("Right", "오른쪽")],
    ["bottom", l("Bottom", "아래")],
    ["left", l("Left", "왼쪽")],
  ] as const;
  const updateEdge = (edge: keyof CanvasSpacing, next: number) => onChange(sanitizeCanvasSpacing({ ...value, [edge]: next }));
  return (
    <WidgetModal
      title={l("Canvas spacing", "캔버스 여백")}
      subtitle={l("Center widgets inside a responsive safe area for this screen size.", "현재 화면 크기에서 위젯이 배치될 반응형 안전 영역을 설정합니다.")}
      onClose={onClose}
      className="canvas-spacing-modal"
    >
      <div className="canvas-spacing-content">
        <div className="canvas-spacing-preview" aria-hidden="true" style={{
          "--spacing-top": `${value.top}%`,
          "--spacing-right": `${value.right}%`,
          "--spacing-bottom": `${value.bottom}%`,
          "--spacing-left": `${value.left}%`,
        } as CSSProperties}>
          <div><i /><i /><i /><i /></div>
        </div>
        <section>
          <span>{l("Presets", "프리셋")}</span>
          <div className="canvas-spacing-presets">
            {presetEntries.map(([key, preset]) => {
              const selected = (Object.keys(preset) as (keyof CanvasSpacing)[]).every((edge) => value[edge] === preset[edge]);
              const label = key === "compact" ? l("Compact", "좁게") : key === "balanced" ? l("Balanced", "균형") : l("Spacious", "넓게");
              return <button type="button" className={selected ? "selected" : ""} aria-pressed={selected} key={key} onClick={() => onChange({ ...preset })}>{label}</button>;
            })}
          </div>
        </section>
        <section>
          <span>{l("Custom margins", "방향별 설정")}</span>
          <div className="canvas-spacing-sliders">
            {edgeEntries.map(([edge, label]) => <label key={edge}>
              <span><strong>{label}</strong><b>{value[edge]}%</b></span>
              <input
                type="range"
                min="0"
                max="12"
                step="0.5"
                value={value[edge]}
                style={{ "--range-progress": `${value[edge] / 12 * 100}%` } as CSSProperties}
                aria-label={l(`${label} canvas spacing`, `캔버스 ${label} 여백`)}
                onChange={(event) => updateEdge(edge, Number(event.currentTarget.value))}
              />
            </label>)}
          </div>
        </section>
      </div>
      <footer className="modal-actions canvas-spacing-actions"><button type="button" className="primary" onClick={onClose}>{l("Done", "완료")}</button></footer>
    </WidgetModal>
  );
}

function WidgetSettingsDrawer({ title, dialogLabel, className = "", onClose, onSave, saveDisabled = false, saving = false, preview, children }: {
  title: string;
  dialogLabel?: string;
  className?: string;
  onClose: () => void;
  onSave: () => void;
  saveDisabled?: boolean;
  saving?: boolean;
  preview: ReactNode;
  children: ReactNode;
}) {
  const language = useDashboardLanguage();
  const closeRef = useRef<HTMLButtonElement>(null);
  useDialogFocus(closeRef);

  return (
    <div className="settings-drawer-layer" role="presentation" onMouseDown={(event) => { if (!saving && event.target === event.currentTarget) onClose(); }}>
      <aside className={`widget-settings-drawer ${className}`} role="dialog" aria-modal="true" aria-label={dialogLabel ?? `${title} ${localized(language, "Widget Settings", "위젯 설정")}`}>
        <header>
          <div><h2>{title}</h2></div>
          <button ref={closeRef} type="button" disabled={saving} className="drawer-close" aria-label={localized(language, "Close", "닫기")} onClick={onClose}><CloseGlyph /></button>
        </header>
        <div className="drawer-widget-preview" inert aria-label={localized(language, "Current settings preview", "현재 설정 미리보기")}>{preview}</div>
        <div className="drawer-settings-list" inert={saving}>{children}</div>
        <footer className="drawer-actions">
          <button type="button" disabled={saving} onClick={onClose}>{localized(language, "Cancel", "취소")}</button>
          <button type="button" className="primary" disabled={saving || saveDisabled} onClick={onSave}>{localized(language, "Save", "저장")}</button>
        </footer>
      </aside>
    </div>
  );
}

function ClockThemeSample({ type, theme }: { type: ClockWidgetType; theme: ClockThemeId }) {
  const language = useDashboardLanguage();
  if (type === "clock") {
    return (
      <span className={`clock-theme-sample analog-sample clock-theme-${theme}`} aria-hidden="true">
        <AnalogClockFace theme={theme} hour={305} minute={72} second={180} />
      </span>
    );
  }
  return (
    <span className={`clock-theme-sample digital-sample digital-layout-${clockLayoutFor("digitalClock", theme)} clock-theme-${theme}`} aria-hidden="true">
      <DigitalClockFace theme={theme} now={new Date(2026, 7, 8, 10, 9, 42)} language={language} />
    </span>
  );
}

function ClockThemeDrawer({ type, title, value, onChange, onClose, onSave, preview }: {
  type: ClockWidgetType;
  title: string;
  value: ClockThemeId;
  onChange: (theme: ClockThemeId) => void;
  onClose: () => void;
  onSave: () => void;
  preview: ReactNode;
}) {
  const language = useDashboardLanguage();
  const presets = clockThemesFor(type);
  return (
    <WidgetSettingsDrawer
      title={title}
      dialogLabel={localized(language, `Change ${title} style`, `${title} 스타일 변경`)}
      className="clock-theme-drawer"
      onClose={onClose}
      onSave={onSave}
      preview={preview}
    >
      <section className="drawer-settings-section clock-theme-section" aria-label={localized(language, "Style options", "스타일 옵션")}>
        <div className="clock-theme-grid" role="radiogroup" aria-label={localized(language, `${title} style list`, `${title} 스타일 목록`)}>
          {presets.map((preset) => (
            <button
              type="button"
              role="radio"
              className={value === preset.id ? "selected" : ""}
              aria-checked={value === preset.id}
              tabIndex={value === preset.id ? 0 : -1}
              key={preset.id}
              onClick={() => onChange(preset.id)}
            >
              <ClockThemeSample type={type} theme={preset.id} />
              <span><strong>{localized(language, preset.name, preset.nameKo)}</strong></span>
              <i className="theme-selected-mark" aria-hidden="true"><EditGlyph done /></i>
            </button>
          ))}
        </div>
      </section>
    </WidgetSettingsDrawer>
  );
}

function TimerStyleSample({ style }: { style: TimerStyleId }) {
  const language = useDashboardLanguage();
  const options = sanitizeTimerOptions(DEFAULT_TIMER_OPTIONS);
  return (
    <span className={`clock-theme-sample timer-style-sample timer-layout-${timerStylePreset(style).layout}`} aria-hidden="true">
      <TimerFace snapshot={timerPreviewSnapshot(options)} options={options} style={style} language={language} />
    </span>
  );
}

function TimerStyleDrawer({ title, value, onChange, onClose, onSave, preview }: {
  title: string;
  value: TimerStyleId;
  onChange: (style: TimerStyleId) => void;
  onClose: () => void;
  onSave: () => void;
  preview: ReactNode;
}) {
  const language = useDashboardLanguage();
  const l = <T,>(english: T, korean: T) => localized(language, english, korean);
  return (
    <WidgetSettingsDrawer
      title={title}
      dialogLabel={l(`Change ${title} styles`, `${title} 스타일 변경`)}
      className="clock-theme-drawer timer-style-drawer"
      onClose={onClose}
      onSave={onSave}
      preview={preview}
    >
      {(["digital", "analog"] as const).map((kind) => (
        <section className="drawer-settings-section clock-theme-section timer-style-section" aria-label={kind === "digital" ? l("Digital timer styles", "디지털 타이머 스타일") : l("Analog timer styles", "아날로그 타이머 스타일")} key={kind}>
          <div className="clock-theme-grid timer-style-grid" role="radiogroup" aria-label={kind === "digital" ? l("Digital timer styles", "디지털 타이머 스타일") : l("Analog timer styles", "아날로그 타이머 스타일")}>
            {timerStylesFor(kind).map((preset, index, group) => (
              <button
                type="button"
                role="radio"
                className={value === preset.id ? "selected" : ""}
                aria-checked={value === preset.id}
                tabIndex={value === preset.id || (index === 0 && !group.some((item) => item.id === value)) ? 0 : -1}
                key={preset.id}
                onClick={() => onChange(preset.id)}
              >
                <TimerStyleSample style={preset.id} />
                <span><strong>{l(preset.name, preset.nameKo)}</strong></span>
                <i className="theme-selected-mark" aria-hidden="true"><EditGlyph done /></i>
              </button>
            ))}
          </div>
        </section>
      ))}
    </WidgetSettingsDrawer>
  );
}

function usePhotoDraft(language: DashboardLanguage) {
  const [photoDraftData, setPhotoDraftData] = useState<string | null | undefined>(undefined);
  const photoImport = useRef<AbortController | null>(null);
  const [photoSaving, setPhotoSaving] = useState(false);
  const [photoDraftBusy, setPhotoDraftBusy] = useState(false);
  const [photoDraftError, setPhotoDraftError] = useState<string | null>(null);
  const clearPhotoDraft = useCallback(() => {
    photoImport.current?.abort();
    photoImport.current = null;
    setPhotoDraftBusy(false);
    setPhotoDraftData(undefined);
    setPhotoDraftError(null);
  }, []);
  useEffect(() => () => { photoImport.current?.abort(); }, []);

  const selectPhoto = async (file: File) => {
    if (!file.type.startsWith("image/") || file.size > MAX_PHOTO_BYTES) {
      setPhotoDraftError(localized(language, "Select an image of 30 MB or less.", "30MB 이하 이미지를 선택하세요."));
      return false;
    }
    photoImport.current?.abort();
    const controller = new AbortController();
    photoImport.current = controller;
    setPhotoDraftBusy(true);
    setPhotoDraftError(null);
    try {
      const data = await preparePhotoAsset(file, controller.signal);
      if (controller.signal.aborted) return false;
      setPhotoDraftData(data);
      return true;
    } catch {
      if (!controller.signal.aborted) {
        setPhotoDraftError(localized(language, "This image could not be opened.", "이미지를 열 수 없습니다."));
      }
      return false;
    } finally {
      if (photoImport.current === controller) {
        photoImport.current = null;
        setPhotoDraftBusy(false);
      }
    }
  };
  return { photoDraftData, setPhotoDraftData, photoSaving, setPhotoSaving, photoDraftBusy,
    photoDraftError, setPhotoDraftError, clearPhotoDraft, selectPhoto };
}

function WidgetCanvas() {
  const language = useDashboardLanguage();
  const l = <T,>(english: T, korean: T) => localized(language, english, korean);
  const canvasRef = useRef<HTMLDivElement>(null);
  const contextMenuRef = useRef<HTMLDivElement>(null);
  const controlsHideTimerRef = useRef<number | null>(null);
  const controlsLastMovementRef = useRef(0);
  const controlsVisibleRef = useRef(true);
  const [history, setHistory] = useState<Partial<Record<LayoutMode, WidgetLayoutItem[][]>>>({});
  const measuredWidthRef = useRef(1200);
  const measuredHeightRef = useRef(760);
  const [canvasWidth, setCanvasWidth] = useState(1200);
  const [availableCanvasHeight, setAvailableCanvasHeight] = useState(760);
  const [editing, setEditing] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [storageWarning, setStorageWarning] = useState(false);
  const canPersist = useRef(true);
  const [instances, setInstances] = useState<WidgetInstance[]>(copyDefaultWidgets);
  const [layouts, setLayouts] = useState<LayoutCollection>(createDefaultLayouts);
  const [background, setBackground] = useState<BackgroundSettings>(() => sanitizeBackgroundSettings(DEFAULT_BACKGROUND_SETTINGS));
  const [canvasSpacing, setCanvasSpacing] = useState<CanvasSpacingCollection>(() => createCanvasSpacingCollection());
  const [notice, setNotice] = useState("");
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [settingsId, setSettingsId] = useState<WidgetId | null>(null);
  const [settingsDraft, setSettingsDraft] = useState<WidgetDraft | null>(null);
  const [settingsMode, setSettingsMode] = useState<WidgetEditorMode>("edit");
  const { photoDraftData, setPhotoDraftData, photoSaving, setPhotoSaving, photoDraftBusy,
    photoDraftError, setPhotoDraftError, clearPhotoDraft, selectPhoto } = usePhotoDraft(language);
  const [clockThemeEditorId, setClockThemeEditorId] = useState<WidgetId | null>(null);
  const [clockThemeDraft, setClockThemeDraft] = useState<ClockThemeId | null>(null);
  const [timerStyleEditorId, setTimerStyleEditorId] = useState<WidgetId | null>(null);
  const [timerStyleDraft, setTimerStyleDraft] = useState<TimerStyleId | null>(null);
  const [contextMenu, setContextMenu] = useState<WidgetContextMenu | null>(null);
  const [deleteId, setDeleteId] = useState<WidgetId | null>(null);
  const [backgroundEditorOpen, setBackgroundEditorOpen] = useState(false);
  const [spacingEditorOpen, setSpacingEditorOpen] = useState(false);
  const [pinnedGrid, setPinnedGrid] = useState<CanvasGrid | null>(null);
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [reconfiguring, setReconfiguring] = useState(false);
  const [expandedId, setExpandedId] = useState<WidgetId | null>(null);
  const [controlsVisible, setControlsVisible] = useState(true);
  const { isFullScreen, toggleFullScreen } = useFullScreenControl();

  const { renderWidget, deviceProfiles, bluetoothDevices, onDeviceIconChange } = useWidgetData(instances, hydrated && !onboardingOpen);
  const mode = modeForWidth(canvasWidth);
  const columns = GRID_COLUMNS[mode];
  const layout = layouts[mode];
  const pinnedIds = useMemo(() => instances.filter((widget) => widget.pinned).map((widget) => widget.id), [instances]);
  const pinnedIdSet = useMemo(() => new Set(pinnedIds), [pinnedIds]);
  const gutter = Math.max(12, Math.min(22, canvasWidth * 0.014));

  const grid = useMemo(() => measureGrid(
    layout, columns, canvasWidth, availableCanvasHeight, gutter, canvasSpacing[mode],
    pinnedIds.length ? pinnedGrid : null,
  ), [layout, columns, canvasWidth, availableCanvasHeight, gutter, canvasSpacing, mode, pinnedIds.length, pinnedGrid]);
  const { unit: gridUnit, offsetX, offsetY } = grid;
  const canvasHeight = Math.floor(availableCanvasHeight);
  const undoStack = history[mode];
  const undoAvailable = Boolean(undoStack?.length);

  const commitLayout = useCallback((next: WidgetLayoutItem[], message: string) => {
    if (sameLayout(layout, next)) return;
    if (pinnedIds.length) setPinnedGrid(fitsGrid(next, grid) ? grid : null);
    setHistory((current) => ({ ...current, [mode]: [...(current[mode] ?? []).slice(-19), layout] }));
    setLayouts((current) => ({ ...current, [mode]: next }));
    setNotice(message);
  }, [grid, layout, mode, pinnedIds.length]);

  const undoLayoutChange = useCallback(() => {
    const previous = undoStack?.at(-1);
    if (!previous) return;
    setHistory((current) => ({ ...current, [mode]: current[mode]?.slice(0, -1) }));
    setLayouts((current) => ({ ...current, [mode]: previous }));
    setNotice(localized(language, "Layout restored.", "배치를 되돌렸습니다."));
  }, [language, mode, undoStack]);

  const nameForId = useCallback((id: WidgetId) => (
    instances.find((widget) => widget.id === id)?.name ?? localized(language, "Widget", "위젯")
  ), [instances, language]);

  function commitDrop(drop: DropPreview, kind: GestureKind) {
    const name = nameForId(drop.target.id);
    commitLayout(drop.layout, kind === "move"
      ? l(`Moved ${name}.`, `${name} 위젯을 이동했습니다.`)
      : l(`Resized ${name}.`, `${name} 위젯 크기를 변경했습니다.`));
  }

  const blocked = () => setNotice(l("Unpin the widget to move or resize it.", "위젯 고정을 해제하면 이동하거나 크기를 바꿀 수 있습니다."));
  const { begin, move, finish, cancel, pressingId, preview: drop } = useWidgetGesture({
    editing, grid, layout, pins: pinnedIds, onEdit: () => setEditing(true), onBlocked: blocked, onCommit: commitDrop,
  });
  const previewById = useMemo(() => {
    const visible = drop && fitsGrid(drop.layout, grid) ? drop.layout : layout;
    return new Map(visible.map((item) => [item.id, item]));
  }, [drop, layout, grid]);
  const widgetContents = useMemo(() => new Map(instances.map((widget) => [widget.id, renderWidget(widget)])), [instances, renderWidget]);

  const pixelStyle = (rect: GridRect): CSSProperties => ({
    width: `var(--resize-width, ${Math.max(1, rect.w * gridUnit - gutter)}px)`,
    height: `var(--resize-height, ${Math.max(1, rect.h * gridUnit - gutter)}px)`,
    transform: `translate3d(${offsetX + rect.x * gridUnit}px, ${offsetY + rect.y * gridUnit}px, 0) var(--drag-offset, translate3d(0, 0, 0))`,
  });

  // Enlarge the existing card without mounting a second timer or media client.
  useEffect(() => {
    if (!expandedId) return;
    const close = () => setExpandedId(null);
    const outside = (event: Event) => {
      if (event.target instanceof Element && !event.target.closest(".is-expanded, .timer-alarm-popover")) close();
    };
    const dismiss = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || document.querySelector(".timer-alarm-popover")) return;
      canvasRef.current?.querySelector<HTMLButtonElement>(".is-expanded .widget-expand")?.focus();
      close();
    };
    document.addEventListener("keydown", dismiss, true);
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("focusin", outside);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("keydown", dismiss, true);
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("focusin", outside);
      window.removeEventListener("resize", close);
    };
  }, [expandedId]);

  const toggleWidgetPin = (id: WidgetId) => {
    const widget = instances.find((candidate) => candidate.id === id);
    if (!widget) return;
    cancel();
    setPinnedGrid(!widget.pinned || pinnedIds.length > 1 ? grid : null);
    setHistory({});
    setInstances((current) => current.map((candidate) => candidate.id === id ? { ...candidate, pinned: !candidate.pinned } : candidate));
    setNotice(widget.pinned
      ? l(`Unpinned ${widget.name}.`, `${widget.name} 위젯 고정을 해제했습니다.`)
      : l(`Pinned ${widget.name}.`, `${widget.name} 위젯 위치를 고정했습니다.`));
  };

  const changeWithKeyboard = (event: ReactKeyboardEvent<HTMLElement>, id: WidgetId) => {
    if (!editing || event.target !== event.currentTarget || event.altKey || event.metaKey || event.ctrlKey) return;
    const direction = {
      ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1],
    }[event.key];
    if (!direction) return;
    event.preventDefault();
    cancel();
    const item = layout.find((candidate) => candidate.id === id);
    if (!item) return;
    const kind = event.shiftKey ? "resize" : "move";
    const rect = projectGesture(item, kind, grid, direction[0] * gridUnit, direction[1] * gridUnit);
    const next = previewDrop(layout, item, rect, columns, pinnedIds);
    if (next.blocked) blocked();
    else commitDrop(next, kind);
  };

  const scheduleControlsIdleCheck = useCallback(() => {
    if (controlsHideTimerRef.current !== null) return;
    const hideWhenIdle = () => {
      const elapsed = window.performance.now() - controlsLastMovementRef.current;
      const remaining = CONTROLS_IDLE_TIMEOUT_MS - elapsed;
      if (remaining > 0) {
        controlsHideTimerRef.current = window.setTimeout(hideWhenIdle, remaining);
        return;
      }
      controlsHideTimerRef.current = null;
      controlsVisibleRef.current = false;
      setControlsVisible(false);
    };
    controlsHideTimerRef.current = window.setTimeout(hideWhenIdle, CONTROLS_IDLE_TIMEOUT_MS);
  }, []);

  const revealControls = useCallback(() => {
    controlsLastMovementRef.current = window.performance.now();
    if (!controlsVisibleRef.current) {
      controlsVisibleRef.current = true;
      setControlsVisible(true);
    }
    scheduleControlsIdleCheck();
  }, [scheduleControlsIdleCheck]);

  useEffect(() => {
    revealControls();
    window.addEventListener("pointermove", revealControls, { passive: true });
    window.addEventListener("pointerdown", revealControls, { passive: true });
    return () => {
      window.removeEventListener("pointermove", revealControls);
      window.removeEventListener("pointerdown", revealControls);
      if (controlsHideTimerRef.current !== null) {
        window.clearTimeout(controlsHideTimerRef.current);
        controlsHideTimerRef.current = null;
      }
    };
  }, [revealControls]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let resizeFrame: number | null = null;
    const updateSize = () => {
      resizeFrame = null;
      const rect = canvas.getBoundingClientRect();
      const dashboard = canvas.closest<HTMLElement>(".widget-dashboard");
      const bottomPadding = dashboard ? Number.parseFloat(window.getComputedStyle(dashboard).paddingBottom) || 0 : 0;
      const nextWidth = Math.max(1, rect.width);
      const nextHeight = Math.max(1, window.innerHeight - rect.top - bottomPadding);
      const widthChanged = Math.abs(nextWidth - measuredWidthRef.current) >= 0.5;
      const heightChanged = Math.abs(nextHeight - measuredHeightRef.current) >= 0.5;
      if (!widthChanged && !heightChanged) return;
      cancel();
      if (widthChanged) {
        measuredWidthRef.current = nextWidth;
        setCanvasWidth(nextWidth);
      }
      if (heightChanged) {
        measuredHeightRef.current = nextHeight;
        setAvailableCanvasHeight(nextHeight);
      }
    };
    const scheduleSizeUpdate = () => {
      if (resizeFrame === null) resizeFrame = window.requestAnimationFrame(updateSize);
    };
    updateSize();
    const observer = new ResizeObserver(scheduleSizeUpdate);
    observer.observe(canvas);
    window.addEventListener("resize", scheduleSizeUpdate);
    window.visualViewport?.addEventListener("resize", scheduleSizeUpdate);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", scheduleSizeUpdate);
      window.visualViewport?.removeEventListener("resize", scheduleSizeUpdate);
      if (resizeFrame !== null) window.cancelAnimationFrame(resizeFrame);
    };
  }, [cancel]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      let existing = false;
      try {
        const saved = window.localStorage.getItem(WIDGET_STATE_STORAGE_KEY)
          ?? window.localStorage.getItem(LEGACY_WIDGET_STATE_STORAGE_KEY);
        const legacy = saved === null ? window.localStorage.getItem(LEGACY_LAYOUT_STORAGE_KEY) : null;
        existing = saved !== null || legacy !== null;
        if (existing) {
          // A missing onboarding flag must not send an existing user through
          // a wizard that replaces their dashboard. Keep old keys as backups.
          const value: {
            instances?: unknown;
            layouts?: Partial<Record<LayoutMode, unknown>> & { layouts?: Partial<Record<LayoutMode, unknown>> };
            background?: unknown;
            canvasSpacing?: Partial<Record<LayoutMode, unknown>>;
          } = saved !== null ? JSON.parse(saved) : {
            instances: copyDefaultWidgets(),
            layouts: JSON.parse(legacy!),
          };
          if (!Array.isArray(value?.instances)) throw new Error("Invalid widget list");
          const nextInstances = sanitizeInstances(value.instances);
          if (value.instances.length && !nextInstances.length) throw new Error("Unreadable widget list");
          if (nextInstances.length !== value.instances.length) {
            canPersist.current = false;
            setStorageWarning(true);
          }
          const ids = nextInstances.map((widget) => widget.id);
          const stored = value.layouts?.layouts ?? value.layouts;
          const layouts: Partial<Record<LayoutMode, unknown>> | undefined = Array.isArray(stored) ? { wide: stored } : stored;
          setInstances(nextInstances);
          setLayouts({
            wide: sanitizeLayout(layouts?.wide, "wide", ids),
            compact: sanitizeLayout(layouts?.compact, "compact", ids),
            mobile: sanitizeLayout(layouts?.mobile, "mobile", ids),
          });
          setBackground(sanitizeBackgroundSettings(value.background));
          setCanvasSpacing(createCanvasSpacingCollection(value.canvasSpacing));
        }
        setOnboardingOpen(!existing && window.localStorage.getItem(ONBOARDING_STORAGE_KEY) !== "complete");
      } catch {
        canPersist.current = false;
        setStorageWarning(true);
        setOnboardingOpen(!existing);
      } finally {
        setHydrated(true);
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!hydrated || onboardingOpen || !canPersist.current) return;
    try {
      window.localStorage.setItem(WIDGET_STATE_STORAGE_KEY, JSON.stringify({ instances, layouts, background, canvasSpacing }));
    } catch {
      const timer = window.setTimeout(() => setStorageWarning(true), 0);
      return () => window.clearTimeout(timer);
    }
  }, [background, canvasSpacing, hydrated, instances, layouts, onboardingOpen]);

  useEffect(() => {
    document.documentElement.style.setProperty("--dashboard-background", backgroundToCSS(background));
    return () => {
      document.documentElement.style.removeProperty("--dashboard-background");
    };
  }, [background]);

  useEffect(() => {
    if (!contextMenu) return;
    const focusFrame = window.requestAnimationFrame(() => {
      contextMenuRef.current?.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
    });
    const closeOnOutsidePress = (event: PointerEvent) => {
      if (!contextMenuRef.current?.contains(event.target as Node)) setContextMenu(null);
    };
    const closeMenu = () => setContextMenu(null);
    document.addEventListener("pointerdown", closeOnOutsidePress);
    window.addEventListener("blur", closeMenu);
    window.addEventListener("resize", closeMenu);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.removeEventListener("pointerdown", closeOnOutsidePress);
      window.removeEventListener("blur", closeMenu);
      window.removeEventListener("resize", closeMenu);
    };
  }, [contextMenu]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) return;
      if (onboardingOpen) {
        if (event.key === "Escape" && reconfiguring) {
          setOnboardingOpen(false);
          setReconfiguring(false);
          setPreferencesOpen(true);
        }
        return;
      }
      if (editing && (event.metaKey || event.ctrlKey) && !event.shiftKey &&
          event.key.toLowerCase() === "z" && !document.querySelector('[aria-modal="true"], [role="menu"]') &&
          !(event.target instanceof Element && event.target.closest("input,textarea,select,[contenteditable=true]"))) {
        event.preventDefault();
        if (!cancel()) undoLayoutChange();
        return;
      }
      if (event.key !== "Escape") return;
      if (cancel()) {
        event.preventDefault();
        setNotice(localized(language, "Edit cancelled.", "편집을 취소했습니다."));
      } else if (contextMenu) {
        setContextMenu(null);
      } else if (clockThemeEditorId) {
        setClockThemeEditorId(null);
        setClockThemeDraft(null);
      } else if (timerStyleEditorId) {
        setTimerStyleEditorId(null);
        setTimerStyleDraft(null);
      } else if (spacingEditorOpen) {
        setSpacingEditorOpen(false);
      } else if (backgroundEditorOpen) {
        setBackgroundEditorOpen(false);
      } else if (deleteId) {
        setDeleteId(null);
      } else if (preferencesOpen) {
        setPreferencesOpen(false);
      } else if (settingsId) {
        if (photoSaving) return;
        clearPhotoDraft();
        setSettingsId(null);
        setSettingsDraft(null);
        setSettingsMode("edit");
      } else if (galleryOpen) {
        setGalleryOpen(false);
      } else if (editing) {
        setEditing(false);
        setNotice(localized(language, "Editing finished.", "편집을 완료했습니다."));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onboardingOpen, reconfiguring, cancel, clearPhotoDraft, photoSaving, undoLayoutChange, spacingEditorOpen, backgroundEditorOpen, clockThemeEditorId, contextMenu, deleteId, editing, galleryOpen, language, preferencesOpen, settingsId, timerStyleEditorId]);

  const deviceProfileList = useMemo(
    () => Object.values(deviceProfiles).sort((a, b) => a.name.localeCompare(b.name, "ko")),
    [deviceProfiles],
  );

  const changeLanguage = useCallback((nextLanguage: DashboardLanguage) => {
    setDashboardLanguage(nextLanguage);
    setInstances((current) => current.map((widget) => [
      WIDGET_LABELS[widget.type], WIDGET_LABELS_KO[widget.type],
      widgetLabel(widget.type, "en"), widgetLabel(widget.type, "ko"),
    ].includes(widget.name)
      ? { ...widget, name: widgetLabel(widget.type, nextLanguage) }
      : widget));
  }, []);

  const completeOnboarding = useCallback((result: OnboardingResult) => {
    const creatorPreset = result.layoutPreset === "creator";
    const nextWidgets = creatorPreset
      ? createCreatorWidgets(result.language)
      : createInitialWidgets(result.widgetTypes, result.language);
    changeLanguage(result.language);
    setHistory({});
    setPinnedGrid(null);
    setInstances(nextWidgets);
    setLayouts(creatorPreset ? createCreatorLayouts() : createLayoutsForWidgets(nextWidgets));
    setBackground(sanitizeBackgroundSettings(result.background));
    setCanvasSpacing(createCanvasSpacingCollection());
    setEditing(false);
    setReconfiguring(false);
    setOnboardingOpen(false);
    setPreferencesOpen(false);
    try {
      window.localStorage.setItem(ONBOARDING_STORAGE_KEY, "complete");
    } catch {
      // The configured dashboard still works for this session without persistence.
    }
    setNotice(localized(result.language, "Your dashboard is ready.", "대시보드 준비가 완료되었습니다."));
  }, [changeLanguage]);

  const addWidget = useCallback((type: WidgetType) => {
    const id = createWidgetId(type);
    const [defaults] = createInitialWidgets([type], language);
    const instance: WidgetInstance = { ...defaults, id };
    if (type === "photo") instance.photoOptions = sanitizePhotoWidgetOptions(undefined, id);
    setInstances((current) => [...current, instance]);
    setLayouts((current) => ({
      wide: appendWidgetLayout(current.wide, id, type, "wide"),
      compact: appendWidgetLayout(current.compact, id, type, "compact"),
      mobile: appendWidgetLayout(current.mobile, id, type, "mobile"),
    }));
    setHistory({});
    setGalleryOpen(false);
    setEditing(true);
    setNotice(localized(language, `Added ${instance.name}.`, `${instance.name} 위젯을 추가했습니다.`));
  }, [language]);

  const openSettings = useCallback((widget: WidgetInstance, mode: WidgetEditorMode = "edit") => {
    clearPhotoDraft();
    setSettingsMode(mode);
    setSettingsId(widget.id);
    setSettingsDraft({
      name: widget.name,
      theme: widget.theme,
      density: widget.density,
      clockTheme: isClockWidgetType(widget.type)
        ? sanitizeClockTheme(widget.type, widget.clockTheme)
        : undefined,
      deviceOptions: widget.type === "devices"
        ? { ...(widget.deviceOptions ?? DEFAULT_DEVICE_WIDGET_OPTIONS) }
        : undefined,
      stockSymbol: widget.type === "stock" ? (widget.stockSymbol ?? "^KS11") : undefined,
      worldClockOptions: widget.type === "worldClock"
        ? sanitizeWorldClockOptions(widget.worldClockOptions)
        : undefined,
      photoOptions: widget.type === "photo"
        ? sanitizePhotoWidgetOptions(widget.photoOptions, widget.id)
        : undefined,
      timerOptions: widget.type === "timer" ? sanitizeTimerOptions(widget.timerOptions) : undefined,
      timerStyle: widget.type === "timer" ? sanitizeTimerStyle(widget.timerStyle) : undefined,
    });
  }, [clearPhotoDraft]);

  const openClockThemeEditor = useCallback((widget: WidgetInstance) => {
    if (!isClockWidgetType(widget.type)) return;
    setClockThemeEditorId(widget.id);
    setClockThemeDraft(sanitizeClockTheme(widget.type, widget.clockTheme));
  }, []);

  const openTimerStyleEditor = useCallback((widget: WidgetInstance) => {
    if (widget.type !== "timer") return;
    setTimerStyleEditorId(widget.id);
    setTimerStyleDraft(sanitizeTimerStyle(widget.timerStyle));
  }, []);

  const openWidgetStyleEditor = useCallback((widget: WidgetInstance) => {
    if (isClockWidgetType(widget.type)) {
      openClockThemeEditor(widget);
      return;
    }
    if (widget.type === "timer") {
      openTimerStyleEditor(widget);
      return;
    }
    if (supportsIndependentWidgetStyle(widget.type)) openSettings(widget, "style");
  }, [openClockThemeEditor, openSettings, openTimerStyleEditor]);

  const removeWidget = useCallback((id: WidgetId) => {
    const name = nameForId(id);
    setInstances((current) => current.filter((widget) => widget.id !== id));
    if (canPersist.current && widgetTypeFromId(id) === "photo") {
      void deletePhotoAsset(id).catch(() => setStorageWarning(true));
    }
    if (canPersist.current && widgetTypeFromId(id) === "timer") deleteTimerRuntime(id);
    setLayouts((current) => ({
      wide: current.wide.filter((item) => item.id !== id),
      compact: current.compact.filter((item) => item.id !== id),
      mobile: current.mobile.filter((item) => item.id !== id),
    }));
    setHistory({});
    setSettingsId(null);
    setSettingsDraft(null);
    setSettingsMode("edit");
    clearPhotoDraft();
    setClockThemeEditorId(null);
    setClockThemeDraft(null);
    setTimerStyleEditorId(null);
    setTimerStyleDraft(null);
    setDeleteId(null);
    setNotice(localized(language, `Removed ${name}.`, `${name} 위젯을 삭제했습니다.`));
  }, [clearPhotoDraft, language, nameForId]);

  const openWidgetCompanionApp = useCallback((type: WidgetType) => {
    const companion = companionAppForWidget(type);
    void fetch(`/api/apps/open?target=${encodeURIComponent(companion.target)}`, {
      method: "POST",
      signal: AbortSignal.timeout(1_800),
    }).catch(() => {
      // Web previews and Macs without the matching app intentionally do nothing.
    });
  }, []);

  const resetCurrentLayout = () => {
    cancel();
    const defaults = sanitizeLayout(undefined, mode, instances.map((widget) => widget.id));
    const fixed = layout.filter((item) => pinnedIdSet.has(item.id));
    const next = defaults
      .filter((item) => !pinnedIdSet.has(item.id))
      .reduce((current, item) => resolveLayout(current, item, columns, pinnedIds), fixed);
    const byId = new Map(next.map((item) => [item.id, item]));
    commitLayout(layout.map((item) => byId.get(item.id) ?? item), l("Layout reset.", "기본 배치를 복원했습니다."));
  };

  const arrangeCurrentLayout = (kind: "auto" | "random") => {
    cancel();
    if (kind === "auto") {
      commitLayout(autoArrangeLayout(layout, columns, pinnedIds), l("Widgets arranged.", "위젯을 정렬했습니다."));
    } else {
      commitLayout(randomizeLayout(layout, columns, Math.random, pinnedIds), l("Widgets shuffled.", "위젯을 섞었습니다."));
    }
  };

  const canvasStyle: CanvasStyle = {
    height: canvasHeight,
    "--grid-cell": `${gridUnit}px`,
    "--grid-row": `${gridUnit}px`,
    "--grid-offset-x": `${offsetX}px`,
    "--grid-offset-y": `${offsetY}px`,
  };
  const contextWidget = contextMenu
    ? instances.find((widget) => widget.id === contextMenu.widgetId) ?? null
    : null;

  return (
    <>
      <div inert={onboardingOpen} className={`layout-controls ${controlsVisible ? "is-visible" : ""} ${editing ? "is-editing" : ""}`}>
        {editing && (
          <div className="edit-toolbar" role="toolbar" aria-label={l("Widget layout tools", "위젯 배치 편집 도구")}>
            <button type="button" disabled={!undoAvailable} aria-label={l("Undo previous layout", "이전 배치로 되돌리기")} title={l("Undo", "되돌리기")} onClick={() => { cancel(); undoLayoutChange(); }}><UndoGlyph /><span>{l("Undo", "되돌리기")}</span></button>
            <button type="button" aria-label={l("Auto arrange widgets", "위젯 자동 배치")} title={l("Auto arrange", "자동 배치")} onClick={() => arrangeCurrentLayout("auto")}><AutoArrangeGlyph /><span>{l("Auto", "자동 배치")}</span></button>
            <button type="button" aria-label={l("Randomize widgets", "위젯 랜덤 배치")} title={l("Randomize", "랜덤 배치")} onClick={() => arrangeCurrentLayout("random")}><RandomizeGlyph /><span>{l("Random", "랜덤 배치")}</span></button>
            <button type="button" aria-label={l("Adjust canvas spacing", "캔버스 여백 조절")} title={l("Canvas spacing", "캔버스 여백")} onClick={() => setSpacingEditorOpen(true)}><SpacingGlyph /><span>{l("Spacing", "여백")}</span></button>
            <button type="button" aria-label={l("Reset this layout", "기본 배치로 초기화")} title={l("Reset", "초기화")} onClick={resetCurrentLayout}><ResetGlyph /><span>{l("Reset", "초기화")}</span></button>
          </div>
        )}
        <button
          type="button"
          className="add-widget-button"
          aria-label={l("Add widget", "위젯 추가")} title={l("Add widget", "위젯 추가")}
          onClick={() => setGalleryOpen(true)}
        >
          <AddGlyph />
          <span>{l("Add widget", "위젯 추가")}</span>
        </button>
        <button
          type="button"
          className="edit-toggle"
          aria-label={editing ? l("Done", "완료") : l("Edit widgets", "위젯 편집")} title={editing ? l("Done", "완료") : l("Edit widgets", "위젯 편집")}
          aria-pressed={editing}
          onClick={() => {
            cancel();
            setEditing((value) => !value);
            setNotice(editing ? l("Editing finished.", "편집을 완료했습니다.") : l("Edit mode: drag a widget or resize it from the lower-right corner.", "편집 모드입니다. 위젯을 드래그하거나 오른쪽 아래 모서리를 조절하세요."));
          }}
        >
          <EditGlyph done={editing} />
          <span>{editing ? l("Done", "완료") : l("Edit widgets", "위젯 편집")}</span>
        </button>
        {!editing && <>
        <button
          type="button"
          className="background-toggle"
          aria-label={l("Open background settings", "배경 설정 열기")}
          onClick={() => setBackgroundEditorOpen(true)}
        >
          <PaletteGlyph />
          <span>{l("Background", "배경 설정")}</span>
        </button>
        <button type="button" className="language-toggle" aria-label={l("Settings", "설정")} title={l("Settings", "설정")} onClick={() => setPreferencesOpen(true)}>
          <GearSix weight="regular" aria-hidden="true" />
          <span>{l("Settings", "설정")}</span>
        </button>
        <button
          type="button"
          className="fullscreen-toggle"
          aria-label={isFullScreen ? l("Exit full screen", "전체화면 해제") : l("Enter full screen", "전체화면으로 전환")}
          aria-pressed={isFullScreen}
          onClick={() => void toggleFullScreen()}
        >
          <FullScreenGlyph active={isFullScreen} />
          <span>{isFullScreen ? l("Exit full screen", "전체 화면 해제") : l("Full screen", "전체 화면")}</span>
        </button>
        </>}
      </div>

      <div
        ref={canvasRef}
        inert={onboardingOpen || preferencesOpen || galleryOpen || Boolean(settingsId || deleteId || clockThemeEditorId || timerStyleEditorId || backgroundEditorOpen || spacingEditorOpen)}
        className={`widget-canvas ${editing ? "is-editing" : ""}`}
        style={canvasStyle}
        onDoubleClick={(event) => {
          if (event.target === event.currentTarget) {
            setEditing(true);
            return;
          }
          if (editing || isWidgetGestureControl(event.target) || !(event.target instanceof Element)) return;
          const widgetElement = event.target.closest<HTMLElement>("[data-widget-id]");
          if (!widgetElement || !event.currentTarget.contains(widgetElement)) return;
          const widget = instances.find((candidate) => candidate.id === widgetElement.dataset.widgetId);
          if (!widget) return;
          event.preventDefault();
          openWidgetCompanionApp(widget.type);
        }}
      >
        {drop && (
          <div className={`drop-placeholder ${drop.blocked ? "is-blocked" : ""}`} style={pixelStyle(drop.target)} aria-hidden="true" />
        )}
        {instances.map((widget) => {
          const preview = previewById.get(widget.id) ?? layout.find((item) => item.id === widget.id)!;
          if (!preview) return null;
          const companion = companionAppForWidget(widget.type);
          const expanded = expandedId === widget.id;
          const active = drop?.target.id === widget.id;
          const visualRect = active ? layout.find((item) => item.id === widget.id) ?? preview : preview;
          return (
            <div
              className={`widget-shell theme-${widget.theme} density-${widget.density} ${expanded ? "is-expanded" : ""} ${editing ? "is-editing" : ""} ${widget.pinned ? "is-pinned" : ""} ${pressingId === widget.id ? "is-long-pressing" : ""} ${active ? "is-active" : ""}`}
              data-widget-id={widget.id}
              data-widget-type={widget.type}
              data-app-launch-target={companion.target}
              key={widget.id}
              style={expanded ? {
                width: Math.min(canvasWidth, visualRect.w >= 1.6 * visualRect.h ? 490 : 310),
                height: Math.min(canvasHeight, 280),
                transform: "translate(-50%, -50%)",
              } : pixelStyle(visualRect)}
              tabIndex={editing ? 0 : -1}
              role={editing ? "group" : "region"}
              title={editing ? undefined : l(`Double-click to open ${companion.label}`, `더블클릭: ${companion.labelKo} 열기`)}
              aria-label={editing
                ? widget.pinned
                  ? l(`${widget.name} widget, pinned in place.`, `${widget.name} 위젯, 위치 고정됨.`)
                  : l(`${widget.name} widget. Use arrow keys to move and Shift plus arrow keys to resize.`, `${widget.name} 위젯. 화살표 키로 이동, Shift와 화살표 키로 크기 조절.`)
                : l(`${widget.name} widget. Double-click to open ${companion.label}. Press Tab to reach the Open button. Right-click to open settings.`, `${widget.name} 위젯. 더블클릭: ${companion.labelKo} 열기. Tab 키: 앱 열기 버튼으로 이동. 우클릭: 설정 열기.`)}
              onPointerDown={(event) => { if (!expanded) begin(event, widget.id, "move"); }}
              onPointerMove={move}
              onPointerUp={finish}
              onPointerCancel={(event) => cancel(event.pointerId)}
              onLostPointerCapture={(event) => {
                if (event.target === event.currentTarget) cancel(event.pointerId);
              }}
              onKeyDown={(event) => {
                if (event.key === "ContextMenu" || (event.shiftKey && event.key === "F10")) {
                  event.preventDefault();
                  setExpandedId(null);
                  const rect = event.currentTarget.getBoundingClientRect();
                  const menuWidth = 228;
                  const menuHeight = supportsIndependentWidgetStyle(widget.type) ? 176 : 141;
                  setContextMenu({
                    widgetId: widget.id,
                    x: Math.max(12, Math.min(rect.left + 24, window.innerWidth - menuWidth - 12)),
                    y: Math.max(12, Math.min(rect.top + 24, window.innerHeight - menuHeight - 12)),
                  });
                  return;
                }
                changeWithKeyboard(event, widget.id);
              }}
              onContextMenu={(event) => {
                event.preventDefault();
                event.stopPropagation();
                cancel();
                setExpandedId(null);
                const menuWidth = 228;
                const menuHeight = supportsIndependentWidgetStyle(widget.type) ? 176 : 141;
                setContextMenu({
                  widgetId: widget.id,
                  x: Math.max(12, Math.min(event.clientX, window.innerWidth - menuWidth - 12)),
                  y: Math.max(12, Math.min(event.clientY, window.innerHeight - menuHeight - 12)),
                });
              }}
            >
              {widgetContents.get(widget.id)}
              {!editing && (
                <button
                  type="button"
                  className="widget-expand"
                  aria-expanded={expanded}
                  aria-label={expanded ? l("Restore widget size", "원래 크기로 보기") : l(`Expand ${widget.name}`, `${widget.name} 확대`)}
                  onClick={() => setExpandedId(expanded ? null : widget.id)}
                >
                  {expanded ? <CloseGlyph /> : <ArrowsOutSimple aria-hidden="true" />}
                </button>
              )}
              {!editing && (
                <button
                  type="button"
                  className="widget-open-app-button"
                  data-widget-gesture="ignore"
                  aria-label={l(`Open ${companion.label}`, `${companion.labelKo} 열기`)}
                  onPointerDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation();
                    openWidgetCompanionApp(widget.type);
                  }}
                >{l(`Open ${companion.label}`, `${companion.labelKo} 열기`)}</button>
              )}
              {editing && (
                <button
                  type="button"
                  className={`pin-widget-button ${widget.pinned ? "is-pinned" : ""}`}
                  data-widget-gesture="ignore"
                  aria-label={widget.pinned ? l(`Unpin ${widget.name} widget`, `${widget.name} 위젯 고정 해제`) : l(`Pin ${widget.name} widget`, `${widget.name} 위젯 위치 고정`)}
                  aria-pressed={widget.pinned}
                  title={widget.pinned ? l("Unpin widget", "위젯 고정 해제") : l("Pin widget", "위젯 위치 고정")}
                  onPointerDown={(event) => { event.preventDefault(); event.stopPropagation(); }}
                  onKeyDown={(event) => event.stopPropagation()}
                  onClick={(event) => { event.stopPropagation(); toggleWidgetPin(widget.id); }}
                >
                  <span><PinGlyph /></span>
                </button>
              )}
              {editing && (
                <button
                  type="button"
                  className="remove-widget-button"
                  data-widget-gesture="ignore"
                  aria-label={l(`Remove ${widget.name} widget`, `${widget.name} 위젯 제거`)}
                  title={l("Remove widget", "위젯 제거")}
                  onPointerDown={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                  }}
                  onKeyDown={(event) => event.stopPropagation()}
                  onClick={(event) => {
                    event.stopPropagation();
                    setDeleteId(widget.id);
                  }}
                >
                  <span><CloseGlyph /></span>
                </button>
              )}
              {editing && !widget.pinned && (
                <button
                  type="button"
                  className="resize-handle"
                  aria-label={l(`Resize ${widget.name} widget`, `${widget.name} 위젯 크기 조절`)}
                  tabIndex={-1}
                  onPointerDown={(event) => begin(event, widget.id, "resize")}
                />
              )}
            </div>
          );
        })}
      </div>

      {backgroundEditorOpen && (
        <BackgroundSettingsDrawer
          value={background}
          onClose={() => setBackgroundEditorOpen(false)}
          onChange={setBackground}
        />
      )}
      {spacingEditorOpen && (
        <CanvasSpacingModal
          value={canvasSpacing[mode]}
          onChange={(next) => setCanvasSpacing((current) => ({ ...current, [mode]: sanitizeCanvasSpacing(next) }))}
          onClose={() => setSpacingEditorOpen(false)}
        />
      )}
      {preferencesOpen && (
        <WidgetModal title={l("Settings", "설정")} onClose={() => setPreferencesOpen(false)} className="preferences-modal">
          <div className="preferences-sections">
            <section className="preferences-section">
              <h3>{l("Language", "언어")}</h3>
              <LanguagePicker value={language} onChange={changeLanguage} />
            </section>
            <section className="preferences-section onboarding-reset-section">
              <h3>{l("Dashboard setup", "대시보드 구성")}</h3>
              <p>{l("Choose a new background and widget layout. The current setup stays in place until you apply the changes.", "새 배경과 위젯을 선택할 수 있습니다. 적용 전까지 기존 구성이 유지됩니다.")}</p>
              <button type="button" onClick={() => { setPreferencesOpen(false); setReconfiguring(true); setOnboardingOpen(true); }}>{l("Set up again", "다시 설정")}</button>
            </section>
          </div>
        </WidgetModal>
      )}
      {contextMenu && contextWidget && (
        <div
          ref={contextMenuRef}
          className="widget-context-menu"
          role="menu"
          tabIndex={-1}
          onKeyDown={(event) => {
            const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("button"));
            const index = items.indexOf(event.target as HTMLButtonElement);
            if (event.key === "Tab" || event.key === "Escape") {
              event.preventDefault();
              event.stopPropagation();
              setContextMenu(null);
              canvasRef.current?.querySelector<HTMLElement>(`[data-widget-id="${CSS.escape(contextWidget.id)}"]`)?.focus();
              return;
            }
            if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
              : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
            items[next]?.focus();
          }}
          aria-label={l(`${contextWidget.name} widget menu`, `${contextWidget.name} 위젯 메뉴`)}
          style={{ left: contextMenu.x, top: contextMenu.y }}
          onContextMenu={(event) => event.preventDefault()}
        >
          <button type="button" role="menuitem" onClick={() => { openSettings(contextWidget, "edit"); setContextMenu(null); }}>
            <span><strong>{l("Edit widget", "위젯 편집")}</strong></span>
          </button>
          {supportsIndependentWidgetStyle(contextWidget.type) && (
            <button type="button" role="menuitem" onClick={() => { openWidgetStyleEditor(contextWidget); setContextMenu(null); }}>
              <span><strong>{l("Style", "스타일")}</strong></span>
            </button>
          )}
          <button type="button" role="menuitem" onClick={() => { openSettings(contextWidget, "theme"); setContextMenu(null); }}>
            <span><strong>{l("Appearance", "모양")}</strong></span>
          </button>
          <span className="context-menu-separator" aria-hidden="true" />
          <button type="button" role="menuitem" className="danger" onClick={() => { setDeleteId(contextWidget.id); setContextMenu(null); }}><span><strong>{l("Remove widget", "위젯 제거")}</strong></span></button>
        </div>
      )}
      {storageWarning && !onboardingOpen && (
        <div className="storage-warning" role="alert">{l("Layout changes are temporary. Saved data could not be read or updated.", "저장한 데이터를 읽거나 갱신할 수 없어 배치 변경은 이번 실행에만 적용됩니다.")}</div>
      )}
      <div className="layout-announcer" role="status" aria-live="polite">{notice}</div>

      {galleryOpen && (
        <WidgetModal title={l("Add widget", "위젯 추가")} onClose={() => setGalleryOpen(false)} className="widget-gallery-modal">
          <WidgetPicker language={language} onChoose={(type) => addWidget(type)} />
        </WidgetModal>
      )}

      {clockThemeEditorId && clockThemeDraft && (() => {
        const widget = instances.find((candidate) => candidate.id === clockThemeEditorId);
        if (!widget || !isClockWidgetType(widget.type)) return null;
        const previewRect = layout.find((item) => item.id === widget.id) ?? { id: widget.id, x: 0, y: 0, w: 1, h: 1 };
        const previewRatio = Math.max(0.5, Math.min(3, previewRect.w / previewRect.h));
        const previewWidget: WidgetInstance = { ...widget, clockTheme: clockThemeDraft };
        const closeClockThemes = () => {
          setClockThemeEditorId(null);
          setClockThemeDraft(null);
        };
        const saveClockTheme = () => {
          setInstances((current) => current.map((candidate) => candidate.id === widget.id
            ? { ...candidate, clockTheme: clockThemeDraft }
            : candidate));
          closeClockThemes();
          setNotice(l(`Saved the ${widget.name} style.`, `${widget.name} 스타일을 저장했습니다.`));
        };
        return (
          <ClockThemeDrawer
            type={widget.type}
            title={widget.name}
            value={clockThemeDraft}
            onChange={setClockThemeDraft}
            onClose={closeClockThemes}
            onSave={saveClockTheme}
            preview={(
              <div
                className={`widget-shell drawer-preview-shell theme-${widget.theme} density-${widget.density}`}
                style={{ width: `min(100%, 356px, ${previewRatio * 26}dvh, ${previewRatio * 228}px)`, aspectRatio: previewRatio }}
              >
                {renderWidget(previewWidget)}
              </div>
            )}
          />
        );
      })()}

      {timerStyleEditorId && timerStyleDraft && (() => {
        const widget = instances.find((candidate) => candidate.id === timerStyleEditorId);
        if (!widget || widget.type !== "timer") return null;
        const previewRect = layout.find((item) => item.id === widget.id) ?? { id: widget.id, x: 0, y: 0, w: 1, h: 1 };
        const previewRatio = Math.max(0.65, Math.min(2, previewRect.w / previewRect.h));
        const previewWidget: WidgetInstance = { ...widget, timerStyle: timerStyleDraft };
        const closeTimerStyles = () => {
          setTimerStyleEditorId(null);
          setTimerStyleDraft(null);
        };
        const saveTimerStyle = () => {
          setInstances((current) => current.map((candidate) => candidate.id === widget.id
            ? { ...candidate, timerStyle: timerStyleDraft }
            : candidate));
          closeTimerStyles();
          setNotice(l(`Saved the ${widget.name} style.`, `${widget.name} 스타일을 저장했습니다.`));
        };
        return (
          <TimerStyleDrawer
            title={widget.name}
            value={timerStyleDraft}
            onChange={setTimerStyleDraft}
            onClose={closeTimerStyles}
            onSave={saveTimerStyle}
            preview={(
              <div
                className={`widget-shell drawer-preview-shell theme-${widget.theme} density-${widget.density}`}
                style={{ width: `min(100%, 356px, ${previewRatio * 26}dvh, ${previewRatio * 228}px)`, aspectRatio: previewRatio }}
              >
                {renderWidget(previewWidget, { timerPreview: true })}
              </div>
            )}
          />
        );
      })()}

      {settingsId && settingsDraft && (() => {
        const widget = instances.find((candidate) => candidate.id === settingsId);
        if (!widget) return null;
        const previewRect = layout.find((item) => item.id === widget.id) ?? { id: widget.id, x: 0, y: 0, w: 1, h: 1 };
        const previewRatio = Math.max(0.5, Math.min(3, previewRect.w / previewRect.h));
        const previewWidget: WidgetInstance = { ...widget, ...settingsDraft };
        const closeSettings = () => {
          setSettingsId(null);
          setSettingsDraft(null);
          setSettingsMode("edit");
          clearPhotoDraft();
        };
        const saveSettings = async () => {
          if (photoDraftBusy || photoSaving) return;
          const nextName = settingsDraft.name.trim().slice(0, 40) || widgetLabel(widget.type, language);
          let nextPhotoOptions = widget.type === "photo"
            ? sanitizePhotoWidgetOptions(settingsDraft.photoOptions, widget.id)
            : undefined;
          if (widget.type === "photo" && photoDraftData !== undefined) {
            if (!canPersist.current) {
              setPhotoDraftError(l("Photo changes are unavailable while saved settings are unreadable.", "저장된 설정을 읽을 수 없어 사진을 변경할 수 없습니다."));
              return;
            }
            setPhotoSaving(true);
            try {
              if (photoDraftData) await savePhotoAsset(widget.id, photoDraftData);
              else await deletePhotoAsset(widget.id);
              const currentPhotoOptions = nextPhotoOptions ?? sanitizePhotoWidgetOptions(undefined, widget.id);
              nextPhotoOptions = { ...currentPhotoOptions, imageKey: widget.id, revision: (currentPhotoOptions.revision ?? 0) + 1 };
            } catch {
              setPhotoDraftError(l("Could not save the photo. Try another image.", "사진을 저장하지 못했습니다. 다른 사진으로 다시 시도해 주세요."));
              return;
            } finally {
              setPhotoSaving(false);
            }
          }
          setInstances((current) => current.map((candidate) => candidate.id === widget.id ? {
            ...candidate,
            ...settingsDraft,
            name: nextName,
            deviceOptions: widget.type === "devices"
              ? { ...(settingsDraft.deviceOptions ?? DEFAULT_DEVICE_WIDGET_OPTIONS) }
              : undefined,
            worldClockOptions: widget.type === "worldClock"
              ? sanitizeWorldClockOptions(settingsDraft.worldClockOptions)
              : undefined,
            photoOptions: nextPhotoOptions,
            timerOptions: widget.type === "timer" ? sanitizeTimerOptions(settingsDraft.timerOptions) : undefined,
            timerStyle: widget.type === "timer" ? sanitizeTimerStyle(settingsDraft.timerStyle) : undefined,
          } : candidate));
          closeSettings();
          setNotice(settingsMode === "style"
            ? l(`Saved the ${nextName} style.`, `${nextName} 위젯 스타일을 저장했습니다.`)
            : settingsMode === "theme"
              ? l(`Saved the ${nextName} theme.`, `${nextName} 위젯 테마를 저장했습니다.`)
              : l(`Saved settings for ${nextName}.`, `${nextName} 위젯 설정을 저장했습니다.`));
        };
        const editorDialogLabel = settingsMode === "style"
          ? l("Change widget style", "스타일")
          : settingsMode === "theme"
            ? l("Change widget theme", "모양")
            : l("Edit widget", "위젯 편집");
        return (
          <WidgetSettingsDrawer
            title={widget.name}
            dialogLabel={`${editorDialogLabel}: ${widget.name}`}
            onClose={closeSettings}
            onSave={saveSettings}
            saving={photoSaving}
            saveDisabled={photoDraftBusy}
            preview={(
              <div
                className={`widget-shell drawer-preview-shell theme-${settingsDraft.theme} density-${settingsDraft.density}`}
                style={{ width: `min(100%, 356px, ${previewRatio * 26}dvh, ${previewRatio * 228}px)`, aspectRatio: previewRatio }}
              >
                {renderWidget(previewWidget, { photoData: photoDraftData, timerPreview: widget.type === "timer" })}
              </div>
            )}
          >
            {settingsMode === "edit" && (
              <section className="drawer-settings-section" aria-label={l("Widget name settings", "위젯 이름 설정")}>
                <div className="drawer-setting-row stacked">
                  <span><strong>{l("Widget name", "위젯 이름")}</strong></span>
                  <input aria-label={l("Widget name", "위젯 이름")} value={settingsDraft.name} maxLength={40} onChange={(event) => setSettingsDraft({ ...settingsDraft, name: event.target.value })} />
                </div>
              </section>
            )}
            {settingsMode === "theme" && <>
              <section className="drawer-settings-section" aria-label={l("Theme settings", "테마 설정")}>
                <div className="drawer-setting-row stacked">
                  <span><strong>{l("Theme", "테마")}</strong></span>
                  <div className="segmented-control">
                    {(["graphite", "glass", "accent"] as WidgetTheme[]).map((theme) => (
                      <button type="button" className={settingsDraft.theme === theme ? "selected" : ""} aria-pressed={settingsDraft.theme === theme} key={theme} onClick={() => setSettingsDraft({ ...settingsDraft, theme })}>
                        {language === "ko" ? { graphite: "기본", glass: "글래스", accent: "블루" }[theme] : { graphite: "Original", glass: "Glass", accent: "Blue" }[theme]}
                      </button>
                    ))}
                  </div>
                </div>
              </section>
              {supportsWidgetDensity(widget.type) && (
                <section className="drawer-settings-section" aria-label={l("Information density settings", "정보 밀도 설정")}>
                  <div className="drawer-setting-row stacked">
                    <span><strong>{l("Information density", "정보 밀도")}</strong></span>
                    <div className="segmented-control">
                      {(["comfortable", "compact"] as WidgetDensity[]).map((density) => (
                        <button type="button" className={settingsDraft.density === density ? "selected" : ""} aria-pressed={settingsDraft.density === density} key={density} onClick={() => setSettingsDraft({ ...settingsDraft, density })}>
                          {density === "comfortable" ? l("Comfortable", "기본") : l("Compact", "간결하게")}
                        </button>
                      ))}
                    </div>
                  </div>
                </section>
              )}
            </>}
            {settingsMode === "edit" && widget.type === "stock" && (
              <section className="drawer-settings-section" aria-label={l("Market settings", "종목 설정")}>
                <label className="drawer-setting-row" htmlFor="widget-setting-device-icon">
                  <span><strong>{l("Market or stock", "표시할 주식")}</strong></span>
                  <select
                    value={settingsDraft.stockSymbol ?? "^KS11"}
                    onChange={(event) => setSettingsDraft({ ...settingsDraft, stockSymbol: event.target.value as StockSymbol })}
                  >
                    {STOCK_OPTIONS.map((option) => <option value={option.value} key={option.value}>{option.label}</option>)}
                  </select>
                </label>
              </section>
            )}
            {settingsMode === "edit" && widget.type === "timer" && settingsDraft.timerOptions && (
              <section className="drawer-settings-section timer-settings" aria-label={l("Timer settings", "타이머 설정")}>
                <div className="drawer-setting-row stacked">
                  <span><strong>{l("Timer mode", "타이머 모드")}</strong></span>
                  <div className="segmented-control">
                    {(["stopwatch", "pomodoro"] as const).map((timerMode) => (
                      <button type="button" className={settingsDraft.timerOptions?.mode === timerMode ? "selected" : ""} aria-pressed={settingsDraft.timerOptions?.mode === timerMode} key={timerMode} onClick={() => setSettingsDraft({ ...settingsDraft, timerOptions: { ...settingsDraft.timerOptions!, mode: timerMode } })}>
                        {timerMode === "stopwatch" ? l("Stopwatch", "스톱워치") : l("Pomodoro", "뽀모도로")}
                      </button>
                    ))}
                  </div>
                </div>
                {settingsDraft.timerOptions.mode === "pomodoro" && <>
                  <label className="drawer-setting-row timer-number-row">
                    <span><strong>{l("Focus duration", "집중 시간")}</strong><small>{l("5–180 minutes", "5~180분")}</small></span>
                    <span className="number-stepper"><input type="number" min="5" max="180" step="1" value={settingsDraft.timerOptions.focusMinutes} aria-label={l("Focus duration in minutes", "집중 시간(분)")} onChange={(event) => setSettingsDraft({ ...settingsDraft, timerOptions: { ...settingsDraft.timerOptions!, focusMinutes: Number(event.target.value) } })} /><b>{l("min", "분")}</b></span>
                  </label>
                  <label className="drawer-setting-row timer-number-row">
                    <span><strong>{l("Short break", "짧은 휴식")}</strong><small>{l("1–60 minutes", "1~60분")}</small></span>
                    <span className="number-stepper"><input type="number" min="1" max="60" step="1" value={settingsDraft.timerOptions.shortBreakMinutes} aria-label={l("Short break in minutes", "짧은 휴식 시간(분)")} onChange={(event) => setSettingsDraft({ ...settingsDraft, timerOptions: { ...settingsDraft.timerOptions!, shortBreakMinutes: Number(event.target.value) } })} /><b>{l("min", "분")}</b></span>
                  </label>
                  <label className="drawer-setting-row timer-number-row">
                    <span><strong>{l("Long break", "긴 휴식")}</strong><small>{l("1–120 minutes", "1~120분")}</small></span>
                    <span className="number-stepper"><input type="number" min="1" max="120" step="1" value={settingsDraft.timerOptions.longBreakMinutes} aria-label={l("Long break in minutes", "긴 휴식 시간(분)")} onChange={(event) => setSettingsDraft({ ...settingsDraft, timerOptions: { ...settingsDraft.timerOptions!, longBreakMinutes: Number(event.target.value) } })} /><b>{l("min", "분")}</b></span>
                  </label>
                  <label className="drawer-setting-row">
                    <span><strong>{l("Long break interval", "긴 휴식 주기")}</strong></span>
                    <select value={settingsDraft.timerOptions.sessionsUntilLongBreak} aria-label={l("Focus sessions before long break", "긴 휴식 전 집중 세션 수")} onChange={(event) => setSettingsDraft({ ...settingsDraft, timerOptions: { ...settingsDraft.timerOptions!, sessionsUntilLongBreak: Number(event.target.value) } })}>
                      {Array.from({ length: 11 }, (_, index) => index + 2).map((count) => <option value={count} key={count}>{count} {l("sessions", "세션")}</option>)}
                    </select>
                  </label>
                  <div className="drawer-setting-row">
                    <span><strong>{l("Auto-start breaks", "휴식 자동 시작")}</strong></span>
                    <label className="switch-field"><span>{settingsDraft.timerOptions.autoStartBreaks ? l("On", "켬") : l("Off", "끔")}</span><input type="checkbox" aria-label={l("Auto-start breaks", "휴식 자동 시작")} checked={settingsDraft.timerOptions.autoStartBreaks} onChange={(event) => setSettingsDraft({ ...settingsDraft, timerOptions: { ...settingsDraft.timerOptions!, autoStartBreaks: event.target.checked } })} /><i aria-hidden="true" /></label>
                  </div>
                  <div className="drawer-setting-row">
                    <span><strong>{l("Auto-start focus", "집중 자동 시작")}</strong></span>
                    <label className="switch-field"><span>{settingsDraft.timerOptions.autoStartFocus ? l("On", "켬") : l("Off", "끔")}</span><input type="checkbox" aria-label={l("Auto-start focus", "집중 자동 시작")} checked={settingsDraft.timerOptions.autoStartFocus} onChange={(event) => setSettingsDraft({ ...settingsDraft, timerOptions: { ...settingsDraft.timerOptions!, autoStartFocus: event.target.checked } })} /><i aria-hidden="true" /></label>
                  </div>
                </>}
                <div className="drawer-setting-row stacked timer-alert-mode-setting">
                  <span><strong>{l("Alert type", "알림 방식")}</strong></span>
                  <div className="segmented-control">
                    {(["soundAndFlash", "flashOnly"] as const).map((behavior) => (
                      <button type="button" className={settingsDraft.timerOptions?.alarmBehavior === behavior ? "selected" : ""} aria-pressed={settingsDraft.timerOptions?.alarmBehavior === behavior} key={behavior} onClick={() => setSettingsDraft({ ...settingsDraft, timerOptions: { ...settingsDraft.timerOptions!, alarmBehavior: behavior } })}>
                        {behavior === "soundAndFlash" ? l("Sound + Flash", "소리 + 깜빡임") : l("Flash only", "깜빡임만")}
                      </button>
                    ))}
                  </div>
                </div>
                {settingsDraft.timerOptions.alarmBehavior === "soundAndFlash" && <div className="drawer-setting-row stacked">
                  <span><strong>{l("Alarm sound", "알림 소리")}</strong></span>
                  <div className="timer-sound-picker">
                    <select value={settingsDraft.timerOptions.alarmSound} aria-label={l("Alarm sound", "알림 소리")} onChange={(event) => setSettingsDraft({ ...settingsDraft, timerOptions: { ...settingsDraft.timerOptions!, alarmSound: event.target.value as MacOSAlertSound } })}>
                      {MACOS_ALERT_SOUNDS.map((sound) => <option value={sound} key={sound}>{sound}</option>)}
                    </select>
                    <button type="button" onClick={() => { void playTimerAlertSound(settingsDraft.timerOptions!.alarmSound); }}>{l("Preview", "미리 듣기")}</button>
                  </div>
                </div>}
              </section>
            )}
            {settingsMode === "style" && widget.type === "devices" && settingsDraft.deviceOptions && (
              <>
                <section className="drawer-settings-section" aria-label={l("Bluetooth display settings", "Bluetooth 표시 설정")}>
                  <div className="drawer-setting-row">
                    <span><strong>{l("Show icons", "아이콘 표시")}</strong></span>
                    <label className="switch-field">
                      <span>{settingsDraft.deviceOptions.showIcon ? l("On", "켬") : l("Off", "끔")}</span>
                      <input
                        type="checkbox"
                        aria-label={l("Show icons", "아이콘 표시")}
                        checked={settingsDraft.deviceOptions.showIcon}
                        onChange={(event) => setSettingsDraft({ ...settingsDraft, deviceOptions: { ...settingsDraft.deviceOptions!, showIcon: event.target.checked } })}
                      />
                      <i aria-hidden="true" />
                    </label>
                  </div>
                  <label className="drawer-setting-row">
                    <span><strong>{l("Device name", "기기 이름 표시")}</strong></span>
                    <select
                      value={settingsDraft.deviceOptions.deviceNamePosition}
                      aria-label={l("Device name position", "기기 이름 위치")}
                      onChange={(event) => setSettingsDraft({ ...settingsDraft, deviceOptions: { ...settingsDraft.deviceOptions!, deviceNamePosition: event.target.value as DeviceTextPosition } })}
                    >
                      {(Object.keys(DEVICE_TEXT_POSITION_LABELS) as DeviceTextPosition[]).map((position) => <option value={position} key={position}>{language === "ko" ? DEVICE_TEXT_POSITION_LABELS[position] : ({ hidden: "Hidden", inside: "Inside ring", below: "Below ring" } as Record<DeviceTextPosition, string>)[position]}</option>)}
                    </select>
                  </label>
                  <label className="drawer-setting-row">
                    <span><strong>{l("Battery percentage", "배터리 잔량 텍스트 표시")}</strong></span>
                    <select
                      value={settingsDraft.deviceOptions.batteryTextPosition}
                      aria-label={l("Battery percentage position", "배터리 잔량 위치")}
                      onChange={(event) => setSettingsDraft({ ...settingsDraft, deviceOptions: { ...settingsDraft.deviceOptions!, batteryTextPosition: event.target.value as DeviceTextPosition } })}
                    >
                      {(Object.keys(DEVICE_TEXT_POSITION_LABELS) as DeviceTextPosition[]).map((position) => <option value={position} key={position}>{language === "ko" ? DEVICE_TEXT_POSITION_LABELS[position] : ({ hidden: "Hidden", inside: "Inside ring", below: "Below ring" } as Record<DeviceTextPosition, string>)[position]}</option>)}
                    </select>
                  </label>
                </section>
                <section className="drawer-settings-section drawer-device-icons-section" aria-label={l("Device icon settings", "기기별 아이콘 설정")}>
                  <p className="drawer-section-description">{l("Choose the icon used for each registered Bluetooth device. Icon changes apply immediately.", "등록된 Bluetooth 기기마다 사용할 아이콘을 선택합니다. 아이콘 변경은 즉시 적용됩니다.")}</p>
                  <div className="drawer-device-profile-list">
                    {deviceProfileList.length ? deviceProfileList.map((profile: DeviceProfile) => {
                      const connected = bluetoothDevices.find((device) => device.id === profile.id && device.connected);
                      const connectedBattery = typeof connected?.battery === "number" && Number.isFinite(connected.battery) ? connected.battery : null;
                      return (
                        <div className="drawer-device-profile" key={profile.id}>
                          <div className="device-profile-name">
                            <span className="device-profile-preview"><DeviceGlyph type={profile.icon} /></span>
                            <div><strong>{profile.name}</strong><small>{connected
                              ? l(`Connected · ${connectedBattery === null ? "Battery unavailable" : `${Math.round(connectedBattery)}%`}`, `연결됨 · ${connectedBattery === null ? "배터리 확인 불가" : `${Math.round(connectedBattery)}%`}`)
                              : l("Registered device", "등록된 기기")}</small></div>
                          </div>
                          <div className="device-icon-options" role="group" aria-label={l(`${profile.name} icons`, `${profile.name} 아이콘`)}>
                            {DEVICE_ICON_TYPES.map((icon) => (
                              <button
                                type="button"
                                className={profile.icon === icon ? "selected" : ""}
                                aria-pressed={profile.icon === icon}
                                aria-label={language === "ko" ? DEVICE_ICON_LABELS[icon] : DEVICE_ICON_LABELS_EN[icon]}
                                title={language === "ko" ? DEVICE_ICON_LABELS[icon] : DEVICE_ICON_LABELS_EN[icon]}
                                key={icon}
                                onClick={() => onDeviceIconChange(profile.id, icon)}
                              ><DeviceGlyph type={icon} /></button>
                            ))}
                          </div>
                        </div>
                      );
                    }) : (
                      <div className="device-profile-empty"><DeviceGlyph type="generic" /><p>{l("No Bluetooth devices have been registered yet.", "아직 등록된 Bluetooth 기기가 없습니다.")}<br />{l("Connect a device to add it automatically.", "기기를 연결하면 자동으로 목록에 추가됩니다.")}</p></div>
                    )}
                  </div>
                </section>
              </>
            )}
            {(settingsMode === "edit" || settingsMode === "style") && widget.type === "worldClock" && settingsDraft.worldClockOptions && (
              <section className="drawer-settings-section world-clock-settings" aria-label={settingsMode === "style" ? l("Clock appearance settings", "시계 표시 설정") : l("World clock content settings", "세계 시간 콘텐츠 설정")}>
                {settingsMode === "style" && <div className="drawer-setting-row stacked">
                  <span><strong>{l("Clock style", "시계 모양")}</strong><small>{l("All cities use the same style.", "모든 지역을 같은 방식으로 표시합니다.")}</small></span>
                  <div className="segmented-control">
                    {(["digital", "analog"] as WorldClockMode[]).map((clockMode) => (
                      <button type="button" className={settingsDraft.worldClockOptions?.mode === clockMode ? "selected" : ""} aria-pressed={settingsDraft.worldClockOptions?.mode === clockMode} key={clockMode} onClick={() => setSettingsDraft({ ...settingsDraft, worldClockOptions: { ...settingsDraft.worldClockOptions!, mode: clockMode } })}>
                        {clockMode === "digital" ? l("Digital", "디지털") : l("Analog", "아날로그")}
                      </button>
                    ))}
                  </div>
                </div>}
                {settingsMode === "edit" && <div className="drawer-setting-row stacked">
                  <span><strong>{l("Cities", "표시할 지역")}</strong><small>{l(`${settingsDraft.worldClockOptions.zones.length} of 4`, `${settingsDraft.worldClockOptions.zones.length}/4개`)}</small></span>
                  <div className="timezone-options" role="group" aria-label={l("Select world clock cities", "세계 시간 지역 선택")}>
                    {WORLD_TIME_ZONES.map((zone) => {
                      const selected = settingsDraft.worldClockOptions!.zones.includes(zone.value);
                      const disabled = !selected && settingsDraft.worldClockOptions!.zones.length >= 4;
                      return (
                        <button
                          type="button"
                          className={selected ? "selected" : ""}
                          aria-pressed={selected}
                          disabled={disabled}
                          key={zone.value}
                          onClick={() => {
                            const current = settingsDraft.worldClockOptions!.zones;
                            const zones = selected ? current.filter((value) => value !== zone.value) : [...current, zone.value].slice(0, 4);
                            if (!zones.length) return;
                            setSettingsDraft({ ...settingsDraft, worldClockOptions: { ...settingsDraft.worldClockOptions!, zones } });
                          }}
                        ><span>{localized(language, zone.label, zone.labelKo)}</span><small>{zone.offset}</small></button>
                      );
                    })}
                  </div>
                </div>}
              </section>
            )}
            {(settingsMode === "edit" || settingsMode === "style") && widget.type === "photo" && settingsDraft.photoOptions && (
              <section className="drawer-settings-section photo-settings" aria-label={settingsMode === "style" ? l("Photo appearance settings", "사진 표시 설정") : l("Photo content settings", "사진 콘텐츠 설정")}>
                {settingsMode === "edit" && <div className="drawer-setting-row stacked">
                  <span><strong>{l("Photo file", "사진 파일")}</strong><small>{settingsDraft.photoOptions.fileName ?? l("JPG, PNG, HEIC and other image files", "JPG, PNG, HEIC 등 이미지 파일")}</small></span>
                  <div className="photo-picker-actions">
                    <label className="photo-picker-button">
                      <input
                        type="file"
                        accept="image/*"
                        disabled={photoDraftBusy}
                        onChange={(event) => {
                          const file = event.currentTarget.files?.[0];
                          event.currentTarget.value = "";
                          if (!file) return;
                          void selectPhoto(file).then((selected) => {
                            if (selected) setSettingsDraft((current) => current?.photoOptions
                              ? { ...current, photoOptions: { ...current.photoOptions, fileName: file.name } }
                              : current);
                          });
                        }}
                      />
                      <PhotoGlyph />
                      <span>{photoDraftBusy ? l("Optimizing photo…", "사진 최적화 중…") : l("Choose Photo", "사진 선택")}</span>
                    </label>
                    {(settingsDraft.photoOptions.fileName || photoDraftData) && <button type="button" className="photo-remove-button" disabled={photoDraftBusy} onClick={() => { setPhotoDraftError(null); setPhotoDraftData(null); setSettingsDraft({ ...settingsDraft, photoOptions: { ...settingsDraft.photoOptions!, fileName: undefined } }); }}>{l("Remove Photo", "사진 지우기")}</button>}
                  </div>
                  {photoDraftError && <p className="photo-picker-error" role="alert">{photoDraftError}</p>}
                </div>}
                {settingsMode === "style" && <div className="drawer-setting-row stacked">
                  <span><strong>{l("Fit", "맞춤 방식")}</strong><small>{l("Fit keeps the entire photo visible.", "전체 보기는 사진을 자르지 않습니다.")}</small></span>
                  <div className="segmented-control">
                    {(["cover", "contain"] as PhotoFit[]).map((fit) => (
                      <button type="button" className={settingsDraft.photoOptions?.fit === fit ? "selected" : ""} aria-pressed={settingsDraft.photoOptions?.fit === fit} key={fit} onClick={() => setSettingsDraft({ ...settingsDraft, photoOptions: { ...settingsDraft.photoOptions!, fit } })}>
                        {fit === "cover" ? l("Fill", "채우기") : l("Fit", "전체 보기")}
                      </button>
                    ))}
                  </div>
                </div>}
              </section>
            )}
          </WidgetSettingsDrawer>
        );
      })()}

      {deleteId && (
        <WidgetModal title={l(`Remove ${nameForId(deleteId)}`, `${nameForId(deleteId)} 삭제`)} subtitle={l("This removes the widget and its saved data from every layout.", "모든 배치에서 이 위젯과 저장된 데이터가 삭제됩니다.")} onClose={() => setDeleteId(null)} className="confirm-modal">
          <footer className="modal-actions confirm-actions">
            <button type="button" onClick={() => setDeleteId(null)}>{l("Cancel", "취소")}</button>
            <button type="button" className="danger-filled" onClick={() => removeWidget(deleteId)}>{l("Remove", "삭제")}</button>
          </footer>
        </WidgetModal>
      )}
      {onboardingOpen && <Onboarding initialLanguage={language} onComplete={completeOnboarding} onCancel={reconfiguring ? () => { setOnboardingOpen(false); setReconfiguring(false); setPreferencesOpen(true); } : undefined} />}
    </>
  );
}

function useWidgetData(instances: WidgetInstance[], enabled: boolean) {
  const weather = useWeather(enabled && instances.some((widget) => widget.type === "weather"));
  const metrics = useMemo(() => {
    const visible = new Set(instances.map(widget => widget.type));
    return systemMetrics.filter(name => visible.has(name === "memory" ? "ram" : name)).join(",");
  }, [instances]);
  const store = useSystemStatus(
    enabled,
    metrics,
    instances.some((widget) => widget.type === "music"),
    instances.some((widget) => widget.type === "devices"),
  );
  const bluetooth = useMetric(store, "bluetooth");
  const { profiles: deviceProfiles, setDeviceIcon } = useDeviceProfiles(bluetooth);
  const renderWidget = useCallback((widget: WidgetInstance, overrides?: WidgetRenderOverrides) => {
    switch (widget.type) {
      case "clock": return <ClockWidget theme={sanitizeClockTheme("clock", widget.clockTheme)} />;
      case "digitalClock": return <DigitalClockWidget theme={sanitizeClockTheme("digitalClock", widget.clockTheme)} />;
      case "date": return <DateWidget />;
      case "stock": return <StockWidget enabled={enabled} symbol={widget.stockSymbol ?? "^KS11"} />;
      case "weather": return <WeatherWidget weather={weather} />;
      case "music": return <MusicWidget store={store} />;
      case "cpu": return <CPUGauge store={store} />;
      case "gpu": return <GPUGauge store={store} />;
      case "ram": return <RAMGauge store={store} />;
      case "battery": return <BatteryWidget store={store} />;
      case "devices": return <DevicesWidget bluetooth={bluetooth} profiles={deviceProfiles} options={widget.deviceOptions ?? DEFAULT_DEVICE_WIDGET_OPTIONS} />;
      case "temperature": return <TemperatureWidget store={store} />;
      case "network": return <NetworkWidget store={store} />;
      case "worldClock": return <WorldClockWidget options={sanitizeWorldClockOptions(widget.worldClockOptions)} />;
      case "photo": return <PhotoWidget widgetId={widget.id} options={sanitizePhotoWidgetOptions(widget.photoOptions, widget.id)} previewData={overrides?.photoData} />;
      case "storage": return <StorageWidget store={store} />;
      case "timer": return <TimerWidget widgetId={widget.id} options={sanitizeTimerOptions(widget.timerOptions)} style={sanitizeTimerStyle(widget.timerStyle)} preview={overrides?.timerPreview} />;
    }
  }, [deviceProfiles, bluetooth, store, weather, enabled]);
  return { renderWidget, deviceProfiles, bluetoothDevices: bluetooth, onDeviceIconChange: setDeviceIcon };
}

export function Dashboard() {
  return <main className="widget-dashboard"><WidgetCanvas /></main>;
}
