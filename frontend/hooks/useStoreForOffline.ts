import { useEffect } from "react";

/**
 * Asks the service worker to keep a copy of this page, so it opens with no signal.
 * The path must be listed in `OFFLINE_PAGES` in `public/sw.js`.
 */
export function useStoreForOffline(path: string) {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    // Resolves only once a worker is running, so in development nothing happens.
    void navigator.serviceWorker.ready.then(({ active }) =>
      active?.postMessage({ type: "cache-page", path }),
    );
  }, [path]);
}
