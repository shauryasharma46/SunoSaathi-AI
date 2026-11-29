import { describe, it, expect } from "vitest";
import { matchYoutubeVideo, YOUTUBE_VIDEOS } from "./youtubeVideos";
import { matchSpotifyArtist, SPOTIFY_ARTISTS } from "./spotifyArtists";
import { mediaTokens } from "./match";
import { spotifyPlan, youtubePlan } from "../assistant/planner";
import { parseCommand } from "../engine";
import { STRINGS } from "../i18n";

/* Bug 2: "YouTube par Hanuman Chalisa chalao" opened search results instead of a video. */

const CHALISA = "AETFvQonfV8";

describe("YouTube matcher", () => {
  it.each([
    ["Hinglish", "YouTube par Hanuman Chalisa chalao"],
    ["English", "play hanuman chalisa on youtube"],
    ["Devanagari", "यूट्यूब पर हनुमान चालीसा चलाओ"],
    ["Hindi spelling variant", "हनुमान चालिसा लगाओ"],
    ["Roman spelling variant", "hanuman chaleesa bajao"],
    ["long vowels", "hanumaan chaalisa"],
    ["filler words", "arre zara mujhe youtube pe hanuman chalisa ka video full chala do please"],
    ["mixed script", "Hanuman चालीसा sunao"],
  ])("%s: %s", (_label, q) => {
    expect(matchYoutubeVideo(q)?.id).toBe(CHALISA);
  });

  it.each([
    ["gayatri mantra chalao", "nwRoHC83wx0"],
    ["गायत्री मंत्र", "nwRoHC83wx0"],
    ["gaytri mantr", "nwRoHC83wx0"],
    ["mahamrityunjaya mantra", "adyjwFgXRNY"],
    ["महामृत्युंजय मंत्र सुनाओ", "adyjwFgXRNY"],
    ["Ganesh aarti lagao", "Yuex2EnsGiY"],
    ["जय गणेश देवा", "Yuex2EnsGiY"],
    ["om jai jagdish hare", "3ucCEjXS9n8"],
    ["ओम जय जगदीश हरे आरती", "3ucCEjXS9n8"],
    ["shri ram bhajan chalao", "igJHuojQHeo"],
    ["om namah shivaya", "3FcBh45t9Vs"],
    ["ओम नमः शिवाय", "3FcBh45t9Vs"],
    ["shiv tandav stotram", "S980-z1qx3g"],
    ["jai ambe gauri aarti", "-rKAOaS7Q3I"],
    ["sankat mochan hanuman ashtak", "HH_a6aRO1TE"],
    ["bajrang baan", "h1lT6cxwsPw"],
    ["achyutam keshavam", "3yczGKnskts"],
  ])("%s -> %s", (q, id) => {
    expect(matchYoutubeVideo(q)?.id).toBe(id);
  });

  it.each(["Kishore Kumar ke gaane", "hanuman", "Shri Ram Jai Ram", "mantra", "aarti", "lofi music", "", "youtube kholo"])(
    "unknown or too vague (%s) -> no match, so search is used",
    (q) => {
      expect(matchYoutubeVideo(q)).toBeNull();
    },
  );

  it("filler words are removed but meaningful words are kept", () => {
    expect(mediaTokens("YouTube par Hanuman Chalisa chalao")).toHaveLength(2);
    expect(mediaTokens("मुझे यूट्यूब पर गाना चलाओ")).toHaveLength(0);
  });

  it("no curated key word is swallowed as a filler word", () => {
    for (const v of [...YOUTUBE_VIDEOS, ...SPOTIFY_ARTISTS]) for (const k of v.keys) expect(mediaTokens(k).length, k).toBeGreaterThan(0);
    // e.g. "bajana" (to play) folds to the same key as "bhajan"
    expect(mediaTokens("ram bhajan")).toEqual(mediaTokens("ram bhajan").filter(Boolean));
    expect(mediaTokens("ram bhajan")).toHaveLength(2);
  });

  it("the curated list holds only well-formed, unique IDs with a title and channel", () => {
    const ids = YOUTUBE_VIDEOS.map((v) => v.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const v of YOUTUBE_VIDEOS) {
      expect(v.id).toMatch(/^[A-Za-z0-9_-]{11}$/);
      expect(v.title.length).toBeGreaterThan(5);
      expect(v.channel.length).toBeGreaterThan(3);
      for (const k of v.keys) expect(matchYoutubeVideo(k)?.id, k).toBe(v.id);
    }
  });
});

