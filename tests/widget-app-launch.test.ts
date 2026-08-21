import assert from "node:assert/strict";
import test from "node:test";
import { companionAppForWidget, NATIVE_APP_TARGETS } from "../components/widgetAppLaunch.ts";
import { WIDGET_TYPES } from "../components/widgetLayout.ts";

test("every widget maps to an allow-listed macOS companion app", () => {
  const allowedTargets = new Set(NATIVE_APP_TARGETS);
  for (const widgetType of WIDGET_TYPES) {
    const companion = companionAppForWidget(widgetType);
    assert.ok(allowedTargets.has(companion.target));
    assert.ok(companion.label.length > 0);
    assert.ok(companion.labelKo.length > 0);
  }
});

test("widget companion apps match the intended macOS destinations", () => {
  assert.equal(companionAppForWidget("clock").target, "clock");
  assert.equal(companionAppForWidget("digitalClock").target, "clock");
  assert.equal(companionAppForWidget("worldClock").target, "clock");
  assert.equal(companionAppForWidget("timer").target, "clock");
  assert.equal(companionAppForWidget("date").target, "calendar");
  assert.equal(companionAppForWidget("weather").target, "weather");
  assert.equal(companionAppForWidget("devices").target, "bluetoothSettings");
  assert.equal(companionAppForWidget("stock").target, "stocks");
  assert.equal(companionAppForWidget("music").target, "youtubeMusic");
  assert.equal(companionAppForWidget("cpu").target, "activityMonitor");
  assert.equal(companionAppForWidget("gpu").target, "activityMonitor");
  assert.equal(companionAppForWidget("ram").target, "activityMonitor");
  assert.equal(companionAppForWidget("temperature").target, "activityMonitor");
  assert.equal(companionAppForWidget("battery").target, "batterySettings");
  assert.equal(companionAppForWidget("network").target, "networkSettings");
  assert.equal(companionAppForWidget("storage").target, "storageSettings");
  assert.equal(companionAppForWidget("photo").target, "photos");
});
