/**
 * GlobalLoadingOverlay - full-screen semi-opaque backdrop with a spinner,
 * shown whenever at least one API call is in flight (database writes and
 * page data fetches alike). Mounted once in App.jsx. Delays showing itself
 * briefly so a fast local response never flickers it on.
 * @module GlobalLoadingOverlay
 */
import { useEffect, useRef, useState } from 'react';
import { subscribeLoading } from '../../utils/loadingBus.js';

/** Minimum request duration, in ms, before the overlay appears. */
const SHOW_DELAY_MS = 150;

/**
 * Renders a blocking loading overlay while any API request is outstanding.
 */
export function GlobalLoadingOverlay() {
  const [visible, setVisible] = useState(false);
  const showTimer = useRef(null);

  useEffect(() => {
    return subscribeLoading((count) => {
      if (count > 0) {
        if (!showTimer.current) {
          showTimer.current = setTimeout(() => setVisible(true), SHOW_DELAY_MS);
        }
      } else {
        clearTimeout(showTimer.current);
        showTimer.current = null;
        setVisible(false);
      }
    });
  }, []);

  if (!visible) return null;

  return (
    <div className="global-loading-overlay" role="status" aria-live="polite" aria-label="Loading, please wait">
      <div className="global-loading-spinner" aria-hidden="true"></div>
    </div>
  );
}

export default GlobalLoadingOverlay;