describe("Spotify matcher", () => {
  it.each([
    ["Spotify par Arijit Singh ke gaane chalao", "Arijit Singh"],
    ["play arijit singh songs on spotify", "Arijit Singh"],
    ["स्पॉटिफाई पर अरिजीत सिंह के गाने बजाओ", "Arijit Singh"],
    ["arijit", "Arijit Singh"],
    ["shreya ghoshal", "Shreya Ghoshal"],
    ["AR Rahman", "A.R. Rahman"],
    ["दिलजीत के गाने", "Diljit Dosanjh"],
  ])("%s -> %s", (q, name) => {
    expect(matchSpotifyArtist(q)?.name).toBe(name);
  });

  it.each(["lofi", "Kishore Kumar", "Lata Mangeshkar", "singh"])("not curated (%s) -> search", (q) => {
    expect(matchSpotifyArtist(q)).toBeNull();
  });

  it("artist IDs are well-formed and unique", () => {
    const ids = SPOTIFY_ARTISTS.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of SPOTIFY_ARTISTS) expect(a.id).toMatch(/^[A-Za-z0-9]{22}$/);
  });
});

describe("plans and honest status (all three languages)", () => {
  for (const lang of ["hi", "en", "hinglish"] as const) {
    const t = STRINGS[lang];
    it(`${lang}: matched video -> watch page; unknown -> search; never claims "playing"`, () => {
      const video = youtubePlan("Hanuman Chalisa", t);
      expect(video).toMatchObject({ kind: "open", url: `https://www.youtube.com/watch?v=${CHALISA}`, status: t.result.youtubeVideo });
      const search = youtubePlan("Kishore Kumar & friends", t);
      expect(search).toMatchObject({ kind: "open", url: "https://www.youtube.com/results?search_query=Kishore%20Kumar%20%26%20friends", status: t.result.youtubeSearch });
      for (const s of [t.result.youtubeVideo, t.result.youtubeSearch, t.result.spotifyArtist("X"), t.result.spotifySearch]) {
        expect(s).not.toMatch(/is playing|chal raha|चल रहा|bajne laga|बजने लगा|started playing/i);
      }
    });

    it(`${lang}: Spotify artist page, search fallback, home`, () => {
      expect(spotifyPlan("Arijit Singh ke gaane", t)).toMatchObject({ url: "https://open.spotify.com/artist/4YRxDV8wJFPHPTeXepOstw" });
      expect(spotifyPlan("lofi beats", t)).toMatchObject({ url: "https://open.spotify.com/search/lofi%20beats", status: t.result.spotifySearch });
      expect(spotifyPlan(null, t)).toMatchObject({ url: "https://open.spotify.com/" });
    });
  }
});

describe("engine: Spotify intent", () => {
  const parse = (text: string) => parseCommand(text, { contacts: [], now: new Date("2026-11-29T10:00:00"), uiLang: "hinglish" }).result;
  it.each([
    ["Spotify par Arijit Singh ke gaane chalao", "Arijit Singh ke gaane"],
    ["स्पॉटिफाई पर अरिजीत सिंह के गाने बजाओ", "अरिजीत सिंह के गाने"],
    ["play arijit singh songs on spotify", "arijit singh songs on"],
  ])("%s", (text, query) => {
    const r = parse(text);
    expect(r.intent).toBe("open_spotify");
    expect(r.query).toContain(query.split(" ")[0]);
  });

  it("Spotify kholo -> open_spotify with no query; 'gaana lagao' is never a phone call", () => {
    expect(parse("Spotify kholo")).toMatchObject({ intent: "open_spotify", query: null });
    expect(parse("Spotify par gaana lagao").intent).toBe("open_spotify");
  });

  it("without Spotify named, songs still go to YouTube (unchanged)", () => {
    expect(parse("Hanuman Chalisa chalao").intent).toBe("open_youtube");
  });
});
