/**
 * loadingBus - tiny framework-agnostic pub/sub tracking in-flight API calls.
 * api.js calls startRequest/endRequest around every axios call; GlobalLoadingOverlay
 * subscribes to know when at least one request is outstanding.
 * @module loadingBus
 */

let activeCount = 0;
const listeners = new Set();

/** Notify every subscriber of the current in-flight request count. */
function notify() {
  listeners.forEach(fn => fn(activeCount));
}

/** Mark one API call as started. Call endRequest() when it settles. */
export function startRequest() {
  activeCount += 1;
  notify();
}

/** Mark one API call as finished (success or failure). */
export function endRequest() {
  activeCount = Math.max(0, activeCount - 1);
  notify();
}

/**
 * Subscribe to in-flight request count changes.
 * @param {(count: number) => void} fn
 * @returns {Function} Unsubscribe function.
 */
export function subscribeLoading(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
