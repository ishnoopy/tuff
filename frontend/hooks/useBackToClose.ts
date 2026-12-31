import { useEffect, useEffectEvent } from "react";

/** How many sheets are open. Each has one history step, numbered from 1. */
let openSheets = 0;
let cleanup: ReturnType<typeof setTimeout> | undefined;

const currentStep = (): number => window.history.state?.sheetStep ?? 0;

/**
 * Hook to close a sheet with the phone's back gesture instead of leaving the page under it.
 * A link inside the sheet must use `replace`, or its step stays behind as a back tap that does nothing.
 */
export function useBackToClose(isOpen: boolean, onBack: () => void): void {
  const goBack = useEffectEvent(onBack);

  useEffect(() => {
    if (!isOpen) return;
    const step = ++openSheets;
    // One sheet replacing another in the same moment takes over its step.
    if (currentStep() !== step) {
      window.history.pushState({ sheetStep: step }, "");
    }
    const onPopState = () => {
      if (currentStep() < step) goBack();
    };
    window.addEventListener("popstate", onPopState);

    return () => {
      window.removeEventListener("popstate", onPopState);
      openSheets--;
      // Closed some other way: remove the step. Waits, in case another sheet is taking it over.
      clearTimeout(cleanup);
      cleanup = setTimeout(() => {
        const extra = currentStep() - openSheets;
        if (extra > 0) window.history.go(-extra);
      });
    };
  }, [isOpen]);
}
