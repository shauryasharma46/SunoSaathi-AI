import { describe, it, expect, vi, afterEach } from "vitest";
import { opener, hasUserActivation } from "./opener";

const setActivation = (isActive: boolean | undefined) =>
  Object.defineProperty(navigator, "userActivation", { value: isActive === undefined ? undefined : { isActive }, configurable: true });

afterEach(() => {
  vi.restoreAllMocks();
  setActivation(undefined);
});

describe("opener", () => {
  it("opens web links in a new tab and cuts the opener link", () => {
    const tab = { opener: {} as unknown };
    const spy = vi.spyOn(window, "open").mockReturnValue(tab as Window);
    expect(opener.open("https://www.youtube.com/shorts")).toBe(true);
    expect(spy).toHaveBeenCalledWith("https://www.youtube.com/shorts", "_blank");
    expect(tab.opener).toBeNull();
  });

  it("reports a blocked popup instead of pretending", () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    expect(opener.open("https://www.instagram.com/reels/")).toBe(false);
  });

  it("never navigates the app's own tab", () => {
    vi.spyOn(window, "open").mockReturnValue(null);
    const before = window.location.href;
    opener.open("https://www.google.com/");
    opener.open("tel:+919800000001");
    expect(window.location.href).toBe(before);
  });

  it("tel:/sms: open through a link click when there was a real tap", () => {
    setActivation(true);
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    expect(opener.open("tel:+919800000001")).toBe(true);
    expect(click).toHaveBeenCalledOnce();
    expect(document.querySelector('a[href^="tel:"]')).toBeNull();
  });

  it("tel:/sms: after a voice command (no tap) return false, so the UI shows a button", () => {
    setActivation(false);
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    expect(opener.open("sms:+919800000001?body=hi")).toBe(false);
    expect(click).not.toHaveBeenCalled();
  });

  it("browsers without the activation API are treated as allowed", () => {
    setActivation(undefined);
    expect(hasUserActivation()).toBe(true);
  });
});
