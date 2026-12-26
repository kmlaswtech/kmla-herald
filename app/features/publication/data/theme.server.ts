import { readMotionPreference, readSeasonPreference } from "./theme-preference";

/** The first response renders the reader's saved choices; HTML varies with the cookies. */
export function initialTheme(request: Request) {
  const cookies = request.headers.get("Cookie");
  return {
    preference: readSeasonPreference(cookies),
    motion: readMotionPreference(cookies),
    now: Date.now(),
  };
}
