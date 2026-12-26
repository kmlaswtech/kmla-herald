import { describe, expect, it } from "vitest";
import { initialTheme } from "../../../app/features/publication/data/theme.server";

function themeFor(cookie?: string) {
  return initialTheme(
    new Request("https://news.example/", {
      headers: cookie ? { Cookie: cookie } : {},
    }),
  );
}

describe("saved display choices", () => {
  it("reads the banner animation choice next to the season", () => {
    expect(themeFor("herald-season-v1=winter; herald-motion-v1=off")).toEqual(
      expect.objectContaining({ preference: "winter", motion: "off" }),
    );
    expect(themeFor("herald-motion-v1=on").motion).toBe("on");
  });

  it("follows the reader's device when nothing valid is saved", () => {
    expect(themeFor().motion).toBe("auto");
    expect(themeFor("herald-motion-v1=%3Cscript%3E").motion).toBe("auto");
  });
});
