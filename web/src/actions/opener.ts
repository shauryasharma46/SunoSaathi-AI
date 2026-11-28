/**
 * The single place that navigates away from SunoSaathi. Kept as an object so
 * tests can replace `open` and assert exactly which URL would be opened.
 *
 * Returns false when a new tab was blocked (browsers block window.open that is
 * not triggered by a click, e.g. after a voice command). The UI then says so
 * and shows a button instead of pretending the page opened.
 */
export const opener = {
  open(url: string): boolean {
    const sameTab = /^(tel|sms):/i.test(url);
    if (sameTab) {
      window.location.href = url;
      return true;
    }
    const w = window.open(url, "_blank");
    if (!w) return false;
    try {
      w.opener = null;
    } catch {
      /* cross-origin: nothing to do */
    }
    return true;
  },
};

export function isMobileDevice(): boolean {
  return typeof navigator !== "undefined" && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
}
