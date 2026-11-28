import { describe, it, expect } from "vitest";
import { isStopPhrase, matchWake } from "./wake";

describe("wake word", () => {
  it.each([
    "SunoSaathi",
    "suno saathi",
    "Suno Sathi",
    "sunosaathi",
    "sunosathi",
    "Suno Saathee",
    "sono sathi",
    "soon or saathi",
    "Suno Sarathi",
    "hey suno saathi",
    "Hey SunoSaathi",
    "सुनो साथी",
    "सुनोसाथी",
    "सुनो सारथी",
    "हे सुनो साथी",
  ])("hears '%s'", (text) => {
    expect(matchWake(text)).not.toBeNull();
  });

  it.each(["Sunita ko call karo", "suno", "saathi", "suno sabhi log", "suno sunita", "Rahul ko call karo", "सुनीता", "subah 7 baje", ""])(
    "ignores '%s'",
    (text) => {
      expect(matchWake(text)).toBeNull();
    },
  );

  it.each([
    ["SunoSaathi, Rahul ko call karo", "Rahul ko call karo"],
    ["suno saathi YouTube kholo", "YouTube kholo"],
    ["सुनो साथी राहुल को कॉल करो", "राहुल को कॉल करो"],
    ["hey suno saathi. what time is it?", "what time is it?"],
    ["SunoSaathi", ""],
  ])("splits '%s' into command '%s'", (text, rest) => {
    expect(matchWake(text)?.rest).toBe(rest);
  });
});

describe("stop phrases", () => {
  it.each(["bas", "Bas karo", "band karo", "ruko", "stop", "रुको", "बस", "बंद करो", "sunna band karo", "stop listening", "bas ji"])("'%s' stops", (t) => {
    expect(isStopPhrase(t)).toBe(true);
  });
  it.each(["WhatsApp band karo", "bas YouTube kholo", "Rahul ko call karo", "nahi", "brightness kam karo"])("'%s' does not", (t) => {
    expect(isStopPhrase(t)).toBe(false);
  });
});
