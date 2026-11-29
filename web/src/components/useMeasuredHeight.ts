import { useEffect, type RefObject } from "react";

/**
 * Publish an element's real height as a CSS variable on <html>, so the page can
 * leave exactly enough room for fixed bars at any text size (up to 200%).
 * Without ResizeObserver (old browsers, tests) the CSS fallback value is used.
 */
export function useMeasuredHeight(ref: RefObject<HTMLElement>, cssVar: string) {
  useEffect(() => {
    const el = ref.current;
    const root = document.documentElement;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => root.style.setProperty(cssVar, `${Math.ceil(el.getBoundingClientRect().height)}px`));
    ro.observe(el);
    return () => {
      ro.disconnect();
      root.style.removeProperty(cssVar);
    };
  }, [ref, cssVar]);
}
