import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, within, waitFor } from "@testing-library/react";
import App from "./App";
import { opener } from "./actions/opener";
import { parseCommand } from "./engine";
import { answer, plan, type PlanContext } from "./assistant/planner";
import { DEFAULT_CONTACTS, loadContacts } from "./state/contacts";
import { STRINGS } from "./i18n";
import sampleVcf from "./state/__fixtures__/sample.vcf?raw";

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("sunosaathi:profile", JSON.stringify({ setupDone: true }));
  vi.spyOn(opener, "open").mockImplementation(() => true);
});
afterEach(() => {
  vi.restoreAllMocks();
  delete (navigator as unknown as { contacts?: unknown }).contacts;
});

const now = new Date("2026-11-29T10:00:00");
const parse = (text: string) => parseCommand(text, { contacts: DEFAULT_CONTACTS, now, uiLang: "hinglish" });
const ctx: PlanContext = { t: STRINGS.hinglish, lang: "hinglish", contacts: DEFAULT_CONTACTS, now, mobile: false, reminders: [] };

describe("engine: save a number by voice", () => {
  it.each([
    ["Rahul ka number 9876543210 save karo", "Rahul"],
    ["राहुल का नंबर 98765 43210 सेव करो", "राहुल"],
    ["save Meena's number 9876543210", "Meena's"],
    ["9876543210 Papa ke naam se save karo", "Papa"],
    ["Sunita ka mobile number nau aath saat chhe paanch chaar teen do ek shunya save kar do", "Sunita"],
  ])("%s", (text, name) => {
    const o = parse(text);
    expect(o.result.intent).toBe("save_contact");
    expect(o.result.contact).toBe(name);
    expect(o.meta.phone).toBe("+919876543210");
  });

  it("does not hijack other commands", () => {
    expect(parse("Rahul ko call karo").result.intent).toBe("call");
    expect(parse("Rahul ko message bhejo ki number save kar lo").result.intent).toBe("whatsapp_message");
    expect(parse("9876543210 par call karo").result.intent).toBe("call");
  });
});

describe("planner: save goes through the confirmation screen", () => {
  it("name and number -> confirm; missing pieces are asked one at a time", () => {
    expect(plan(parse("Meena ka number 9876543210 save karo"), ctx)).toMatchObject({
      kind: "confirm",
      task: { type: "save_contact", name: "Meena", phone: "+919876543210" },
    });
    const noNumber = plan(parse("Meena ka number save karo"), ctx);
    expect(noNumber).toMatchObject({ kind: "ask", question: "Meena ka number bataiye." });
    if (noNumber.kind !== "ask") throw new Error();
    expect(answer("98765 43210", noNumber.pending, ctx)).toMatchObject({ kind: "confirm", task: { phone: "+919876543210" } });
    const noName = plan(parse("9876543210 number save karo"), ctx);
    expect(noName).toMatchObject({ kind: "ask", question: "Kis naam se save karun?" });
    if (noName.kind !== "ask") throw new Error();
    expect(answer("Meena", noName.pending, ctx)).toMatchObject({ kind: "confirm", task: { name: "Meena" } });
  });

  it("a same-name contact shows its old number on the confirm screen; the same number is just reported", () => {
    expect(plan(parse("Rahul ka number 9876543210 save karo"), ctx)).toMatchObject({ kind: "confirm", task: { replaces: "+919800000001" } });
    expect(plan(parse("Rahul ka number 9800000001 save karo"), ctx)).toMatchObject({ kind: "say", text: "Rahul yahi number pehle se saved hai." });
  });
});

const box = () => screen.getByLabelText("Yahan likhiye");
const type = (text: string) => {
  fireEvent.change(box(), { target: { value: text } });
  fireEvent.submit(box().closest("form")!);
};
const dialog = () => screen.getByRole("alertdialog");

