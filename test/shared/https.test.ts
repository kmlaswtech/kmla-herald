import { describe, expect, it } from "vitest";
import { redirectToHttps } from "../../app/shared/https.server";

const visit = (url: string) => redirectToHttps(new Request(url));

describe("plain http visits", () => {
  it("move to the same page over https on the public address", () => {
    const response = visit("http://herald.kmla.online/games?layout=magazine");
    expect(response?.status).toBe(308);
    expect(response?.headers.get("Location")).toBe(
      "https://herald.kmla.online/games?layout=magazine",
    );
  });

  it.each([
    "https://herald.kmla.online/games",
    "http://127.0.0.1:4174/games",
    "http://localhost:5174/games",
  ])("leave %s alone", (url) => {
    expect(visit(url)).toBeNull();
  });
});
