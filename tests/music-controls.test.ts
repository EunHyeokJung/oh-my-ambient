import assert from "node:assert/strict";
import test from "node:test";
import {
  PREVIOUS_RESTART_GRACE_MS,
  PREVIOUS_RESTART_THRESHOLD_SECONDS,
  previousButtonAction,
  seekPositionForPointer,
  seekStatusHasSettled,
} from "../components/musicControls.ts";

const trackIdentity = "Song\u001fArtist\u001fAlbum";

test("previous restarts the current track after the opening threshold", () => {
  assert.equal(previousButtonAction({
    elapsedSeconds: PREVIOUS_RESTART_THRESHOLD_SECONDS + 0.1,
    trackIdentity,
    restartMarker: null,
    nowMs: 10_000,
  }), "restart");
});

test("previous changes track during the opening seconds", () => {
  assert.equal(previousButtonAction({
    elapsedSeconds: PREVIOUS_RESTART_THRESHOLD_SECONDS,
    trackIdentity,
    restartMarker: null,
    nowMs: 10_000,
  }), "previous");
});

test("a second press after restart changes to the previous track even with stale playback data", () => {
  assert.equal(previousButtonAction({
    elapsedSeconds: 42,
    trackIdentity,
    restartMarker: { trackIdentity, restartedAtMs: 10_000 },
    nowMs: 10_000 + PREVIOUS_RESTART_GRACE_MS - 1,
  }), "previous");
});

test("restart memory expires and never crosses track identities", () => {
  const marker = { trackIdentity, restartedAtMs: 10_000 };
  assert.equal(previousButtonAction({
    elapsedSeconds: 42,
    trackIdentity,
    restartMarker: marker,
    nowMs: 10_000 + PREVIOUS_RESTART_GRACE_MS + 1,
  }), "restart");
  assert.equal(previousButtonAction({
    elapsedSeconds: 42,
    trackIdentity: "Another song",
    restartMarker: marker,
    nowMs: 10_100,
  }), "restart");
});

test("pointer positions convert immediately to bounded playback positions", () => {
  assert.equal(seekPositionForPointer({ clientX: 150, trackLeft: 100, trackWidth: 200, duration: 240 }), 60);
  assert.equal(seekPositionForPointer({ clientX: 50, trackLeft: 100, trackWidth: 200, duration: 240 }), 0);
  assert.equal(seekPositionForPointer({ clientX: 350, trackLeft: 100, trackWidth: 200, duration: 240 }), 240);
  assert.equal(seekPositionForPointer({ clientX: 150, trackLeft: 100, trackWidth: 0, duration: 240 }), 0);
});

test("seek previews settle only after a fresh status sample reaches the target", () => {
  assert.equal(seekStatusHasSettled({ target: 120, sampledElapsed: 120, baselineUpdatedAt: 1_000, currentUpdatedAt: 1_000 }), false);
  assert.equal(seekStatusHasSettled({ target: 120, sampledElapsed: 80, baselineUpdatedAt: 1_000, currentUpdatedAt: 2_000 }), false);
  assert.equal(seekStatusHasSettled({ target: 120, sampledElapsed: 122.4, baselineUpdatedAt: 1_000, currentUpdatedAt: 2_000 }), true);
  assert.equal(seekStatusHasSettled({ target: 120, sampledElapsed: 122.6, baselineUpdatedAt: 1_000, currentUpdatedAt: 2_000 }), false);
});
