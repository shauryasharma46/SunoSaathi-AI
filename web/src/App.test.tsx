import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, within } from "@testing-library/react";
import App from "./App";
import { opener } from "./actions/opener";

let openSpy: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  openSpy = vi.spyOn(opener, "open").mockImplementation(() => {});
});
afterEach(() => openSpy.mockRestore());

const type = (text: string) => {
  fireEvent.change(screen.getByLabelText(/Yahan likhiye|यहाँ लिखें|Type here/), { target: { value: text } });
  fireEvent.submit(screen.getByLabelText(/Yahan likhiye|यहाँ लिखें|Type here/).closest("form")!);
};
const log = () => screen.getByTestId("conversation");

describe("home screen", () => {
  it("renders SunoSaathi with the Hinglish default", () => {
    render(<App />);
    expect(screen.getByRole("heading", { level: 1, name: "SunoSaathi" })).toBeInTheDocument();
    expect(screen.getByText("Aap bolo, phone samjhe")).toBeInTheDocument();
  });

  it("shows Limited honestly when speech APIs are missing (jsdom has none)", () => {
    render(<App />);
    expect(screen.getByTestId("capability-status")).toHaveTextContent("Limited");
  });

  it("switches language, updates <html lang>, and remembers the choice", () => {
    const { unmount } = render(<App />);
    fireEvent.click(screen.getByLabelText("हिंदी"));
    expect(screen.getByText("आप बोलो, फ़ोन समझे")).toBeInTheDocument();
    expect(document.documentElement.lang).toBe("hi");
    unmount();
    render(<App />);
    expect(screen.getByText("आप बोलो, फ़ोन समझे")).toBeInTheDocument();
  });

  it("offers exactly three languages", () => {
    render(<App />);
    expect(screen.getAllByRole("radio")).toHaveLength(3);
  });
});

