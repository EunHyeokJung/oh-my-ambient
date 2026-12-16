export type TimerMode = "stopwatch" | "pomodoro";
export type TimerPhase = "focus" | "shortBreak" | "longBreak";
export type TimerAlarmBehavior = "soundAndFlash" | "flashOnly";

export const MACOS_ALERT_SOUNDS = [
  "Basso", "Blow", "Bottle", "Frog", "Funk", "Glass", "Hero",
  "Morse", "Ping", "Pop", "Purr", "Sosumi", "Submarine", "Tink",
] as const;

export type MacOSAlertSound = (typeof MACOS_ALERT_SOUNDS)[number];

export type TimerOptions = {
  mode: TimerMode;
  focusMinutes: number;
  shortBreakMinutes: number;
  longBreakMinutes: number;
  sessionsUntilLongBreak: number;
  autoStartBreaks: boolean;
  autoStartFocus: boolean;
  alarmBehavior: TimerAlarmBehavior;
  alarmSound: MacOSAlertSound;
};

export type TimerRuntimeState = {
  mode: TimerMode;
  configKey: string;
  running: boolean;
  phase: TimerPhase;
  elapsedMs: number;
  todayWorkMs: number;
  todayKey: string;
  completedFocusSessions: number;
  startedAt: number | null;
  phaseDurationOverrideMs: number | null;
  alarmDeadline: number | null;
  alarmDurationMs: number | null;
  alarmTriggeredAt: number | null;
  alarmSoundPlayedAt: number | null;
};

export type TimerSnapshot = {
  runtime: TimerRuntimeState;
  displayMs: number;
  durationMs: number;
  elapsedMs: number;
  remainingMs: number;
  progress: number;
  todayWorkMs: number;
  alarmRemainingMs: number | null;
  alarmArmed: boolean;
  alarmTriggered: boolean;
  needsCommit: boolean;
};

export const DEFAULT_TIMER_OPTIONS: TimerOptions = {
  mode: "stopwatch",
  focusMinutes: 25,
  shortBreakMinutes: 5,
  longBreakMinutes: 15,
  sessionsUntilLongBreak: 4,
  autoStartBreaks: false,
  autoStartFocus: false,
  alarmBehavior: "soundAndFlash",
  alarmSound: "Glass",
};

const TIMER_RUNTIME_STORAGE_PREFIX = "my-dashboard.timer-runtime.v1";
const MAX_POMODORO_BACKGROUND_GAP_MS = 12 * 60 * 60 * 1000;

function finiteInteger(value: unknown, fallback: number, minimum: number, maximum: number) {
  return typeof value === "number" && Number.isFinite(value)
    ? Math.max(minimum, Math.min(maximum, Math.round(value)))
    : fallback;
}

export function sanitizeTimerOptions(value: unknown): TimerOptions {
  const raw = value && typeof value === "object" ? value as Partial<TimerOptions> : {};
  return {
    mode: raw.mode === "pomodoro" ? "pomodoro" : "stopwatch",
    focusMinutes: finiteInteger(raw.focusMinutes, DEFAULT_TIMER_OPTIONS.focusMinutes, 5, 180),
    shortBreakMinutes: finiteInteger(raw.shortBreakMinutes, DEFAULT_TIMER_OPTIONS.shortBreakMinutes, 1, 60),
    longBreakMinutes: finiteInteger(raw.longBreakMinutes, DEFAULT_TIMER_OPTIONS.longBreakMinutes, 1, 120),
    sessionsUntilLongBreak: finiteInteger(raw.sessionsUntilLongBreak, DEFAULT_TIMER_OPTIONS.sessionsUntilLongBreak, 2, 12),
    autoStartBreaks: typeof raw.autoStartBreaks === "boolean" ? raw.autoStartBreaks : DEFAULT_TIMER_OPTIONS.autoStartBreaks,
    autoStartFocus: typeof raw.autoStartFocus === "boolean" ? raw.autoStartFocus : DEFAULT_TIMER_OPTIONS.autoStartFocus,
    alarmBehavior: raw.alarmBehavior === "flashOnly" ? "flashOnly" : "soundAndFlash",
    alarmSound: MACOS_ALERT_SOUNDS.includes(raw.alarmSound as MacOSAlertSound) ? raw.alarmSound as MacOSAlertSound : DEFAULT_TIMER_OPTIONS.alarmSound,
  };
}

