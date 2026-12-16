import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_TIMER_OPTIONS,
  advanceTimerRuntime,
  createTimerRuntime,
  dismissTimerAlarm,
  markTimerAlarmSoundPlayed,
  nextTimerDelay,
  resetTimerRuntime,
  sanitizeTimerOptions,
  sanitizeTimerRuntime,
  setTimerAlarm,
  setTimerAlarmDuration,
  setTimerPomodoroDuration,
  timerSnapshot,
  toggleTimerRuntime,
} from "../components/timerRuntime.ts";
import {
  TIMER_STYLE_PRESETS,
  sanitizeTimerStyle,
  timerStylesFor,
} from "../components/timerStyles.ts";

const baseTime = new Date(2026, 7, 8, 10, 0, 0).getTime();

test("timer options are bounded and receive safe defaults", () => {
  assert.deepEqual(sanitizeTimerOptions(undefined), DEFAULT_TIMER_OPTIONS);
  const options = sanitizeTimerOptions({
    mode: "pomodoro",
    focusMinutes: 999,
    shortBreakMinutes: -3,
    longBreakMinutes: 0,
    sessionsUntilLongBreak: 99,
    autoStartBreaks: true,
    autoStartFocus: true,
  });
  assert.equal(options.mode, "pomodoro");
  assert.equal(options.focusMinutes, 180);
  assert.equal(options.shortBreakMinutes, 1);
  assert.equal(options.longBreakMinutes, 1);
  assert.equal(options.sessionsUntilLongBreak, 12);
  assert.equal(options.alarmBehavior, "soundAndFlash");
  assert.equal(options.alarmSound, "Glass");
});

test("alarm runs independently, triggers on its deadline, and can be dismissed", () => {
  const options = sanitizeTimerOptions({ ...DEFAULT_TIMER_OPTIONS, alarmBehavior: "flashOnly", alarmSound: "Ping" });
  let runtime = setTimerAlarm(createTimerRuntime(options, baseTime), options, 10, baseTime);
  assert.equal(runtime.running, false);
  assert.equal(runtime.alarmDeadline, baseTime + 10 * 60_000);

  const armed = timerSnapshot(runtime, options, baseTime + 9 * 60_000);
  assert.equal(armed.alarmArmed, true);
  assert.equal(armed.alarmRemainingMs, 60_000);
  assert.equal(armed.alarmTriggered, false);

  const triggered = timerSnapshot(runtime, options, baseTime + 10 * 60_000);
  assert.equal(triggered.alarmArmed, false);
  assert.equal(triggered.alarmTriggered, true);
  assert.equal(triggered.needsCommit, true);
  runtime = markTimerAlarmSoundPlayed(triggered.runtime, options, baseTime + 10 * 60_000 + 100);
  assert.equal(runtime.alarmSoundPlayedAt, baseTime + 10 * 60_000 + 100);
  runtime = dismissTimerAlarm(runtime, options, baseTime + 10 * 60_000 + 200);
  assert.equal(runtime.alarmTriggeredAt, null);
  assert.equal(runtime.alarmDurationMs, null);
});

test("custom alarms support seconds through 24 hours", () => {
  const options = sanitizeTimerOptions(DEFAULT_TIMER_OPTIONS);
  const runtime = createTimerRuntime(options, baseTime);
  const seconds = setTimerAlarmDuration(runtime, options, 30_000, baseTime);
  assert.equal(seconds.alarmDeadline, baseTime + 30_000);
  assert.equal(seconds.alarmDurationMs, 30_000);

  const capped = setTimerAlarmDuration(runtime, options, 48 * 60 * 60_000, baseTime);
  assert.equal(capped.alarmDeadline, baseTime + 24 * 60 * 60_000);
  assert.equal(capped.alarmDurationMs, 24 * 60 * 60_000);
});

test("Pomodoro duration control changes the visible timer instead of arming a separate alarm", () => {
  const options = sanitizeTimerOptions({
    ...DEFAULT_TIMER_OPTIONS,
    mode: "pomodoro",
    focusMinutes: 25,
    shortBreakMinutes: 5,
  });
  let runtime = setTimerPomodoroDuration(createTimerRuntime(options, baseTime), options, 30_000, baseTime);
  let snapshot = timerSnapshot(runtime, options, baseTime);
  assert.equal(snapshot.durationMs, 30_000);
  assert.equal(snapshot.displayMs, 30_000);
  assert.equal(snapshot.alarmArmed, false);
  assert.equal(runtime.running, false);

  runtime = toggleTimerRuntime(runtime, options, baseTime);
  snapshot = timerSnapshot(runtime, options, baseTime + 30_000);
  assert.equal(snapshot.runtime.phase, "shortBreak");
  assert.equal(snapshot.runtime.phaseDurationOverrideMs, null);
  assert.equal(snapshot.alarmTriggered, true);
  assert.equal(snapshot.runtime.running, false);
  assert.equal(snapshot.displayMs, 5 * 60_000);

  const routedThroughAlarmApi = setTimerAlarmDuration(createTimerRuntime(options, baseTime), options, 45_000, baseTime);
  assert.equal(routedThroughAlarmApi.phaseDurationOverrideMs, 45_000);
  assert.equal(routedThroughAlarmApi.alarmDeadline, null);
});

