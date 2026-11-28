import { describe, it, expect } from "vitest";
import { googleUrl, maskPhone, sanitizePhone, telUrl, whatsappUrl, youtubeUrl } from "./links";

describe("links", () => {
  it("sanitises phone numbers", () => {
    expect(sanitizePhone("+91 98000-00001")).toBe("+919800000001");
    expect(sanitizePhone("javascript:alert(1)")).toBeNull();
    expect(sanitizePhone("12")).toBeNull();
  });

  it("builds tel: links", () => {
    expect(telUrl("+91 98000 00001")).toBe("tel:+919800000001");
    expect(telUrl("not a number")).toBeNull();
  });

  it("builds wa.me links with encoded text and no +", () => {
    expect(whatsappUrl("+919800000001", "main ghar pahunch gaya hoon & safe?")).toBe(
      "https://wa.me/919800000001?text=main%20ghar%20pahunch%20gaya%20hoon%20%26%20safe%3F",
    );
    expect(whatsappUrl("+919800000001", "मैं घर")).toBe("https://wa.me/919800000001?text=%E0%A4%AE%E0%A5%88%E0%A4%82%20%E0%A4%98%E0%A4%B0");
  });

  it("encodes search queries", () => {
    expect(youtubeUrl("Hanuman Chalisa")).toBe("https://www.youtube.com/results?search_query=Hanuman%20Chalisa");
    expect(youtubeUrl(null)).toBe("https://www.youtube.com/");
    expect(googleUrl("weather <script>")).toBe("https://www.google.com/search?q=weather%20%3Cscript%3E");
  });

  it("masks phone numbers", () => {
    expect(maskPhone("+919800000001")).toBe("•••• 0001");
  });
});
