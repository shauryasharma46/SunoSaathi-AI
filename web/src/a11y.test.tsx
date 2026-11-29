/// <reference types="node" />
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, within, act } from "@testing-library/react";
import { readFileSync } from "node:fs";
import App from "./App";
import { opener } from "./actions/opener";

/* Phase 4 accessibility pass: focus handling, labels and colour contrast. */

const setProfile = (p: Record<string, unknown> = {}) => localStorage.setItem("sunosaathi:profile", JSON.stringify({ setupDone: true, ...p }));
const box = () => screen.getByLabelText(/^(Yahan likhiye|यहाँ लिखें|Type here)$/);
const type = (text: string) => {
  fireEvent.change(box(), { target: { value: text } });
  fireEvent.submit(box().closest("form")!);
};
const nextFrame = () => act(() => new Promise<void>((r) => requestAnimationFrame(() => r())));

class FakeRecognition {
  static all: FakeRecognition[] = [];
  lang = "";
  continuous = false;
  interimResults = false;
  maxAlternatives = 1;
  started = false;
  aborted = false;
  onresult: ((e: unknown) => void) | null = null;
  onerror: ((e: { error: string }) => void) | null = null;
  onend: (() => void) | null = null;
  constructor() {
    FakeRecognition.all.push(this);
  }
  start() {
    this.started = true;
  }
  stop() {
    this.onend?.();
  }
  abort() {
    this.aborted = true;
    this.onend?.();
  }
}

beforeEach(() => {
  vi.spyOn(opener, "open").mockImplementation(() => true);
});
afterEach(() => {
  vi.restoreAllMocks();
  delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
  document.documentElement.removeAttribute("data-contrast");
});

describe("focus returns to where it was when a dialog closes", () => {
  it("Settings: Esc closes it and focus goes back to the Settings button", async () => {
    setProfile();
    render(<App />);
    const settings = screen.getByRole("button", { name: "Settings" });
    settings.focus();
    fireEvent.click(settings);
    const sheet = screen.getByTestId("settings");
    expect(within(sheet).getByRole("heading", { level: 2, name: "Settings" })).toHaveFocus();
    // Sub-sections sit one level below the sheet title.
    expect(within(sheet).getAllByRole("heading", { level: 2 })).toHaveLength(1);
    fireEvent.keyDown(sheet, { key: "Escape" });
    expect(screen.queryByTestId("settings")).not.toBeInTheDocument();
    await nextFrame();
    expect(settings).toHaveFocus();
  });

  it("History: closing with the button returns focus to the History button", async () => {
    setProfile();
    render(<App />);
    const history = screen.getByRole("button", { name: /History|Pichhle/ });
    history.focus();
    fireEvent.click(history);
    fireEvent.click(within(screen.getByTestId("history")).getByRole("button", { name: /Band|Close/ }));
    await nextFrame();
    expect(history).toHaveFocus();
  });

  it("confirmation: after Nahi (N key) focus goes back to the text box", async () => {
    setProfile();
    render(<App />);
    box().focus();
    type("Rahul ko call karo");
    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByRole("button", { name: "Haan" })).toHaveFocus();
    fireEvent.keyDown(dialog, { key: "n" });
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    await nextFrame();
    expect(box()).toHaveFocus();
  });

  it("while a dialog is open the page behind is inert (Tab cannot reach it)", () => {
    setProfile();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByRole("navigation", { hidden: true }).closest("[inert]")).not.toBeNull();
  });
});

describe("the mic button keeps keyboard focus while it is busy", () => {
  it("uses aria-disabled (not disabled) while listening, so focus is not dropped", () => {
    FakeRecognition.all = [];
    (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
    setProfile();
    render(<App />);
    const orb = screen.getByRole("button", { name: /Sunna shuru karo/ });
    orb.focus();
    fireEvent.click(orb); // start: waits for the wake word
    fireEvent.click(orb); // talk now: listening
    expect(screen.getByTestId("activity")).toHaveAttribute("data-state", "listening");
    expect(orb).not.toBeDisabled();
    expect(orb).toHaveAttribute("aria-disabled", "true");
    expect(orb).toHaveFocus();
  });
});

describe("structure and labels", () => {
  it("the skip link target can take focus, and the h1 wraps the home button (not the reverse)", () => {
    setProfile();
    render(<App />);
    expect(screen.getByRole("link", { name: /Skip|Seedhe|मुख्य/ })).toHaveAttribute("href", "#main");
    expect(document.getElementById("main")).toHaveAttribute("tabindex", "-1");
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(within(h1).getByRole("button", { name: /SunoSaathi/ })).toBeInTheDocument();
  });

  it("the text-size slider announces a percentage", () => {
    setProfile({ textSize: 150 });
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    expect(screen.getByRole("slider", { name: /Akshar|Text size|अक्षर/ })).toHaveAttribute("aria-valuetext", "150%");
  });

  it("contact form: a bad number marks the field invalid, links the error and moves focus there", () => {
    setProfile();
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: "Settings" }));
    fireEvent.click(within(screen.getByTestId("settings")).getByRole("button", { name: /Contacts|Sampark|संपर्क/ }));
    const dialog = screen.getByRole("dialog");
    const inputs = within(dialog).getAllByRole("textbox");
    fireEvent.change(inputs[0], { target: { value: "Meena" } });
    fireEvent.change(inputs[1], { target: { value: "12" } });
    fireEvent.submit(inputs[0].closest("form")!);
    expect(inputs[1]).toHaveAttribute("aria-invalid", "true");
    expect(inputs[1]).toHaveAttribute("aria-describedby", "contact-error");
    expect(document.getElementById("contact-error")).not.toBeEmptyDOMElement();
    expect(inputs[1]).toHaveFocus();
    expect(inputs[0]).not.toHaveAttribute("aria-invalid");
  });
});

/* ------------------------------------------------------------- contrast */

const css = readFileSync("src/styles.css", "utf8"); // vitest runs from web/
function tokens(selector: string): Record<string, number[]> {
  const start = css.indexOf(`${selector} {`);
  const block = css.slice(start, css.indexOf("}", start));
  const out: Record<string, number[]> = {};
  for (const m of block.matchAll(/--([\w-]+):\s*(\d+)\s+(\d+)\s+(\d+);/g)) out[m[1]] = [+m[2], +m[3], +m[4]];
  return out;
}
const lin = (c: number) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const lum = ([r, g, b]: number[]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a: number[], b: number[]) => {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

describe.each([
  ["default", ":root"],
  ["high contrast", ':root[data-contrast="high"]'],
])("colour contrast (%s theme)", (_name, selector) => {
  const t = tokens(selector);
  it.each([
    ["ink on bg", "ink", "bg", 4.5],
    ["ink on surface", "ink", "surface", 4.5],
    ["muted text on bg", "muted", "bg", 4.5],
    ["muted text on surface", "muted", "surface", 4.5],
    ["button text on brand", "brand-ink", "brand", 4.5],
    ["Haan / Save text on green", "ok-ink", "ok", 4.5],
    ["focus ring on bg", "brand", "bg", 3],
    ["input border on surface", "muted", "surface", 3],
  ])("%s ≥ %s:1", (_label, fg, bg, min) => {
    expect(t[fg], `missing --${fg}`).toBeDefined();
    expect(ratio(t[fg], t[bg])).toBeGreaterThanOrEqual(min as number);
  });
});
