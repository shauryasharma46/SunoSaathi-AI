import { describe, it, expect, vi, afterEach } from "vitest";
import { fallbackVoice, genderOf, onlyMaleVoices, pickVoice, rankVoices, VOICES_TIMEOUT_MS, waitForVoices } from "./voices";

const v = (name: string, lang: string, localService = true) => ({ name, lang, localService, default: false, voiceURI: name }) as SpeechSynthesisVoice;
const remote = (name: string, lang: string) => v(name, lang, false);
const names = (vs: SpeechSynthesisVoice[]) => vs.map((x) => x.name);

/** macOS Chrome: local voices alphabetically (Rishi before Veena), then Chrome's online "Google" voices. */
const MAC = [
  v("Albert", "en-US"),
  v("Bad News", "en-US"),
  v("Daniel", "en-GB"),
  v("Lekha", "hi-IN"),
  v("Rishi", "en-IN"),
  v("Samantha", "en-US"),
  v("Veena", "en-IN"),
  remote("Google US English", "en-US"),
  remote("Google UK English Female", "en-GB"),
  remote("Google UK English Male", "en-GB"),
  remote("Google हिन्दी", "hi-IN"),
];
/** macOS without the downloadable Veena voice: the only en-IN voice is male. */
const MAC_NO_VEENA = MAC.filter((x) => x.name !== "Veena");
/** Windows Chrome: Microsoft desktop voices (local) plus Google online voices. */
const WINDOWS = [
  v("Microsoft Ravi - English (India)", "en-IN"),
  v("Microsoft Heera - English (India)", "en-IN"),
  v("Microsoft Hemant - Hindi (India)", "hi-IN"),
  v("Microsoft Kalpana - Hindi (India)", "hi-IN"),
  v("Microsoft David - English (United States)", "en-US"),
  v("Microsoft Zira - English (United States)", "en-US"),
  remote("Google हिन्दी", "hi-IN"),
  remote("Google UK English Male", "en-GB"),
];
/** Chrome on Android: local engine voices with no gender in the name (underscore locales too). */
const ANDROID = [v("English United States", "en_US"), v("English India", "en-IN"), v("Hindi India", "hi-IN"), v("Bengali India", "bn-IN")];
const ONLY_REMOTE = [remote("Google US English", "en-US"), remote("Google UK English Male", "en-GB"), remote("Google UK English Female", "en-GB"), remote("Google हिन्दी", "hi-IN")];

describe("pickVoice: Mac-like (Rishi listed before Veena)", () => {
  it("English picks Veena, never Rishi", () => expect(pickVoice(MAC, "en")?.name).toBe("Veena"));
  it("Hindi and Hinglish pick Lekha (local) over the online Google हिन्दी", () => {
    expect(pickVoice(MAC, "hi")?.name).toBe("Lekha");
    expect(pickVoice(MAC, "hinglish")?.name).toBe("Lekha");
  });
  it("without Veena, English picks a female voice (Samantha), not the male en-IN Rishi", () => {
    expect(pickVoice(MAC_NO_VEENA, "en")?.name).toBe("Samantha");
  });
  it("male and novelty voices come last", () => {
    const order = names(rankVoices(MAC, "en"));
    expect(order.slice(0, 2)).toEqual(["Veena", "Samantha"]);
    expect(order.indexOf("Rishi")).toBeGreaterThan(order.indexOf("Google UK English Female"));
    expect(order.at(-1)).toBe("Bad News");
  });
  it("is deterministic: the same list in another order gives the same voice", () => {
    expect(pickVoice([...MAC].reverse(), "en")?.name).toBe("Veena");
    expect(pickVoice([...MAC_NO_VEENA].reverse(), "en")?.name).toBe("Samantha");
  });
});

describe("pickVoice: Windows-like", () => {
  it("English: Heera (not Ravi); Hindi: Kalpana (not Hemant)", () => {
    expect(pickVoice(WINDOWS, "en")?.name).toBe("Microsoft Heera - English (India)");
    expect(pickVoice(WINDOWS, "hi")?.name).toBe("Microsoft Kalpana - Hindi (India)");
  });
  it("Hemant is used only as a last resort", () => {
    expect(pickVoice(WINDOWS.filter((x) => !/Kalpana|Google/.test(x.name)), "hi")?.name).toBe("Microsoft Hemant - Hindi (India)");
  });
});

describe("pickVoice: Chrome Android", () => {
  it("gender unknown: picks the local voice for the language", () => {
    expect(pickVoice(ANDROID, "en")?.name).toBe("English India");
    expect(pickVoice(ANDROID, "hi")?.name).toBe("Hindi India");
    expect(pickVoice(ANDROID, "hinglish")?.name).toBe("Hindi India");
  });
});

