import { describe, it, expect } from "vitest";
import { googleUrl, mapsUrl, maskPhone, sanitizePhone, smsUrl, telUrl, whatsappHomeUrl, whatsappUrl, youtubeUrl } from "./links";

describe("links", () => {
  it("sanitises phone numbers", () => {
    expect(sanitizePhone("+91 98000-00001")).toBe("+919800000001");
    expect(sanitizePhone("javascript:alert(1)")).toBeNull();
    expect(sanitizePhone("12")).toBeNull();
  });

  it("builds tel: links, including 112", () => {
    expect(telUrl("+91 98000 00001")).toBe("tel:+919800000001");
    expect(telUrl("112")).toBe("tel:112");
    expect(telUrl("not a number")).toBeNull();
  });

  it("builds wa.me links with encoded text and no +", () => {
    expect(whatsappUrl("+919800000001", "main ghar pahunch gaya hoon & safe?")).toBe(
      "https://wa.me/919800000001?text=main%20ghar%20pahunch%20gaya%20hoon%20%26%20safe%3F",
    );
    expect(whatsappUrl("+919800000001", "मैं घर")).toBe("https://wa.me/919800000001?text=%E0%A4%AE%E0%A5%88%E0%A4%82%20%E0%A4%98%E0%A4%B0");
    expect(whatsappUrl("112", "x")).toBeNull();
  });

  it("WhatsApp home: app link on phones, WhatsApp Web on desktop", () => {
    expect(whatsappHomeUrl(true)).toBe("https://wa.me/");
    expect(whatsappHomeUrl(false)).toBe("https://web.whatsapp.com/");
  });

  it("builds sms: links with an encoded body", () => {
    expect(smsUrl("+919800000001", "main late hoon & ok?")).toBe("sms:+919800000001?body=main%20late%20hoon%20%26%20ok%3F");
  });

  it("encodes search and maps queries", () => {
    expect(youtubeUrl("Hanuman Chalisa")).toBe("https://www.youtube.com/results?search_query=Hanuman%20Chalisa");
    expect(youtubeUrl(null)).toBe("https://www.youtube.com/");
    expect(googleUrl("weather <script>")).toBe("https://www.google.com/search?q=weather%20%3Cscript%3E");
    expect(mapsUrl("Gwalior station")).toBe("https://www.google.com/maps/dir/?api=1&destination=Gwalior%20station");
  });

  it("masks phone numbers", () => {
    expect(maskPhone("+919800000001")).toBe("•••• 0001");
  });
});