export function timerConfigKey(value: TimerOptions) {
  const options = sanitizeTimerOptions(value);
  return [options.mode, options.focusMinutes, options.shortBreakMinutes, options.longBreakMinutes, options.sessionsUntilLongBreak].join(":");
}

export function localTimerDayKey(timestamp: number) {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function localDayStart(timestamp: number) {
  const date = new Date(timestamp);
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function createTimerRuntime(optionsValue: TimerOptions, now = Date.now()): TimerRuntimeState {
  const options = sanitizeTimerOptions(optionsValue);
  return {
    mode: options.mode,
    configKey: timerConfigKey(options),
    running: false,
    phase: "focus",
    elapsedMs: 0,
    todayWorkMs: 0,
    todayKey: localTimerDayKey(now),
    completedFocusSessions: 0,
    startedAt: null,
    phaseDurationOverrideMs: null,
    alarmDeadline: null,
    alarmDurationMs: null,
    alarmTriggeredAt: null,
    alarmSoundPlayedAt: null,
  };
}

function nonNegativeNumber(value: unknown, fallback = 0) {
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : fallback;
}

function optionalTimestamp(value: unknown) {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : null;
}

export function sanitizeTimerRuntime(value: unknown, optionsValue: TimerOptions, now = Date.now()): TimerRuntimeState {
  const options = sanitizeTimerOptions(optionsValue);
  const raw = value && typeof value === "object" ? value as Partial<TimerRuntimeState> & { alarmMinutes?: unknown } : {};
  const fallback = createTimerRuntime(options, now);
  const todayKey = typeof raw.todayKey === "string" ? raw.todayKey : fallback.todayKey;
  const preservedToday = todayKey === fallback.todayKey ? nonNegativeNumber(raw.todayWorkMs) : 0;
  const alarmTriggeredAt = optionalTimestamp(raw.alarmTriggeredAt);
  const legacyAlarmDuration = typeof raw.alarmMinutes === "number" && Number.isFinite(raw.alarmMinutes)
    ? raw.alarmMinutes * 60_000
    : null;
  const storedAlarmDuration = typeof raw.alarmDurationMs === "number" && Number.isFinite(raw.alarmDurationMs)
    ? raw.alarmDurationMs
    : legacyAlarmDuration;
  const preservedAlarm = {
    alarmDeadline: options.mode === "stopwatch" && alarmTriggeredAt === null ? optionalTimestamp(raw.alarmDeadline) : null,
    alarmDurationMs: options.mode === "stopwatch" && storedAlarmDuration !== null
      ? finiteInteger(storedAlarmDuration, 10 * 60_000, 1_000, 24 * 60 * 60_000)
      : null,
    alarmTriggeredAt,
    alarmSoundPlayedAt: alarmTriggeredAt === null ? null : optionalTimestamp(raw.alarmSoundPlayedAt),
  };
  if (raw.configKey !== timerConfigKey(options) || raw.mode !== options.mode) {
    return { ...fallback, todayWorkMs: preservedToday, ...preservedAlarm };
  }
  return {
    mode: options.mode,
    configKey: timerConfigKey(options),
    running: raw.running === true && typeof raw.startedAt === "number" && Number.isFinite(raw.startedAt),
    phase: raw.phase === "shortBreak" || raw.phase === "longBreak" ? raw.phase : "focus",
    elapsedMs: nonNegativeNumber(raw.elapsedMs),
    todayWorkMs: preservedToday,
    todayKey: fallback.todayKey,
    completedFocusSessions: finiteInteger(raw.completedFocusSessions, 0, 0, 100_000),
    startedAt: raw.running === true && typeof raw.startedAt === "number" && Number.isFinite(raw.startedAt) ? raw.startedAt : null,
    phaseDurationOverrideMs: options.mode === "pomodoro" && typeof raw.phaseDurationOverrideMs === "number" && Number.isFinite(raw.phaseDurationOverrideMs)
      ? finiteInteger(raw.phaseDurationOverrideMs, timerPhaseDurationMs(options, raw.phase === "shortBreak" || raw.phase === "longBreak" ? raw.phase : "focus"), 1_000, 24 * 60 * 60_000)
      : null,
    ...preservedAlarm,
  };
}

export function timerPhaseDurationMs(optionsValue: TimerOptions, phase: TimerPhase) {
  const options = sanitizeTimerOptions(optionsValue);
  const minutes = phase === "focus" ? options.focusMinutes : phase === "shortBreak" ? options.shortBreakMinutes : options.longBreakMinutes;
  return minutes * 60 * 1000;
}

// A restored record can already have today's key while its running segment
// still starts yesterday. Always intersect the segment with today's date.
function workOverlapMs(start: number, end: number, dayStart: number) {
  return Math.max(0, end - Math.max(start, dayStart));
}

function currentPomodoroPhaseDurationMs(runtime: TimerRuntimeState, options: TimerOptions) {
  return runtime.phaseDurationOverrideMs ?? timerPhaseDurationMs(options, runtime.phase);
}

function transitionPomodoroPhase(runtime: TimerRuntimeState, options: TimerOptions, completedAt: number) {
  const completedPhase = runtime.phase;
  if (completedPhase === "focus") {
    runtime.completedFocusSessions += 1;
    runtime.phase = runtime.completedFocusSessions % options.sessionsUntilLongBreak === 0 ? "longBreak" : "shortBreak";
    runtime.running = options.autoStartBreaks;
  } else {
    runtime.phase = "focus";
    runtime.running = options.autoStartFocus;
  }
  runtime.elapsedMs = 0;
  runtime.phaseDurationOverrideMs = null;
  runtime.alarmDeadline = null;
  runtime.alarmDurationMs = null;
  runtime.alarmTriggeredAt = completedAt;
  runtime.alarmSoundPlayedAt = null;
}

export function advanceTimerRuntime(value: TimerRuntimeState, optionsValue: TimerOptions, now = Date.now()): TimerRuntimeState {
  const options = sanitizeTimerOptions(optionsValue);
  const runtime = sanitizeTimerRuntime(value, options, now);
  const next: TimerRuntimeState = { ...runtime };
  const currentDay = localTimerDayKey(now);
  const dayChanged = value.todayKey !== currentDay;
  const dayStart = localDayStart(now);
  if (dayChanged) {
    next.todayKey = currentDay;
    next.todayWorkMs = 0;
  }
  if (options.mode === "stopwatch" && next.alarmDeadline !== null && next.alarmTriggeredAt === null && now >= next.alarmDeadline) {
    next.alarmTriggeredAt = next.alarmDeadline;
    next.alarmDeadline = null;
    next.alarmSoundPlayedAt = null;
  }
  if (!next.running || next.startedAt === null || now <= next.startedAt) return next;

  if (options.mode === "stopwatch") {
    const delta = now - next.startedAt;
    next.elapsedMs += delta;
    next.todayWorkMs += workOverlapMs(next.startedAt, now, dayStart);
    next.startedAt = now;
    return next;
  }

  let cursor = next.startedAt;
  let remainingDelta = now - next.startedAt;
  if (remainingDelta > MAX_POMODORO_BACKGROUND_GAP_MS) {
    remainingDelta = Math.max(0, currentPomodoroPhaseDurationMs(next, options) - next.elapsedMs);
  }
  let transitions = 0;
  while (remainingDelta > 0 && next.running && transitions < 2048) {
    const duration = currentPomodoroPhaseDurationMs(next, options);
    const timeToBoundary = Math.max(0, duration - next.elapsedMs);
    const consumed = Math.min(remainingDelta, timeToBoundary);
    if (next.phase === "focus") next.todayWorkMs += workOverlapMs(cursor, cursor + consumed, dayStart);
    next.elapsedMs += consumed;
    cursor += consumed;
    remainingDelta -= consumed;
    if (next.elapsedMs + 0.5 < duration) break;
    transitionPomodoroPhase(next, options, cursor);
    transitions += 1;
  }
  next.startedAt = next.running ? now : null;
  return next;
}

export function timerSnapshot(value: TimerRuntimeState, optionsValue: TimerOptions, now = Date.now()): TimerSnapshot {
  const options = sanitizeTimerOptions(optionsValue);
  const runtime = advanceTimerRuntime(value, options, now);
  const durationMs = options.mode === "pomodoro" ? currentPomodoroPhaseDurationMs(runtime, options) : 60 * 60 * 1000;
  const elapsedMs = Math.max(0, runtime.elapsedMs);
  const remainingMs = options.mode === "pomodoro" ? Math.max(0, durationMs - elapsedMs) : 0;
  return {
    runtime,
    displayMs: options.mode === "pomodoro" ? remainingMs : elapsedMs,
    durationMs,
    elapsedMs,
    remainingMs,
    progress: options.mode === "pomodoro" ? Math.min(1, elapsedMs / durationMs) : (elapsedMs % durationMs) / durationMs,
    todayWorkMs: runtime.todayWorkMs,
    alarmRemainingMs: runtime.alarmDeadline === null ? null : Math.max(0, runtime.alarmDeadline - now),
    alarmArmed: runtime.alarmDeadline !== null,
    alarmTriggered: runtime.alarmTriggeredAt !== null,
    needsCommit: runtime.phase !== value.phase
      || runtime.running !== value.running
      || runtime.completedFocusSessions !== value.completedFocusSessions
      || runtime.todayKey !== value.todayKey
      || runtime.phaseDurationOverrideMs !== value.phaseDurationOverrideMs
      || runtime.alarmDeadline !== value.alarmDeadline
      || runtime.alarmTriggeredAt !== value.alarmTriggeredAt
      || runtime.alarmSoundPlayedAt !== value.alarmSoundPlayedAt,
  };
}

export function nextTimerDelay(snapshot: TimerSnapshot, now: number, visible: boolean): number | null {
  const { runtime, alarmRemainingMs, remainingMs, elapsedMs } = snapshot;
  let delay = alarmRemainingMs ?? Infinity;
  if (runtime.running && runtime.mode === "pomodoro") delay = Math.min(delay, remainingMs);
  if (visible) {
    if (runtime.running || alarmRemainingMs !== null) {
      // Text labels change only at whole seconds. A countdown rounds up.
      if (runtime.running) {
        const tick = runtime.mode === "pomodoro" ? remainingMs % 1000 || 1000 : 1000 - elapsedMs % 1000;
        delay = Math.min(delay, tick);
      }
      if (alarmRemainingMs !== null) delay = Math.min(delay, alarmRemainingMs % 1000 || 1000);
    }
    if (snapshot.todayWorkMs > 0) {
      const midnight = new Date(now);
      midnight.setHours(24, 0, 0, 0);
      delay = Math.min(delay, midnight.getTime() - now);
    }
  }
  return Number.isFinite(delay) ? Math.max(1, delay) : null;
}

export function toggleTimerRuntime(value: TimerRuntimeState, optionsValue: TimerOptions, now = Date.now()) {
  const next = advanceTimerRuntime(value, optionsValue, now);
  next.running = !next.running;
  next.startedAt = next.running ? now : null;
  return next;
}

export function resetTimerRuntime(value: TimerRuntimeState, optionsValue: TimerOptions, now = Date.now()) {
  const next = advanceTimerRuntime(value, optionsValue, now);
  next.running = false;
  next.startedAt = null;
  next.elapsedMs = 0;
  return next;
}

export function skipTimerPhase(value: TimerRuntimeState, optionsValue: TimerOptions, now = Date.now()) {
  const options = sanitizeTimerOptions(optionsValue);
  const next = advanceTimerRuntime(value, options, now);
  if (options.mode !== "pomodoro") return resetTimerRuntime(next, options, now);
  next.phase = next.phase === "focus" ? "shortBreak" : "focus";
  next.running = false;
  next.startedAt = null;
  next.elapsedMs = 0;
  next.phaseDurationOverrideMs = null;
  return next;
}

export function setTimerPomodoroDuration(value: TimerRuntimeState, optionsValue: TimerOptions, durationMs: number, now = Date.now()) {
  const options = sanitizeTimerOptions(optionsValue);
  const next = advanceTimerRuntime(value, options, now);
  if (options.mode !== "pomodoro") return next;
  next.running = false;
  next.startedAt = null;
  next.elapsedMs = 0;
  next.phaseDurationOverrideMs = finiteInteger(durationMs, timerPhaseDurationMs(options, next.phase), 1_000, 24 * 60 * 60_000);
  next.alarmDeadline = null;
  next.alarmDurationMs = null;
  next.alarmTriggeredAt = null;
  next.alarmSoundPlayedAt = null;
  return next;
}

export function setTimerAlarm(value: TimerRuntimeState, optionsValue: TimerOptions, minutes: number, now = Date.now()) {
  return setTimerAlarmDuration(value, optionsValue, minutes * 60_000, now);
}

export function setTimerAlarmDuration(value: TimerRuntimeState, optionsValue: TimerOptions, durationMs: number, now = Date.now()) {
  const options = sanitizeTimerOptions(optionsValue);
  if (options.mode === "pomodoro") return setTimerPomodoroDuration(value, options, durationMs, now);
  const next = advanceTimerRuntime(value, options, now);
  const safeDurationMs = finiteInteger(durationMs, 10 * 60_000, 1_000, 24 * 60 * 60_000);
  next.alarmDeadline = now + safeDurationMs;
  next.alarmDurationMs = safeDurationMs;
  next.alarmTriggeredAt = null;
  next.alarmSoundPlayedAt = null;
  return next;
}

export function dismissTimerAlarm(value: TimerRuntimeState, optionsValue: TimerOptions, now = Date.now()) {
  const next = advanceTimerRuntime(value, optionsValue, now);
  next.alarmDeadline = null;
  next.alarmDurationMs = null;
  next.alarmTriggeredAt = null;
  next.alarmSoundPlayedAt = null;
  return next;
}

export function markTimerAlarmSoundPlayed(value: TimerRuntimeState, optionsValue: TimerOptions, now = Date.now()) {
  const next = advanceTimerRuntime(value, optionsValue, now);
  if (next.alarmTriggeredAt !== null && next.alarmSoundPlayedAt === null) next.alarmSoundPlayedAt = now;
  return next;
}

function timerRuntimeStorageKey(widgetId: string) {
  return `${TIMER_RUNTIME_STORAGE_PREFIX}.${widgetId}`;
}

export function loadTimerRuntime(widgetId: string, options: TimerOptions, now = Date.now()) {
  if (typeof window === "undefined") return createTimerRuntime(options, now);
  try {
    const saved = window.localStorage.getItem(timerRuntimeStorageKey(widgetId));
    if (!saved) return createTimerRuntime(options, now);
    return advanceTimerRuntime(sanitizeTimerRuntime(JSON.parse(saved), options, now), options, now);
  } catch {
    return createTimerRuntime(options, now);
  }
}

export function saveTimerRuntime(widgetId: string, runtime: TimerRuntimeState) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(timerRuntimeStorageKey(widgetId), JSON.stringify(runtime));
  } catch {
    // The timer still works for this session when local storage is unavailable.
  }
}

export function deleteTimerRuntime(widgetId: string) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(timerRuntimeStorageKey(widgetId));
  } catch {
    // Ignore cleanup failures.
  }
}