describe("pickVoice: only remote voices", () => {
  it("female remote first, never the male one", () => {
    expect(pickVoice(ONLY_REMOTE, "en")?.name).toBe("Google UK English Female");
    expect(pickVoice(ONLY_REMOTE, "hi")?.name).toBe("Google हिन्दी");
  });
});

describe("pickVoice: empty and impossible lists", () => {
  it("no voices -> null (text only)", () => {
    expect(pickVoice([], "en")).toBeNull();
    expect(pickVoice([], "hi")).toBeNull();
  });
  it("Hindi never uses an English voice", () => expect(pickVoice([v("Samantha", "en-US")], "hi")).toBeNull());
});

describe("rule details", () => {
  it("(a) the voice chosen in Settings wins if still available and right for the language", () => {
    expect(pickVoice(MAC, "en", { voiceURI: "Rishi" })?.name).toBe("Rishi");
    expect(pickVoice(MAC, "en", { voiceURI: "Gone" })?.name).toBe("Veena");
    expect(pickVoice(MAC, "en", { voiceURI: "Lekha" })?.name).toBe("Veena"); // a Hindi voice cannot be the English choice
  });
  it("a female voice beats a male one even if it is online (never male when female exists)", () => {
    expect(pickVoice([v("Rishi", "en-IN"), remote("Google UK English Female", "en-GB")], "en")?.name).toBe("Google UK English Female");
  });
  it("names containing 'Female' count as female; 'Male' as male", () => {
    expect(genderOf(v("Some Female Voice", "en-IN"))).toBe("female");
    expect(genderOf(remote("Google UK English Male", "en-GB"))).toBe("male");
    expect(genderOf(v("English India", "en-IN"))).toBe("unknown");
  });
  it("'Prefer local voices' off: an online female voice can come before a local one", () => {
    const list = [remote("Google हिन्दी", "hi-IN"), v("Lekha", "hi-IN")];
    expect(pickVoice(list, "hi", { preferLocal: true })?.name).toBe("Lekha");
    expect(pickVoice([remote("Google UK English Female", "en-GB"), v("Samantha", "en-US")], "en", { preferLocal: false })?.name).toBe("Google UK English Female");
  });
  it("fallbackVoice: the next best LOCAL voice after a remote one", () => {
    expect(fallbackVoice(MAC, "hi", MAC.find((x) => x.name === "Google हिन्दी")!)?.name).toBe("Lekha");
    expect(fallbackVoice(ONLY_REMOTE, "en", ONLY_REMOTE[2])).toBeNull();
  });
  it("onlyMaleVoices: true only when every voice for the language is male", () => {
    expect(onlyMaleVoices([v("Rishi", "en-IN"), v("Bad News", "en-US")], "en")).toBe(true);
    expect(onlyMaleVoices(MAC_NO_VEENA, "en")).toBe(false);
    expect(onlyMaleVoices([v("Microsoft Hemant - Hindi (India)", "hi-IN")], "hi")).toBe(true);
    expect(onlyMaleVoices([], "en")).toBe(false);
  });
});

describe("waitForVoices", () => {
  afterEach(() => vi.useRealTimers());
  const source = (initial: SpeechSynthesisVoice[]) => {
    let list = initial;
    const fns = new Set<() => void>();
    return {
      getVoices: () => list,
      addEventListener: (_: "voiceschanged", fn: () => void) => fns.add(fn),
      removeEventListener: (_: "voiceschanged", fn: () => void) => fns.delete(fn),
      load: (l: SpeechSynthesisVoice[]) => {
        list = l;
        fns.forEach((f) => f());
      },
      listeners: fns,
    };
  };

  it("resolves at once when voices are already there", async () => {
    expect(names(await waitForVoices(source(MAC)))).toContain("Veena");
  });

  it("waits for voiceschanged when the list starts empty (Chrome)", async () => {
    vi.useFakeTimers();
    const s = source([]);
    const p = waitForVoices(s);
    s.load(MAC);
    expect(pickVoice(await p, "en")?.name).toBe("Veena");
    expect(s.listeners.size).toBe(0);
  });

  it("gives up after a short timeout with an empty list (then text only)", async () => {
    vi.useFakeTimers();
    const p = waitForVoices(source([]));
    vi.advanceTimersByTime(VOICES_TIMEOUT_MS);
    expect(await p).toEqual([]);
  });

  it("no speechSynthesis at all -> empty list", async () => {
    expect(await waitForVoices(undefined)).toEqual([]);
  });
});
