import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import App from "./App";

describe("App home screen", () => {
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
