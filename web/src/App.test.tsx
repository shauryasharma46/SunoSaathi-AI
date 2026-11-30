import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, within, act } from "@testing-library/react";
import App from "./App";
import { MIC_REOPEN_DELAY_MS } from "./speech/voiceLoop";
import { opener } from "./actions/opener";

let openSpy: ReturnType<typeof vi.fn<(url: string) => boolean>>;
beforeEach(() => {
  // These tests cover the main screen; first-run setup has its own tests in modes.test.tsx.
  localStorage.setItem("sunosaathi:profile", JSON.stringify({ setupDone: true }));
  openSpy = vi.fn<(url: string) => boolean>(() => true);
  vi.spyOn(opener, "open").mockImplementation(openSpy);
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
  document.documentElement.style.filter = "";
});

const box = () => screen.getByLabelText(/^(Yahan likhiye|यहाँ लिखें|Type here)$/);
const type = (text: string) => {
  fireEvent.change(box(), { target: { value: text } });
  fireEvent.submit(box().closest("form")!);
};
const card = () => screen.getByTestId("action-text");
const dialog = () => screen.getByRole("alertdialog");
const yes = () => fireEvent.click(within(dialog()).getByRole("button", { name: /^(Haan|हाँ|Yes)$/ }));
const no = () => fireEvent.click(within(dialog()).getByRole("button", { name: /^(Nahi|नहीं|No)$/ }));
const openSettings = () => fireEvent.click(screen.getByRole("button", { name: /^(Settings|सेटिंग)$/ }));
const closeSheet = () => fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: /^(Band karein|बंद करें|Close)$/ }));
const bar = () => within(screen.getByRole("navigation"));
const FORBIDDEN = /\bsent\b|bhej diya|भेज दिया|call ho gaya|call lag gaya|कॉल हो गया/i;