describe("flagship: 'Mere bete Rahul ko call lagao' -> confirm -> dialler", () => {
  it("Haan opens tel: and only then says the call is starting", () => {
    render(<App />);
    type("Mere bete Rahul ko call lagao");

    const dialog = screen.getByRole("alertdialog");
    expect(within(dialog).getByRole("heading")).toHaveTextContent("Rahul ko call karein?");
    expect(within(dialog).getByText("+919800000001")).toBeInTheDocument();
    expect(openSpy).not.toHaveBeenCalled();
    expect(log()).not.toHaveTextContent("call shuru kar raha hoon");
    expect(within(dialog).getByRole("button", { name: "Haan" })).toHaveFocus();

    fireEvent.click(within(dialog).getByRole("button", { name: "Haan" }));
    expect(openSpy).toHaveBeenCalledWith("tel:+919800000001");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(log()).toHaveTextContent("Rahul ko call shuru kar raha hoon.");
  });

  it("Nahi cancels and opens nothing", () => {
    render(<App />);
    type("Mere bete Rahul ko call lagao");
    fireEvent.click(screen.getByRole("button", { name: "Nahi" }));
    expect(openSpy).not.toHaveBeenCalled();
    expect(log()).toHaveTextContent("Theek hai, kuch nahi kiya.");
  });

  it("keyboard: Y confirms, Esc cancels", () => {
    render(<App />);
    type("Rahul ko call karo");
    fireEvent.keyDown(screen.getByRole("alertdialog"), { key: "Escape" });
    expect(openSpy).not.toHaveBeenCalled();
    type("Rahul ko call karo");
    fireEvent.keyDown(screen.getByRole("alertdialog"), { key: "y" });
    expect(openSpy).toHaveBeenCalledWith("tel:+919800000001");
  });

  it("works in Hindi and English with replies in the chosen language", () => {
    render(<App />);
    fireEvent.click(screen.getByLabelText("हिंदी"));
    type("मेरे बेटे राहुल को कॉल लगाओ");
    fireEvent.click(screen.getByRole("button", { name: "हाँ" }));
    expect(log()).toHaveTextContent("Rahul को कॉल शुरू कर रहा हूँ।");

    fireEvent.click(screen.getByLabelText("English"));
    type("Call my son Rahul");
    expect(screen.getByRole("heading", { name: "Call Rahul?" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(log()).toHaveTextContent("Starting the call to Rahul.");
    expect(openSpy).toHaveBeenCalledTimes(2);
  });

  it("the rest of the page is inert while confirming", () => {
    const { container } = render(<App />);
    type("Rahul ko call karo");
    expect(container.querySelector("[inert]")).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Nahi" }));
    expect(container.querySelector("[inert]")).toBeNull();
  });
});

describe("misheard or missing name: ask once", () => {
  it("unknown name -> question with contact buttons -> pick -> confirm", () => {
    render(<App />);
    type("Rohit ko call karo");
    expect(log()).toHaveTextContent("“Rohit” naam ka contact nahi mila.");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    fireEvent.click(within(log()).getByRole("button", { name: "Sunita" }));
    expect(screen.getByRole("heading", { name: "Sunita ko call karein?" })).toBeInTheDocument();
  });

  it("typed answer to the question resolves the contact", () => {
    render(<App />);
    type("call lagao");
    expect(log()).toHaveTextContent("Kisko call karna hai?");
    type("राहुल");
    expect(screen.getByRole("heading", { name: "Rahul ko call karein?" })).toBeInTheDocument();
  });

  it("weak match asks 'did you mean' and 'haan' accepts", () => {
    render(<App />);
    type("Sunil ko call karo");
    expect(log()).toHaveTextContent("Kya aap Sunita ko call karna chahte hain?");
    type("haan");
    expect(screen.getByRole("heading", { name: "Sunita ko call karein?" })).toBeInTheDocument();
  });

  it("second failure gives up honestly and does nothing", () => {
    render(<App />);
    type("Rohit ko call karo");
    type("Mohan");
    expect(log()).toHaveTextContent("yeh naam contacts mein nahi mila. Kuch nahi kiya.");
    expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument();
    expect(openSpy).not.toHaveBeenCalled();
  });
});

describe("other acceptance phrases by typing", () => {
  it("time and date are answered locally", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 28, 15, 5));
    render(<App />);
    type("Abhi kitna time hua hai?");
    expect(log()).toHaveTextContent("Abhi dopahar 3:05 baje hain.");
    type("Aaj ka din kya hai?");
    expect(log()).toHaveTextContent("Aaj Shanivaar, 28 November 2026 hai.");
    vi.useRealTimers();
  });

  it.each([
    ["Rahul ko message bhejo ki main ghar pahunch gaya hoon", "Rahul ko WhatsApp message — “main ghar pahunch gaya hoon”"],
    ["WhatsApp kholo", "WhatsApp kholna"],
    ["YouTube par Hanuman Chalisa chalao", "YouTube par “Hanuman Chalisa”"],
    ["Google par weather search karo", "Google par “weather” search"],
    ["Mujhe bolkar nahi, screen par jawab do", "captions mode"],
  ])("%s -> understood, nothing opened yet", (text, summary) => {
    render(<App />);
    type(text);
    expect(log()).toHaveTextContent(summary);
    expect(log()).toHaveTextContent("Yeh kaam agle step mein judega.");
    expect(openSpy).not.toHaveBeenCalled();
  });

  it("reminder shows the parsed time", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 10, 28, 15, 0));
    render(<App />);
    type("Kal subah 7 baje dawa ki yaad dilana");
    expect(log()).toHaveTextContent("kal subah 7:00 baje — dawa");
    vi.useRealTimers();
  });

  it("unknown command offers three example phrases that work when tapped", () => {
    render(<App />);
    type("asdf qwerty");
    expect(log()).toHaveTextContent("main samjha nahi");
    const examples = within(log()).getAllByRole("button");
    expect(examples).toHaveLength(3);
    fireEvent.click(examples[0]);
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
  });
});

describe("quick actions", () => {
  it("Call asks who, then confirms", () => {
    render(<App />);
    fireEvent.click(screen.getByRole("button", { name: /Call karein/ }));
    fireEvent.click(within(log()).getByRole("button", { name: "Doctor Sharma" }));
    expect(screen.getByRole("heading", { name: "Doctor Sharma ko call karein?" })).toBeInTheDocument();
  });

  it("unbuilt actions are disabled and labelled", () => {
    render(<App />);
    expect(screen.getByRole("button", { name: /YouTube/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /YouTube/ })).toHaveTextContent("Jald aa raha hai");
  });
});
