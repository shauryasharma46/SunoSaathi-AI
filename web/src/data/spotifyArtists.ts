import { bestMatch, type Matchable } from "./match";

/**
 * Popular artists → their Spotify artist page (which has one big Play button).
 * The app is keyless, so it cannot start playback itself; anything not listed
 * opens Spotify search instead.
 *
 * Every ID was checked on 2026-11-29 with
 * https://open.spotify.com/oembed?url=https://open.spotify.com/artist/ID
 * and the returned `title` equals `name`. Do not add an ID without the same check.
 */
export interface CuratedArtist extends Matchable {
  id: string;
  name: string;
}

export const SPOTIFY_ARTISTS: readonly CuratedArtist[] = [
  { id: "4YRxDV8wJFPHPTeXepOstw", name: "Arijit Singh", keys: ["arijit", "arijit singh", "अरिजीत", "अरिजीत सिंह", "अरिजित"] },
  { id: "0oOet2f43PA68X5RxKobEy", name: "Shreya Ghoshal", keys: ["shreya ghoshal", "श्रेया घोषाल"] },
  { id: "1mYsTxnqsietFxj1OgoGbG", name: "A.R. Rahman", keys: ["rahman", "ar rahman", "a r rahman", "रहमान", "ए आर रहमान"] },
  { id: "1wRPtKGflJrBx9BmLsSwlU", name: "Pritam", keys: ["pritam", "प्रीतम"] },
  { id: "1tqysapcCh1lWEAc9dIFpa", name: "Jubin Nautiyal", keys: ["jubin", "jubin nautiyal", "जुबिन", "जुबिन नौटियाल"] },
  { id: "1dVygo6tRFXC8CSWURQJq2", name: "Sonu Nigam", keys: ["sonu nigam", "सोनू निगम"] },
  { id: "5f4QpKfy7ptCHwTqspnSJI", name: "Neha Kakkar", keys: ["neha kakkar", "नेहा कक्कड़", "नेहा कक्कर"] },
  { id: "2FKWNmZWDBZR4dE5KX4plR", name: "Diljit Dosanjh", keys: ["diljit", "diljit dosanjh", "दिलजीत", "दिलजीत दोसांझ"] },
  { id: "0y59o4v8uw5crbN9M3JiL1", name: "Badshah", keys: ["badshah", "बादशाह"] },
  { id: "7qjJw7ZM2ekDSahLXPjIlN", name: "Sid Sriram", keys: ["sid sriram", "सिड श्रीराम"] },
];

export function matchSpotifyArtist(query: string | null | undefined): CuratedArtist | null {
  return bestMatch(query, SPOTIFY_ARTISTS);
}
