import assert from "node:assert/strict";
import { test } from "node:test";
import { createStatusStore, EMPTY_STATUS, systemMetrics } from "../components/statusStore.ts";

test("a new sample retains unchanged metric references and publishes complete snapshots", () => {
  const store = createStatusStore(EMPTY_STATUS);
  const initial = store.read();
  let notifications = 0;
  const remove = store.subscribe(() => {
    assert.equal(store.read().cpu.usage, 30);
    notifications++;
  });
  const next = structuredClone(initial);
  next.cpu.usage = 30;
  next.timestamp++;
  next.nowPlaying.updatedAt++;
  store.publish(next);
  assert.notEqual(store.read().cpu, initial.cpu);
  for (const key of systemMetrics) {
    if (key !== "cpu") assert.equal(store.read()[key], initial[key]);
  }
  assert.equal(store.read().nowPlaying, initial.nowPlaying);
  assert.equal(store.read().bluetooth, initial.bluetooth);
  remove();
  store.publish(initial);
  assert.equal(notifications, 1);
});

test("playback, changes to individual earbud levels and disconnects reach subscribers", () => {
  const initial = structuredClone(EMPTY_STATUS);
  initial.bluetooth = [{ id: "1", name: "Earbuds", connected: true, battery: 49, batteryDetails: { left: 49, right: 85 } }];
  const store = createStatusStore(initial);
  const next = structuredClone(initial);
  next.nowPlaying = { ...next.nowPlaying, available: true, playing: true, title: "Test" };
  store.publish(next);
  assert.equal(store.read().bluetooth, initial.bluetooth);
  assert.equal(store.read().nowPlaying.title, "Test");
  const update = structuredClone(next);
  update.bluetooth[0].batteryDetails!.right = 84;
  store.publish(update);
  assert.notEqual(store.read().bluetooth, initial.bluetooth);
  assert.equal(store.read().nowPlaying, next.nowPlaying);
  store.publish(EMPTY_STATUS);
  assert.equal(store.read().bluetooth.length, 0);
  assert.equal(store.read().nowPlaying.available, false);
});
