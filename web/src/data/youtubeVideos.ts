import { bestMatch, type Matchable } from "./match";

/**
 * Curated devotional favourites → one real YouTube video each, so "YouTube par
 * Hanuman Chalisa chalao" opens a watch page instead of search results (the app
 * is keyless, so it cannot search the YouTube API).
 *
 * Every ID was checked on 2026-11-29 with
 * https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=ID&format=json
 * and `title` / `author_name` below are what oEmbed returned (shortened).
 * Only official label channels. Do not add an ID without the same check.
 */
export interface CuratedVideo extends Matchable {
  id: string;
  title: string;
  channel: string;
}

export const YOUTUBE_VIDEOS: readonly CuratedVideo[] = [
  {
    id: "AETFvQonfV8",
    title: "Shree Hanuman Chalisa – Gulshan Kumar, Hariharan",
    channel: "T-Series Bhakti Sagar",
    keys: ["hanuman chalisa", "हनुमान चालीसा", "हनुमान चालिसा", "hanuman chaleesa"],
  },
  {
    id: "HH_a6aRO1TE",
    title: "Sankat Mochan Hanuman Ashtak – Hariharan",
    channel: "T-Series Bhakti Sagar",
    keys: ["hanuman ashtak", "sankat mochan", "sankatmochan", "हनुमान अष्टक", "संकटमोचन", "संकट मोचन"],
  },
  {
    id: "h1lT6cxwsPw",
    title: "Bajrang Baan – Hariharan",
    channel: "T-Series Bhakti Sagar",
    keys: ["bajrang baan", "bajrang ban", "बजरंग बाण", "बजरँग बाण"],
  },
  {
    id: "nwRoHC83wx0",
    title: "Gayatri Mantra 108 times – Anuradha Paudwal",
    channel: "T-Series Bhakti Sagar",
    keys: ["gayatri mantra", "gayatri", "गायत्री मंत्र", "गायत्री"],
  },
  {
    id: "adyjwFgXRNY",
    title: "Mahamrityunjay Mantra 108 times – Shankar Sahney",
    channel: "T-Series Bhakti Sagar",
    keys: ["mahamrityunjaya", "mahamrityunjay", "maha mrityunjaya", "mrityunjaya mantra", "महामृत्युंजय", "महा मृत्युंजय"],
  },
  {
    id: "Yuex2EnsGiY",
    title: "Ganesh Aarti, Jai Ganesh Deva – Anuradha Paudwal",
    channel: "T-Series Bhakti Sagar",
    keys: ["ganesh aarti", "ganesh ji ki aarti", "ganpati aarti", "jai ganesh deva", "गणेश आरती", "गणेश जी की आरती", "गणपति आरती", "जय गणेश देवा"],
  },
  {
    id: "3ucCEjXS9n8",
    title: "Om Jai Jagdish Hare Aarti – Anuradha Paudwal",
    channel: "T-Series Bhakti Sagar",
    keys: ["om jai jagdish hare", "jai jagdish hare", "jagdish aarti", "vishnu aarti", "ओम जय जगदीश हरे", "जय जगदीश हरे", "ॐ जय जगदीश"],
  },
  {
    id: "igJHuojQHeo",
    title: "Shri Ram Chandra Kripalu Bhajman – Suresh Wadkar",
    channel: "T-Series Bhakti Sagar",
    keys: ["ram bhajan", "shri ram bhajan", "ram chandra kripalu", "ramchandra kripalu", "ram stuti", "राम भजन", "श्री राम भजन", "राम चंद्र कृपालु", "रामचंद्र कृपालु", "राम स्तुति"],
  },
  {
    id: "3FcBh45t9Vs",
    title: "Shiv Dhun Om Namah Shivay – Anuradha Paudwal",
    channel: "T-Series Bhakti Sagar",
    keys: ["om namah shivaya", "namah shivaya", "shiv dhun", "ओम नमः शिवाय", "नमः शिवाय", "शिव धुन"],
  },
  {
    id: "S980-z1qx3g",
    title: "Shiv Tandav Stotram – Shankar Mahadevan",
    channel: "Times Music Spiritual",
    keys: ["shiv tandav", "shiva tandava", "tandav stotram", "शिव तांडव", "तांडव स्तोत्र"],
  },
  {
    id: "-rKAOaS7Q3I",
    title: "Jai Ambe Gauri Aarti – Anuradha Paudwal",
    channel: "T-Series Bhakti Sagar",
    keys: ["jai ambe gauri", "ambe gauri", "durga aarti", "durga ji ki aarti", "जय अम्बे गौरी", "अम्बे गौरी", "दुर्गा आरती"],
  },
  {
    id: "3yczGKnskts",
    title: "Achyutam Keshavam Krishna Damodaram – Alka Yagnik",
    channel: "Zee Music Bhakti",
    keys: ["achyutam keshavam", "achutam keshavam", "krishna damodaram", "अच्युतम केशवम"],
  },
];

export function matchYoutubeVideo(query: string | null | undefined): CuratedVideo | null {
  return bestMatch(query, YOUTUBE_VIDEOS);
}
