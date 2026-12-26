import {
  seasons,
  type MotionPreference,
  type SeasonPreference,
} from "../model/season";

const seasonCookie = "herald-season-v1";
const motionCookie = "herald-motion-v1";

function readCookie(cookies: string | null, name: string) {
  return cookies
    ?.split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${name}=`))
    ?.slice(name.length + 1);
}

export function readSeasonPreference(cookies: string | null): SeasonPreference {
  const value = readCookie(cookies, seasonCookie);
  return seasons.find((season) => season === value) ?? "auto";
}

export function readMotionPreference(cookies: string | null): MotionPreference {
  const value = readCookie(cookies, motionCookie);
  return value === "on" || value === "off" ? value : "auto";
}

function save(name: string, value: string) {
  // A public, host-only display preference; never shared with community Auth.
  const maxAge = value === "auto" ? 0 : 34_560_000;
  const secure = location.protocol === "https:" ? "; Secure" : "";
  try {
    document.cookie = `${name}=${value}; Path=/; Max-Age=${maxAge}; SameSite=Lax${secure}`;
  } catch {
    // Cookie-disabled readers can still change the current page's appearance.
  }
}

export function saveSeasonPreference(preference: SeasonPreference) {
  save(seasonCookie, preference);
}

export function saveMotionPreference(preference: MotionPreference) {
  save(motionCookie, preference);
}