describe("main screen", () => {
  it("has the name, Hinglish default and an honest Limited status", () => {
    render(<App />);
    expect(screen.getByRole("heading", { level: 1, name: "SunoSaathi" })).toBeInTheDocument();
    expect(screen.getByText("Aap bolo, phone samjhe")).toBeInTheDocument();
    expect(screen.getByTestId("capability-status")).toHaveTextContent("Limited");
  });

  it("offers exactly three languages, remembers the choice and sets <html lang>", () => {
    const { unmount } = render(<App />);
    expect(screen.getAllByRole("radio")).toHaveLength(3);
    fireEvent.click(screen.getByLabelText("हिंदी"));
    expect(document.documentElement.lang).toBe("hi");
    unmount();
    render(<App />);
    expect(screen.getByText("आप बोलो, फ़ोन समझे")).toBeInTheDocument();
  });

  it("one bottom bar with the 8 daily tasks; history and settings sit behind small buttons", () => {
    render(<App />);
    expect(bar().getAllByRole("button").map((b) => b.textContent)).toEqual(["Call", "WhatsApp", "YouTube", "Shorts", "Reels", "Google", "Reminder", "Emergency"]);
    expect(screen.getByRole("button", { name: /Pichhle commands \(0\)/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Settings" })).toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
  });

  it("the listen button is disabled and says why when recognition is unavailable", () => {
    render(<App />);
    expect(screen.getByRole("button", { name: /Sunna shuru karo/ })).toBeDisabled();
    expect(screen.getByText(/mic kaam nahi karta \(Limited\)/)).toBeInTheDocument();
    expect(screen.getByTestId("activity")).toHaveTextContent("Mic band");
  });
});

describe("calls", () => {
  it("saved contact: You said / I understood / confirm / dialler, honest wording", () => {
    render(<App />);
    type("Mere bete Rahul ko call lagao");
    expect(screen.getByTestId("you-said")).toHaveTextContent("Mere bete Rahul ko call lagao");
    expect(screen.getByTestId("understood")).toHaveTextContent("Rahul ko call");
    expect(within(dialog()).getByRole("heading")).toHaveTextContent("Rahul ko call karein?");
    expect(within(dialog()).getByText("+91 98000 00001")).toBeInTheDocument();
    expect(openSpy).not.toHaveBeenCalled();
    yes();
    expect(openSpy).toHaveBeenCalledWith("tel:+919800000001");
    expect(card()).toHaveTextContent("Dialler khul gaya hai — Rahul. Wahan call button dabaiye.");
    expect(card().textContent).not.toMatch(FORBIDDEN);
  });

  it("Nahi and Esc cancel; Y confirms", () => {
    render(<App />);
    type("Rahul ko call karo");
    no();
    expect(openSpy).not.toHaveBeenCalled();
    expect(card()).toHaveTextContent("Theek hai, kuch nahi kiya.");
    type("Rahul ko call karo");
    fireEvent.keyDown(dialog(), { key: "Escape" });
    expect(openSpy).not.toHaveBeenCalled();
    type("Rahul ko call karo");
    fireEvent.keyDown(dialog(), { key: "y" });
    expect(openSpy).toHaveBeenCalledWith("tel:+919800000001");
  });

  it("works in Hindi and English", () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText("हिंदी"));
    type("मेरे बेटे राहुल को कॉल लगाओ");
    yes();
    expect(card()).toHaveTextContent("डायलर खुल गया है — Rahul।");
    fireEvent.click(screen.getByLabelText("English"));
    type("Call my son Rahul");
    expect(within(dialog()).getByRole("heading")).toHaveTextContent("Call Rahul?");
    yes();
    expect(card()).toHaveTextContent("The dialler is open — Rahul.");
  });

  it("unsaved name: asks for the number, confirms, dials, offers to save, then remembers", () => {
    render(<App />);
    type("Rohit ko call karo");
    expect(card()).toHaveTextContent("Rohit aapke saved contacts mein nahi hai. Rohit ka number bataiye.");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    type("98765 43210");
    expect(within(dialog()).getByRole("heading")).toHaveTextContent("Rohit ko call karein?");
    expect(within(dialog()).getByText("+91 98765 43210")).toBeInTheDocument();
    yes();
    expect(openSpy).toHaveBeenCalledWith("tel:+919876543210");
    expect(screen.getByText("Kya yeh number “Rohit” naam se save karein?")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Haan, save karo" }));
    expect(card()).toHaveTextContent("Rohit save ho gaya (sirf is browser mein).");
    type("Rohit ko call karo");
    expect(within(dialog()).getByRole("heading")).toHaveTextContent("Rohit ko call karein?");
  });

  it("an invalid number is asked again once, then it gives up and does nothing", () => {
    render(<App />);
    type("Rohit ko call karo");
    type("12345");
    expect(card()).toHaveTextContent("Yeh number sahi nahi laga.");
    type("abc");
    expect(card()).toHaveTextContent("Maaf kijiye, samajh nahi paya. Kuch nahi kiya.");
    expect(openSpy).not.toHaveBeenCalled();
  });

  it("strict matching: 'Shaurya' never becomes Doctor Sharma", () => {
    render(<App />);
    type("Shaurya ko call karo");
    expect(card()).toHaveTextContent("Shaurya ka number bataiye.");
    expect(screen.queryByText(/Doctor Sharma ko call/)).not.toBeInTheDocument();
  });

  it("near miss asks 'did you mean' once; 'haan' accepts", () => {
    render(<App />);
    type("Rahil ko call karo");
    expect(card()).toHaveTextContent("Kya aapka matlab Rahul hai?");
    type("haan");
    expect(within(dialog()).getByRole("heading")).toHaveTextContent("Rahul ko call karein?");
  });

  it("Call button asks who; picking a contact confirms; a number by typing works too", () => {
    render(<App />);
    fireEvent.click(bar().getByRole("button", { name: "Call" }));
    expect(card()).toHaveTextContent("Kisko call karna hai?");
    fireEvent.click(within(screen.getByTestId("action-card")).getByRole("button", { name: "Sunita" }));
    expect(within(dialog()).getByRole("heading")).toHaveTextContent("Sunita ko call karein?");
    no();
    fireEvent.click(bar().getByRole("button", { name: "Call" }));
    type("nau aath saat chhe paanch chaar teen do ek zero");
    expect(within(dialog()).getByText("+91 98765 43210")).toBeInTheDocument();
  });

  it("call by number in one sentence", () => {
    render(<App />);
    type("9876543210 par call karo");
    yes();
    expect(openSpy).toHaveBeenCalledWith("tel:+919876543210");
  });
});

describe("messages and emergency (always confirmed)", () => {
  it("WhatsApp: shows recipient and message, opens wa.me, never says sent", () => {
    render(<App />);
    type("Rahul ko message bhejo ki main ghar pahunch gaya hoon");
    expect(within(dialog()).getByText("main ghar pahunch gaya hoon")).toBeInTheDocument();
    expect(openSpy).not.toHaveBeenCalled();
    yes();
    expect(openSpy).toHaveBeenCalledWith("https://wa.me/919800000001?text=main%20ghar%20pahunch%20gaya%20hoon");
    expect(card()).toHaveTextContent("WhatsApp khul gaya hai, wahan Send dabayein.");
    expect(card().textContent).not.toMatch(FORBIDDEN);
  });

  it("WhatsApp without text asks for the message", () => {
    render(<App />);
    type("Rahul ko message bhejo");
    expect(card()).toHaveTextContent("Rahul ko kya message bhejna hai?");
    type("call me later");
    expect(within(dialog()).getByText("call me later")).toBeInTheDocument();
  });

  it("SMS opens sms: with the body after confirmation", () => {
    render(<App />);
    type("Rahul ko SMS bhejo ki main late hoon");
    yes();
    expect(openSpy).toHaveBeenCalledWith("sms:+919800000001?body=main%20late%20hoon");
    expect(card()).toHaveTextContent("Messages app khul gaya hai, wahan Send dabayein.");
  });

  it("SMS by voice walks through who and what", () => {
    render(<App />);
    type("SMS bhejo");
    type("Rahul");
    type("Khaana kha liya?");
    yes();
    expect(openSpy).toHaveBeenCalledWith("sms:+919800000001?body=Khaana%20kha%20liya%3F");
  });

  it("Emergency: button and voice both confirm, then open the dialler with 112", () => {
    render(<App />);
    fireEvent.click(bar().getByRole("button", { name: "Emergency" }));
    expect(within(dialog()).getByRole("heading")).toHaveTextContent("112 par emergency call karein?");
    no();
    expect(openSpy).not.toHaveBeenCalled();
    type("Police bulao");
    yes();
    expect(openSpy).toHaveBeenCalledWith("tel:112");
    expect(card()).toHaveTextContent("Dialler 112 ke saath khul gaya hai.");
  });
});

describe("opening sites and searches (no confirmation)", () => {
  it.each([
    ["YouTube kholo", "https://www.youtube.com/", "YouTube khul gaya hai."],
    ["Shorts kholo", "https://www.youtube.com/shorts", "YouTube Shorts khul gaya hai."],
    ["Insta kholo", "https://www.instagram.com/", "Instagram khul gaya hai."],
    ["Reel kholo", "https://www.instagram.com/reels/", "Instagram ka Reels page khul gaya hai. Instagram login maang sakta hai."],
    ["WhatsApp status kholo", "https://web.whatsapp.com/", "WhatsApp khul gaya hai. Neeche Status tab dabayiye."],
    ["Gmail kholo", "https://mail.google.com/", "Gmail khul gaya hai."],
    // Bug 2: a curated, oEmbed-checked video opens its watch page; never "playing".
    ["YouTube par Hanuman Chalisa chalao", "https://www.youtube.com/watch?v=AETFvQonfV8", "YouTube khul gaya hai, video chalne wala hai. Agar na chale to play dabayein."],
    ["हनुमान चालीसा चलाओ", "https://www.youtube.com/watch?v=AETFvQonfV8", "YouTube khul gaya hai, video chalne wala hai."],
    ["YouTube par Kishore Kumar ke gaane chalao", "https://www.youtube.com/results?search_query=Kishore%20Kumar%20ke%20gaane", "YouTube khul gaya hai. Ye search results hain, apna video chunkar tap karein."],
    ["Spotify par Arijit Singh ke gaane chalao", "https://open.spotify.com/artist/4YRxDV8wJFPHPTeXepOstw", "Spotify par Arijit Singh ka page khul gaya hai. Gaane sunne ke liye bada Play button dabayein."],
    ["Spotify par lofi chalao", "https://open.spotify.com/search/lofi", "Spotify khul gaya hai. Ye search results hain, gaana chunkar tap karein."],
    ["Spotify kholo", "https://open.spotify.com/", "Spotify khul gaya hai."],
    ["Google par weather search karo", "https://www.google.com/search?q=weather", "Google par “weather” khul gaya hai."],
    ["Gwalior station ka raasta", "https://www.google.com/maps/dir/?api=1&destination=Gwalior%20station", "Google Maps par Gwalior station ka raasta khul gaya hai."],
    ["Wikipedia kholo", "https://www.google.com/search?q=Wikipedia", "“Wikipedia” ki website pakki nahi pata, isliye Google par search khola hai."],
    ["Aaj ka mausam kaisa hai?", "https://www.google.com/search?q=Aaj%20ka%20mausam%20kaisa", "Main iska jawab khud nahi banaunga."],
  ])("%s", (text, url, status) => {
    render(<App />);
    type(text);
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(openSpy).toHaveBeenCalledWith(url);
    expect(card()).toHaveTextContent(status);
  });

  it("blocked popup: says so, offers one big link, shows the one-time Chrome help, never navigates", () => {
    openSpy.mockReturnValue(false);
    render(<App />);
    type("YouTube kholo");
    expect(card()).toHaveTextContent("Browser ne apne aap kholne nahi diya. Yahan dabakar kholiye.");
    const link = screen.getByTestId("open-link");
    expect(link).toHaveTextContent("Yahan dabakar kholiye");
    expect(link).toHaveAttribute("href", "https://www.youtube.com/");
    expect(link).toHaveAttribute("target", "_blank");
    expect(screen.getByTestId("popup-help")).toHaveTextContent("Always allow");
    fireEvent.click(link);
    expect(card()).toHaveTextContent("YouTube khul gaya hai.");
    type("Shorts kholo");
    expect(screen.getByTestId("popup-help")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Samajh gaya" }));
    expect(screen.queryByTestId("popup-help")).not.toBeInTheDocument();
    type("Reels kholo");
    expect(screen.queryByTestId("popup-help")).not.toBeInTheDocument();
  });

  it("a dialler blocked after a voice Haan gets a tap-to-open link with an honest status", () => {
    openSpy.mockReturnValue(false);
    render(<App />);
    type("Rahul ko call karo");
    yes();
    const link = screen.getByTestId("open-link");
    expect(link).toHaveAttribute("href", "tel:+919800000001");
    expect(link).not.toHaveAttribute("target");
    expect(card().textContent).not.toMatch(/Dialler khul gaya/);
    fireEvent.click(link);
    expect(card()).toHaveTextContent("Dialler khul gaya hai — Rahul.");
  });

  it("Google button asks, then searches; Maps by voice asks where", () => {
    render(<App />);
    fireEvent.click(bar().getByRole("button", { name: "Google" }));
    expect(card()).toHaveTextContent("Google par kya search karna hai?");
    type("aaj ka cricket score");
    expect(openSpy).toHaveBeenLastCalledWith("https://www.google.com/search?q=aaj%20ka%20cricket%20score");
    type("raasta batao");
    expect(card()).toHaveTextContent("Kahan jaana hai?");
    type("AIIMS Delhi");
    expect(openSpy).toHaveBeenLastCalledWith("https://www.google.com/maps/dir/?api=1&destination=AIIMS%20Delhi");
  });

  it("Google quick button opens Google home", () => {
    render(<App />);
    fireEvent.click(bar().getByRole("button", { name: "Google" }));
    fireEvent.click(screen.getByRole("button", { name: "Bas Google kholo" }));
    expect(openSpy).toHaveBeenCalledWith("https://www.google.com/");
  });

  it.each([
    ["Call", null, "Kisko call karna hai?"],
    ["WhatsApp", "https://web.whatsapp.com/", "WhatsApp khul gaya hai."],
    ["YouTube", "https://www.youtube.com/", "YouTube khul gaya hai."],
    ["Shorts", "https://www.youtube.com/shorts", "YouTube Shorts khul gaya hai."],
    ["Reels", "https://www.instagram.com/reels/", "Instagram ka Reels page khul gaya hai."],
    ["Google", null, "Google par kya search karna hai?"],
    ["Reminder", null, "Kab yaad dilaun?"],
  ])("bottom bar %s does its basic task", (name, url, text) => {
    render(<App />);
    fireEvent.click(bar().getByRole("button", { name }));
    if (url) expect(openSpy).toHaveBeenCalledWith(url);
    else expect(openSpy).not.toHaveBeenCalled();
    expect(card()).toHaveTextContent(text);
    expect(screen.getByTestId("you-said")).toHaveTextContent(name);
  });

  it.each([
    ["Insta kholo", "https://www.instagram.com/"],
    ["स्टेटस दिखाओ", "https://web.whatsapp.com/"],
    ["रील्स खोलो", "https://www.instagram.com/reels/"],
    ["शॉर्ट्स चलाओ", "https://www.youtube.com/shorts"],
    ["किशोर कुमार का गाना यूट्यूब पर लगाओ", "https://www.youtube.com/results?search_query=" + encodeURIComponent("किशोर कुमार का गाना")],
  ])("Hindi voice/typed: %s", (text, url) => {
    render(<App />);
    type(text);
    expect(openSpy).toHaveBeenCalledWith(url);
  });
});

describe("reminders", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 28, 15, 0));
  });

  it("confirm, save, read back, then list", () => {
    render(<App />);
    type("Kal subah 7 baje dawa ki yaad dilana");
    expect(within(dialog()).getByText("kal subah 7:00 baje")).toBeInTheDocument();
    expect(within(dialog()).getByText("dawa")).toBeInTheDocument();
    yes();
    expect(card()).toHaveTextContent("Reminder set: kal subah 7:00 baje — dawa. Yaad tabhi dilaunga jab SunoSaathi khula ho.");
    expect(JSON.parse(localStorage.getItem("sunosaathi:reminders")!)).toHaveLength(1);
    type("Mere reminders dikhao");
    expect(card()).toHaveTextContent("Aapke 1 reminder hain: kal subah 7:00 baje — dawa");
  });

  it("Reminder button asks when", () => {
    render(<App />);
    fireEvent.click(bar().getByRole("button", { name: "Reminder" }));
    expect(card()).toHaveTextContent("Kab yaad dilaun?");
    type("shaam 6 baje BP ki dawa");
    expect(within(dialog()).getByText("aaj shaam 6:00 baje")).toBeInTheDocument();
  });

  it("a due reminder shows a full-screen visual alert", () => {
    localStorage.setItem(
      "sunosaathi:reminders",
      JSON.stringify([{ id: "r1", time: new Date(2026, 10, 28, 14, 59).toISOString(), text: "दवा लेनी है", fired: false }]),
    );
    render(<App />);
    const alert = screen.getByRole("alertdialog");
    expect(alert).toHaveTextContent("दवा लेनी है");
    fireEvent.click(within(alert).getByRole("button", { name: "Theek hai" }));
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(JSON.parse(localStorage.getItem("sunosaathi:reminders")!)[0].fired).toBe(true);
  });
});

