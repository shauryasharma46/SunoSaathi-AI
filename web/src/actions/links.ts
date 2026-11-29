/**
 * URL builders for actions that hand off to another app. Everything user-supplied
 * is sanitised or URL-encoded here and nowhere else.
 */

/** Keep a leading + and digits only. Returns null for anything that is not a plausible number. */
export function sanitizePhone(phone: string): string | null {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length < 3 || digits.length > 15) return null;
  return (trimmed.startsWith("+") ? "+" : "") + digits;
}

export function telUrl(phone: string): string | null {
  const p = sanitizePhone(phone);
  return p ? `tel:${p}` : null;
}

/** wa.me wants the number without + and the text URL-encoded. */
export function whatsappUrl(phone: string, text: string): string | null {
  const p = sanitizePhone(phone);
  if (!p || p.replace("+", "").length < 10) return null;
  return `https://wa.me/${p.replace("+", "")}?text=${encodeURIComponent(text)}`;
}

/** Plain WhatsApp: the app via wa.me on phones, WhatsApp Web on desktop. */
export function whatsappHomeUrl(mobile: boolean): string {
  return mobile ? "https://wa.me/" : "https://web.whatsapp.com/";
}

export function smsUrl(phone: string, body: string): string | null {
  const p = sanitizePhone(phone);
  if (!p || p.replace("+", "").length < 10) return null;
  return `sms:${p}?body=${encodeURIComponent(body)}`;
}

export function youtubeUrl(query: string | null): string {
  return query ? `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}` : "https://www.youtube.com/";
}

/** Only for IDs from the curated, oEmbed-checked list (src/data/youtubeVideos.ts). */
export function youtubeWatchUrl(videoId: string): string {
  return `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`;
}

/** Spotify: an artist page (one big Play button) or a search. Opens the app on phones where installed. */
export function spotifyArtistUrl(artistId: string): string {
  return `https://open.spotify.com/artist/${encodeURIComponent(artistId)}`;
}

export function spotifyUrl(query: string | null): string {
  return query ? `https://open.spotify.com/search/${encodeURIComponent(query)}` : "https://open.spotify.com/";
}

export function googleUrl(query: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(query)}`;
}

export function mapsUrl(destination: string): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}

/** Only ever show the last few digits when masking is required (locked state). */
export function maskPhone(phone: string): string {
  const p = sanitizePhone(phone) ?? "";
  return p.length > 4 ? `•••• ${p.slice(-4)}` : "••••";
}
