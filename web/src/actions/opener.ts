/**
 * The single place that opens anything outside SunoSaathi. It never navigates
 * the app's own tab.
 *
 * Browsers only allow opening a tab, the dialler or the SMS app right after a
 * real click or key press ("user activation"). After a voice command there is
 * none, so window.open returns null and tel:/sms: are silently ignored. We
 * check first and return false instead of pretending; the UI then shows a big
 * "Yahan dabakar kholiye" link, and tapping it is the user activation.
 */

type NavigatorWithActivation = Navigator & { userActivation?: { isActive: boolean } };

/** True when the browser would currently allow opening something. Unknown support counts as allowed. */
export function hasUserActivation(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = (navigator as NavigatorWithActivation).userActivation;
  return ua ? ua.isActive : true;
}

export const isAppLink = (url: string) => /^(tel|sms|mailto):/i.test(url);

function clickAnchor(url: string): void {
  const a = document.createElement("a");
  a.href = url;
  a.rel = "noopener noreferrer";
  a.style.display = "none";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export const opener = {
  /** Returns true only when the browser accepted the request. */
  open(url: string): boolean {
    if (isAppLink(url)) {
      // tel:/sms: give no feedback at all, so only try when it can work.
      if (!hasUserActivation()) return false;
      clickAnchor(url);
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
