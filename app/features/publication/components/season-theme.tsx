import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import {
  saveMotionPreference,
  saveSeasonPreference,
} from "../data/theme-preference";
import {
  seasonInKorea,
  type MotionPreference,
  type Season,
  type SeasonPreference,
} from "../model/season";

const seasonArtwork: Record<Season, { banner: string; paper: string }> = {
  spring: { banner: "/herald/banner.png", paper: "#f3ecdd" },
  summer: { banner: "/herald/themes/summer/banner.jpg", paper: "#ecf3e4" },
  autumn: { banner: "/herald/themes/autumn/banner.jpg", paper: "#f6e9cb" },
  winter: { banner: "/herald/themes/winter/banner.jpg", paper: "#f3f5f6" },
};

const reducedMotion = "(prefers-reduced-motion: reduce)";

function watchReducedMotion(onChange: () => void) {
  const query = window.matchMedia(reducedMotion);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function useReducedMotion() {
  return useSyncExternalStore(
    watchReducedMotion,
    () => window.matchMedia(reducedMotion).matches,
    () => false,
  );
}

/** The same artwork at one and two pixels per original pixel; the browser picks one. */
function bannerSizes(original: string) {
  const base = original.replace(/\.\w+$/, "");
  return [1640, 3280]
    .map((width) => `${base}-${width}.webp ${width}w`)
    .join(", ");
}

export function useSeasonState(initial: {
  preference: SeasonPreference;
  motion: MotionPreference;
  now: number;
}) {
  const [preference, setPreference] = useState(initial.preference);
  const [now, setNow] = useState(initial.now);
  const [motion, setMotion] = useState(initial.motion);
  const reduced = useReducedMotion();

  useEffect(() => {
    if (preference !== "auto") {
      saveSeasonPreference(preference);
      return;
    }
    let timer: ReturnType<typeof setTimeout>;
    const refresh = () => {
      const current = Date.now();
      setNow(current);
      clearTimeout(timer);
      // Midnight in Korea, with a focus check for suspended/background tabs.
      const untilMidnight = 86_400_000 - ((current + 32_400_000) % 86_400_000);
      timer = setTimeout(refresh, untilMidnight);
    };
    timer = setTimeout(refresh, 0);
    const onVisible = () => {
      if (document.visibilityState === "visible") refresh();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [preference]);

  const season =
    preference === "auto" ? seasonInKorea(new Date(now)) : preference;
  return {
    preference,
    season,
    ...seasonArtwork[season],
    bannerSizes: bannerSizes(seasonArtwork[season].banner),
    choose: (next: SeasonPreference) => {
      setPreference(next);
      setNow(Date.now());
      saveSeasonPreference(next);
    },
    moving: motion === "auto" ? !reduced : motion === "on",
    chooseMotion: (next: MotionPreference) => {
      setMotion(next);
      saveMotionPreference(next);
    },
  };
}

export const SeasonThemeContext = createContext<ReturnType<
  typeof useSeasonState
> | null>(null);

export function useSeasonTheme() {
  const theme = useContext(SeasonThemeContext);
  if (!theme)
    throw new Error("Season theme must be inside the newspaper document");
  return theme;
}
