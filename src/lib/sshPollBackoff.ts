/** Base delay between SSH host-stats / process polls. */
export const SSH_POLL_BASE_MS = 2_000;
const SSH_POLL_MAX_MS = 15_000;

/**
 * Stretch the next poll when the last round was slow or the host is already loaded.
 * Prevents fixed setInterval from stacking work on slow boards.
 */
export function nextSshPollDelayMs(options: {
  lastDurationMs: number;
  load1?: number | null;
}): number {
  let delay = SSH_POLL_BASE_MS;
  if (options.lastDurationMs >= 1_000) {
    delay = Math.max(delay, Math.min(options.lastDurationMs * 2, SSH_POLL_MAX_MS));
  }
  const load1 = options.load1;
  if (load1 != null && Number.isFinite(load1)) {
    if (load1 >= 8) delay = Math.max(delay, SSH_POLL_MAX_MS);
    else if (load1 >= 4) delay = Math.max(delay, 10_000);
  }
  return Math.min(Math.max(delay, SSH_POLL_BASE_MS), SSH_POLL_MAX_MS);
}
