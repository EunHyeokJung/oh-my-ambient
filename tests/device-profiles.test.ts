import assert from "node:assert/strict";
import test from "node:test";
import {
  inferDeviceIcon,
  mergeDeviceProfiles,
  sanitizeDeviceProfiles,
} from "../components/deviceProfiles.ts";

test("known Logitech devices receive the requested icons", () => {
  assert.equal(inferDeviceIcon("MX Master 3S"), "mouse");
  assert.equal(inferDeviceIcon("WAVE 75 RGB-1"), "keyboard");
});

test("common Apple and Bluetooth device names receive a specific icon", () => {
  assert.equal(inferDeviceIcon("AirPods Pro"), "earbuds");
  assert.equal(inferDeviceIcon("Alex's iPhone"), "phone");
  assert.equal(inferDeviceIcon("iPad Pro"), "tablet");
  assert.equal(inferDeviceIcon("Apple Watch"), "watch");
  assert.equal(inferDeviceIcon("Soundcore Motion+ Speaker"), "speaker");
  assert.equal(inferDeviceIcon("Bose SoundLink"), "speaker");
});

test("new devices are registered while user icon choices are preserved", () => {
  const first = mergeDeviceProfiles({}, [
    { id: "mouse-id", name: "MX Master 3S" },
    { id: "keyboard-id", name: "WAVE 75 RGB-1" },
  ]);
  assert.equal(first["mouse-id"].icon, "mouse");
  assert.equal(first["keyboard-id"].icon, "keyboard");

  const customized = { ...first, "mouse-id": { ...first["mouse-id"], icon: "trackpad" as const } };
  const refreshed = mergeDeviceProfiles(customized, [{ id: "mouse-id", name: "MX Master 3S for Mac" }]);
  assert.equal(refreshed["mouse-id"].icon, "trackpad");
  assert.equal(refreshed["mouse-id"].name, "MX Master 3S for Mac");
});

test("corrupt device profile preferences are discarded safely", () => {
  const sanitized = sanitizeDeviceProfiles({
    good: { id: "good", name: "AirPods Pro", icon: "earbuds" },
    invalid: { id: "invalid", name: "", icon: "banana" },
  });
  assert.deepEqual(Object.keys(sanitized), ["good"]);
  assert.equal(sanitized.good.icon, "earbuds");
});
