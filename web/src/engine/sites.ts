import { keyOf } from "./normalize";

/** Sites SunoSaathi can open directly. Anything else falls back to a Google search. */
export interface Site {
  id: string;
  name: string;
  url: string;
  variants: string[];
}

/** Ordered by priority: "Instagram reels" -> reels, "YouTube shorts" -> shorts. */
export const SITES: Site[] = [
  {
    id: "reels",
    name: "Instagram Reels",
    url: "https://www.instagram.com/reels/",
    variants: ["reel", "reels", "reals", "reelein", "reelen", "rils", "रील", "रील्स", "रीलें", "रील्ज़", "रील्ज", "रिल्स", "रील्स्"],
  },
  {
    id: "shorts",
    name: "YouTube Shorts",
    url: "https://www.youtube.com/shorts",
    variants: ["shorts", "short", "shots", "शॉर्ट्स", "शॉर्ट", "शार्ट्स", "शार्ट", "शॉर्टस", "शॉट्स", "शोर्ट्स"],
  },
  {
    id: "instagram",
    name: "Instagram",
    url: "https://www.instagram.com/",
    variants: ["instagram", "insta", "instagaram", "instagramm", "इंस्टा", "इंस्टाग्राम", "इन्स्टा", "इन्स्टाग्राम", "इंस्टग्राम"],
  },
  { id: "gmail", name: "Gmail", url: "https://mail.google.com/", variants: ["gmail", "जीमेल", "email", "mail", "ईमेल"] },
  { id: "facebook", name: "Facebook", url: "https://www.facebook.com/", variants: ["facebook", "fb", "फेसबुक", "फ़ेसबुक"] },
  { id: "amazon", name: "Amazon", url: "https://www.amazon.in/", variants: ["amazon", "अमेज़न", "अमेजन"] },
  { id: "flipkart", name: "Flipkart", url: "https://www.flipkart.com/", variants: ["flipkart", "फ्लिपकार्ट"] },
  { id: "whatsapp_web", name: "WhatsApp Web", url: "https://web.whatsapp.com/", variants: [] },
  { id: "google", name: "Google", url: "https://www.google.com/", variants: [] },
  { id: "maps", name: "Google Maps", url: "https://www.google.com/maps", variants: [] },
];

const SITE_KEYS = SITES.map((s) => ({ site: s, keys: new Set(s.variants.map(keyOf)) }));

export function siteById(id: string): Site | undefined {
  return SITES.find((s) => s.id === id);
}

export function matchSite(tokens: { key: string }[]): Site | null {
  for (const { site, keys } of SITE_KEYS) {
    if (tokens.some((t) => keys.has(t.key))) return site;
  }
  return null;
}

/** True if this token is a site word (so it is never mistaken for a contact name). */
export function isSiteKey(key: string): boolean {
  return SITE_KEYS.some(({ keys }) => keys.has(key));
}