describe("built-in answers, help, unknown", () => {
  it("time and date are answered locally", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 28, 15, 5));
    render(<App />);
    type("Abhi kitna time hua hai?");
    expect(card()).toHaveTextContent("Abhi dopahar 3:05 baje hain.");
    type("Aaj kaunsa din hai?");
    expect(card()).toHaveTextContent("Aaj Shanivaar, 28 November 2026 hai.");
    expect(openSpy).not.toHaveBeenCalled();
  });

  it("'what can you do' lists abilities with tappable examples", () => {
    render(<App />);
    type("Tum kya kar sakte ho?");
    expect(card()).toHaveTextContent("Main call, WhatsApp, SMS aur 112");
    expect(within(screen.getByTestId("action-card")).getAllByRole("button")).toHaveLength(3);
  });

  it("unknown command offers three examples that work when tapped", () => {
    render(<App />);
    type("asdf qwerty");
    expect(card()).toHaveTextContent("Maaf kijiye, main samjha nahi.");
    const examples = within(screen.getByTestId("action-card")).getAllByRole("button");
    expect(examples).toHaveLength(3);
    fireEvent.click(examples[0]);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });
});

describe("modes", () => {
  it("dim mode changes only the app and says so honestly", () => {
    render(<App />);
    type("Brightness kam karo");
    expect(card()).toHaveTextContent("App ki screen dim ki hai. Phone ki brightness ke liye Settings kholiye.");
    expect(document.documentElement.style.filter).toBe("brightness(0.8)");
    type("Brightness badhao");
    expect(document.documentElement.style.filter).toBe("");
  });

  it("'bolkar nahi, screen par jawab do' turns on captions-only", () => {
    render(<App />);
    type("Mujhe bolkar nahi, screen par jawab do");
    expect(card()).toHaveTextContent("Ab jawab sirf screen par dikhenge.");
    openSettings();
    expect(screen.getByRole("switch", { name: /Sirf captions/ })).toHaveAttribute("aria-checked", "true");
  });

  it("only the latest command is on screen; history opens behind a button; the logo goes home", () => {
    render(<App />);
    type("Abhi kitna time hua hai?");
    type("YouTube kholo");
    expect(screen.getAllByTestId("action-card")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Pichhle commands (1)" }));
    const sheet = within(screen.getByTestId("history"));
    expect(sheet.getByText("“Abhi kitna time hua hai?”")).toBeInTheDocument();
    closeSheet();
    fireEvent.click(screen.getByRole("button", { name: /SunoSaathi — Home/ }));
    expect(screen.queryByTestId("action-card")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pichhle commands (2)" })).toBeInTheDocument();
  });
});

describe("contacts screen", () => {
  it("lists demo contacts as Demo, adds a contact with a nickname, and the nickname works", () => {
    render(<App />);
    openSettings();
    fireEvent.click(screen.getByRole("button", { name: /Contacts/ }));
    const d = within(screen.getByRole("dialog"));
    expect(d.getAllByText("Demo")).toHaveLength(3);
    expect(d.getByText(/phone ke contacts nahi padh sakta/)).toBeInTheDocument();
    fireEvent.change(d.getByLabelText("Naam"), { target: { value: "Maa" } });
    fireEvent.change(d.getByLabelText("Mobile number"), { target: { value: "12345" } });
    fireEvent.click(d.getByRole("button", { name: "Save karein" }));
    expect(d.getByRole("alert")).toHaveTextContent("10 ankon ka sahi mobile number likhiye.");
    fireEvent.change(d.getByLabelText("Mobile number"), { target: { value: "98765 00000" } });
    fireEvent.change(d.getByLabelText(/Pyaar ka naam/), { target: { value: "mummy, maa ji" } });
    fireEvent.click(d.getByRole("button", { name: "Save karein" }));
    fireEvent.click(d.getByRole("button", { name: "Band karein" }));
    type("Mummy ko call karo");
    expect(within(dialog()).getByRole("heading")).toHaveTextContent("Maa ko call karein?");
  });
});

/* ------------------------------------------------------------ speech mocks */

class FakeUtterance {
  text: string;
  voice: { name: string; lang: string } | null = null;
  lang = "";
  rate = 1;
  pitch = 1;
  onstart: (() => void) | null = null;
  onend: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(text: string) {
    this.text = text;
  }
}

const v = (name: string, lang: string) => ({ name, lang, localService: true, default: false, voiceURI: name });

function installSynth(voices = [v("Rishi", "en-IN"), v("Lekha", "hi-IN"), v("Google हिन्दी", "hi-IN")]) {
  const synth = { speak: vi.fn(), cancel: vi.fn(), getVoices: () => voices, addEventListener: vi.fn(), removeEventListener: vi.fn() };
  Object.defineProperty(window, "speechSynthesis", { value: synth, configurable: true });
  vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
  return synth;
}
const spoken = (synth: ReturnType<typeof installSynth>) => synth.speak.mock.calls.map((c) => c[0] as FakeUtterance);
/** Play the reply to the end: chunks are spoken one at a time, each after the previous onend. */
function playAll(synth: ReturnType<typeof installSynth>) {
  const ended = new Set<FakeUtterance>();
  act(() => {
    for (let guard = 0; guard < 50; guard++) {
      const next = spoken(synth).find((u) => !ended.has(u));
      if (!next) break;
      ended.add(next);
      next.onend?.();
    }
  });
}
/** Finish speech, then wait the quiet gap before the mic reopens (Bluetooth earphone fix). */
const finishSpeech = async (synth: ReturnType<typeof installSynth>) => {
  playAll(synth);
  await act(() => new Promise((r) => setTimeout(r, MIC_REOPEN_DELAY_MS + 20)));
};

class FakeRecognition {
  static all: FakeRecognition[] = [];
  lang = "";
  interimResults = false;
  continuous = false;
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
const mic = () => {
  const live = FakeRecognition.all.filter((r) => r.started && !r.aborted);
  return live[live.length - 1];
};
const hear = (text: string, confidence = 0.9) =>
  act(() => mic().onresult?.({ resultIndex: 0, results: [{ isFinal: true, 0: { transcript: text, confidence } }] }));
const startListening = () => fireEvent.click(screen.getByRole("button", { name: /Sunna shuru karo/ }));

function installRecognition() {
  FakeRecognition.all = [];
  (window as unknown as Record<string, unknown>).webkitSpeechRecognition = FakeRecognition;
}
function removeSpeech() {
  delete (window as unknown as Record<string, unknown>).webkitSpeechRecognition;
  delete (window as unknown as Record<string, unknown>).speechSynthesis;
  vi.unstubAllGlobals();
}

describe("talking back (text-to-speech)", () => {
  afterEach(removeSpeech);

  it("Hinglish: shows Roman text, speaks the Devanagari version with the best Hindi voice", () => {
    const synth = installSynth([v("Rishi", "en-IN"), v("Lekha", "hi-IN"), { ...v("Google हिन्दी", "hi-IN"), localService: false }]);
    render(<App />);
    type("Abhi kitna time hua hai?");
    const u = spoken(synth).at(-1)!;
    expect(card()).toHaveTextContent(/^Abhi .* hain\.$/);
    expect(u.text).toMatch(/^अभी .* हैं।$/);
    expect(u.voice?.name).toBe("Lekha"); // local voice before the online "Google हिन्दी"
    expect(u.rate).toBeCloseTo(0.95);
    expect(u.pitch).toBeCloseTo(1.05);
  });

  it("speaks short sentences as separate utterances (natural pauses)", () => {
    const synth = installSynth();
    render(<App />);
    type("Rahul ko call karo");
    // One chunk at a time: the second is spoken only after the first ends.
    expect(spoken(synth).map((u) => u.text)).toEqual(["Rahul को कॉल करें?"]);
    playAll(synth);
    expect(spoken(synth).map((u) => u.text)).toEqual(["Rahul को कॉल करें?", "हाँ या नहीं?"]);
  });

  it("Hinglish with no Hindi voice speaks the Roman text with en-IN and shows how to install Hindi", () => {
    const synth = installSynth([v("Rishi", "en-IN")]);
    render(<App />);
    expect(screen.getByTestId("install-hindi")).toHaveTextContent("System Settings → Accessibility → Spoken Content → System Voice → Manage Voices → Hindi");
    type("Abhi kitna time hua hai?");
    expect(spoken(synth).at(-1)!.text).toMatch(/^Abhi .* hain\.$/);
  });

  it("captions-only silences speech", () => {
    const synth = installSynth();
    render(<App />);
    openSettings();
    fireEvent.click(screen.getByRole("switch", { name: /Sirf captions/ }));
    closeSheet();
    synth.speak.mockClear();
    type("Abhi kitna time hua hai?");
    expect(synth.speak).not.toHaveBeenCalled();
  });

  it("voice settings: choose a voice, change speed, preview", () => {
    const synth = installSynth();
    render(<App />);
    openSettings();
    const panel = within(screen.getByTestId("voice-settings"));
    fireEvent.change(panel.getByLabelText("Awaaz"), { target: { value: "Lekha" } });
    fireEvent.change(panel.getByLabelText(/Raftaar/), { target: { value: "1.1" } });
    fireEvent.click(panel.getByRole("button", { name: "Awaaz test karein" }));
    const u = spoken(synth).at(-1)!;
    expect(u.voice?.name).toBe("Lekha");
    expect(u.rate).toBeCloseTo(1.1);
    expect(spoken(synth).map((x) => x.text).join(" ")).toMatch(/नमस्ते/);
    expect(JSON.parse(localStorage.getItem("sunosaathi:voicePrefs")!)).toEqual({ hinglish: "Lekha" }); // per language
  });
});

describe("hands-free voice (mocked recognition)", () => {
  beforeEach(installRecognition);
  afterEach(removeSpeech);

  it("one press, wake word + command, Haan by voice in the same session, then back to the wake word", () => {
    render(<App />);
    startListening();
    expect(screen.getByTestId("mic-indicator")).toBeInTheDocument();
    expect(screen.getByTestId("activity")).toHaveTextContent("Wake word ka intezaar");
    expect(screen.getByText(/Background mein nahi sunta/)).toBeInTheDocument();
    hear("Rahul ko call karo");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    hear("SunoSaathi, mere bete Rahul ko call lagao");
    expect(within(dialog()).getByRole("heading")).toHaveTextContent("Rahul ko call karein?");
    hear("haan");
    expect(openSpy).toHaveBeenCalledWith("tel:+919800000001");
    expect(screen.getByTestId("activity")).toHaveTextContent("Wake word ka intezaar");
  });

  it("wake word alone, then the command, then 'Number bataiye' and Haan — all by voice", () => {
    render(<App />);
    startListening();
    hear("सुनो साथी");
    expect(screen.getByTestId("activity")).toHaveTextContent("Sun raha hoon");
    hear("Rohit ko call karo");
    expect(card()).toHaveTextContent("Rohit ka number bataiye.");
    hear("98765 43210");
    expect(within(dialog()).getByText("+91 98765 43210")).toBeInTheDocument();
    hear("haan ji");
    expect(openSpy).toHaveBeenCalledWith("tel:+919876543210");
  });

  it("'bas' during a confirmation cancels it and ends the session", () => {
    render(<App />);
    startListening();
    hear("suno saathi Rahul ko call karo");
    hear("bas");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(openSpy).not.toHaveBeenCalled();
    expect(card()).toHaveTextContent("Theek hai, ruk gaya.");
    expect(screen.getByTestId("activity")).toHaveTextContent("Wake word ka intezaar");
  });

  it("an executed action ends the session: the next phrase needs the wake word again", () => {
    render(<App />);
    startListening();
    hear("SunoSaathi YouTube kholo");
    expect(openSpy).toHaveBeenCalledWith("https://www.youtube.com/");
    hear("Insta kholo");
    expect(openSpy).toHaveBeenCalledTimes(1);
  });

  it("20 seconds of silence ends the session honestly", () => {
    vi.useFakeTimers();
    render(<App />);
    startListening();
    hear("suno saathi");
    act(() => {
      vi.advanceTimersByTime(20_000);
    });
    expect(card()).toHaveTextContent("Kuch sunai nahi diya.");
    expect(screen.getByTestId("activity")).toHaveTextContent("Wake word ka intezaar");
  });

  it("low confidence asks 'Dobara boliye' once", () => {
    render(<App />);
    startListening();
    hear("suno saathi");
    hear("rahul ko kol", 0.2);
    expect(card()).toHaveTextContent("Dobara boliye.");
    hear("Rahul ko call karo", 0.2);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });

  it("Chrome ending recognition is restarted automatically", () => {
    vi.useFakeTimers();
    render(<App />);
    startListening();
    const first = mic();
    act(() => first.onend?.());
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(mic()).not.toBe(first);
    expect(mic().started).toBe(true);
  });

  it("Esc and the big stop button close the mic", () => {
    render(<App />);
    startListening();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByTestId("mic-indicator")).not.toBeInTheDocument();
    expect(screen.getByTestId("activity")).toHaveTextContent("Mic band");
    startListening();
    fireEvent.click(within(screen.getByTestId("mic-indicator")).getByRole("button"));
    expect(screen.getByTestId("activity")).toHaveTextContent("Mic band");
  });

  it("mic permission denied is reported and the mic closes", () => {
    render(<App />);
    startListening();
    act(() => mic().onerror?.({ error: "not-allowed" }));
    expect(card()).toHaveTextContent("Mic ki permission nahi mili.");
    expect(screen.getByTestId("activity")).toHaveTextContent("Mic band");
  });

  it("no echo: recognition pauses while the reply is spoken and resumes after the quiet gap", async () => {
    const synth = installSynth();
    render(<App />);
    startListening();
    hear("suno saathi");
    expect(screen.getByTestId("activity")).toHaveTextContent("Bol raha hoon");
    expect(mic()).toBeUndefined();
    expect(screen.getByTestId("spoken-caption")).toHaveTextContent(/जी|Ji/);
    playAll(synth);
    expect(mic()).toBeUndefined(); // not at once
    await finishSpeech(synth);
    expect(screen.queryByTestId("spoken-caption")).not.toBeInTheDocument();
    expect(screen.getByTestId("activity")).toHaveTextContent("Sun raha hoon");
    expect(mic().started).toBe(true);
    hear("Rahul ko call karo");
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });
});