describe("App: voice save, confirm, read back", () => {
  it("nothing is saved before Haan; after Haan it is stored and then used for calls", () => {
    render(<App />);
    type("Meena ka number 98765 43210 save karo");
    expect(within(dialog()).getByRole("heading")).toHaveTextContent("Meena ka number save karein?");
    expect(within(dialog()).getByText("+91 98765 43210")).toBeInTheDocument();
    expect(loadContacts().some((c) => c.name === "Meena")).toBe(false);
    fireEvent.click(within(dialog()).getByRole("button", { name: "Haan" }));
    expect(screen.getByTestId("action-text")).toHaveTextContent("Meena save ho gaya (sirf is browser mein).");
    expect(loadContacts().find((c) => c.name === "Meena")?.phone).toBe("+919876543210");
    type("Meena ko call karo");
    expect(within(dialog()).getByText("+91 98765 43210")).toBeInTheDocument();
  });

  it("Nahi saves nothing", () => {
    render(<App />);
    type("Meena ka number 9876543210 save karo");
    fireEvent.click(within(dialog()).getByRole("button", { name: "Nahi" }));
    expect(loadContacts().some((c) => c.name === "Meena")).toBe(false);
  });

  it("'Papa ka number … save karo' also labels the relation, so 'papa ko call karo' works", () => {
    render(<App />);
    type("Papa ka number 9876543210 save karo");
    fireEvent.click(within(dialog()).getByRole("button", { name: "Haan" }));
    expect(loadContacts().find((c) => c.name === "Papa")?.relation).toBe("father");
  });

  it("if storage fails, it says so instead of 'saved'", () => {
    render(<App />);
    type("Meena ka number 9876543210 save karo");
    vi.spyOn(localStorage, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    fireEvent.click(within(dialog()).getByRole("button", { name: "Haan" }));
    expect(screen.getByTestId("action-text")).toHaveTextContent("Number save nahi ho paya");
  });
});

const openContacts = () => {
  fireEvent.click(screen.getByRole("button", { name: "Settings" }));
  fireEvent.click(screen.getByRole("button", { name: /Contacts/ }));
  return within(screen.getByRole("dialog"));
};

describe("Contacts screen: import, picker, relation", () => {
  it("imports a .vcf locally and reports 'X contacts import hue, Y chhod diye'", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch");
    render(<App />);
    const d = openContacts();
    const file = new File([sampleVcf], "contacts.vcf", { type: "text/vcard" });
    fireEvent.change(screen.getByTestId("import-file"), { target: { files: [file] } });
    await waitFor(() => expect(screen.getByTestId("import-status")).toHaveTextContent("5 contacts import hue, 3 chhod diye"));
    expect(screen.getByTestId("import-status").textContent).not.toMatch(/sync/i);
    expect(fetchSpy).not.toHaveBeenCalled(); // parsed in the browser, never uploaded
    expect(d.getByText("सुनीता शर्मा")).toBeInTheDocument();
    expect(loadContacts()).toHaveLength(DEFAULT_CONTACTS.length + 5);
  });

  it("refuses files over 5 MB without reading them", async () => {
    render(<App />);
    openContacts();
    const big = new File(["x"], "big.vcf");
    Object.defineProperty(big, "size", { value: 6 * 1024 * 1024 });
    fireEvent.change(screen.getByTestId("import-file"), { target: { files: [big] } });
    expect(screen.getByTestId("import-status")).toHaveTextContent("File bahut badi hai");
  });

  it("without the Contact Picker API: no 'Phone se chunein' button, a one-line reason instead", () => {
    render(<App />);
    const d = openContacts();
    expect(d.queryByRole("button", { name: "Phone se chunein" })).not.toBeInTheDocument();
    expect(screen.getByTestId("pick-unsupported")).toHaveTextContent("sirf Android Chrome");
  });

  it("with the Contact Picker API (Android Chrome): picks name + tel, multiple", async () => {
    const select = vi.fn(async () => [{ name: ["Rani"], tel: ["+91 98765 12121"] }]);
    Object.defineProperty(navigator, "contacts", { value: { select }, configurable: true });
    render(<App />);
    const d = openContacts();
    fireEvent.click(d.getByRole("button", { name: "Phone se chunein" }));
    await waitFor(() => expect(screen.getByTestId("import-status")).toHaveTextContent("1 contacts import hue, 0 chhod diye"));
    expect(select).toHaveBeenCalledWith(["name", "tel"], { multiple: true });
    expect(loadContacts().find((c) => c.name === "Rani")?.phone).toBe("+919876512121");
  });

  it("a relation label per contact is saved and then works by voice", () => {
    render(<App />);
    const d = openContacts();
    fireEvent.change(d.getByLabelText("Rishta: Sunita"), { target: { value: "mother" } });
    expect(loadContacts().find((c) => c.name === "Sunita")?.relation).toBe("mother");
    fireEvent.click(d.getByRole("button", { name: "Band karein" }));
    type("mummy ko call karo");
    expect(within(dialog()).getByRole("heading")).toHaveTextContent("Sunita ko call karein?");
  });

  it("large lists: a search box and 50 rows at a time", () => {
    const many = Array.from({ length: 120 }, (_, i) => ({ id: `p${i}`, name: `Person ${i}`, aliases: [], phone: `+9198765${String(i).padStart(5, "0")}` }));
    localStorage.setItem("sunosaathi:contacts", JSON.stringify(many));
    render(<App />);
    const d = openContacts();
    const list = () => within(d.getByRole("list", { name: "Contacts" })).getAllByRole("listitem");
    expect(list()).toHaveLength(50);
    fireEvent.click(d.getByRole("button", { name: /Aur dikhayein \(70 baaki\)/ }));
    expect(list()).toHaveLength(100);
    fireEvent.change(d.getByLabelText("Naam ya number se dhoondhein"), { target: { value: "Person 11" } });
    expect(list().map((li) => li.querySelector("p")!.textContent!.trim())).toEqual(["Person 11", "Person 110", "Person 111", "Person 112", "Person 113", "Person 114", "Person 115", "Person 116", "Person 117", "Person 118", "Person 119"]);
  });
});
