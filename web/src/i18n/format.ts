import type { Lang } from "./types";

type PartOfDay = "morning" | "afternoon" | "evening" | "night";

export function partOfDay(d: Date): PartOfDay {
  const h = d.getHours();
  if (h >= 4 && h < 12) return "morning";
  if (h >= 12 && h < 16) return "afternoon";
  if (h >= 16 && h < 20) return "evening";
  return "night";
}

const PART_LABEL: Record<"hi" | "hinglish", Record<PartOfDay, string>> = {
  hi: { morning: "सुबह", afternoon: "दोपहर", evening: "शाम", night: "रात" },
  hinglish: { morning: "subah", afternoon: "dopahar", evening: "shaam", night: "raat" },
};

const HINGLISH_WEEKDAYS = ["Ravivaar", "Somvaar", "Mangalvaar", "Budhvaar", "Guruvaar", "Shukravaar", "Shanivaar"];
const EN_MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

const pad = (n: number) => String(n).padStart(2, "0");
const h12 = (d: Date) => d.getHours() % 12 || 12;

/** "subah 7:00 baje" / "सुबह 7:00 बजे" / "7:00 am" */
export function formatClock(d: Date, lang: Lang): string {
  const hm = `${h12(d)}:${pad(d.getMinutes())}`;
  if (lang === "en") return `${hm} ${d.getHours() < 12 ? "am" : "pm"}`;
  const part = PART_LABEL[lang][partOfDay(d)];
  return lang === "hi" ? `${part} ${hm} बजे` : `${part} ${hm} baje`;
}

/** "Shanivaar, 28 November 2026" / "शनिवार, 28 नवंबर 2026" / "Saturday, 28 November 2026" */
export function formatDate(d: Date, lang: Lang): string {
  if (lang === "hinglish") return `${HINGLISH_WEEKDAYS[d.getDay()]}, ${d.getDate()} ${EN_MONTHS[d.getMonth()]} ${d.getFullYear()}`;
  return new Intl.DateTimeFormat(lang === "hi" ? "hi-IN" : "en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(d);
}

const DAY_WORDS: Record<Lang, [string, string, string]> = {
  hi: ["आज", "कल", "परसों"],
  hinglish: ["aaj", "kal", "parso"],
  en: ["today", "tomorrow", "day after tomorrow"],
};

/** "kal subah 7:00 baje" — relative day when it is within two days, the date otherwise. */
export function formatWhen(d: Date, now: Date, lang: Lang): string {
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(d) - startOf(now)) / 86_400_000);
  const day = diff >= 0 && diff <= 2 ? DAY_WORDS[lang][diff] : formatDate(d, lang);
  return `${day} ${formatClock(d, lang)}`;
}
