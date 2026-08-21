export const PREVIOUS_RESTART_THRESHOLD_SECONDS = 3;
export const PREVIOUS_RESTART_GRACE_MS = 4_000;
export const SEEK_PREVIEW_SETTLE_TIMEOUT_MS = 1_600;
export const SEEK_SETTLE_TOLERANCE_SECONDS = 2.5;

export type PreviousRestartMarker = {
  trackIdentity: string;
  restartedAtMs: number;
};

export type PreviousButtonAction = "restart" | "previous";

export function seekPositionForPointer({
  clientX,
  trackLeft,
  trackWidth,
  duration,
}: {
  clientX: number;
  trackLeft: number;
  trackWidth: number;
  duration: number;
}) {
  if (![clientX, trackLeft, trackWidth, duration].every(Number.isFinite) || trackWidth <= 0 || duration <= 0) return 0;
  const ratio = Math.max(0, Math.min(1, (clientX - trackLeft) / trackWidth));
  return ratio * duration;
}

export function seekStatusHasSettled({
  target,
  sampledElapsed,
  baselineUpdatedAt,
  currentUpdatedAt,
}: {
  target: number;
  sampledElapsed: number;
  baselineUpdatedAt: number;
  currentUpdatedAt: number;
}) {
  if (![target, sampledElapsed, baselineUpdatedAt, currentUpdatedAt].every(Number.isFinite)) return false;
  return currentUpdatedAt > baselineUpdatedAt &&
    Math.abs(sampledElapsed - target) <= SEEK_SETTLE_TOLERANCE_SECONDS;
}

export function previousButtonAction({
  elapsedSeconds,
  trackIdentity,
  restartMarker,
  nowMs,
}: {
  elapsedSeconds: number;
  trackIdentity: string;
  restartMarker: PreviousRestartMarker | null;
  nowMs: number;
}): PreviousButtonAction {
  const elapsed = Number.isFinite(elapsedSeconds) ? Math.max(0, elapsedSeconds) : 0;
  const restartAge = restartMarker ? nowMs - restartMarker.restartedAtMs : Number.POSITIVE_INFINITY;
  const wasJustRestarted = restartMarker?.trackIdentity === trackIdentity &&
    restartAge >= 0 &&
    restartAge <= PREVIOUS_RESTART_GRACE_MS;

  return elapsed > PREVIOUS_RESTART_THRESHOLD_SECONDS && !wasJustRestarted
    ? "restart"
    : "previous";
}
