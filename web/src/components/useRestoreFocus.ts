import { useEffect } from "react";

/**
 * When a dialog closes, put keyboard focus back where it was before it opened,
 * so keyboard and screen-reader users are not dropped at the top of the page.
 * Runs on the next frame so the page behind is no longer `inert`.
 * If that element is gone (or a later handler already moved focus), it does nothing.
 */
export function useRestoreFocus() {
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    return () => {
      const restore = () => {
        const now = document.activeElement;
        const lost = !now || now === document.body || !now.isConnected;
        if (lost && before && before !== document.body && before.isConnected) before.focus();
      };
      if (typeof requestAnimationFrame === "function") requestAnimationFrame(restore);
      else restore();
    };
  }, []);
}