test("stopwatch keeps the current session separate from today's work", () => {
  const options = sanitizeTimerOptions(DEFAULT_TIMER_OPTIONS);
  let runtime = createTimerRuntime(options, baseTime);
  runtime = toggleTimerRuntime(runtime, options, baseTime);
  const running = timerSnapshot(runtime, options, baseTime + 90_000);
  assert.equal(running.displayMs, 90_000);
  assert.equal(running.todayWorkMs, 90_000);
  runtime = toggleTimerRuntime(runtime, options, baseTime + 90_000);
  assert.equal(runtime.running, false);
  assert.equal(runtime.elapsedMs, 90_000);
  runtime = resetTimerRuntime(runtime, options, baseTime + 91_000);
  assert.equal(runtime.elapsedMs, 0);
  assert.equal(runtime.todayWorkMs, 90_000);
});

test("pomodoro completes focus, pauses for a short break, then schedules a long break", () => {
  const options = sanitizeTimerOptions({
    ...DEFAULT_TIMER_OPTIONS,
    mode: "pomodoro",
    focusMinutes: 5,
    shortBreakMinutes: 1,
    longBreakMinutes: 10,
    sessionsUntilLongBreak: 2,
  });
  let runtime = toggleTimerRuntime(createTimerRuntime(options, baseTime), options, baseTime);
  runtime = advanceTimerRuntime(runtime, options, baseTime + 5 * 60_000);
  assert.equal(runtime.phase, "shortBreak");
  assert.equal(runtime.running, false);
  assert.equal(runtime.completedFocusSessions, 1);
  assert.equal(runtime.todayWorkMs, 5 * 60_000);

  runtime = toggleTimerRuntime(runtime, options, baseTime + 6 * 60_000);
  runtime = advanceTimerRuntime(runtime, options, baseTime + 7 * 60_000);
  assert.equal(runtime.phase, "focus");
  runtime = toggleTimerRuntime(runtime, options, baseTime + 8 * 60_000);
  runtime = advanceTimerRuntime(runtime, options, baseTime + 13 * 60_000);
  assert.equal(runtime.phase, "longBreak");
  assert.equal(runtime.completedFocusSessions, 2);
  assert.equal(runtime.todayWorkMs, 10 * 60_000);
});

test("timer ships four structurally distinct digital and analog styles", () => {
  assert.equal(timerStylesFor("digital").length, 4);
  assert.equal(timerStylesFor("analog").length, 4);
  assert.equal(new Set(TIMER_STYLE_PRESETS.map((preset) => preset.layout)).size, 8);
  assert.equal(sanitizeTimerStyle("timer-analog-orbit"), "timer-analog-orbit");
  assert.equal(sanitizeTimerStyle("unknown"), "timer-digital-focus");
});

test("restoring a running stopwatch after midnight counts only the new day's work", () => {
  const before = new Date(2026, 7, 8, 23, 57, 0).getTime();
  const after = new Date(2026, 7, 9, 0, 2, 0).getTime();
  const started = toggleTimerRuntime(createTimerRuntime(DEFAULT_TIMER_OPTIONS, before), DEFAULT_TIMER_OPTIONS, before);
  const restored = sanitizeTimerRuntime(started, DEFAULT_TIMER_OPTIONS, after);
  const snapshot = timerSnapshot(restored, DEFAULT_TIMER_OPTIONS, after);
  assert.equal(snapshot.todayWorkMs, 120_000);
  assert.equal(snapshot.elapsedMs, 300_000);
});

test("a running Pomodoro restored across midnight counts only focus time since midnight", () => {
  const options = sanitizeTimerOptions({ mode: "pomodoro", focusMinutes: 5, autoStartBreaks: true });
  const before = new Date(2026, 7, 8, 23, 57, 0).getTime();
  const after = new Date(2026, 7, 9, 0, 3, 0).getTime();
  const started = toggleTimerRuntime(createTimerRuntime(options, before), options, before);
  const restored = sanitizeTimerRuntime(started, options, after);
  const snapshot = timerSnapshot(restored, options, after);
  assert.equal(snapshot.runtime.phase, "shortBreak");
  assert.equal(snapshot.todayWorkMs, 120_000);
  assert.equal(snapshot.elapsedMs, 60_000);
  assert.equal(snapshot.runtime.alarmTriggeredAt, before + 300_000);
});

test("timer wakeups follow the visible second and keep just the alarm or phase deadline when hidden", () => {
  const options = DEFAULT_TIMER_OPTIONS;
  const running = toggleTimerRuntime(createTimerRuntime(options, baseTime), options, baseTime);
  const now = baseTime + 260;
  const clock = timerSnapshot(running, options, now);
  assert.equal(nextTimerDelay(clock, now, true), 740);
  assert.equal(nextTimerDelay(clock, now, false), null);
  const alarm = setTimerAlarmDuration(running, options, 1_500, baseTime);
  assert.equal(nextTimerDelay(timerSnapshot(alarm, options, now), now, false), 1_240);
  assert.equal(nextTimerDelay(timerSnapshot(alarm, options, now), now, true), 240);
  const focus = sanitizeTimerOptions({ mode: "pomodoro" });
  const started = toggleTimerRuntime(createTimerRuntime(focus, baseTime), focus, baseTime);
  assert.equal(nextTimerDelay(timerSnapshot(started, focus, now), now, false), 25 * 60_000 - 260);
  const paused = toggleTimerRuntime(running, options, now);
  const nextDay = new Date(2026, 7, 9, 0, 0, 0).getTime();
  assert.equal(nextTimerDelay(timerSnapshot(paused, options, now), now, true), nextDay - now);
  assert.equal(nextTimerDelay(timerSnapshot(paused, options, nextDay), nextDay, true), null);
});
